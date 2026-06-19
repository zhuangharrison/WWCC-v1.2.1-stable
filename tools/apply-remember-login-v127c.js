const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appServicePath = path.join(
  root,
  'simpleDemo',
  'src',
  'main',
  'assets',
  'apps',
  '__UNI__AE20757',
  'www',
  'app-service.js'
);

function replaceOnce(text, search, replacement, label) {
  const count = text.split(search).length - 1;
  if (count !== 1) {
    throw new Error(`${label}: expected 1 match, got ${count}`);
  }
  return text.replace(search, replacement);
}

let text = fs.readFileSync(appServicePath, 'utf8');
if (text.includes('WWCC_REMEMBER_LOGIN_KEY="wwcc.rememberLogin.v1"')) {
  console.log('v1.2.7c remember-login patch already applied');
  process.exit(0);
}

const helperMarker =
  'Ne=(e={})=>ve.post("/PrePracticeWord/detail/getList",e);const Te=';
const helpers =
  'Ne=(e={})=>ve.post("/PrePracticeWord/detail/getList",e);' +
  'const WWCC_REMEMBER_LOGIN_KEY="wwcc.rememberLogin.v1",WWCC_REMEMBER_LOGIN_TTL=7776e6,WWCC_REMEMBER_LOGIN_SALT="wwcc-remember-login-v127c";' +
  'function wwccRememberSafeDeviceId(){let e="";try{"undefined"!=typeof plus&&plus.device&&plus.device.uuid&&(e=plus.device.uuid)}catch(t){}try{if("undefined"!=typeof plus&&plus.android){const t=plus.android.runtimeMainActivity(),n=t&&t.getContentResolver&&t.getContentResolver(),a=plus.android.importClass("android.provider.Settings$Secure"),r=a&&a.getString&&a.getString(n,"android_id");r&&(e=r)}}catch(t){}return e?e+"|"+WWCC_REMEMBER_LOGIN_SALT:""}' +
  'function wwccRememberHash(e){let t=2166136261;const n=String(e||"");for(let e=0;e<n.length;e++)t^=n.charCodeAt(e),t+=(t<<1)+(t<<4)+(t<<7)+(t<<8)+(t<<24);return("00000000"+(t>>>0).toString(16)).slice(-8)}' +
  'function wwccRememberEncode(e){try{return btoa(unescape(encodeURIComponent(String(e||""))))}catch(t){return String(e||"")}}' +
  'function wwccRememberDecode(e){try{return decodeURIComponent(escape(atob(String(e||""))))}catch(t){return""}}' +
  'function wwccRememberCrypt(e,t){const n=wwccRememberHash(t);let a="",r=wwccRememberEncode(e);for(let e=0;e<r.length;e++){const t=r.charCodeAt(e)^n.charCodeAt(e%n.length);a+=("0"+t.toString(16)).slice(-2)}return a}' +
  'function wwccRememberDecrypt(e,t){const n=wwccRememberHash(t),a=String(e||"");let r="";if(!/^[0-9a-f]*$/i.test(a)||a.length%2)return null;for(let e=0;e<a.length;e+=2){const o=parseInt(a.slice(e,e+2),16)^n.charCodeAt(e/2%n.length);r+=String.fromCharCode(o)}return wwccRememberDecode(r)}' +
  'function wwccRememberMac(e,t){return wwccRememberHash([e.v,e.userName,e.pwd,e.savedAt,t].join("|"))}' +
  'function wwccClearRememberLogin(){try{uni.removeStorageSync(WWCC_REMEMBER_LOGIN_KEY)}catch(e){}}' +
  'function wwccSaveRememberLogin(e,t){try{const n=wwccRememberSafeDeviceId();if(!n)return wwccClearRememberLogin(),!1;const a={v:1,userName:String(e||""),pwd:wwccRememberCrypt(String(t||""),n),savedAt:Date.now(),ttlDays:90};return a.mac=wwccRememberMac(a,n),uni.setStorageSync(WWCC_REMEMBER_LOGIN_KEY,a),!0}catch(n){return!1}}' +
  'function wwccReadRememberLogin(){try{const e=uni.getStorageSync(WWCC_REMEMBER_LOGIN_KEY),t=wwccRememberSafeDeviceId();if(!e||"object"!=typeof e||1!==e.v||!e.userName||!e.savedAt||!t)return null;if(Date.now()-Number(e.savedAt)>WWCC_REMEMBER_LOGIN_TTL)return wwccClearRememberLogin(),null;if(e.mac!==wwccRememberMac(e,t))return wwccClearRememberLogin(),null;const n=wwccRememberDecrypt(e.pwd,t);return null===n?(wwccClearRememberLogin(),null):{userName:e.userName,password:n}}catch(e){return wwccClearRememberLogin(),null}}' +
  'const Te=';
text = replaceOnce(text, helperMarker, helpers, 'inject remember-login helpers');

text = replaceOnce(
  text,
  ':(uni.removeStorage({key:"loginToken",success:function(){},fail:function(){}}),!e.hideErrorToast&&uni.showToast({icon:"none",title:a.data.msg||"请求错误"}),n(a))',
  ':(!e.hideErrorToast&&uni.showToast({icon:"none",title:a.data&&a.data.msg||"请求错误"}),n(a))',
  'keep token on non-401 response'
);

text = replaceOnce(
  text,
  'fail(t){o?n(t):(uni.removeStorage({key:"loginToken",success:function(){},fail:function(){}}),uni.showToast({icon:"none",title:"网络错误，请求超时"}),n(t))}',
  'fail(t){o?n(t):(uni.showToast({icon:"none",title:"网络错误，请求超时"}),n(t))}',
  'keep token on request failure'
);

text = replaceOnce(
  text,
  'D=e.ref(""),v=e.ref("");function b(){uni.navigateTo({url:"/pages/login/register"})}function y(){uni.navigateTo({url:"/pages/login/reset"})}',
  'D=e.ref(""),v=e.ref(""),Rr=e.ref(!1),zr=e.ref(!1);function b(){uni.navigateTo({url:"/pages/login/register"})}function y(){uni.navigateTo({url:"/pages/login/reset"})}function R(){Rr.value=!Rr.value}',
  'add login remember refs'
);

text = replaceOnce(
  text,
  'function C(){uni.clearStorageSync(),function(){try{const n=plus.android.runtimeMainActivity().getCacheDir();',
  'function C(){["curPacket","curSpeech","curTrainWord","curPrintWord","wordReforce","reportData","stoeTrainOne","curBlueDevice"].forEach((e=>{try{uni.removeStorageSync(e)}catch(t){}})),function(){try{const n=plus.android.runtimeMainActivity().getCacheDir();',
  'make login clear-cache storage-scoped'
);

text = replaceOnce(
  text,
  'function _(){return __async(this,null,(function*(){uni.clearStorageSync();if(!/^1[3-9]\\d{9}$/.test(o.value))',
  'function _(){return __async(this,null,(function*(){if(!/^1[3-9]\\d{9}$/.test(o.value))',
  'remove login clearStorageSync'
);

text = replaceOnce(
  text,
  'let t=e.data.token,a=e.data.loginUserVo,r=e.data.pronunciationType,o="1"===String(r)?1:0;try{yield E("loginToken",t),yield E("loginUser",a),yield E("isVisitor",!1),yield E("soundType",o)}',
  'let t=e.data.token,a=e.data.loginUserVo,r=e.data.pronunciationType,q="1"===String(r)?1:0;try{yield E("loginToken",t),yield E("loginUser",a),yield E("isVisitor",!1),yield E("soundType",q)}',
  'avoid account ref shadow during login'
);

text = replaceOnce(
  text,
  'catch(n){uni.showToast({title:"token存储失败",icon:"none",duration:2e3})}uni.switchTab({url:"/pages/home/home"})}else uni.showToast({title:e.message||"登录失败",icon:"none",duration:2e3});s.value=!1,t("log","at pages/login/login.vue:204","res",e)}))}',
  'catch(n){uni.showToast({title:"token存储失败",icon:"none",duration:2e3})}Rr.value?wwccSaveRememberLogin(o.value,i.value):wwccClearRememberLogin(),uni.switchTab({url:"/pages/home/home"})}else uni.showToast({title:e.message||"登录失败",icon:"none",duration:2e3});s.value=!1,t("log","at pages/login/login.vue:204","loginStatus",e&&e.status)}))}',
  'save remember login and redact login log'
);

text = replaceOnce(
  text,
  'return r((()=>{let e=uni.getAppBaseInfo();e&&e.appVersion&&(u.value=e.appVersion,t("log","at pages/login/login.vue:110","appInfo",e))})),(t,a)=>',
  'return r((()=>{try{if(uni.getStorageSync("loginToken")&&uni.getStorageSync("loginUser"))return void(zr.value||(zr.value=!0,uni.switchTab({url:"/pages/home/home"})))}catch(n){}const a=wwccReadRememberLogin();a&&(o.value=a.userName||"",i.value=a.password||"",Rr.value=!0);let e=uni.getAppBaseInfo();e&&e.appVersion&&(u.value=e.appVersion,t("log","at pages/login/login.vue:110","appInfo",e))})),(t,a)=>',
  'login onShow remember fill and session guard'
);

text = replaceOnce(
  text,
  'e.createElementVNode("view",{onClick:y,style:{"margin-right":"30px"}},"忘记密码?"),e.createElementVNode("view",{onClick:C},"清除缓存")',
  'e.createElementVNode("view",{onClick:y,style:{"margin-right":"30px"}},"忘记密码?"),e.createElementVNode("view",{onClick:R,style:{"margin-right":"30px"}},e.toDisplayString(Rr.value?"已记住账号":"记住账号"),1),e.createElementVNode("view",{onClick:C},"清除缓存")',
  'add login remember toggle'
);

text = replaceOnce(
  text,
  'function w(){uni.removeStorage({key:"loginToken",success:function(){uni.reLaunch({url:"/pages/login/login"})},fail:function(){uni.showToast({title:"清除loginToken失败",icon:"none",duration:2e3})}})}',
  'function w(){wwccClearRememberLogin(),uni.removeStorage({key:"loginToken",success:function(){uni.reLaunch({url:"/pages/login/login"})},fail:function(){uni.showToast({title:"清除loginToken失败",icon:"none",duration:2e3})}})}',
  'clear remember login on logout'
);

text = replaceOnce(
  text,
  'd=e.ref(null),p=e.ref(6e4),h=e.ref(!1);function f(){return __async(this,null,(function*(){if(!/^1[3-9]\\d{9}$/.test(a.value))',
  'd=e.ref(null),p=e.ref(6e4),h=e.ref(!1),Rr=e.ref(!1);function f(){return __async(this,null,(function*(){if(!/^1[3-9]\\d{9}$/.test(a.value))',
  'add register remember ref'
);

text = replaceOnce(
  text,
  'uni.setStorage({key:"loginToken",data:t}),uni.setStorage({key:"loginUser",data:n}),uni.setStorageSync("isVisitor",!1),uni.switchTab({url:"/pages/home/home"})',
  'uni.setStorage({key:"loginToken",data:t}),uni.setStorage({key:"loginUser",data:n}),uni.setStorageSync("isVisitor",!1),Rr.value?wwccSaveRememberLogin(a.value,i.value):wwccClearRememberLogin(),uni.switchTab({url:"/pages/home/home"})',
  'save remember login after register-login'
);

text = replaceOnce(
  text,
  'e.createElementVNode("view",{class:"btn-register",onClick:f},',
  'e.createElementVNode("view",{class:"check-box"},[e.createVNode(w,{modelValue:Rr.value,"onUpdate:modelValue":o[6]||(o[6]=e=>Rr.value=e),shape:"square"},{default:e.withCtx((()=>[e.createElementVNode("text",null,"记住账号")])) ,_:1},8,["modelValue"])]),e.createElementVNode("view",{class:"btn-register",onClick:f},',
  'add register remember checkbox'
);

fs.writeFileSync(appServicePath, text, 'utf8');
console.log('Applied v1.2.7c remember-login patch');
