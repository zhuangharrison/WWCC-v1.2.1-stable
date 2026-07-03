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

function applyTransition(text, oldNeedle, newNeedle, label) {
  const oldCount = count(text, oldNeedle);
  const newCount = count(text, newNeedle);

  if (oldCount === 1 && newCount === 0) {
    return {
      changed: true,
      text: replaceOnce(text, oldNeedle, newNeedle, label),
    };
  }

  if (oldCount === 0 && newCount === 1) {
    return { changed: false, text };
  }

  throw new Error(
    `${label}: unexpected state old=${oldCount} new=${newCount}`
  );
}

const rawPrintStore =
  'function y(){uni.setStorage({key:"curPrintWord",data:f.value,success:function(){uni.navigateTo({url:"/pages/about/printerapp"})}})}';
const sanitizedPrintStore =
  'function y(){const e=(f.value||[]).map((e=>({word:e&&e.word?String(e.word):"",chinese:e&&e.chinese?String(e.chinese):""})));uni.setStorage({key:"curPrintWord",data:e,success:function(){uni.navigateTo({url:"/pages/about/printerapp"})},fail:function(){uni.showToast({title:"\\u6253\\u5370\\u6570\\u636e\\u51c6\\u5907\\u5931\\u8d25, \\u8bf7\\u91cd\\u8bd5",icon:"none",duration:2e3})}})}';
const printerOnShowOld =
  't&&(i.value=e.data,this.$forceUpdate())';
const printerOnShowNew = 't&&(i.value=e.data)';

const source = fs.readFileSync(appServicePath, "utf8");

const printStoreResult = applyTransition(
  source,
  rawPrintStore,
  sanitizedPrintStore,
  "print sanitize storage patch"
);
const printerOnShowResult = applyTransition(
  printStoreResult.text,
  printerOnShowOld,
  printerOnShowNew,
  "print sanitize onShow patch"
);

if (printStoreResult.changed || printerOnShowResult.changed) {
  fs.writeFileSync(appServicePath, printerOnShowResult.text, "utf8");
  console.log("Applied v1.2.8 print sanitize patch");
} else {
  console.log("v1.2.8 print sanitize patch already applied");
}
