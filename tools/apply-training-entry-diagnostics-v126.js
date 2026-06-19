const fs = require("fs");
const path = require("path");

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

const source = fs.readFileSync(appServicePath, "utf8");

const lockBefore = "let C=uni.createInnerAudioContext();function _";
const lockAfter = "let C=uni.createInnerAudioContext(),S=!1;function _";

const startTrainBefore =
  'function E(){return __async(this,null,(function*(){if(!uni.getStorageSync("isVisitor"))if(0!==s.value||0!==u.value){if(s.value&&0===u.value)return uni.showToast({title:"恭喜您完成单词识记!",icon:"none",duration:2e3}),void uni.switchTab({url:"/pages/home/home"});if(u.value&&u.value%5==0){p.value=!0;const e=f.value.filter((e=>"know"===e.button||"unknow"===e.button)),t=uni.getStorageSync("curPacket"),n=yield((e={})=>ve.post("/PrePracticeWord",e))({detailDtos:e,studentPackageId:t.studentPackageId});n&&n.data&&n.data[0]&&n.data[0].prePracticeWordId&&uni.navigateTo({url:`/pages/words/study?prePracticeId=${n.data[0].prePracticeWordId}`}),p.value=!1}else uni.showToast({title:"不会的单词个数只能是5的倍数!",icon:"none",duration:2e3})}else uni.showToast({title:"请选择识记的单词!",icon:"none",duration:2e3})}))}';

const startTrainAfter =
  'function E(){return __async(this,null,(function*(){if(uni.getStorageSync("isVisitor"))return;if(0===s.value&&0===u.value)return void uni.showToast({title:"请选择识记的单词!",icon:"none",duration:2e3});if(s.value&&0===u.value)return uni.showToast({title:"恭喜您完成单词识记!",icon:"none",duration:2e3}),void uni.switchTab({url:"/pages/home/home"});if(!u.value||u.value%5!=0)return void uni.showToast({title:"不会的单词个数只能是5的倍数!",icon:"none",duration:2e3});if(S)return t("log","at pages/words/words.vue:diagnostic","train_start_ignored_busy",{know:s.value,unknow:u.value}),void uni.showToast({title:"正在进入训练，请稍候",icon:"none",duration:1500});S=!0,p.value=!0;const e=Date.now();let n=!1;const a=setTimeout((()=>{n=!0,S=!1,p.value=!1,t("log","at pages/words/words.vue:diagnostic","train_start_timeout",{know:s.value,unknow:u.value,elapsed:Date.now()-e}),uni.showToast({title:"训练启动超时，请重试",icon:"none",duration:2e3})}),12e3);try{const r=f.value.filter((e=>"know"===e.button||"unknow"===e.button)),o=uni.getStorageSync("curPacket")||{};t("log","at pages/words/words.vue:diagnostic","train_start_click",{selected:r.length,know:s.value,unknow:u.value,studentPackageId:o.studentPackageId||""});const i=yield((e={})=>ve.post("/PrePracticeWord",e))({detailDtos:r,studentPackageId:o.studentPackageId}),l=i&&i.data&&i.data[0]&&i.data[0].prePracticeWordId;t("log","at pages/words/words.vue:diagnostic","train_start_response",{status:i&&i.status,dataCount:i&&i.data&&i.data.length||0,prePracticeWordId:l||""}),l?uni.navigateTo({url:`/pages/words/study?prePracticeId=${l}`,success(){t("log","at pages/words/words.vue:diagnostic","train_navigate_success",{prePracticeWordId:l})},fail(e){t("log","at pages/words/words.vue:diagnostic","train_navigate_fail",{prePracticeWordId:l,error:e&&e.errMsg||String(e||"")}),uni.showToast({title:"训练页打开失败，请重试",icon:"none",duration:2e3})}}):(t("log","at pages/words/words.vue:diagnostic","train_start_invalid_response",{status:i&&i.status||"",hasData:!!(i&&i.data)}),uni.showToast({title:"训练创建失败，请重试",icon:"none",duration:2e3}))}catch(r){t("log","at pages/words/words.vue:diagnostic","train_start_error",{error:r&&r.message||String(r||"")}),uni.showToast({title:"训练启动失败，请重试",icon:"none",duration:2e3})}finally{clearTimeout(a),n||(S=!1,p.value=!1)}}))}';

let next = source;

if (!next.includes("train_start_timeout")) {
  if (!next.includes(lockBefore)) {
    throw new Error("Failed to locate words page audio context declaration");
  }
  if (!next.includes(startTrainBefore)) {
    throw new Error("Failed to locate words page start-training function");
  }
  next = next.replace(lockBefore, lockAfter);
  next = next.replace(startTrainBefore, startTrainAfter);
}

if (next === source) {
  console.log("training-entry diagnostics already present");
} else {
  fs.writeFileSync(appServicePath, next, "utf8");
  console.log("training-entry diagnostics applied");
}
