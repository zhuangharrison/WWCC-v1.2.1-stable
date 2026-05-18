# Gate B 缺口单词有道音频补齐目录

## 方法判断

这个方法可行：缺口单词数量很小，适合用有道词典音频兜底下载，然后由你统一上传 OSS，再执行 SQL 回填。

注意：这里生成的是补齐候选音频，不自动上传 OSS，不自动执行 SQL。

## 去重缺口单词

- a / occurrences: 2
- café / occurrences: 1
- I / occurrences: 5
- word / occurrences: 6

## 输出文件

- downloaded/uk：有道 type=1 下载结果。
- downloaded/us：有道 type=2 下载结果。
- missing-audio-youdao-manifest.csv：下载 manifest、标准文件名、建议 OSS key。
- missing-audio-usage.csv：每个缺口来自哪些词包。
- oss-upload-checklist.csv：建议上传 OSS 的文件清单。
- after-oss-upload-sql-template.sql：上传 OSS 后的 SQL 回填模板。

## 下载结果

- 请求数：8
- 成功：8
- 失败：0

## 失败明细

无

## 建议上传目录

OSS 目录建议使用：`word/gate_b_missing_audio/uk/ 和 word/gate_b_missing_audio/us/`

上传后的 URL 形如：`http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/uk/ 和 word/gate_b_missing_audio/us/i__youdao_us.mp3`

## 后续步骤

1. 人工试听 downloaded/uk 和 downloaded/us。
2. 选定要上传的 MP3，或直接按 oss-upload-checklist.csv 全部上传。
3. 上传到 OSS 的 word/gate_b_missing_audio/uk/ 和 word/gate_b_missing_audio/us/ 目录。
4. 抽查 OSS URL 返回 audio/mpeg。
5. 用 after-oss-upload-sql-template.sql 回填 study_words 的 EN_url / US_url。


## 2026-05-19 路径对齐

根据 OSS 上传截图，实际上传目录分为：

- word/gate_b_missing_audio/uk/`n- word/gate_b_missing_audio/us/`n
因此 SQL 模板与 aligned checklist 已对齐到真实路径。原 oss-upload-checklist.csv 可能被打开占用，已另存为 oss-upload-checklist-aligned.csv。



## OSS URL 验证结果

验证时间：2026-05-19

- 验证数量：8
- 通过：8
- 异常：0

- a / uk：200，audio/mpeg，8168 bytes
- a / us：200，audio/mpeg，7725 bytes
- café / uk：200，audio/mpeg，14061 bytes
- café / us：200，audio/mpeg，30890 bytes
- I / uk：200，audio/mpeg，10258 bytes
- I / us：200，audio/mpeg，10413 bytes
- word / uk：200，audio/mpeg，11565 bytes
- word / us：200，audio/mpeg，10221 bytes

结论：8 个缺口音频均已上传到真实 OSS 路径，公网 URL 返回 200，Content-Type 为 audio/mpeg，可进入 SQL 回填。


## 2026-05-19 数据库回填完成

用户已在 DMC 执行 SQL 回填，并确认完成。

本地 Gate B manifest 已同步更新：

- 更新记录：`post-backfill-local-manifest-updates.csv`
- 全局总览：`..\ALL_PACKAGE_AUDIO_MANIFEST_SUMMARY.md`
- 当前有效词包缺音频：0

本地更新范围说明：

- `I`：7 行 manifest 记录被对齐。
- `a`：3 行 manifest 记录被对齐。
- `word`：12 行 manifest 记录被对齐。
- `café`：1 行 manifest 记录被对齐。

有效交付范围统计：

- 有效词包数量：49
- 总词条数：26,733
- 已匹配音频：26,733
- 缺失音频：0

注意：本地更新行数 23 大于有效范围原缺口 14，是因为之前被排除但已生成过资料的词包目录也同步对齐了缺口音频，便于保留一致证据。
