# Gate C 本地音频缓存代码审查

日期：2026-05-19
审查范围：`simpleDemo/src/main/assets/apps/__UNI__AE20757/www/app-service.js`
审查对象：当前分支 `codex/gate-c-local-audio-cache` 相对 `origin/main` 的改动

## 结论

建议：`COMMENT`

方向正确，已满足核心约束的主体部分：`/StudyWords/audio` 不再进入 800ms 高频拦截，音频失败不清 token，词音播放链路改为下载后本地路径播放。

2026-05-19 review 修复后，两个 P1 缓存可靠性问题和 P2 发音类型复用问题已在代码层处理。当前剩余风险主要是真机验证与产物补丁可维护性。建议先开 Draft PR 方便审查改动，真机验证作为 PR 内待办继续跟进。

## P1 阻塞问题

### 1. 缓存索引未校验本地文件仍存在

位置：`gateCAudioCached`

状态：已修复。

原问题：

当前只要 storage 中存在 `localPath`，就直接返回：

```js
a&&a.localPath ? ... a.localPath : ""
```

如果 Android 系统、App 普通清缓存、或 `uni.saveFile` 文件被清理，storage 索引仍可能存在，但真实文件已经不存在。此时 `bt` 会把失效路径交给 `createInnerAudioContext`，没有触发重新下载。

风险：

- 断网/清缓存后的学习记录或当天复习词可能不能重新预下载。
- 点读表现可能是无声，且用户无法通过重复点击恢复。

修复：

- 新增 `gateCAudioFileExists`，缓存命中前用 `uni.getSavedFileInfo` 校验 `savedFilePath`。
- 校验失败时删除 storage 索引并重新下载。
- 新增 `vt.onError` 兜底，播放失败时清缓存并重试下载一次。

### 2. `uni.saveFile` 失败时仍把临时路径写入持久缓存

位置：`gateCAudioSave`、`gateCAudioRemember`

状态：已修复。

原问题：

`gateCAudioSave` 在 `saveFile` 失败时返回原始 `tempFilePath`，随后 `gateCAudioRemember` 会把这个路径写入长期缓存索引。

风险：

- `tempFilePath` 只适合短期播放，不保证下次进入页面仍有效。
- 下次命中缓存后可能直接播放失效临时路径，导致无声且不重下。

修复：

- `gateCAudioSave` 改为返回 `{ path, persistent }`。
- 只有 `persistent === true` 时才调用 `gateCAudioRemember` 写入长期缓存。
- `saveFile` 失败时临时路径只用于本次播放，不标记为 `cached`。

## P2 重要问题

### 3. 对象级 `cached/localPath` 绕过了 soundType 缓存 key

位置：`gateCAudioCached`

状态：已修复。

原问题：

函数开头直接返回 `e.cached && e.localPath`，没有确认该路径对应当前 `soundType`。如果用户切换英音/美音后同一词对象仍在页面内，可能继续播放旧发音类型。

风险：

- 发音类型设置变化后，本页点读结果可能与用户设置不一致。

修复：

- 对对象缓存增加 `_gateCAudioKey`。
- 只有 `_gateCAudioKey === gateCAudioKey(e.word)` 时才复用对象上的 `localPath`。

### 4. 预下载静默失败，没有页面级状态提示

位置：`gateCPreloadAudioBatch`

问题：

预下载失败只写日志，不给页面任何状态。点击时会再走下载，但弱网场景下用户仍可能感觉“第一次点击慢/无反馈”。

风险：

- 真机 4G 下体验不可预测。

建议：

- 先不一定加 UI，但至少统计成功/失败数量并写入日志。
- 真机验证后再决定是否需要页面轻提示。

## P3 可维护性问题

### 5. 直接修改打包产物，PR 可审查性较弱

位置：整个 `app-service.js`

问题：

仓库目前缺少 uni-app 源码和 source map，本次只能修改打包后的单行 JS。虽然 diff 很小，但实际逻辑不可读，后续 HBuilder 重新构建可能覆盖改动。

建议：

- PR 描述中明确这是产物补丁。
- 后续应找回/补齐源码工程，把 Gate C 逻辑迁回源码层。

## 已通过检查

- `node --check simpleDemo/src/main/assets/apps/__UNI__AE20757/www/app-service.js` 通过。
- `git diff --check` 通过。
- `/StudyWords/audio` 不在高频拦截数组中。
- 音频请求分支 401/失败不清 `loginToken`。
- `bt` 播放路径来自 `gateCAudioDownload` 返回的本地路径，不直接设置远程 URL。
- `getSavedFileInfo`、`vt.onError`、`_gateCAudioKey` 已存在。
- 未执行 APK 打包。

## PR 建议

当前可以先开 Draft PR，让代码改动、审查结论和真机验证清单集中在 PR 中跟进：

- 首次进入训练页预下载 5/10/15/30/45 词耗时。
- 清缓存或删除 saved file 后是否会重新下载。
- 断网后已缓存词是否可播。
- 同词连续点击 10 次是否稳定。
- 快速切换 5 个词是否不卡、不无声。
