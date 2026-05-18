from __future__ import annotations

import argparse
import csv
import hashlib
import re
from pathlib import Path

from openpyxl import load_workbook


def norm_word(value: str) -> str:
    value = value.replace("’", "'").replace("‘", "'").replace("`", "'")
    value = value.replace("“", '"').replace("”", '"')
    return re.sub(r"\s+", " ", value.strip()).lower()


def read_words(source: Path, sheet_name: str | None) -> tuple[str, list[dict[str, str]]]:
    wb = load_workbook(source, data_only=True)
    ws = wb[sheet_name] if sheet_name and sheet_name in wb.sheetnames else wb[wb.sheetnames[0]]
    words: list[dict[str, str]] = []
    current_package = ""
    rows = list(ws.iter_rows(values_only=True))
    header_row_index = 0
    package_i: int | None = 0
    word_i = 1
    chinese_i = 2

    for idx, row in enumerate(rows):
        cells = [str(value).strip() if value is not None else "" for value in row[:4]]
        if cells[0] == "学习包名称" and ("单词" in cells[1] or "英语" in cells[1]):
            header_row_index = idx
            package_i = 0
            word_i = 1
            chinese_i = 2
            break
        if ("单词" in cells[0] or "英语" in cells[0]) and ("汉语" in cells[1] or "中文" in cells[1]):
            header_row_index = idx
            package_i = None
            word_i = 0
            chinese_i = 1
            current_package = source.stem
            break

    for source_row, row in enumerate(rows, start=1):
        if source_row <= header_row_index + 1:
            continue
        package = str(row[package_i]).strip() if package_i is not None and len(row) > package_i and row[package_i] is not None else ""
        word = str(row[word_i]).strip() if len(row) > word_i and row[word_i] is not None else ""
        chinese = str(row[chinese_i]).strip() if len(row) > chinese_i and row[chinese_i] is not None else ""
        if not word:
            continue
        if package:
            current_package = package
        package = current_package

        word_key = norm_word(word)
        flags: list[str] = []
        if len(re.sub(r"[^A-Za-z]", "", word)) <= 2:
            flags.append("very_short")
        if word_key in {"a", "an", "the", "i", "am", "is", "are", "to", "of", "in", "on", "it", "he", "she", "we", "you"}:
            flags.append("basic_function_word_review")

        words.append(
            {
                "source_row": str(source_row),
                "package_name": package,
                "word_order": str(len(words) + 1),
                "word": word,
                "word_key": word_key,
                "chinese": chinese,
                "review_status": "keep_pending_review",
                "review_flags": ";".join(flags),
                "teacher_notes": "",
            }
        )

    return ws.title, words


def read_mapping(mapping_path: Path) -> tuple[dict[str, dict[str, str]], dict[str, list[dict[str, str]]]]:
    mapping: dict[str, dict[str, str]] = {}
    duplicates: dict[str, list[dict[str, str]]] = {}
    with mapping_path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            key = norm_word(row.get("normalized_word") or "")
            if not key:
                continue
            if key in mapping:
                duplicates.setdefault(key, [mapping[key]]).append(row)
            else:
                mapping[key] = row
    return mapping, duplicates


def write_csv(path: Path, rows: list[dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--mapping", required=True)
    parser.add_argument("--sheet", default="模板")
    args = parser.parse_args()

    source = Path(args.source)
    out_dir = Path(args.out_dir)
    mapping_path = Path(args.mapping)
    sheet, words = read_words(source, args.sheet)
    mapping, duplicates = read_mapping(mapping_path)

    manifest: list[dict[str, str]] = []
    for word in words:
        key = word["word_key"]
        match = mapping.get(key)
        if match:
            status = "ok_from_actual_oss_mapping"
            if key in duplicates:
                status = "ok_duplicate_mapping_first_used"
            url = match.get("audio_url_http") or ""
            notes = f"oss_key={match.get('actual_oss_key', '')}; bytes={match.get('bytes', '')}; source={match.get('final_source', '')}"
            if key in duplicates:
                notes += f"; duplicate_count={len(duplicates[key])}"
        else:
            status = "missing_audio_mapping"
            url = ""
            notes = ""

        manifest.append(
            {
                "package_name": word["package_name"],
                "package_word_count": str(len(words)),
                "word_order": word["word_order"],
                "word": word["word"],
                "word_key": key,
                "chinese": word["chinese"],
                "en_url": url,
                "us_url": url,
                "selected_audio_url": url,
                "audio_status": status,
                "notes": notes,
            }
        )

    write_csv(out_dir / "words-confirm.csv", words)
    write_csv(out_dir / "audio-manifest.csv", manifest)

    missing = [row for row in manifest if row["audio_status"] == "missing_audio_mapping"]
    ok = [row for row in manifest if row["audio_status"].startswith("ok")]
    duplicate_first = [row for row in manifest if row["audio_status"] == "ok_duplicate_mapping_first_used"]
    missing_text = "\n".join(f"- {row['word_order']}. {row['word']} / {row['chinese']}" for row in missing[:80]) or "无"
    duplicate_text = "\n".join(f"- {row['word_order']}. {row['word']} / {row['chinese']}" for row in duplicate_first[:80]) or "无"
    sha = hashlib.sha256(source.read_bytes()).hexdigest()

    review = f"""# {source.stem} Gate B 复核

## 基本信息

- 源文件：{source}
- Sheet：{sheet}
- 源文件 SHA256：{sha}
- 单词数：{len(words)}

## 音频 manifest 汇总

- 已匹配音频：{len(ok)}
- 缺失音频：{len(missing)}
- 重复映射取第一条：{len(duplicate_first)}

## 缺失音频

{missing_text}

## 重复映射

{duplicate_text}

## 文件

- words-confirm.csv
- audio-manifest.csv
- AUDIO_MANIFEST_CHECK.md
"""
    (out_dir / "GATE_B_PACKAGE_REVIEW.md").write_text(review, encoding="utf-8")

    check = f"""# {source.stem} audio manifest 校验报告

## 数据来源

- 词表：{out_dir / 'words-confirm.csv'}
- OSS 映射：{mapping_path}
- 输出 manifest：{out_dir / 'audio-manifest.csv'}

## 汇总

- 词表单词数：{len(words)}
- 已匹配音频：{len(ok)}
- 缺失音频：{len(missing)}
- 重复映射取第一条：{len(duplicate_first)}

## 缺失音频

{missing_text}

## 重复映射

{duplicate_text}

## 结论

这是一版基于本地 OSS 映射文件生成的 manifest，可进入人工复核。缺失音频保持为空，等待后续上传和回填。
"""
    (out_dir / "AUDIO_MANIFEST_CHECK.md").write_text(check, encoding="utf-8")

    if missing:
        supplement = [
            {
                "package_name": row["package_name"],
                "word_order": row["word_order"],
                "word": row["word"],
                "word_key": row["word_key"],
                "chinese": row["chinese"],
                "audio_status": row["audio_status"],
                "required_action": "record_or_generate_mp3_then_upload_to_oss",
                "target_oss_url": "",
                "notes": "Needs exact single-word audio; do not reuse similar phrase audio.",
            }
            for row in missing
        ]
        write_csv(out_dir / "missing-audio-to-supplement.csv", supplement)

    print(f"out_dir={out_dir}")
    print(f"words={len(words)} ok={len(ok)} missing={len(missing)} duplicate_first_used={len(duplicate_first)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
