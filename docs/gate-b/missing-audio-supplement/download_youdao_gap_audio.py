from __future__ import annotations

import csv
import hashlib
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parents[3]
SOURCE_CSV = ROOT / ".omx" / "gate-b" / "ALL_PACKAGE_MISSING_AUDIO.csv"
OUT_DIR = ROOT / ".omx" / "gate-b" / "missing-audio-supplement"
DOWNLOAD_DIR = OUT_DIR / "downloaded"
MANIFEST_CSV = OUT_DIR / "missing-audio-youdao-manifest.csv"
USAGE_CSV = OUT_DIR / "missing-audio-usage.csv"
SQL_TEMPLATE = OUT_DIR / "after-oss-upload-sql-template.sql"
REPORT_MD = OUT_DIR / "README.md"


def normalized_word(value: str) -> str:
    value = value.replace("’", "'").replace("‘", "'").strip()
    return re.sub(r"\s+", " ", value)


def ascii_stem(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", normalized_word(value))
    ascii_value = normalized.encode("ascii", "ignore").decode("ascii").lower()
    safe = re.sub(r"[^a-z0-9]+", "_", ascii_value).strip("_")
    if not safe:
        digest = hashlib.sha1(value.encode("utf-8")).hexdigest()[:8]
        safe = f"word_{digest}"
    return safe


def looks_like_mp3(path: Path) -> bool:
    if not path.exists() or path.stat().st_size < 512:
        return False
    head = path.read_bytes()[:8]
    return head.startswith(b"ID3") or head[:1] == b"\xff"


def read_missing_rows() -> list[dict[str, str]]:
    with SOURCE_CSV.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def unique_words(rows: list[dict[str, str]]) -> list[dict[str, str]]:
    seen: dict[str, dict[str, str]] = {}
    usages: dict[str, list[str]] = {}
    for row in rows:
        word = normalized_word(row["word"])
        key = word.lower()
        seen.setdefault(
            key,
            {
                "word": word,
                "word_key": key,
                "standard_stem": ascii_stem(word),
                "chinese_samples": row.get("chinese", ""),
            },
        )
        usage = f"{row.get('group', '')} / {row.get('file_name', '')} / {row.get('word_order', '')}. {row.get('word', '')} / {row.get('chinese', '')}"
        usages.setdefault(key, []).append(usage)

    result = []
    for key, item in sorted(seen.items(), key=lambda x: x[0]):
        item["usage_count"] = str(len(usages[key]))
        item["usage_preview"] = " | ".join(usages[key])
        result.append(item)
    return result


def download(url: str, target: Path, timeout: int = 20) -> tuple[str, str, int]:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            data = response.read()
            content_type = response.headers.get("Content-Type", "")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        if not looks_like_mp3(target):
            return "invalid_mp3", content_type, len(data)
        return "downloaded", content_type, len(data)
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        return f"failed:{type(exc).__name__}:{str(exc)[:160]}", "", 0


def main() -> int:
    rows = read_missing_rows()
    words = unique_words(rows)
    manifest_rows: list[dict[str, str]] = []
    usage_rows: list[dict[str, str]] = []

    for row in rows:
        usage_rows.append(row)

    for item in words:
        word = item["word"]
        encoded = urllib.parse.quote(word)
        for accent, voice_type in (("uk", "1"), ("us", "2")):
            filename = f"{item['standard_stem']}__youdao_{accent}.mp3"
            target = DOWNLOAD_DIR / accent / filename
            url = f"https://dict.youdao.com/dictvoice?audio={encoded}&type={voice_type}"
            status, content_type, bytes_count = download(url, target)
            manifest_rows.append(
                {
                    "word": word,
                    "word_key": item["word_key"],
                    "standard_stem": item["standard_stem"],
                    "accent": accent,
                    "youdao_type": voice_type,
                    "youdao_url": url,
                    "local_file": str(target),
                    "upload_filename": filename,
                    "suggested_oss_key": f"word/gate_b_missing_audio/{filename}",
                    "suggested_oss_http_url": f"http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/{filename}",
                    "status": status,
                    "content_type": content_type,
                    "bytes": str(bytes_count),
                    "usage_count": item["usage_count"],
                    "usage_preview": item["usage_preview"],
                }
            )
            time.sleep(0.2)

    with MANIFEST_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(manifest_rows[0].keys()))
        writer.writeheader()
        writer.writerows(manifest_rows)

    with USAGE_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(usage_rows[0].keys()))
        writer.writeheader()
        writer.writerows(usage_rows)

    sql_lines = [
        "/*",
        "Gate B missing audio SQL template.",
        "Fill real uploaded OSS URLs after uploading downloaded MP3 files.",
        "Recommended: use US file as US_url and UK file as EN_url when both are accepted.",
        "Do not execute before verifying uploaded OSS URLs return audio/mpeg.",
        "*/",
        "",
    ]
    for item in words:
        stem = item["standard_stem"]
        word_sql = item["word"].replace("'", "''")
        en_url = f"http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/{stem}__youdao_uk.mp3"
        us_url = f"http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/{stem}__youdao_us.mp3"
        sql_lines.extend(
            [
                f"-- word: {item['word']} / occurrences: {item['usage_count']}",
                "UPDATE study_words",
                f"SET EN_url = '{en_url}',",
                f"    US_url = '{us_url}'",
                f"WHERE LOWER(TRIM(word)) = LOWER('{word_sql}')",
                "  AND IFNULL(deleted, 0) = 0;",
                "",
            ]
        )
    SQL_TEMPLATE.write_text("\n".join(sql_lines), encoding="utf-8")

    ok = [row for row in manifest_rows if row["status"] == "downloaded"]
    failed = [row for row in manifest_rows if row["status"] != "downloaded"]
    failed_text = "\n".join(f"- {row['word']} / {row['accent']} / {row['status']}" for row in failed) or "无"
    words_text = "\n".join(f"- {item['word']} -> {item['standard_stem']} / occurrences: {item['usage_count']}" for item in words)
    REPORT_MD.write_text(
        f"""# Gate B 缺口单词有道音频补齐目录

## 方法判断

这个方法可行：缺口单词数量很小，适合用有道词典音频兜底下载，然后由你统一上传 OSS，再执行 SQL 回填。

注意：这里生成的是补齐候选音频，不自动上传 OSS，不自动执行 SQL。

## 去重缺口单词

{words_text}

## 输出文件

- downloaded/uk：有道 type=1 下载结果。
- downloaded/us：有道 type=2 下载结果。
- missing-audio-youdao-manifest.csv：下载 manifest、标准文件名、建议 OSS key。
- missing-audio-usage.csv：每个缺口来自哪些词包。
- after-oss-upload-sql-template.sql：上传 OSS 后的 SQL 回填模板。

## 下载结果

- 请求数：{len(manifest_rows)}
- 成功：{len(ok)}
- 失败：{len(failed)}

## 失败明细

{failed_text}

## 后续步骤

1. 人工试听 downloaded/uk 和 downloaded/us。
2. 选定要上传的 MP3。
3. 上传到 OSS 的 word/gate_b_missing_audio/ 目录。
4. 抽查 OSS URL 返回 audio/mpeg。
5. 用 after-oss-upload-sql-template.sql 回填 study_words 的 EN_url / US_url。
""",
        encoding="utf-8",
    )

    print(f"unique_words={len(words)} requests={len(manifest_rows)} ok={len(ok)} failed={len(failed)} out={OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
