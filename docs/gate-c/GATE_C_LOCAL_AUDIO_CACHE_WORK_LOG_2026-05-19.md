# Gate C 本地音频缓存与本地路径播放工作日志

日期：2026-05-19
分支：`codex/gate-c-local-audio-cache`
基线：`origin/main`

## 背景

Gate B 已完成有效词包音频 manifest 对齐，全部有效词条已有可下载音频。Gate C 进入 App 端实现，目标是恢复并强化稳定链路：

`/StudyWords/audio -> downloadFile -> tempFilePath/savedFilePath -> 本地路径播放`

课堂约束包括：点读点击不能被普通防抖/节流拦截，音频请求不能进入全局 800ms 高频拦截，音频失败不能清 token 或触发重新登录，不能回退到远程 URL 重复播放。

## 执行记录

1. 阅读 Gate B 交接文档：
   - `docs/gate-b/ALL_PACKAGE_AUDIO_MANIFEST_SUMMARY.md`
   - `docs/gate-b/GATE_B_WORKFLOW_AND_NEXT_PLAN_2026-05-19.md`

2. 同步并建分支：
   - 执行 `git fetch origin main`
   - 从 `origin/main` 新建并切换到 `codex/gate-c-local-audio-cache`
   - 未在 `main` 上直接开发

3. 改代码前备份关键文件：
   - `.omx/backups/gate-c-20260519-064217/app-service.js`
   - `.omx/backups/gate-c-20260519-064217/app-config-service.js`

4. 定位关键点：
   - `/StudyWords/audio`：全局请求封装与音频工具函数均有调用
   - `downloadFile`：原音频工具已使用下载后播放，但未做受控持久缓存
   - `createInnerAudioContext`：词音播放集中在公共 `bt` 工具，提示音另有页面级播放器
   - 全局请求封装：存在 800ms 高频拦截、800ms 请求超时、失败清 token 逻辑
   - 词汇训练页：`pages/words/study`、`pages/words/restudy`、`pages/words/review`、`pages/words/reforce`
   - 词汇学习记录页：`pages/about/trainOne`、`pages/about/trainPart`、`pages/about/trainWord`、`pages/words/steady`

## 已完成改动

文件：

- `simpleDemo/src/main/assets/apps/__UNI__AE20757/www/app-service.js`

### PR 1：音频请求 guardrails

- 从 800ms 高频拦截列表中移除 `/StudyWords/audio`。
- 请求封装按 URL 识别音频接口：
  - 音频接口不更新全局高频时间戳。
  - 音频接口单独使用 5 秒超时。
  - 音频接口失败或 401 时只把错误交回调用方，不清 `loginToken`，不 `reLaunch` 登录页。

### 第二阶段：本地缓存与本地路径播放

- 在公共词音播放工具旁新增受控缓存：
  - 缓存 key 使用 `soundType + normalized word`。
  - 先查内存对象字段与持久缓存索引。
  - 未缓存时调用 `/StudyWords/audio` 获取 URL，随后 `uni.downloadFile`。
  - 下载后优先 `uni.saveFile`，再转本地可播放路径。
  - `bt` 播放只设置本地路径，不用远程 URL 直接播放。
- 增加 `gateCPreloadAudioBatch`：
  - 每批最多预下载 45 个词。
  - 顺序下载，避免课堂入口瞬时并发过高。
- 增加缓存清理策略：
  - 保留当前批次。
  - 保留今日用过音频。
  - 清理 7 天以上旧缓存。
  - 总索引超过 1000 条时按最旧使用记录淘汰。
- 在以下数据入口挂载预下载：
  - 学后检测 `restudy`
  - 单词识记 `study`
  - 汇总强化 `reforce`
  - 复习检测 `review`
  - 28 天打卡 `steady`
  - 学习记录详情 `trainWord`

### Review 修复

根据代码审查补齐缓存可靠性：

- 缓存命中前使用 `uni.getSavedFileInfo` 校验 saved file 是否仍存在。
- 本地文件丢失时删除缓存索引并重新下载。
- `uni.saveFile` 失败时只允许本次播放临时路径，不写入长期缓存。
- 对象级缓存增加 `_gateCAudioKey`，避免切换英音/美音后复用旧发音类型。
- 给公共 `InnerAudioContext` 增加 `onError` 兜底：本地路径播放失败时清缓存并重试下载一次，且每次点读最多只触发一次兜底重试。

### 整体开发补充

- `gateCPreloadAudioBatch` 增加预下载结果日志，输出 `{ total, success, failed }`。
- 播放失败重试增加 `_gateCAudioRetried` 一次性保护，避免失效路径连续触发无限重试。
- 新增整体开发与真机验收清单：
  - `docs/gate-c/GATE_C_DEVELOPMENT_AND_DEVICE_ACCEPTANCE_2026-05-19.md`
- Gate C 调整为整体开发流程：整体实现和真机验证完成前，不再按阶段开 Ready PR。

## 验证

已执行：

- `node --check simpleDemo/src/main/assets/apps/__UNI__AE20757/www/app-service.js`
- `git diff --check`

结果：通过。

尝试执行：

- `.\gradlew.bat :simpleDemo:compileDebugJavaWithJavac`

结果：未运行成功，原因是当前环境未设置 `JAVA_HOME`，且 PATH 中没有 `java`。未执行 APK 打包。

## 当前风险

- 当前仓库只有 uni-app 打包产物，没有可读源码与 source map，本次是在 `app-service.js` 产物层做小范围补丁，可维护性和 review 体验较差。
- 预下载是顺序执行，稳定但会拖长首批完全缓存时间；需要真机测 5/10/15/30/45 词耗时。
- `uni.saveFile` 后返回的本地路径在 Android 容器内需要真机验证可长期播放。
- 缓存命中已校验 saved file 是否存在，但 Android 容器内的长期文件保留行为仍需要真机验证。
- 当前只完成静态语法验证，未完成真机播放验证。

## 整体开发完成后继续验证

- 真机 4G 下预下载 5/10/15/30/45 词耗时。
- 断网后已缓存词可点读。
- 同词连续点击 10 次不无声。
- 5 个词快速切换点读不卡住。
- 音频接口 401 或失败不退出登录。
- 清缓存后学习记录和当天复习词能重新预下载。
