# WWCC v1.2.6 全量音频 Pack 开发执行方案

## 0. 执行目标

基于已验证稳定的 v1.2.5，开发 v1.2.6 全量音频 Pack 版本。

核心目标：

1. 不再向平板复制 3 万多个 MP3 散文件。
2. 将全量本地音频打成一个或少数几个 Pack 文件。
3. App 点读时优先从 Pack 抽取当前音频到 app cache 播放。
4. 保留 v1.2.5 已验证稳定的本地优先、OSS 兜底、运行时缓存和播放器生命周期。
5. 保证已有账号、已有单词表、已有后端 `audio_url` 数据不需要迁移即可继续使用。

推荐版本命名：

```text
v1.2.5 = 当前稳定基线
v1.2.6 = 全量音频 Pack 本地化版本
```

## 1. v1.2.5 稳定基线，禁止破坏

必须以此文档为基线：

```text
D:\庄老师AI个人系统\01-内容生产\Obsidian Vault\03-Projects项目\庄子忘我词藏\开发\WWCC-v1.2.5-完整更新日志-白屏与单词无声修复-2026-06-16.md
```

v1.2.5 已验证通过：

```text
启动/拉起白屏问题已解决
单词点击无声问题已解决
本地音频优先逻辑正常
本地缺失才走 OSS 云端兜底
同一 App 运行期内 OSS URL 临时文件可复用
覆盖安装通过
杀进程/重启平板后点读通过
```

本次 v1.2.6 禁止做：

```text
不重写播放器生命周期
不打开 preload
不改登录逻辑
不改数据库
不移除 OSS 兜底
不删除旧 /sdcard/word 散文件
不改白屏修复相关逻辑
不破坏 metadataRuntimeCache / localMissRuntimeCache / cloudTempRuntimeCache
```

本次只允许在“本地音频来源解析层”增加 Pack 优先级。

## 2. 当前音频链路与目标链路

### 2.1 v1.2.5 当前链路

```text
点击单词
-> /StudyWords/audio 获取 OSS URL
-> 映射本地 /sdcard/word 路径
-> 本地存在则播放本地
-> 本地缺失则 OSS 兜底
-> OSS 下载成功后播放
-> 同一运行期内复用 metadata/localMiss/cloudTemp 缓存
```

### 2.2 v1.2.6 目标链路

```text
点击单词
-> /StudyWords/audio 获取 OSS URL
-> Pack 优先查找并抽取到 app cache
-> Pack 成功则播放 cache 文件
-> Pack 缺失/损坏/不可用则走旧 /sdcard/word 散文件
-> 旧散文件缺失则 OSS 兜底
-> 继续复用 v1.2.5 的运行时缓存
```

实际优先级：

```text
1. pack cache 命中
2. pack 抽取成功
3. 旧 /sdcard/word 散文件
4. OSS cloud fallback
5. explicit unavailable / logged failure
```

## 3. 全量 Pack 资源设计

### 3.1 输入资源

```text
D:\andriod-build\WWCC-dev-local-audio\newword\mp3_resource_clean_by_initial\word
```

该目录当前约 3 万多个 MP3。不要改变原目录内容。

### 3.2 输出产物

建议输出到：

```text
D:\andriod-build\WWCC-dev-local-audio\newword\audio-pack-v1\
```

核心产物：

```text
word-audio-v1.pack
audio-index-v1.tsv
audio-ready-v1.json
```

可选调试产物：

```text
audio-pack-build-report.json
audio-pack-build-report.csv
audio-pack-duplicates.csv
audio-pack-errors.csv
```

### 3.3 Pack 格式

MVP 使用简单顺序拼接格式：

```text
word-audio-v1.pack = mp3 file 1 bytes + mp3 file 2 bytes + ... + mp3 file N bytes
```

不压缩，不加密，不 zip。

原因：

```text
复制时是一个大文件，解决小文件复制慢
读取时可按 offset + length 直接抽取
不需要解压生成 3 万散文件
实现简单，风险低
```

### 3.4 Index 格式

推荐 `audio-index-v1.tsv`，一行一个音频：

```text
contentId<TAB>offset<TAB>length<TAB>sha1<TAB>relativePath<TAB>legacyLocalPath<TAB>normalizedUrl
```

字段说明：

```text
contentId       = sha1(normalizedUrl)
offset          = 该 mp3 在 pack 中的起始字节
length          = mp3 字节长度
sha1            = mp3 文件内容 sha1
relativePath    = 相对 word 根目录路径，统一 / 分隔、小写
legacyLocalPath = 旧 /sdcard/word/... 路径
normalizedUrl   = 规范化后的 OSS URL 路径
```

示例：

```text
8f3...  123456  4316  2a9...  oss_upload_part1_10000/a/apple__xxxx.mp3  /sdcard/word/oss_upload_part1_10000/a/apple__xxxx.mp3  https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part1_10000/apple__xxxx.mp3
```

注意：

```text
offset/length 必须使用 byte，不是字符长度
relativePath 必须统一小写、统一 / 分隔
contentId 的生成规则必须和 Android 原生桥完全一致
```

### 3.5 Ready 文件

`audio-ready-v1.json` 必须最后生成。它是 Pack 可用的唯一标记。

建议内容：

```json
{
  "version": "audio-pack-v1",
  "packFile": "word-audio-v1.pack",
  "indexFile": "audio-index-v1.tsv",
  "entryCount": 31839,
  "packBytes": 0,
  "packSha256": "",
  "indexSha256": "",
  "createdAt": "2026-06-16",
  "status": "ready"
}
```

规则：

```text
先写 pack
再写 index
校验 pack/index
最后写 ready
App 只认 ready 存在且校验通过的 Pack
半拷贝、半生成、校验失败时不得使用 Pack
```

## 4. Pack 构建工具开发

新增工具建议：

```text
tools\build-audio-pack-v126.js
tools\audio-pack-v126.test.js
```

构建工具职责：

1. 遍历 `newword\mp3_resource_clean_by_initial\word` 下所有 `.mp3`。
2. 生成每个文件的：
   - relativePath
   - legacyLocalPath
   - normalizedUrl
   - contentId
   - offset
   - length
   - sha1
3. 顺序写入 `word-audio-v1.pack`。
4. 写入 `audio-index-v1.tsv`。
5. 校验 entryCount、packBytes、sha256。
6. 最后写入 `audio-ready-v1.json`。

必须支持重复运行：

```text
如果输出目录已存在，先写到 staging 目录
构建成功后再切换或覆盖
构建失败不得留下伪 ready 文件
```

禁止：

```text
禁止删除原始 mp3
禁止修改 newword 原资源目录
禁止生成 3 万个新散文件
```

## 5. normalizedUrl 与 contentId 规则

这是全项目最容易出 bug 的地方，必须统一。

### 5.1 normalizedUrl

规则：

```text
trim
去 query/hash
路径 decodeURIComponent 一次
统一 / 分隔
host 统一为 https://mrzai.oss-cn-shenzhen.aliyuncs.com
路径保留 OSS 真实路径语义
```

支持来源：

```text
word/oss_upload_part1_10000/xxx.mp3
word/oss_upload_part2_875/xxx.mp3
word/gate_b_missing_audio/us/xxx.mp3
word/gate_b_missing_audio/uk/xxx.mp3
words-us/oss_upload_us_part1_10000/xxx.mp3
words-us/oss_upload_us_part2_219/xxx.mp3
word-us/oss_upload_us_part1_10000/xxx.mp3
word-us/oss_upload_us_part2_219/xxx.mp3
lytc*.mp3
```

### 5.2 lytc 资源特殊处理

当前本地存在：

```text
/sdcard/word/lytc/<two-char>/<filename>.mp3
```

但云端 URL/元数据可能只返回：

```text
.../lytcxxxxxxxx.mp3
```

Pack 构建和原生桥必须使用与 v1.2.5 `gateCAudioResolveLocalPath` 等价的规则：

```text
lytc([a-z0-9]{2})...mp3 -> /sdcard/word/lytc/<two-char>/<filename>.mp3
```

否则会出现 Pack 有文件但查不到。

### 5.3 contentId

```text
contentId = sha1(normalizedUrl)
```

建议：

```text
JS 不直接计算 contentId
JS 把 original audioUrl 传给 Android
Android 原生桥内部 normalize + sha1
这样避免 JS 和 Java 两边算法漂移
```

## 6. Android 原生桥开发

主要文件：

```text
simpleDemo\src\main\java\com\c8codex\forgetMe\MyPandoraEntryActivity.java
```

可以新增 helper：

```text
simpleDemo\src\main\java\com\c8codex\forgetMe\audio\AudioPackManager.java
simpleDemo\src\main\java\com\c8codex\forgetMe\audio\AudioPackEntry.java
```

### 6.1 Pack 存放路径

优先使用 app 私有外部目录：

```text
/storage/emulated/0/Android/data/<package>/files/wwcc-audio/
```

文件：

```text
word-audio-v1.pack
audio-index-v1.tsv
audio-ready-v1.json
.nomedia
```

原因：

```text
避免公共 /sdcard 媒体扫描
降低 Android 权限风险
不污染用户文件区
卸载 App 时可被系统清理
```

### 6.2 JS 可调用方法

在 Activity 暴露：

```java
public synchronized String getAudioPackStatus()
public synchronized String extractAudioEntryByUrl(String audioUrl)
public synchronized String clearAudioPackCache(long maxBytes)
```

返回必须是 JSON 字符串，不能抛异常到 JS。

`getAudioPackStatus()` 返回：

```json
{
  "status": "ready|missing|verifying|corrupt|version_mismatch|unavailable",
  "version": "audio-pack-v1",
  "entryCount": 31839,
  "error": ""
}
```

`extractAudioEntryByUrl(audioUrl)` 返回：

```json
{
  "status": "ok|missing|corrupt|io_error|not_ready|invalid_url|low_storage",
  "source": "pack_cache|pack_extract",
  "cachePath": "/storage/emulated/0/Android/data/.../cache/wwcc-audio-pack/v1/<contentId>.mp3",
  "contentId": "",
  "bytes": 0,
  "error": ""
}
```

### 6.3 抽取规则

1. 检查 Pack status 是否 ready。
2. normalize `audioUrl`。
3. 计算 `contentId`。
4. 查 index HashMap。
5. 如果 cache 已存在且 sha1/length 有效，直接返回 `pack_cache`。
6. 如果 cache 不存在：
   - 从 pack offset 读取 length 字节
   - 写入 `<contentId>.tmp`
   - 校验 length 和 sha1
   - rename 为 `<contentId>.mp3`
   - 返回 `pack_extract`
7. 任意失败返回 JSON 错误，不抛异常。

### 6.4 并发锁

必须防止快速连点导致同一个文件同时抽取。

要求：

```text
同一个 contentId 同时只允许一个抽取
其他请求等待或直接复用抽取成功结果
不同 contentId 可以串行处理，MVP 不要求高并发
```

### 6.5 Cache 策略

路径：

```text
getExternalCacheDir()/wwcc-audio-pack/v1/
```

上限：

```text
128 MB
```

清理规则：

```text
按 lastModified 做 LRU
清理时跳过当前正在播放/正在抽取的 tmp 和 mp3
低空间时返回 low_storage，然后 JS 走旧 /sdcard/word 或 OSS
```

## 7. JS 音频链路接入

核心文件：

```text
tools\local-audio-v125-segment.jsfrag
simpleDemo\src\main\assets\apps\__UNI__AE20757\www\app-service.js
tools\apply-local-audio-v125.js
tools\local-audio-v125.test.js
```

建议不要新建完全独立的播放链，而是在现有 v1.2.5 链路中增加 Pack 尝试。

### 7.1 新增 JS helper

建议新增逻辑：

```text
gateCAudioTryPack(e, playSeq)
gateCAudioParsePackResult(raw)
gateCAudioPackStatusCache
```

### 7.2 接入点

当前 v1.2.5 是：

```text
metadata resolved
-> local resolve
-> permission
-> try local
-> cloud fallback
```

v1.2.6 改为：

```text
metadata resolved
-> try pack
-> pack fail then local resolve
-> permission
-> try legacy local
-> cloud fallback
```

注意：

```text
Pack 存在于 app 私有目录，不需要 READ_MEDIA_AUDIO
旧 /sdcard/word 仍需要保留原权限逻辑
Pack 失败不得写入 localMissRuntimeCache
旧 /sdcard/word 缺失才写 localMissRuntimeCache
OSS 临时缓存逻辑保持 v1.2.5 不变
```

### 7.3 日志新增

保留 v1.2.5 原日志：

```text
metadata_cache_hit
local_miss_cache_hit
cloud_temp_cache_hit
cloud_temp_cache_miss
cloud_download_start
play_start
play_confirmed
play_error
```

新增：

```text
pack_status
pack_lookup
pack_cache_hit
pack_extract_start
pack_extract_hit
pack_miss
pack_corrupt
pack_error
```

播放时 source：

```text
source:"pack_cache"
source:"pack_extract"
source:"local"
source:"oss"
source:"oss_cache"
```

## 8. 兼容与回滚

### 8.1 兼容旧资源

第一版 v1.2.6 必须保留旧 `/sdcard/word`。

Pack 失败时：

```text
pack missing/corrupt/not_ready
-> legacy /sdcard/word
-> OSS
```

### 8.2 回滚

如果 v1.2.6 出问题：

```text
直接回装 v1.2.5 APK
旧 /sdcard/word 仍可使用
后端账号和数据库没有迁移，不需要回滚数据
```

### 8.3 禁止自动删除

本版本禁止自动删除：

```text
/sdcard/word
newword 原资源
旧缓存目录
```

清理旧散文件必须作为后续单独任务。

## 9. Bug 风险清单

### 9.1 高风险

1. **URL 规范化不一致**
   - 表现：Pack 明明有音频，但查不到，走 OSS。
   - 防护：构建工具、Android 桥、JS 测试共用同一批 URL 样例。

2. **Pack 半拷贝被误认为 ready**
   - 表现：抽取越界、播放失败、崩溃。
   - 防护：只认 ready 文件；ready 最后写；校验 sha256。

3. **offset/length 错位**
   - 表现：抽出坏 mp3，播放失败。
   - 防护：构建时 sha1；抽取后校验 length + sha1。

4. **快速连点并发抽取冲突**
   - 表现：tmp 文件损坏、播放旧文件。
   - 防护：contentId 锁；写 tmp 后 rename；继续使用 playSeq。

5. **破坏 v1.2.5 播放链**
   - 表现：白屏、无声、OSS 缓存失效。
   - 防护：只插入 pack 尝试，不重写生命周期，不移除原 fallback。

### 9.2 中风险

1. **cache 爆空间**
   - 防护：128MB LRU；低空间返回 low_storage。

2. **Pack 文件过大导致首次读取慢**
   - 防护：index 常驻 HashMap；RandomAccessFile seek + read。

3. **Android 私有目录路径在不同系统差异**
   - 防护：使用 `getExternalFilesDir()` / `getExternalCacheDir()`，不要硬编码完整绝对路径。

4. **旧散文件掩盖 Pack bug**
   - 防护：真机测试必须跑 pack-only、legacy-only、pack+legacy 三种模式。

5. **Pack 更新时覆盖正在使用版本**
   - 防护：版本目录不可变；v2 ready 后再切换；不覆盖 v1。

## 10. 测试计划

### 10.1 电脑端构建测试

必须验证：

```text
entryCount == 本地 mp3 总数
packBytes == 所有 mp3 length 之和
index 每行 offset + length 不越界
随机抽取 100 个文件 sha1 一致
全量 contentId 无重复；如有重复，输出 duplicates 报告
ready 文件只在成功后出现
```

### 10.2 Node 单元测试

新增并运行：

```text
node tools\audio-pack-v126.test.js
node tools\local-audio-v125.test.js
```

原测试必须继续通过。

### 10.3 语法检查

```text
node --check simpleDemo\src\main\assets\apps\__UNI__AE20757\www\app-service.js
```

### 10.4 APK 构建

```text
.\gradlew.bat :simpleDemo:assembleDebug
```

或使用当前 Android Studio 打包流程。

### 10.5 真机测试

必须跑：

1. **pack-only**
   - 平板只放 pack/index/ready，不放 `/sdcard/word`。
   - 飞行模式点读。
   - 预期：Pack 命中，正常播放。

2. **pack+legacy**
   - 平板同时有 pack 和旧 `/sdcard/word`。
   - 预期：优先 pack，pack miss 才 local。

3. **legacy-only**
   - 移除或改名 pack，只保留旧 `/sdcard/word`。
   - 预期：行为退回 v1.2.5。

4. **pack missing/corrupt**
   - 缺 ready
   - ready sha 不匹配
   - index 缺行
   - pack 截断
   - 预期：不崩溃、不白屏、不影响登录，走旧本地或 OSS。

5. **重启测试**
   - 杀进程
   - 重启平板
   - 重新登录
   - 点读
   - 预期：无白屏、无无声。

6. **快速点击**
   - 同词连续点
   - 多词快速切换
   - 预期：无 stale 覆盖，无 play_error。

## 11. 验收标准

必须全部满足：

```text
全量资源部署不再复制 3 万多个 MP3 散文件
核心部署文件数 <= 3：pack/index/ready
pack-only + 飞行模式下，Pack 内存在的词可播放
pack 损坏/缺失时，软件不崩、不白屏、不影响登录
旧 /sdcard/word 仍可兜底
OSS 兜底仍可用
v1.2.5 的运行时缓存日志仍存在
node tools\local-audio-v125.test.js 通过
node tools\audio-pack-v126.test.js 通过
node --check app-service.js 通过
真机覆盖安装通过
杀进程/重启后点读通过
```

## 12. Executor 执行顺序

严格按顺序执行：

1. 备份 v1.2.5 当前关键文件。
2. 新建或确认开发分支，例如：

```text
codex/v126-audio-pack-full
```

3. 开发 `tools\build-audio-pack-v126.js`。
4. 开发 `tools\audio-pack-v126.test.js`。
5. 生成全量 Pack 产物。
6. 开发 Android `AudioPackManager` 与 Activity bridge。
7. 修改 `tools\local-audio-v125-segment.jsfrag`，只插入 Pack 优先逻辑。
8. 更新 `tools\local-audio-v125.test.js`，覆盖 Pack 成功、Pack miss、Pack corrupt、fallback 顺序。
9. 运行 Node 测试和语法检查。
10. 应用 fragment 到 `app-service.js`。
11. 构建 APK。
12. 真机部署 pack/index/ready。
13. 真机按 pack-only、pack+legacy、legacy-only、corrupt-pack、重启、快速点击矩阵测试。
14. 输出 v1.2.6 验证报告。

## 13. 完成后交付物

Executor 最终应交付：

```text
word-audio-v1.pack
audio-index-v1.tsv
audio-ready-v1.json
tools\build-audio-pack-v126.js
tools\audio-pack-v126.test.js
Android AudioPackManager 相关代码
更新后的 local-audio-v125-segment.jsfrag
更新后的 local-audio-v125.test.js
更新后的 app-service.js
v1.2.6 APK
真机测试日志
v1.2.6 验证报告
```

## 14. 最重要的执行提醒

这不是重新设计音频播放器。

这是在 v1.2.5 稳定音频链路前面加一个新的本地资源来源：

```text
Pack 优先，本地散文件兜底，OSS 最后兜底。
```

只要 Pack 层失败，必须能自然退回 v1.2.5 行为。
