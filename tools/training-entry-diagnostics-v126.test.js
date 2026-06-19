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

const requiredMarkers = [
  "train_start_click",
  "train_start_response",
  "train_start_invalid_response",
  "train_start_timeout",
  "train_start_late_response_ignored",
  "train_start_error",
  "train_start_ignored_busy",
  "train_route_timeout",
  "train_route_success",
  "train_route_fail",
  "train_route_complete",
  "\\u6b63\\u5728\\u8fdb\\u5165\\u8bad\\u7ec3\\uff0c\\u8bf7\\u7a0d\\u5019",
  "\\u8bad\\u7ec3\\u542f\\u52a8\\u8d85\\u65f6\\uff0c\\u8bf7\\u91cd\\u8bd5",
  "\\u9875\\u9762\\u521d\\u59cb\\u5316\\u4e2d\\uff0c\\u8bf7\\u91cd\\u8bd5",
  "\\u8bad\\u7ec3\\u521b\\u5efa\\u5931\\u8d25\\uff0c\\u8bf7\\u91cd\\u8bd5",
  "\\u8bad\\u7ec3\\u542f\\u52a8\\u5931\\u8d25\\uff0c\\u8bf7\\u91cd\\u8bd5",
  "\\u8bad\\u7ec3\\u9875\\u6253\\u5f00\\u5931\\u8d25\\uff0c\\u8bf7\\u91cd\\u8bd5",
  "\\u63d0\\u793a",
  've.post("/PrePracticeWord"',
  "setTimeout((()=>{n=!0,t(\"log\"",
  "}),12e3)",
  "}),8e3),uni.navigateTo",
  "uni.showModal({title:\"\\u63d0\\u793a\"",
  "let C=uni.createInnerAudioContext(),S=!1;function _",
];

for (const marker of requiredMarkers) {
  assert(
    appService.includes(marker),
    `missing training-entry diagnostic marker: ${marker}`
  );
}

console.log("training-entry diagnostics tests passed");
