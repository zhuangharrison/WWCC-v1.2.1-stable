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
  "train_start_error",
  "train_start_ignored_busy",
  "train_navigate_success",
  "train_navigate_fail",
  "正在进入训练，请稍候",
  "训练启动超时，请重试",
  "训练创建失败，请重试",
  "训练启动失败，请重试",
  've.post("/PrePracticeWord"',
  "setTimeout((()=>{n=!0,S=!1,p.value=!1",
  "}),12e3)",
  "let C=uni.createInnerAudioContext(),S=!1;function _",
];

for (const marker of requiredMarkers) {
  assert(
    appService.includes(marker),
    `missing training-entry diagnostic marker: ${marker}`
  );
}

console.log("training-entry diagnostics tests passed");
