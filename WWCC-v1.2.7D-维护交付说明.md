# WWCC v1.2.7D 维护交付说明

## 定位

`v1.2.7D` 是基于 `v1.2.7c` 的低风险技术债稳定版。
本轮目标是补齐仓库卫生、版本标识和交付边界说明，便于后续维护、测试和厂家封装。
本轮不改核心业务逻辑，不触碰已冻结的 `v1.2.7c` 业务行为基线。

本文分两类信息：一类是本轮已经完成的源码/配置改动，另一类是交付约束和人工验收要求。
厂家刷机、APK 安装、真机操作表现仍需要在手动打包后单独验收，不能只用本文档替代现场验证。

## 必须保持不变的业务边界

### 音频 fallback 顺序

音频回退顺序必须保持：

`PACK -> /sdcard/word -> OSS -> 有道`

本轮不得改动该顺序，不得改变 `AudioPackManager` 行为。

### 登录与记忆

- 登录记忆只改善首页输入体验。
- 登录记忆不替代云端登录校验。
- 不修改登录接口、云端账号逻辑、token、session、storage key。
- 清缓存不应清登录记忆。

### 训练入口

- 不修改训练入口业务逻辑。
- 仅允许保留诊断与回归验证，不做行为重构。

## 厂家封装约束

以下是交付约束，必须在手动打包和厂家刷机后再次人工确认：

- APK 只保留 `LAUNCHER`，不要恢复 `HOME`。
- 厂家封装不要解压 APK。
- 厂家封装不要改 `assets/wwcc-audio`。
- 设备侧必须保留 `/sdcard/word`。

## 本轮明确已做事项

- Android 版本号从 `1.2.7c` 升到 `1.2.7D`。
- Android `versionCode` 从 `129` 升到 `130`。
- DCloud `appver` 同步到 `1.2.7D`。
- DCloud cache guard 版本标识同步到 `1.2.7D`。
- `.gitignore` 补充忽略大资源、日志、临时包、APK、factory zip 包、`newword` 音频资源、`tablet-logs`、`tmp-apk-check`、`reports` 等仓库产物。

## 本轮只记录不改

- Gradle 大版本升级。
- UniApp `app-service.js` 业务重构。
- 疑似死代码删除。
- AGP / Kotlin / AndroidX / Fresco / WebKit 依赖版本升级。

## 交付与回归要求

- 保留现有回归脚本，不删除测试脚本。
- 自动轻量回归基线：
  - `node tools\audio-pack-v127.test.js`
  - `node tools\remember-login-v127c.test.js`
  - `node tools\training-entry-diagnostics-v126.test.js`
  - `node tools\audio-pack-v126.test.js`

- 手动打包后必须补充人工验收：
  - APK 能正常安装覆盖。
  - 冷启动后点单词有声音。
  - PACK 优先，本地 `/sdcard/word` 仍可兜底。
  - 登录记忆正常，清缓存不清登录记忆。
  - 开始训练不会无提示无限转圈。
  - 返回键/三角键不白屏。
  - 厂家刷机包中保留 `/sdcard/word`，且未修改 APK 内置 `assets/wwcc-audio`。

## 回退原则

- 本轮改动应保持小步、可回退。
- 若后续发现风险，优先回退版本标识和仓库卫生改动，不在本轮扩展到核心业务代码。