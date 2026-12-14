# Changelog

## v1.2.7D — maintenance baseline

- Froze the verified v1.2.7c tablet-delivery behavior as the baseline.
- Repository hygiene: expanded `.gitignore` for generated audio assets,
  APK/factory packages, logs, and signing material.
- Version markers aligned at 1.2.7D / versionCode 130.

## v1.2.7c

- Remember-login input on the home screen; clearing cache keeps it.
- Local audio pack preferred, with cloud fallback preserved.

## v1.2.6

- Full audio-pack development plan and packaged local audio playback.
- Route and training-entry diagnostics with regression tests.

## v1.2.5

- Fixed white screen on startup/back navigation.
- Fixed silent words by stabilizing local-first audio playback.

## v1.2.4

- Stabilized Android word-audio playback (audio cache v2).

## v1.2.3

- Restored the clean stable source baseline.

## v1.2.1

- Fixed "first tap has sound, second tap is silent" on classroom tablets.
- Removed the audio endpoint from the 800 ms request throttle and raised
  the request timeout to 5000 ms.
- Audio failures no longer clear the login session.
