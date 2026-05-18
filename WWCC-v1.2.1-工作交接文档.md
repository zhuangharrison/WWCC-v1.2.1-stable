# 忘我词藏 WWCC v1.2.1 工作交接文档

更新时间：2026-05-16

## 当前目标

修复线下安卓平板升级到 v1.2.0 后出现的点读问题：

- 部分机器“第一次点单词有声音，第二次点同一个单词没声音”
- 点单词播放读音响应慢
- 早上 9:00-11:00 高峰期更明显
- 小程序端相对正常，问题主要集中在安卓平板 App

当前处理方向：发布 `v1.2.1` 止血版，优先修 App 端音频播放链路的明显问题，后续再优化后端 `/StudyWords/audio` 接口。

## 项目目录

Android Studio 当前应打开：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS
```

主要模块：

```text
simpleDemo
```

APK 输出目录：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS\simpleDemo\build\outputs\apk\debug
```

预期生成：

```text
WWCC-v1.2.1.apk
```

## 已同步到打包目录的改动

已直接同步到：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS
```

同步备份目录：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS\backups\v121_audio_fix_20260516_124317
```

涉及文件：

```text
simpleDemo\build.gradle
simpleDemo\src\main\AndroidManifest.xml
simpleDemo\src\main\assets\apps\__UNI__AE20757\www\app-service.js
```

## v1.2.1 已修改内容

### 1. 版本号

文件：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS\simpleDemo\build.gradle
```

当前应为：

```gradle
versionCode 121
versionName "1.2.1"
```

### 2. Android 允许 HTTP 音频资源

文件：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS\simpleDemo\src\main\AndroidManifest.xml
```

`application` 节点已加入：

```xml
android:usesCleartextTraffic="true"
```

原因：数据库里大量单词音频地址是 OSS 的 HTTP 地址，例如：

```text
http://mrzai.oss-cn-shenzhen.aliyuncs.com/xxxx.mp3
```

安卓新版本默认可能限制 HTTP 明文资源，可能导致音频偶发失败。

### 3. 点读接口不再走 800ms 高频拦截

文件：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS\simpleDemo\src\main\assets\apps\__UNI__AE20757\www\app-service.js
```

原问题：

- `/StudyWords/audio` 在 800ms 高频拦截列表里
- 连续点单词时容易触发拦截
- 原代码拦截后 `Promise.reject` 没有正确结束外层 Promise，可能造成调用挂起
- 这符合“第一次有声音、第二次没声音”的现场表现

已处理：

- `/StudyWords/audio` 已从高频拦截列表移除
- 高频拦截的 Promise 已改为正常 reject，不再卡住

### 4. 请求超时从 800ms 调整到 5000ms

原问题：

- 全局请求超时只有 `800ms`
- 早高峰数据库慢 SQL 时，音频接口很容易超时
- 超时后还可能清掉登录态/弹网络错误

已处理：

- 请求超时标记从 `timeout:800` 改为 `timeout:5000`

注意：

- 这只是最大等待上限，不代表每次都等 5 秒
- 但后续更优方案应该让点读不被慢接口阻塞

### 5. 音频兜底改为可跑通的有道 HTTP

实测结果：

```text
http://dict.youdao.com/dictvoice?type=0&audio=king
结果：200，audio/mpeg，7053 字节

http://dict.youdao.com/dictvoice?type=1&audio=king
结果：200，audio/mpeg，11373 字节

https://dict.youdao.com/dictvoice?type=0&audio=king
结果：连接失败

https://dict.youdao.com/dictvoice?type=1&audio=king
结果：连接失败
```

所以 v1.2.1 使用：

```text
http://dict.youdao.com/dictvoice?type=...&audio=...
```

而不是 HTTPS。

注意：裸地址 `http://dict.youdao.com/dictvoice` 打开空白是正常的，必须带 `type` 和 `audio` 参数才返回音频。

### 6. 点读失败不再清登录态

原风险：

- 点读音频请求失败会走全局请求封装
- 全局 fail 里可能清 `loginToken`
- 用户可能因为音频波动被误退出登录

已处理：

- 点读音频请求改为局部直接请求
- 后端音频失败时只走兜底，不清登录态

### 7. 播放器状态重置

原风险：

- 单个 `InnerAudioContext` 被重复复用
- 只 `stop()`，没有更完整地处理播放状态
- 部分设备可能音频状态卡住，导致第二次点击无声

已处理：

- 播放前尝试 `stop`
- 尝试 `seek(0)`
- 设置 `startTime = 0`
- 增加播放错误日志

## 当前验证结果

在打包目录验证过：

```text
versionCode = 121
versionName = 1.2.1
android:usesCleartextTraffic = true
有道兜底 = http://dict.youdao.com/dictvoice
HTTPS 有道 = 已移除
/StudyWords/audio 不在 800ms 高频拦截里
JS 语法 = 通过
```

## Android Studio 打包步骤

1. Android Studio 打开项目：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS
```

2. 等 Gradle 同步完成。

如果需要手动同步：

```text
File -> Sync Project with Gradle Files
```

3. 打包：

```text
Build
-> Generate App Bundles or APKs
-> Generate APKs
```

4. 找 APK：

```text
D:\andriod-build\HBuilder-Integrate-AS\HBuilder-Integrate-AS\simpleDemo\build\outputs\apk\debug\WWCC-v1.2.1.apk
```

## v1.2.1 灰度测试建议

先不要全量推送。

先安装到 2-5 台问题明显的平板，测试：

```text
1. 连续点同一个单词 10 次
2. 连续点不同单词 20 次
3. 等 1 分钟后再点同一个词
4. 退出 App 再进，再点
5. 早上 9:00-11:00 高峰期再测
```

重点观察：

```text
第二次是否还有没声音
点读是否明显延迟
是否弹网络错误
是否被退出登录
是否第一次播放仍然慢
```

## 上传服务器与版本接口

如果灰度通过，上传 APK：

```text
WWCC-v1.2.1.apk
```

目标下载地址：

```text
https://esl.zclaw-ai.com/WWCC-v1.2.1.apk
```

后端版本接口应更新为：

```text
appVersion: 1.2.1
downloadUrl: https://esl.zclaw-ai.com/WWCC-v1.2.1.apk
```

旧平板更新链路也要确认：

```text
https://esl.mrzai.cn/esf/app/version/one
```

返回的版本和下载地址也应指向 v1.2.1。

## 数据库与后端现状判断

数据库 `study_words` 表真实字段：

```text
package_id
word
phonetic_alphabet
chinese
EN_url
US_url
youdao_link
f_id
```

之前误以为有字段 `YOUDAO_LINK_F_ID`，实际不存在。

已看到数据库里很多音频地址是：

```text
US_url: http://mrzai.oss-cn-shenzhen.aliyuncs.com/xxx.mp3
EN_url: http://mrzai.oss-cn-shenzhen.aliyuncs.com/xxx.mp3
```

OSS 控制台显示：

```text
Bucket 数量：1
地区：华南 1 深圳
总容量：约 5.69 GB
本月外网流出：约 1.01 GB
本月请求次数：约 83,972
```

说明现有系统已经把不少单词音频存到了阿里云 OSS，并不是完全依赖实时有道。

## 后端最终优化方向

核心目标：

```text
只要后端 /StudyWords/audio 能稳定快速返回可播放音频，平板端问题会大幅减少。
```

推荐后端逻辑：

```text
1. App 请求 /StudyWords/audio，参数 word + type
2. 后端查 study_words
3. type=美音时优先返回 US_url
4. type=英音时优先返回 EN_url
5. 如果对应字段为空，再用另一个字段兜底
6. 如果 OSS 地址存在，直接返回 OSS 地址
7. 如果数据库完全没有音频，再返回有道 dictvoice 地址作为临时兜底
8. 后续可把缺失音频补抓到 OSS，再写回 US_url/EN_url
```

短期不要批量把数据库里的 HTTP 改成 HTTPS。

原因：

- 可能影响小程序、旧版 App、后台等其他端
- 当前 v1.2.1 已经让 Android App 允许 HTTP
- 数据库保持原样风险最低

后续如要尝试 HTTPS，只建议在接口返回时按端兼容处理，不直接改库。

## 已完成的数据库索引优化

之前 DBbrain 报慢 SQL，已添加并确认存在：

```text
study_words(word, deleted)
study_word_history(student_id, deleted, student_package_id)
```

目的：

- 加快按单词查音频
- 加快按学生查学习历史/单词包

不需要重启数据库。

## 当前判断

v1.2.1 是 App 端止血版，主要解决：

```text
高频拦截
Promise 卡死
HTTP 音频被 Android 拦截
播放器状态卡住
音频失败误清登录态
```

但如果线下仍反馈“第一次播放慢”，下一步重点应放在后端：

```text
/StudyWords/audio 是否快速返回 OSS 地址
是否查库慢
是否没有优先用 US_url/EN_url
是否在实时访问第三方
```

不要优先继续折腾平板端长期缓存，因为平板配置只有 4+64，主缓存应在后端和 OSS。

