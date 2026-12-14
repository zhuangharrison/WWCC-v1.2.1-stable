const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const buildGradlePath = path.join(root, "simpleDemo", "build.gradle");
const managerPath = path.join(
  root,
  "simpleDemo",
  "src",
  "main",
  "java",
  "com",
  "c8codex",
  "forgetMe",
  "audio",
  "AudioPackManager.java"
);
const guardPath = path.join(
  root,
  "simpleDemo",
  "src",
  "main",
  "java",
  "com",
  "c8codex",
  "forgetMe",
  "DCloudResourceGuard.java"
);
const dcloudControlPath = path.join(
  root,
  "simpleDemo",
  "src",
  "main",
  "assets",
  "data",
  "dcloud_control.xml"
);
const manifestPath = path.join(
  root,
  "simpleDemo",
  "src",
  "main",
  "AndroidManifest.xml"
);
const audioPackDir = path.join(root, "newword", "audio-pack-v1");

function read(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function assertIncludes(source, expected, label) {
  assert(
    source.includes(expected),
    `missing ${label || expected}`
  );
}

function testVersionMarkers() {
  const gradle = read(buildGradlePath);
  const guard = read(guardPath);
  const dcloud = read(dcloudControlPath);

  assertIncludes(gradle, "versionCode 130", "versionCode 130");
  assertIncludes(gradle, 'versionName "1.2.7D"', "versionName 1.2.7D");
  assertIncludes(guard, 'RESOURCE_VERSION = "1.2.7D-20260619-remember-login1"', "resource guard marker");
  assertIncludes(dcloud, 'appver="1.2.7D"', "dcloud appver 1.2.7D");
}

function testLauncherManifestOnly() {
  const manifest = read(manifestPath);

  assertIncludes(manifest, "android.intent.category.LAUNCHER", "launcher category");
  assert.strictEqual(
    manifest.includes("android.intent.category.HOME"),
    false,
    "APK manifest must not claim Android HOME"
  );
}

function testGradleEmbedsPackWithoutGitAsset() {
  const gradle = read(buildGradlePath);

  assertIncludes(gradle, "newword/audio-pack-v1", "audio pack source dir");
  assertIncludes(gradle, "prepareEmbeddedAudioPackAssets", "prepare task");
  assertIncludes(gradle, "embeddedAudioPackAssetsDir", "generated assets dir");
  assertIncludes(gradle, "assets.srcDirs += embeddedAudioPackAssetsDir", "generated assets source set");
  assertIncludes(gradle, "noCompress 'pack'", "pack noCompress");
  assertIncludes(gradle, "Missing embedded audio pack file", "missing file guard");
  assertIncludes(gradle, "merge", "merge assets dependency");

  const forbiddenSourcePack = path.join(
    root,
    "simpleDemo",
    "src",
    "main",
    "assets",
    "wwcc-audio",
    "word-audio-v1.pack"
  );
  assert.strictEqual(
    fs.existsSync(forbiddenSourcePack),
    false,
    "word-audio-v1.pack must not be committed under source assets"
  );
}

function testAudioPackManagerSources() {
  const manager = read(managerPath);

  assertIncludes(manager, "AssetPackSource", "APK asset source");
  assertIncludes(manager, "FilePackSource", "external private source");
  assertIncludes(manager, 'return "apk_assets";', "apk_assets source name");
  assertIncludes(manager, 'return "external_private";', "external_private source name");
  assertIncludes(manager, "sources.add(new AssetPackSource", "asset source first");
  assertIncludes(manager, "sources.add(new FilePackSource", "external fallback second");
  assertIncludes(manager, "assetManager.openFd(assetPath(PACK_FILE_NAME))", "asset openFd");
  assertIncludes(manager, "channel.position(descriptor.getStartOffset() + entry.offset)", "asset offset seek");
  assertIncludes(manager, "activeSource.extractTo(entry, tempFile)", "source extraction dispatch");
  assertIncludes(manager, 'payload.put("source", activeSourceName)', "status source field");
  assertIncludes(manager, 'payload.put("sourcePath", activeSourcePath)', "status source path field");
  assertIncludes(manager, 'payload.put("packSource", activeSourceName)', "result pack source field");
  assertIncludes(manager, "pack.status status=", "status log");
  assertIncludes(manager, "source=\" + activeSourceName", "source log");

  assert.strictEqual(
    /getExternalStorageDirectory|\/sdcard\/wwcc-audio/.test(manager),
    false,
    "public /sdcard/wwcc-audio path must not come back"
  );
}

function testAudioPackFilesExistForManualBuild() {
  // The audio pack is a large generated asset and is git-ignored, so it is
  // absent on a fresh clone. Skip the file check there; release builds set
  // WWCC_REQUIRE_AUDIO_PACK=1 to keep the strict manual-build gate.
  if (!fs.existsSync(audioPackDir) && process.env.WWCC_REQUIRE_AUDIO_PACK !== "1") {
    console.log("audio-pack-v127: pack files not present, skipping manual-build check");
    return;
  }
  const required = [
    "audio-ready-v1.json",
    "audio-index-v1.tsv",
    "word-audio-v1.pack"
  ];
  for (const fileName of required) {
    const filePath = path.join(audioPackDir, fileName);
    assert(fs.existsSync(filePath), `missing pack file for manual build: ${filePath}`);
    assert(fs.statSync(filePath).size > 0, `empty pack file for manual build: ${filePath}`);
  }

  const ready = JSON.parse(read(path.join(audioPackDir, "audio-ready-v1.json")));
  assert.strictEqual(ready.status, "ready");
  assert.strictEqual(ready.version, "audio-pack-v1");
  assert.strictEqual(ready.entryCount, 31839);
  assert.strictEqual(ready.packBytes, fs.statSync(path.join(audioPackDir, "word-audio-v1.pack")).size);
}

function main() {
  testVersionMarkers();
  testLauncherManifestOnly();
  testGradleEmbedsPackWithoutGitAsset();
  testAudioPackManagerSources();
  testAudioPackFilesExistForManualBuild();
  console.log("audio-pack-v127d tests passed");
}

main();
