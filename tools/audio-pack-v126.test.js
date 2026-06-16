const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  buildAudioPack,
  normalizeOssPathFromRelative,
  sha1
} = require("./build-audio-pack-v126");

function writeFixture(root, relativePath, content) {
  const filePath = path.join(root, ...relativePath.split("/"));
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.from(content));
  return Buffer.byteLength(content);
}

function readIndex(indexPath) {
  const lines = fs.readFileSync(indexPath, "utf8").trim().split(/\r?\n/);
  const header = lines.shift().split("\t");
  return lines.map((line) => {
    const values = line.split("\t");
    const entry = {};
    header.forEach((key, index) => {
      entry[key] = values[index];
    });
    entry.offset = Number(entry.offset);
    entry.length = Number(entry.length);
    return entry;
  });
}

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wwcc-audio-pack-v126-"));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function testPathNormalization() {
  assert.strictEqual(
    normalizeOssPathFromRelative("oss_upload_part1_10000/a/apple__abcd.mp3"),
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part1_10000/apple__abcd.mp3"
  );
  assert.strictEqual(
    normalizeOssPathFromRelative("oss_upload_part2_875/b/beta__ef.mp3"),
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part2_875/beta__ef.mp3"
  );
  assert.strictEqual(
    normalizeOssPathFromRelative("gate_b_missing_audio/uk/i__youdao_uk.mp3"),
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/uk/i__youdao_uk.mp3"
  );
  assert.strictEqual(
    normalizeOssPathFromRelative("words-us/oss_upload_us_part1_10000/z/Zebra__US__XYZ.mp3"),
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/words-us/oss_upload_us_part1_10000/zebra__us__xyz.mp3"
  );
  assert.strictEqual(
    normalizeOssPathFromRelative("lytc/69/lytc69c1ffee384040cc9cff70b9b4d393f0.mp3"),
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/lytc69c1ffee384040cc9cff70b9b4d393f0.mp3"
  );
}

function testBuildPackAndIndex() {
  withTempDir((dir) => {
    const root = path.join(dir, "word");
    const output = path.join(dir, "audio-pack-v1");
    const expectedBytes =
      writeFixture(root, "oss_upload_part1_10000/a/apple__abcd.mp3", "apple") +
      writeFixture(root, "oss_upload_part2_875/b/beta__ef.mp3", "beta!!") +
      writeFixture(root, "gate_b_missing_audio/us/a__youdao_us.mp3", "us-a") +
      writeFixture(root, "gate_b_missing_audio/uk/i__youdao_uk.mp3", "uk-i") +
      writeFixture(root, "words-us/oss_upload_us_part1_10000/z/Zebra__US__XYZ.mp3", "zebra") +
      writeFixture(root, "lytc/69/lytc69c1ffee384040cc9cff70b9b4d393f0.mp3", "lytc");

    const result = buildAudioPack({ inputRoot: root, outputDir: output });
    assert.strictEqual(result.entryCount, 6);
    assert.strictEqual(result.packBytes, expectedBytes);
    assert.strictEqual(fs.existsSync(path.join(output, ".nomedia")), true);

    const ready = JSON.parse(fs.readFileSync(result.readyPath, "utf8"));
    assert.strictEqual(ready.status, "ready");
    assert.strictEqual(ready.entryCount, 6);
    assert.strictEqual(ready.packBytes, expectedBytes);
    assert.strictEqual(typeof ready.packSha256, "string");
    assert.strictEqual(typeof ready.indexSha256, "string");

    const entries = readIndex(result.indexPath);
    assert.strictEqual(entries.length, 6);

    let offset = 0;
    const pack = fs.readFileSync(result.packPath);
    for (const entry of entries) {
      assert.strictEqual(entry.offset, offset);
      const slice = pack.subarray(entry.offset, entry.offset + entry.length);
      assert.strictEqual(sha1(slice), entry.sha1);
      assert.strictEqual(entry.contentId, sha1(entry.normalizedUrl));
      assert.strictEqual(entry.legacyLocalPath.startsWith("/sdcard/word/"), true);
      offset += entry.length;
    }
    assert.strictEqual(offset, expectedBytes);
  });
}

function testDuplicateContentIdsFailBeforeReady() {
  withTempDir((dir) => {
    const root = path.join(dir, "word");
    const output = path.join(dir, "audio-pack-v1");
    writeFixture(root, "lytc/aa/lytcaa123.mp3", "first");
    writeFixture(root, "lytc/bb/lytcaa123.mp3", "second");

    assert.throws(
      () => buildAudioPack({ inputRoot: root, outputDir: output }),
      /Duplicate contentId/
    );
    assert.strictEqual(fs.existsSync(path.join(output, "audio-ready-v1.json")), false);
  });
}

function main() {
  testPathNormalization();
  testBuildPackAndIndex();
  testDuplicateContentIdsFailBeforeReady();
  console.log("audio-pack-v126 tests passed");
}

main();
