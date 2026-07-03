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

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function replaceOnce(text, search, replacement, label) {
  const matchCount = count(text, search);
  if (matchCount !== 1) {
    throw new Error(`${label}: expected 1 match, got ${matchCount}`);
  }
  return text.replace(search, replacement);
}

const oldTimeout = 'timeout:o?5e3:800';
const newTimeout =
  'timeout:o?5e3:(0===r.indexOf("/PrePracticeWord")?15e3:800)';

const source = fs.readFileSync(appServicePath, "utf8");
const oldCount = count(source, oldTimeout);
const newCount = count(source, newTimeout);

if (oldCount === 1 && newCount === 0) {
  const next = replaceOnce(
    source,
    oldTimeout,
    newTimeout,
    "training timeout patch"
  );
  fs.writeFileSync(appServicePath, next, "utf8");
  console.log("Applied v1.2.8 training timeout patch");
} else if (oldCount === 0 && newCount === 1) {
  console.log("v1.2.8 training timeout patch already applied");
} else {
  throw new Error(
    `training timeout patch: unexpected state old=${oldCount} new=${newCount}`
  );
}
