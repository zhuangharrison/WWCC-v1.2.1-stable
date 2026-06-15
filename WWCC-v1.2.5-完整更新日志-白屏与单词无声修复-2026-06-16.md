# WWCC v1.2.5 完整更新日志：白屏与单词无声修复成功版

记录时间：2026-06-16
版本号：v1.2.5
APK：`D:\andriod-build\WWCC-dev-local-audio\simpleDemo\release\WWCC-v1.2.5.apk`
版本状态：成功基线版本，可用于后续回滚、对照和继续迭代。

## 一、版本结论

v1.2.5 已完成并通过真机验证：

1. 启动/拉起白屏问题已解决。
2. 单词点击后无声问题已解决。
3. 本地音频优先逻辑正常。
4. 本地缺失时才走 OSS 云端兜底。
5. 同一 App 运行期间，同一个 OSS URL 重复点击会复用已确认可播放的临时文件，不再反复下载。
6. 覆盖安装测试通过。
7. 杀进程/重启平板后测试通过，没有再出现单词无声现象。

本版本可作为“白屏与单词无声问题已解决”的稳定备份版本。

## 二、核心背景

上一轮问题集中在两个方向：

1. 启动或系统拉起后可能出现白屏。
2. 单词点击后偶发无声，尤其是在本地 `/sdcard/word/lytc/...` 缺文件时，会反复走云端下载，导致明显延迟。

日志已经证明：部分单词在本地路径缺失时，旧逻辑会每次点击都重新下载 OSS 临时文件，形成类似：

```text
xxx.mp3
xxx(1).mp3
xxx(2).mp3
```

因此，点单词慢的主要原因不是播放器本身，而是“同一个云端音频反复下载”。

## 三、本版本音频链路

v1.2.5 保持原有本地优先策略：

```text
点击单词
-> 查询云端 SQL 音频 URL
-> 映射本地 /sdcard/word 路径
-> 本地存在则播放本地
-> 本地缺失则 OSS 兜底
-> OSS 下载成功后播放
```

本版本没有做跨重启持久缓存，避免引入旧缓存无声、白屏或状态不清的风险。

本版本明确没有做：

```text
不保存到 /sdcard/word
不写长期缓存目录
不改数据库
不打开 preload
不重写播放器生命周期
不影响本地优先逻辑
不碰已验证生效的白屏修复逻辑
```

## 四、本版本新增运行时缓存

本版本在音频链路内新增 3 个运行时 Map，只在同一轮 App 运行期间生效。

### 1. metadataRuntimeCache

缓存：

```text
word + soundType -> OSS URL
```

作用：同一轮运行内，重复点击同一个词时减少 `/StudyWords/audio` 元数据请求。

验证日志中已出现：

```text
metadata_cache_hit
```

### 2. localMissRuntimeCache

缓存：

```text
localPath -> missing
```

作用：某个 `/sdcard/word/...mp3` 已经探测过不存在时，同一轮运行内不再反复 Java 文件探测，直接进入云端兜底。

验证日志中已出现：

```text
local_miss_cache_hit
```

### 3. cloudTempRuntimeCache

缓存：

```text
OSS URL -> uni.downloadFile 得到的 tempFilePath
```

作用：同一个 OSS URL 已经下载过，并且播放器已确认可播放，后续重复点击直接复用临时文件。

复用路径：

```text
cloud_temp_cache_hit
-> play_start source:"oss_cache"
-> play_confirmed source:"oss_cache"
```

这正是本轮延迟优化的核心。

## 五、播放失败处理

本版本对临时文件复用失败做了兜底：

```text
如果 oss_cache 播放失败
-> 删除 cloudTempRuntimeCache 对应条目
-> 允许重新下载 OSS 一次
```

同时，如果新下载的 OSS 文件播放失败，也会清理对应缓存，避免坏临时文件被继续复用。

相关日志字段：

```text
play_error
source
stage
error
playSeq
```

真机验证中未出现有效播放失败。

## 六、日志能力

本版本新增或保留以下关键日志，方便后续定位：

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

关键字段继续保留：

```text
word
original
localPath
source
stage
error
playSeq
```

## 七、真机验证结果

### 1. 第一台平板：缺本地资源词重复点击

日志文件：

```text
D:\andriod-build\WWCC-dev-local-audio\tablet-logs\reinstall-v125-20260616-022156-audio-filtered.log
```

统计摘要：

```text
totalEvents: 1197
uniqueWords: 57
playStarts: 152
localPlayStarts: 125
ossPlayStarts: 8
ossCachePlayStarts: 19
localHits: 125
localMiss: 8
localMissCacheHit: 20
cloudDownloadStart: 10
cloudTempCacheHit: 19
playErrors: 0
staleDiscarded: 2
```

结论：

1. 不是全部走云端，大部分走本地。
2. 本地存在的词走 `/sdcard/word/...` 本地播放。
3. 本地缺失的词第一次走云端下载。
4. 同一个云端 URL 后续点击走 `cloud_temp_cache_hit`。
5. 没有出现 `play_error`。

典型本地播放日志：

```text
local_hit -> play_start source:"local" -> play_confirmed source:"local"
```

示例：

```text
word: cut
localPath: /sdcard/word/lytc/69/lytc69c1ffee384040cc9cff70b9b4d393f0.mp3
source: local
stage: play
error: ""
```

### 2. 第二台平板：v1.2.4 覆盖安装到 v1.2.5

安装包：

```text
D:\andriod-build\WWCC-dev-local-audio\simpleDemo\release\WWCC-v1.2.5.apk
```

覆盖安装后包信息：

```text
versionCode = 125
versionName = 1.2.5
lastUpdateTime = 2026-06-16 02:42:07
signature = e477188f
```

日志文件：

```text
D:\andriod-build\WWCC-dev-local-audio\tablet-logs\operate-after-v125-upgrade-20260616-024337-audio.log
```

统计摘要：

```text
totalEvents: 141
uniqueWords: 10
playStarts: 19
localPlayStarts: 19
ossPlayStarts: 0
ossCachePlayStarts: 0
localHits: 19
localMiss: 0
localMissCacheHit: 0
metadataCacheHit: 9
cloudDownloadStart: 0
cloudTempCacheHit: 0
playConfirmed: 36
playErrors: 0
```

结论：

1. 覆盖安装成功。
2. 覆盖安装后本地播放正常。
3. 测试词全部命中本地文件。
4. 没有云端下载。
5. 没有播放错误。

### 3. 重启测试

用户手动重启平板后测试通过：

```text
重启后没有单词无声现象
```

结论：本版本没有复现此前“重启后旧状态导致无声/白屏/状态不清”的问题。

### 4. 开始训练偶发转圈问题观察

测试中曾偶发出现“选词后点击开始训练，页面一直转圈未跳转”，但后续复现未稳定出现。

已抓取日志：

```text
D:\andriod-build\WWCC-dev-local-audio\tablet-logs\start-train-stuck-20260616-030612-logcat.txt
D:\andriod-build\WWCC-dev-local-audio\tablet-logs\start-train-stuck-20260616-030612-app-filter.log
D:\andriod-build\WWCC-dev-local-audio\tablet-logs\start-train-stuck-20260616-030612-audio.log
```

当次未复现，日志没有发现决定性异常：

```text
未发现 TypeError / ReferenceError / FATAL / 401 / timeout
未发现明确 /PrePracticeWord 失败日志
App 未卡死
后续单词点读仍然正常
```

当前判断：该问题更像业务接口或 loading 状态兜底问题，和本轮音频修复不是同一问题域。暂不纳入 v1.2.5 阻塞项。

## 八、APK 与备份

成功 APK：

```text
D:\andriod-build\WWCC-dev-local-audio\simpleDemo\release\WWCC-v1.2.5.apk
```

APK 大小：

```text
37134785 bytes
```

APK SHA256：

```text
552208BDDE2B17A588CE10787FAE8D08D394D84A08DBFE5CE01F9D24E45DD406
```

成功版本备份目录：

```text
D:\andriod-build\WWCC-dev-local-audio\backups\v1.2.5-white-screen-audio-success-20260616-032124
```

成功版本备份压缩包：

```text
D:\andriod-build\WWCC-dev-local-audio\backups\v1.2.5-white-screen-audio-success-20260616-032124.zip
```

备份包内容：

```text
WWCC-v1.2.5.apk
关键 app-service.js
local-audio-v125 片段
local-audio-v125 测试
git diff / git 状态
真机验证日志
README 成功说明
```

## 九、关键文件

本轮核心相关文件：

```text
D:\andriod-build\WWCC-dev-local-audio\simpleDemo\src\main\assets\apps\__UNI__AE20757\www\app-service.js
D:\andriod-build\WWCC-dev-local-audio\tools\local-audio-v125-segment.jsfrag
D:\andriod-build\WWCC-dev-local-audio\tools\local-audio-v125.test.js
```

## 十、验证命令与结果

已执行并通过：

```text
node tools\local-audio-v125.test.js
```

结果：

```text
local-audio-v125 tests passed
```

已执行并通过：

```text
node --check simpleDemo\src\main\assets\apps\__UNI__AE20757\www\app-service.js
```

说明：

```text
语法检查通过。
git diff --check 仅有 CRLF 提示，不影响功能。
```

Android Studio 已成功打包签名 APK，真机安装与覆盖安装均成功。

## 十一、已知遗留项

### 1. 默认英式/美式发音

当前发现：

```text
英式资源更完整，体验更快。
美式资源可能存在本地缺词，容易触发云端兜底，导致体感延迟。
```

当前建议：

```text
后续优先从后端调整 pronunciationType 默认值。
pronunciationType = 1 -> 英式
pronunciationType = 0 -> 美式
```

暂不在 v1.2.5 内处理，避免扩大本轮改动范围。

### 2. 开始训练偶发转圈

当前判断：

```text
更可能是 /PrePracticeWord 请求失败、超时、返回异常后 loading 没被关闭。
```

后续如复现，应在卡住当下保留现场并抓取：

```text
完整 logcat
App 过滤日志
/PrePracticeWord 请求前后业务日志
页面 loading 状态日志
```

暂不作为 v1.2.5 发布阻塞项。

## 十二、最终发布判断

v1.2.5 本轮主目标已经达成：

```text
白屏问题：已解决并通过重启/覆盖安装验证
单词无声问题：已解决并通过真机点读验证
重复 OSS 下载问题：已通过运行时临时缓存优化
本地优先逻辑：保留且验证正常
覆盖安装：验证成功
重启测试：验证成功
```

结论：

```text
WWCC v1.2.5 可以作为当前成功稳定版本留档。
后续迭代应以此版本为基线，避免回退白屏修复、音频本地优先逻辑和运行时 OSS 临时缓存逻辑。
```
