const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const appService = fs.readFileSync(
  path.join(
    root,
    "simpleDemo",
    "src",
    "main",
    "assets",
    "apps",
    "__UNI__AE20757",
    "www",
    "app-service.js"
  ),
  "utf8"
);
const buildGradle = fs.readFileSync(path.join(root, "simpleDemo", "build.gradle"), "utf8");
const dcloudControl = fs.readFileSync(
  path.join(root, "simpleDemo", "src", "main", "assets", "data", "dcloud_control.xml"),
  "utf8"
);
const resourceGuard = fs.readFileSync(
  path.join(
    root,
    "simpleDemo",
    "src",
    "main",
    "java",
    "com",
    "c8codex",
    "forgetMe",
    "DCloudResourceGuard.java"
  ),
  "utf8"
);

function count(haystack, needle) {
  return haystack.split(needle).length - 1;
}

assert(appService.includes('WWCC_REMEMBER_LOGIN_KEY="wwcc.rememberLogin.v1"'));
assert(appService.includes("function wwccSaveRememberLogin("));
assert(appService.includes("function wwccReadRememberLogin("));
assert(appService.includes("function wwccClearRememberLogin("));
assert(appService.includes("wwccRememberSafeDeviceId()"));
assert(appService.includes("wwccRememberMac("));
assert(appService.includes('pwd:wwccRememberCrypt(String(t||""),n)'));
assert(appService.includes("if(!n)return wwccClearRememberLogin(),!1"));
assert(appService.includes('if(!e||"object"!=typeof e||1!==e.v||!e.userName||!e.savedAt||!t)return null'));
assert(appService.includes("if(e.mac!==wwccRememberMac(e,t))return wwccClearRememberLogin(),null"));

assert(!appService.includes("function _(){return __async(this,null,(function*(){uni.clearStorageSync();"));
assert(!appService.includes("function C(){uni.clearStorageSync()"));
assert(appService.includes('curPacket","curSpeech","curTrainWord"'));

assert(appService.includes("Rr.value?wwccSaveRememberLogin(o.value,i.value):wwccClearRememberLogin()"));
assert(appService.includes("Rr.value?wwccSaveRememberLogin(a.value,i.value):wwccClearRememberLogin()"));
assert(appService.includes('Rr.value?"\u5df2\u8bb0\u4f4f\u8d26\u53f7":"\u8bb0\u4f4f\u8d26\u53f7"'));
assert(appService.includes("modelValue:Rr.value"));

assert(appService.includes('uni.getStorageSync("loginToken")&&uni.getStorageSync("loginUser")'));
assert(appService.includes('wwccReadRememberLogin();a&&(o.value=a.userName||"",i.value=a.password||"",Rr.value=!0)'));

assert(!appService.includes('"res",e)}))}function E('));
assert(appService.includes('"loginStatus",e&&e.status'));

assert(!appService.includes(':(uni.removeStorage({key:"loginToken",success:function(){},fail:function(){}}),!e.hideErrorToast'));
assert(!appService.includes('fail(t){o?n(t):(uni.removeStorage({key:"loginToken",success:function(){},fail:function(){}}),uni.showToast'));
assert(appService.includes('401===a.statusCode?(uni.removeStorage({key:"loginToken"'));
assert(appService.includes('a.data&&a.data.msg||"\u8bf7\u6c42\u9519\u8bef"'));
assert(appService.includes('fail(t){o?n(t):(uni.showToast({icon:"none",title:"\u7f51\u7edc\u9519\u8bef\uff0c\u8bf7\u6c42\u8d85\u65f6"}),n(t))}'));
assert.strictEqual(count(appService, 'removeStorage({key:"loginToken"'), 2);

assert(buildGradle.includes("versionCode 131"));
assert(buildGradle.includes('versionName "1.2.8"'));
assert(dcloudControl.includes('appver="1.2.8"'));
assert(resourceGuard.includes("1.2.8-20260702-timeout-print-fix1"));

console.log("remember-login v1.2.8 checks passed");
