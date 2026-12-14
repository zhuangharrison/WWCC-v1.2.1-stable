# WWCC — Wangwo Cizang （忘我词藏）

An Android vocabulary-training app for offline classroom tablets. A learner
practices a group of **10 English words**, and the app schedules that group
through a **28-day review cycle** — daily in week 1, every other day in
week 2, every two days in week 3, and every three days in week 4 — so words
are revisited on a spacing rhythm instead of crammed once and forgotten.

WWCC is maintained by its primary maintainer, Haizhan Zhuang, a memory
trainer and English teacher in Sanya, China, and is used on Android tablets
in his offline classes. The current maintenance baseline is **v1.2.7D**
(versionCode 130).

## Why this exists

Students rarely fail vocabulary because they never saw the words. They fail
because nothing brings the words back on the right day. WWCC turns that
schedule into the product: tap a word to hear it, finish a group of 10, and
the 28-day cycle decides when that group returns. The maintainer's job is
keeping that loop fast and audible on low-cost classroom tablets, including
when the network is slow at the morning peak.

## How it works

- **Training loop** — word groups, tap-to-hear pronunciation, and the
  28-day review schedule described above.
- **Local-first audio** — pronunciation audio resolves in a fixed order:
  embedded audio pack → `/sdcard/word` on the device → cloud object storage
  → a dictionary-voice fallback. The embedded pack index covers
  **31,839 audio entries**, so common words play without a network round trip.
- **Login memory** — the home screen remembers the learner's login input
  without replacing server-side account validation; clearing cache does not
  clear the remembered login.
- **Tablet delivery** — builds are packaged for factory flashing of
  classroom tablets; the APK claims the Android `LAUNCHER` category only.

## Repository layout

| Path | What it is |
| --- | --- |
| `simpleDemo/` | Android app module (HBuilder / uni-app integration) |
| `tools/` | Node regression tests and maintenance scripts |
| `docs/gate-b/` | Audio-manifest audits for textbook word packages |
| `WWCC-v1.2.*.md` | Release notes and maintenance handover documents |

## Run the regression tests

No Android SDK is needed for the maintenance test suite:

```bash
node tools/audio-pack-v127.test.js
node tools/audio-pack-v126.test.js
node tools/local-audio-v125.test.js
node tools/remember-login-v127c.test.js
node tools/training-entry-diagnostics-v126.test.js
node tools/route-diagnostics-v126.test.js
```

The audio-pack file check inside `audio-pack-v127.test.js` is skipped on a
fresh clone, because the pack itself is a large generated asset that is not
committed to git. Release builds can force the strict check with
`WWCC_REQUIRE_AUDIO_PACK=1`.

## Build the Android app

1. Open this repository root in Android Studio and let Gradle sync
   (Android Gradle Plugin 7.3.0, module `:simpleDemo`).
2. Place the generated audio pack at `newword/audio-pack-v1/`
   (`audio-ready-v1.json`, `audio-index-v1.tsv`, `word-audio-v1.pack`).
   The pack is git-ignored; the Gradle build stops with a clear message
   when it is missing.
3. Build the APK from the `simpleDemo` module and verify on a real tablet:
   cold start, tap a word twice and confirm sound both times, start a
   training session, and check the back key does not white-screen.

The production backend (accounts, word packages, review scheduling data)
and the generated audio pack are not part of this repository.

## Maintenance status

Recent maintenance focused on the audio chain, which is where classroom
tablets actually break: v1.2.1 fixed repeat-tap silence and request
timeouts, v1.2.5 fixed a white screen and silent words, v1.2.6–v1.2.7D
moved playback to a packaged local audio pack with cloud fallback and froze
a verified tablet-delivery baseline. See `CHANGELOG.md` for the full list.

## Contributing

Issues and pull requests are welcome. Please read `CONTRIBUTING.md` first,
and report security problems as described in `SECURITY.md`.

## License

MIT — see `LICENSE`. The MIT license covers the code in this repository
written by the maintainer. Bundled third-party SDK binaries under
`simpleDemo/libs/` and `libs2/` (DCloud / uni-app and related components)
remain under their own licenses; see `NOTICE.md`.

---

## 中文说明

忘我词藏（WWCC）是给线下课堂安卓平板用的英语单词训练 App：每组练
10 个单词，系统按 28 天节拍安排复习（第 1 周每天、第 2 周隔天、
第 3 周隔两天、第 4 周隔三天）。点单词听读音，音频按
「内置音频包 → 平板本地 /sdcard/word → 云端 OSS → 有道兜底」的顺序
解析，内置音频包索引覆盖 31,839 条音频，断网也能读常用词。

当前维护基线为 v1.2.7D。回归测试用 Node 直接跑 `tools/` 下的
`*.test.js`；打 APK 需要 Android Studio 打开仓库根目录，并把生成的
音频包放到 `newword/audio-pack-v1/`（该目录不进 git）。
