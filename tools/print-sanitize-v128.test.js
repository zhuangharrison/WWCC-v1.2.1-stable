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

const rawPrintStore =
  'function y(){uni.setStorage({key:"curPrintWord",data:f.value,success:function(){uni.navigateTo({url:"/pages/about/printerapp"})}})}';
const sanitizedPrintStore =
  'function y(){const e=(f.value||[]).map((e=>({word:e&&e.word?String(e.word):"",chinese:e&&e.chinese?String(e.chinese):""})));uni.setStorage({key:"curPrintWord",data:e,success:function(){uni.navigateTo({url:"/pages/about/printerapp"})},fail:function(){uni.showToast({title:"\\u6253\\u5370\\u6570\\u636e\\u51c6\\u5907\\u5931\\u8d25, \\u8bf7\\u91cd\\u8bd5",icon:"none",duration:2e3})}})}';
const printerOnShowOld =
  't&&(i.value=e.data,this.$forceUpdate())';
const printerOnShowNew = 't&&(i.value=e.data)';
const printerDtoPrintEntry =
  'data:e.dtos,success:function(){uni.navigateTo({url:"/pages/about/printerapp"})}})';

assert(
  !appService.includes(rawPrintStore),
  "raw study print storage should be removed"
);
assert.strictEqual(
  count(appService, sanitizedPrintStore),
  1,
  "sanitized study print storage should exist exactly once"
);
assert(
  appService.includes(
    'fail:function(){uni.showToast({title:"\\u6253\\u5370\\u6570\\u636e\\u51c6\\u5907\\u5931\\u8d25, \\u8bf7\\u91cd\\u8bd5",icon:"none",duration:2e3})}'
  ),
  "print sanitize storage failure callback should exist"
);
assert(
  !appService.includes(printerOnShowOld),
  "printerapp forceUpdate branch should be removed"
);
assert.strictEqual(
  count(appService, printerOnShowNew),
  1,
  "printerapp data assignment should remain exactly once"
);
assert(
  appService.includes("_gateCAudioContext"),
  "audio gate context should remain"
);
assert.strictEqual(
  count(appService, printerDtoPrintEntry),
  2,
  "other dto-based print entries should remain"
);

console.log("print-sanitize v128 checks passed");
