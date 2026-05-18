# 忘我词藏 Gate B 词包-音频 Manifest 工作报告与下一步计划

生成日期：2026-05-19
工作目录：`D:\andriod-build\WWCC-dev`
目标应用：忘我词藏 Android 平板点读训练

## 1. Gate B 的目标

Gate B 的核心目标是把后台词包中的单词，逐册对齐到可下载、可缓存、可本地播放的 OSS 音频 URL，形成可复核、可上传、可回填、可用于后续本地缓存方案的 manifest。

本阶段不改产品代码，不打包 APK，不直接写数据库。所有动作都围绕“词包复核、音频 URL 对齐、缺口识别、补齐准备”展开。

## 2. 背景约束

业务场景：

- Android 平板常见配置为 4G+64G。
- 线下 1 对 1 伴学。
- 核心训练单位是 5 词一组高频点读。
- 老师实际可一次选择 5/10/15/20/25/30/35/40/45 个单词。
- 同一个词会被连续点击，多个词之间也会快速切换。
- 点读点击不能被普通防抖/节流拦截。
- 课堂不能因为网络、缓存、播放器问题卡住。

已知稳定性依据：

- v1.2.1 稳定点：`downloadFile -> tempFilePath/localPath -> 本地播放`。
- v1.2.2 问题点：远程 `audioUrl` 缓存复用播放，出现过同词第二次无声。
- OSS 状态码曾查到为 200，说明 OSS 本身不是主因。

因此 Gate B 的产物服务于后续路线：当前词包或当前训练批次预下载到本地，再用本地路径播放。

## 3. 已执行的工作流程

### 3.1 建立 Gate B 产物结构

统一在以下目录沉淀证据与产物：

`D:\andriod-build\WWCC-dev\.omx\gate-b`

核心产物类型：

- `words-confirm.csv`：单册词表复核用。
- `audio-manifest.csv`：单词到 OSS URL 的音频 manifest。
- `AUDIO_MANIFEST_CHECK.md`：单册音频匹配校验报告。
- `GATE_B_PACKAGE_REVIEW.md`：单册 Gate B 复核说明。
- `missing-audio-to-supplement.csv`：仅在存在缺音频时生成。

### 3.2 建立批量生成脚本

脚本路径：

`D:\andriod-build\WWCC-dev\.omx\gate-b\build_package_manifest.py`

脚本能力：

- 读取 Excel 词包。
- 支持三列表结构：`学习包名称 / 单词 / 中文`。
- 支持两列表结构：`英语单词 / 汉语意思`。
- 支持词包名称自动沿用上一行，避免后续行包名为空。
- 统一 `word_key` 归一化。
- 修正弯引号到直引号，例如 `o’clock -> o'clock`。
- 按 `actual_oss_url_mapping_parts.csv` 精确匹配 OSS URL。
- 生成单册 CSV 和 Markdown 复核文件。

### 3.3 使用 OSS 映射源

使用的音频映射来源：

`D:\andriod-build\audio-align\final_mp3_package\actual_oss_url_mapping_parts.csv`

该文件来自之前 10,875 个音频上传 OSS 后的实际 URL 映射。

字段包括：

- `word`
- `normalized_word`
- `audio_url_http`
- `audio_url_https`
- `actual_oss_key`
- `bytes`
- `final_source`
- `packages`
- `files`

匹配策略：

- 用词包的 `word_key` 对齐映射表的 `normalized_word`。
- 精确小写匹配。
- 不冒用相似词、短语词或拼写相近音频。
- 缺音频保持为空，等待后续上传和回填。

### 3.4 单册验证与真实下载测试

已对 `海南外研社四年级上册词汇` 做过真实下载验证：

- 86 个 OSS URL 全部下载成功。
- 本地缓存目录：
  `D:\andriod-build\WWCC-dev\.omx\gate-b\audio-cache\003-hainan-waiyanshe-海南外研社四年级上册词汇`

已对 45 个音频做预下载测速：

- 测试对象：四年级上册前 45 个有效 URL。
- 顺序下载成功：45/45。
- 总耗时：4.012 秒。
- 平均单个：86.8 ms。
- 总大小：152,579 bytes。

结论：当前电脑网络下，45 个小 MP3 顺序下载约 4 秒。平板 4G 真机上线口径建议预留 5-15 秒，并在进入训练前完成预下载。

## 4. 已完成范围

### 4.1 海南外研社版

总览文件：

`D:\andriod-build\WWCC-dev\.omx\gate-b\HAINAN_WAIYANSHE_AUDIO_MANIFEST_SUMMARY.md`

结果：

- 词包数量：28
- 总词条数：5,727
- 已匹配音频：5,722
- 缺失音频：5

### 4.2 人教版

总览文件：

`D:\andriod-build\WWCC-dev\.omx\gate-b\RENJIAO_AUDIO_MANIFEST_SUMMARY.md`

结果：

- 词包数量：12
- 总词条数：4,376
- 已匹配音频：4,375
- 缺失音频：1

### 4.3 根目录剩余有效词包

总览文件：

`D:\andriod-build\WWCC-dev\.omx\gate-b\REMAINING_AUDIO_MANIFEST_SUMMARY.md`

已排除：

- `词包\智能测评单词库` 下的重复/测评词包。
- `初中英语词汇大全成品（无短语2069词).xlsx`，因为后台没有对应词包。
- `小学英语单词全册成品（无短语615词）.xlsx`，因为后台没有对应词包。

结果：

- 词包数量：9
- 总词条数：16,630
- 已匹配音频：16,622
- 缺失音频：8

## 5. 全局总览

全局总览文件：

`D:\andriod-build\WWCC-dev\.omx\gate-b\ALL_PACKAGE_AUDIO_MANIFEST_SUMMARY.md`

全局 CSV：

- `D:\andriod-build\WWCC-dev\.omx\gate-b\ALL_PACKAGE_AUDIO_MANIFEST_SUMMARY.csv`
- `D:\andriod-build\WWCC-dev\.omx\gate-b\ALL_PACKAGE_MISSING_AUDIO.csv`

最终有效范围：

- 有效词包数量：49
- 总词条数：26,733
- 已匹配音频：26,719
- 缺失音频：14

分组汇总：

| 分组 | 词包数 | 词条数 | 已匹配 | 缺失 |
| --- | ---: | ---: | ---: | ---: |
| 海南外研社 | 28 | 5,727 | 5,722 | 5 |
| 人教版 | 12 | 4,376 | 4,375 | 1 |
| 剩余有效词包 | 9 | 16,630 | 16,622 | 8 |

## 6. 全局缺音频清单

原始缺口出现 14 次，但去重后只有 4 个单词：

- `I`
- `a`
- `word`
- `café`

出现位置：

| 分组 | 文件 | 序号 | 单词 | 中文 |
| --- | --- | ---: | --- | --- |
| 海南外研社 | 海南外研社三年级上册词汇校正版.xlsx | 125 | I | 我 |
| 海南外研社 | 海南外研社三年级上册词汇校正版.xlsx | 134 | a | 一 |
| 海南外研社 | 海南外研社三年级下册词汇.xlsx | 31 | word | 字 |
| 海南外研社 | 海南外研社五年级下册词汇.xlsx | 94 | word | 词 |
| 海南外研社 | 海南外研社八年级上册词汇.xlsx | 4 | word | 单词 |
| 人教版 | 海南人人教版24七年级上册.xlsx | 229 | I | 我 |
| 剩余有效词包 | 七年级上册小升初预备单词.xlsx | 53 | I | 我 |
| 剩余有效词包 | 七年级上册小升初预备单词.xlsx | 66 | a | 一个 |
| 剩余有效词包 | 雅思词汇高级4000词包.xlsx | 888 | I | 我（主格） |
| 剩余有效词包 | 雅思词汇高级4000词包.xlsx | 3351 | word | 词语 |
| 剩余有效词包 | 高中全阶段3777词包.xlsx | 218 | café | 咖啡馆 |
| 剩余有效词包 | 高中全阶段3777词包.xlsx | 942 | word | 单词 |
| 剩余有效词包 | 高中全阶段3777词包.xlsx | 951 | I | 我 |
| 剩余有效词包 | 高中全阶段3777词包.xlsx | 1031 | word | 单词 |

## 7. 缺口音频补齐工作

已新建缺口音频目录：

`D:\andriod-build\WWCC-dev\.omx\gate-b\missing-audio-supplement`

脚本：

`D:\andriod-build\WWCC-dev\.omx\gate-b\missing-audio-supplement\download_youdao_gap_audio.py`

工作方式：

- 从 `ALL_PACKAGE_MISSING_AUDIO.csv` 读取全局缺口。
- 按单词去重。
- 调用有道词典音频接口下载候选 MP3。
- 同时下载英音和美音：
  - `type=1`：英音候选。
  - `type=2`：美音候选。
- 标准化文件名，便于上传 OSS。
- 生成上传清单和 SQL 回填模板。

下载结果：

- 去重单词：4
- 请求数：8
- 成功：8
- 失败：0

下载文件：

| 单词 | 标准文件名 |
| --- | --- |
| a | `a__youdao_uk.mp3`, `a__youdao_us.mp3` |
| café | `cafe__youdao_uk.mp3`, `cafe__youdao_us.mp3` |
| I | `i__youdao_uk.mp3`, `i__youdao_us.mp3` |
| word | `word__youdao_uk.mp3`, `word__youdao_us.mp3` |

关键文件：

- `missing-audio-youdao-manifest.csv`
- `missing-audio-usage.csv`
- `oss-upload-checklist.csv`
- `after-oss-upload-sql-template.sql`
- `README.md`

建议 OSS 上传目录：

`word/gate_b_missing_audio/`

示例 URL：

`http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/i__youdao_us.mp3`

## 8. 重要判断与注意事项

### 8.1 不冒用相近音频

例如：

- `a` 不冒用 `a/an`。
- `I` 不冒用 `I am`。
- `word` 不冒用其他短语。
- `café` 使用标准文件名 `cafe`，但保留原词显示为 `café`。

### 8.2 有道补齐是候选音频，不是最终数据库状态

本阶段只完成候选音频下载，不自动上传 OSS，不自动执行 SQL。

最终上线前需要：

1. 人工试听。
2. 上传 OSS。
3. 抽查 URL。
4. 执行 SQL 回填。
5. 再重新跑 manifest，确认缺口归零。

### 8.3 课堂播放仍应坚持本地路径策略

Gate B 产出的 URL 不是为了课堂点击时远程播放，而是为了训练前或复习前预下载到本地，再使用本地路径播放。

## 9. 下一步工作计划

### Step 1：人工试听缺口音频

目录：

`D:\andriod-build\WWCC-dev\.omx\gate-b\missing-audio-supplement\downloaded`

试听对象：

- `downloaded\uk\a__youdao_uk.mp3`
- `downloaded\us\a__youdao_us.mp3`
- `downloaded\uk\cafe__youdao_uk.mp3`
- `downloaded\us\cafe__youdao_us.mp3`
- `downloaded\uk\i__youdao_uk.mp3`
- `downloaded\us\i__youdao_us.mp3`
- `downloaded\uk\word__youdao_uk.mp3`
- `downloaded\us\word__youdao_us.mp3`

判断标准：

- 是否发音正确。
- 是否为单词本身，不是解释句或网页音。
- 音量是否可接受。
- 是否有明显噪声或空白。

### Step 2：上传 OSS

建议按 `oss-upload-checklist.csv` 上传。

推荐 OSS 目录：

`word/gate_b_missing_audio/`

上传后抽查每个 URL：

- 返回 HTTP 200。
- Content-Type 为 `audio/mpeg` 或可播放 MP3。
- 文件大小不为 0。

### Step 3：执行 SQL 回填

模板：

`D:\andriod-build\WWCC-dev\.omx\gate-b\missing-audio-supplement\after-oss-upload-sql-template.sql`

建议：

- 先备份 `study_words` 中这 4 个词的相关行。
- 先小范围查 `I / a / word / café` 命中行数。
- 再执行 UPDATE。
- 执行后通过 DMC 查询确认 `EN_url / US_url` 已写入完整 HTTP URL。

### Step 4：重新生成全局 manifest

上传和 SQL 回填后，重新跑 Gate B manifest 对齐流程。

目标：

- 全局缺音频从 14 次降到 0。
- 去重缺口从 4 个降到 0。
- 所有有效词包都可以做到预下载闭环。

### Step 5：进入 executor 实现本地缓存功能

当 Gate B 缺口归零后，建议进入 executor 实现：

1. 当前训练批次预下载，最大 45 词。
2. 下载使用 `downloadFile -> tempFilePath/localPath`。
3. 点读播放只使用本地路径。
4. 已缓存词复用本地文件。
5. 音频请求不进入全局 800ms 高频拦截。
6. 音频失败不触发清 token 或重新登录。
7. 普通清缓存只清理旧的非当前、非今日、非复习必需音频。
8. 词汇学习记录/28 天打卡也走本地优先和当天预下载。

### Step 6：真机验证

建议真机测试：

- 4G 网络下预下载 5/10/15/30/45 词耗时。
- 断网后已缓存词仍可点读。
- 同词连续点击 10 次不无声。
- 5 个词快速切换点读不卡住。
- 20-60 分钟连续运行无明显卡顿。
- 清缓存后进入词汇学习记录，当天复习词能重新预下载。

## 10. 当前结论

Gate B 的词包-音频对齐工作已经基本完成。

当前状态：

- 有效词包 49 个。
- 总词条 26,733。
- 已匹配 26,719。
- 原始缺口 14 次。
- 去重缺口 4 个。
- 4 个缺口词的有道候选音频已全部下载成功。

下一步的关键不是继续找词包，而是完成缺口音频的试听、OSS 上传、SQL 回填，然后重新跑 manifest 验证缺口归零。完成后就可以进入本地缓存和本地播放的代码实现阶段。
