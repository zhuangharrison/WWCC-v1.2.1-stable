const assert = require("assert");
const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const appServicePath = path.join(
  repoRoot,
  "simpleDemo",
  "src",
  "main",
  "assets",
  "apps",
  "__UNI__AE20757",
  "www",
  "app-service.js"
);

const appService = fs.readFileSync(appServicePath, "utf8");

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

const oldTimeout = 'timeout:o?5e3:800';
const newTimeout =
  'timeout:o?5e3:(0===r.indexOf("/PrePracticeWord")?15e3:800)';

assert.strictEqual(
  count(appService, oldTimeout),
  0,
  "legacy 800ms timeout branch should be removed"
);
assert.strictEqual(
  count(appService, newTimeout),
  1,
  "PrePracticeWord timeout branch should exist exactly once"
);
assert(
  appService.includes('o="/StudyWords/audio"===r'),
  "StudyWords audio fast path should remain"
);
assert(
  appService.includes("train_start_timeout"),
  "training entry watchdog marker should remain"
);

console.log("training-timeout v128 checks passed");
