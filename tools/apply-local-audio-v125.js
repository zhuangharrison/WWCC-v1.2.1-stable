const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const workspaceRoot = path.resolve(__dirname, "..");
const appServicePath = path.join(
  workspaceRoot,
  "simpleDemo",
  "src",
  "main",
  "assets",
  "apps",
  "__UNI__AE20757",
  "www",
  "app-service.js"
);
const fragmentPath = path.join(__dirname, "local-audio-v125-segment.jsfrag");
const startAnchor =
  'let Dt=uni.getStorageSync("soundType"),vt=uni.createInnerAudioContext(),gateCAudioPlaySeq=0;';
const legacyEndAnchor = ',Ct=((e="needLogin")=>';
const patchedEndAnchor = 'const Ct=((e="needLogin")=>';
const expectedBaselineHashes = new Set([
  "e0fe444416026ecba11a1e5acfc744ce157784bf641b48bae9c8dba3285d747a",
  "8eb36d27157b5074621734885d2644334422d957b9a89db117046993a762b875"
]);
const patchMarker =
  'gateCAudioPermissionMethodName="requestAudioReadPermissionIfNeeded"';

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const source = fs.readFileSync(appServicePath, "utf8");
const fragment = fs
  .readFileSync(fragmentPath, "utf8")
  .replace(/^\uFEFF/, "")
  .replace(/\r\n/g, "\n")
  .replace(/\s+$/, "") + "\n";

const start = source.indexOf(startAnchor);
let end = source.indexOf(patchedEndAnchor, start);
let suffix = "";
if (end >= 0) {
  suffix = source.slice(end);
} else {
  end = source.indexOf(legacyEndAnchor, start);
  if (end >= 0) {
    suffix = "const " + source.slice(end + 1);
  }
}
if (start < 0 || end < 0 || end <= start) {
  throw new Error("Failed to locate app-service audio anchors");
}

const currentSegment = source.slice(start, end);
if (currentSegment === fragment) {
  console.log("local-audio-v125 patch already present");
  process.exit(0);
}

const currentHash = sha256(currentSegment);
if (!source.includes(patchMarker) && !expectedBaselineHashes.has(currentHash)) {
  throw new Error(
    `Baseline mismatch for app-service audio segment: ${currentHash}`
  );
}

const nextSource = source.slice(0, start) + fragment + suffix;
fs.writeFileSync(appServicePath, nextSource, "utf8");
console.log("local-audio-v125 patch applied");
