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

const marker = "__wwccRouteDiag";
const needle = 'function t(e,t,...n){uni.__log__&&uni.__log__(e,t,...n)}';
const nextNeedle = "try{globalThis.__gateCAudioBootTs";
const routeDiagnostics =
  'try{!function(){if("undefined"==typeof uni||!uni||uni.__wwccRouteDiag)return;uni.__wwccRouteDiag=1;function e(e,n,a,r){try{t("log","at app-service.js:route-diagnostic",e,{api:n,url:a&&a.url||"",title:a&&a.title||"",content:a&&a.content||"",errMsg:r||a&&a.errMsg||"",time:Date.now()})}catch(o){}}function n(t,n,a,r){return function(){const o=arguments&&arguments[0],i=o&&o.errMsg?o.errMsg:"";e(t,n,a,i);return"function"==typeof r?r.apply(this,arguments):void 0}}function a(t,n,a){t&&"function"==typeof t.then&&t.then((function(){e("ui_api_success",n,a)}),(function(t){e("ui_api_fail",n,a,t&&t.errMsg||t&&t.message||String(t||""))}))}function r(e){if("function"==typeof Object.create&&"function"==typeof Object.getPrototypeOf&&"function"==typeof Object.getOwnPropertyDescriptors&&"function"==typeof Object.defineProperties){const t=Object.create(Object.getPrototypeOf(e));return Object.defineProperties(t,Object.getOwnPropertyDescriptors(e)),t}const t={};return Object.keys(e).forEach((function(n){t[n]=e[n]})),t}["navigateTo","redirectTo","reLaunch","showToast","showModal"].forEach((function(o){const i=uni[o];"function"==typeof i&&(uni[o]=function(){const s=arguments[0];if(!s||"object"!=typeof s){e("ui_api_call",o,{});const n=i.apply(this,arguments);return a(n,o,{}),n}e("ui_api_call",o,s);const u=s.success,l=s.fail,c=s.complete;if(!(u||l||c)){const n=i.apply(this,arguments);return a(n,o,s),n}const f=r(s);return u&&(f.success=n("ui_api_success",o,s,u)),l&&(f.fail=n("ui_api_fail",o,s,l)),c&&(f.complete=n("ui_api_complete",o,s,c)),arguments[0]=f,i.apply(this,arguments)})}))}()}catch(n){}';

function applyRouteDiagnostics(source) {
  if (!source.includes(needle)) {
    throw new Error("logger function needle not found");
  }

  const insertAt = source.indexOf(needle) + needle.length;
  const nextAt = source.indexOf(nextNeedle, insertAt);
  if (nextAt < 0) {
    throw new Error("audio boot patch needle not found");
  }

  const existing = source.slice(insertAt, nextAt);
  return source.includes(marker)
    ? source.slice(0, insertAt) + routeDiagnostics + source.slice(nextAt)
    : source.slice(0, insertAt) + routeDiagnostics + existing + source.slice(nextAt);
}

if (require.main === module) {
  const source = fs.readFileSync(appServicePath, "utf8");
  const updated = applyRouteDiagnostics(source);

  fs.writeFileSync(appServicePath, updated);

  console.log(source.includes(marker) ? "route diagnostics updated" : "route diagnostics applied");
}

module.exports = {
  applyRouteDiagnostics,
  routeDiagnostics,
};
