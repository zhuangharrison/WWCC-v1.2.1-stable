# Gate B: 词包音频枚举证据包

状态：待执行

目标：
- 一个词包一个词包确认：
  1. 词包 ID / 名称是否正确
  2. 词包内单词内容是否正确
  3. 每个单词是否能找到对应 OSS 音频 URL
  4. 产出可被“当前词包预下载 + 本地播放”消费的 manifest
- 同时覆盖学生回家后的 28 天打卡复习：
  1. 当天应打卡词汇列表可枚举
  2. 打卡词汇也能找到 OSS 音频 URL
  3. 进入打卡前可预下载，打卡点读不依赖实时网络

## 当前 App 侧证据

编译包入口：
- `simpleDemo/src/main/assets/apps/__UNI__AE20757/www/app-service.js`

已确认接口：
- 词包列表：`/StudentPackage/type/getList`
- 词包单词列表：`/StudentPackageWord/getList`
- 点读音频：`/StudyWords/audio`
- 28 天学习记录 / 打卡相关：
  - `/record/date/getList`
  - `/RecordWords/getList`
  - 交接文档还提到 `/StudyWordHistory/days/list`

已确认页面流：
- 选择词包时写入：`setStorage({key:"curPacket", data:{studentPackageId:e.id}})`
- 然后跳转：`switchTab({url:"/pages/words/words"})`
- 训练页读取：`getStorageSync("curPacket")` 并使用 `studentPackageId`

数据库音频字段证据来自交接文档：
- `study_words.package_id`
- `study_words.word`
- `study_words.phonetic_alphabet`
- `study_words.chinese`
- `study_words.EN_url`
- `study_words.US_url`
- `study_words.youdao_link`
- `study_words.f_id`

## Gate B 通过标准

每个词包必须产出一份 manifest，至少包含：

| 字段 | 说明 |
| --- | --- |
| `student_package_id` | App 当前选择的学生词包 ID |
| `package_name` | 老师可识别的词包名称 |
| `package_word_count` | 词包单词总数 |
| `word_order` | 词包内顺序 |
| `word` | 单词原文 |
| `word_key` | 规范化 key：`LOWER(TRIM(word))` |
| `chinese` | 中文释义，用于人工核对 |
| `en_url` | 英音 OSS URL 或可规范化 OSS 相对路径 |
| `us_url` | 美音 OSS URL 或可规范化 OSS 相对路径 |
| `selected_audio_url` | 当前 soundType 对应的优先 URL |
| `audio_status` | `ok` / `missing` / `duplicate_word` / `relative_path` / `non_oss` |

通过条件：
- 词包名称经人工确认。
- 单词数量与老师确认数量一致。
- 词包单词内容经人工确认。
- 每个单词至少一个 `EN_url` / `US_url` 可用。
- `selected_audio_url` 对当前播放音型完整。
- 所有相对路径都能明确规范化为 `http://mrzai.oss-cn-shenzhen.aliyuncs.com/...` 或指定 OSS host。
- 不依赖训练点击时再请求 `/StudyWords/audio`。

28 天打卡还必须额外产出“当天应打卡 manifest”，至少包含：

| 字段 | 说明 |
| --- | --- |
| `student_id` | 学生 ID |
| `record_date_id` | 打卡日期记录 ID |
| `review_day_index` | 28 天周期内第几天 |
| `due_date` | 应打卡日期 |
| `word_order` | 当天列表顺序 |
| `word` | 单词原文 |
| `word_key` | 规范化 key |
| `chinese` | 中文释义 |
| `selected_audio_url` | 当前 soundType 对应音频 |
| `audio_status` | 音频状态 |

28 天打卡通过条件：
- 进入当天打卡页前，当天应打卡单词已经完成预下载。
- 打卡中点读只播本地路径。
- 断网时，已准备好的当天打卡仍可完成。
- 不预下载整个 28 天周期；只强预下载“今天要打卡”的词，后台可预热下一次应打卡。

## 课堂训练预下载单位

课堂训练的强预下载单位按老师本次实际选择批次执行，只允许以下数量：

```text
5 / 10 / 15 / 20 / 25 / 30 / 35 / 40 / 45
```

规则：
- 老师选 `5` 个词，就只强预下载 `5` 个词。
- 老师选 `10` 个词，就只强预下载 `10` 个词。
- 以此类推，单次强预下载最大 `45` 个词。
- 大词包只是题库，不是预下载单位。
- 不允许因为词包有几千词而整包预下载。
- 训练中每 `5` 词一组展示和点读，但音频准备以“本次选择批次”为单位完成。
- 如果选择数量不是上述 `5` 的倍数，应在进入训练前阻止并提示修正，不进入音频下载。

## 缓存容量边界

单次强预下载上限和本地缓存总量上限必须分开：

| 边界 | 建议 |
| --- | --- |
| 单次课堂强预下载上限 | `45` 个词 |
| 单日高强度学生容量 | 至少覆盖 `400` 个词 |
| MVP 本地词数硬上限 | `800-1000` 个词 |
| MVP 磁盘硬上限 | `300-500MB` |

说明：
- 单次仍然只按老师本次选择的 `5-45` 个词下载，避免进入训练前等待过久。
- 但本地缓存不能只保留 `200-300` 个词，因为已有学生一天可背到 `400` 个词。
- 清理策略应优先保留：
  1. 当前训练批次
  2. 今天已经训练过的批次
  3. 今天应打卡批次
  4. 下一次打卡预热批次
- 超出硬上限时，优先删除更早日期、非今天、非打卡、非当前批次的缓存。

## 首页普通清缓存规则

当前不做维护人员入口，也不做首页常驻“深度清缓存”。

MVP 只保证首页现有清缓存是“普通清缓存”：
- 不清登录态。
- 不清当前训练批次。
- 不清今天训练过的词。
- 不清今天/明天应打卡词。
- 清理旧日期、非当前、非打卡、最久未使用的音频缓存。
- 清完后自动触发今天应打卡词的音频准备。
- 如果学生随后继续训练新词，再按本次选择的 `5-45` 个词预下载。

暂时不做：
- 设置页维护人员入口。
- 深度清缓存按钮。
- 长按清缓存触发深度清理。
- 删除全部音频后再重建的复杂流程。

## 逐包执行流程

1. 导出词包清单。
   - 来源优先级：后端数据库 > 后端接口 > App 抓包。
   - 目标文件：`.omx/gate-b/package-list.csv`

2. 人工确认当前要处理的词包。
   - 确认 `student_package_id`
   - 确认 `package_name`
   - 确认这个词包就是老师课堂使用的词包

3. 导出该词包单词列表。
   - 目标文件：`.omx/gate-b/packages/{student_package_id}-{safe_package_name}/words-confirm.csv`
   - 老师确认后标记 `confirmed=yes`

4. 按单词关联 OSS 音频库。
   - 优先从 `study_words` 取 `US_url` / `EN_url`
   - 若同一个 word 多行，优先：
     1. `deleted=0`
     2. 当前 `package_id` 匹配
     3. URL 非空
     4. OSS URL 优先于第三方 URL
     5. 更新时间较新

5. 生成 manifest。
   - 目标文件：`.omx/gate-b/packages/{student_package_id}-{safe_package_name}/audio-manifest.csv`

6. 生成 Gate B 结论。
   - 目标文件：`.omx/gate-b/packages/{student_package_id}-{safe_package_name}/GATE_B_RESULT.md`
   - 写明通过/不通过、缺失单词、重复单词、非 OSS URL、相对路径数量。

7. 为 28 天打卡生成当天 manifest。
   - 来源优先级：`/record/date/getList` + `/RecordWords/getList` 或后端等价 SQL。
   - 强预下载单位：当天应打卡词汇。
   - 不把整轮 28 天全部作为强预下载单位。

## 暂不通过条件

- 词包名称无法确认。
- 词包单词内容无法确认。
- 缺少稳定的词包单词枚举来源。
- 多个同名单词无法确定应绑定哪条音频记录。
- 当前播放音型需要的 URL 大量缺失。
- 只能通过训练点击时临时调用 `/StudyWords/audio` 才能补齐。

## 推荐下一步

先从 1 个真实课堂词包做样板：
- 导出词包列表
- 选定 1 个 `student_package_id`
- 生成并人工确认 `words-confirm.csv`
- 生成 `audio-manifest.csv`
- 统计缺失与异常

样板跑通后，再按同样格式逐包推进。

