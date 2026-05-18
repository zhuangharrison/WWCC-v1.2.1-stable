# Gate B 词包复核说明：海南外研社三年级上册词汇校正版

- 源文件：`D:\andriod-build\WWCC-dev\词包\海南外研社三年级上册词汇校正版.xlsx`
- Sheet：`模板`
- 单词数：`224`
- 源文件 SHA256：`21f8d1a9534d25950d38a85d309d51480225d0d8e8e4d73e5613b88a926a1cd1`

## 自动标记统计

- `very_short`：19 个，表示很短的词，例如 `in`、`it`、`I`、`a`。
- `basic_function_word_review`：9 个，表示基础功能词，例如 `for`、`in`、`be`、`to`、`and`。

这些标记不代表必须删除，只是提醒人工复核：这类词可能是教材必学词，也可能对某些学生没有必要。

## 前 30 个单词预览

| 序号 | 单词 | 中文 | 自动标记 |
| ---: | --- | --- | --- |
| 1 | pen | 钢笔 |  |
| 2 | pencil | 铅笔 |  |
| 3 | bag | 包 |  |
| 4 | for | 为了 | basic_function_word_review |
| 5 | ruler | 尺子 |  |
| 6 | eraser | 橡皮 |  |
| 7 | this | 这 |  |
| 8 | in | 在……里 | very_short;basic_function_word_review |
| 9 | schoolbag | 书包 |  |
| 10 | it | 它 | very_short |
| 11 | not | 不 |  |
| 12 | that | 那 |  |
| 13 | yes | 是 |  |
| 14 | guess | 猜 |  |
| 15 | find | 找到 |  |
| 16 | bye | 再见 |  |
| 17 | kid | 小孩 |  |
| 18 | there | 在那里 |  |
| 19 | please | 请 |  |
| 20 | back | 回到原处 |  |
| 21 | look | 看 |  |
| 22 | colourful | 色彩丰富的 |  |
| 23 | world | 世界 |  |
| 24 | hooray | 好哇 |  |
| 25 | umbrella | 伞 |  |
| 26 | clothes | 衣服 |  |
| 27 | red | 红色 |  |
| 28 | pink | 粉红色 |  |
| 29 | green | 绿色 |  |
| 30 | yellow | 黄色 |  |

## 输出文件

- `words-confirm.csv`：单词人工确认表，用来标记保留、删除、待确认和备注。
- `audio-manifest-pending.csv`：音频清单草稿，等待 `study_words` 的 OSS URL 导出后补齐。

## 人工复核方法

打开 `words-confirm.csv`，重点看 `review_flags` 列：

- 如果单词需要保留，`review_status` 保持 `keep_pending_review` 或改成 `keep`。
- 如果单词不需要进入词包，把 `review_status` 改成 `remove`。
- 如果不确定，把 `review_status` 改成 `confirm_later`，并在 `teacher_notes` 写原因。

## 下一步

1. 先完成 `words-confirm.csv` 的人工复核。
2. 再提供或导出 `study_words` 音频库数据。
3. 根据 `word_key` 对齐 `EN_url` / `US_url`。
4. 生成正式 `audio-manifest.csv`。
