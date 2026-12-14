# Contributing to WWCC

Thanks for helping keep classroom tablets working. WWCC is maintained by one
primary maintainer, so small, verifiable changes land fastest.

## Before you start

- Open an issue first for behavior changes. Audio playback order
  (embedded pack → `/sdcard/word` → cloud storage → dictionary fallback),
  login memory, and the training entry flow are frozen baselines: changes
  there need a clear bug report and a regression test.
- Never commit generated assets: the audio pack (`newword/`), APK/AAB
  files, signing keys, `local.properties`, tablet logs, or factory packages
  are git-ignored on purpose.

## Development checks

Run the Node regression suite before sending a pull request:

```bash
for t in tools/*.test.js; do node "$t" || exit 1; done
```

If your change touches Android code, also note in the pull request what you
verified on a real device or emulator (cold start, repeat word taps,
training entry, back key).

## Pull requests

- One fix per pull request, with the failing case described first.
- Add or update a test in `tools/` when the change is testable there.
- Keep version markers (`versionName`, `versionCode`, DCloud `appver`)
  untouched unless the change is a release.
