const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { routeDiagnostics } = require("./apply-route-diagnostics-v126");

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
  "__wwccRouteDiag",
  "route-diagnostic",
  "ui_api_call",
  "ui_api_success",
  "ui_api_fail",
  "ui_api_complete",
  'if(!(u||l||c))',
  "Object.getOwnPropertyDescriptors",
  "Object.create",
  "Object.keys",
  "u&&(f.success",
  "l&&(f.fail",
  "c&&(f.complete",
  '"function"==typeof t.then',
  "navigateTo",
  "redirectTo",
  "reLaunch",
  "showToast",
  "showModal",
  "errMsg",
  "Date.now()",
];

for (const marker of requiredMarkers) {
  assert(appService.includes(marker), `missing route diagnostic marker: ${marker}`);
}

const guardCount = appService.match(/__wwccRouteDiag=1/g) || [];
assert.strictEqual(guardCount.length, 1, "route diagnostics should be installed once");

function createContext(uni) {
  const logs = [];
  return {
    logs,
    context: {
      Date,
      Promise,
      String,
      uni,
      t(level, location, event, payload) {
        logs.push({ level, location, event, payload });
      },
    },
  };
}

function countLogs(logs, event, api) {
  return logs.filter((entry) => entry.event === event && entry.payload.api === api).length;
}

async function exerciseRuntimeWrapper() {
  {
    const uni = {};
    const { logs, context } = createContext(uni);
    const receiver = { tag: "receiver" };
    let promiseOptions;
    let promiseThis;
    let navigateCalls = 0;
    const promise = Promise.resolve("ok");

    uni.navigateTo = function(options) {
      navigateCalls += 1;
      promiseThis = this;
      promiseOptions = options;
      return promise;
    };
    uni.showToast = function() {};
    uni.redirectTo = function() {};
    uni.reLaunch = function() {};
    uni.showModal = function() {};

    vm.runInNewContext(routeDiagnostics, context);
    vm.runInNewContext(routeDiagnostics, context);

    const options = { url: "/pages/words/study" };
    const returnedPromise = uni.navigateTo.call(receiver, options);
    assert.strictEqual(returnedPromise, promise, "wrapper must return original promise");
    assert.strictEqual(promiseOptions, options, "no-callback options must keep object identity");
    assert.strictEqual(promiseThis, receiver, "original API this must be preserved");
    assert.strictEqual(navigateCalls, 1, "guard must prevent duplicate wrapping");
    assert(!("success" in promiseOptions), "must not add missing success callback");
    assert(!("fail" in promiseOptions), "must not add missing fail callback");
    assert(!("complete" in promiseOptions), "must not add missing complete callback");
    await returnedPromise;
    await Promise.resolve();

    assert.strictEqual(countLogs(logs, "ui_api_call", "navigateTo"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_success", "navigateTo"), 1);
  }

  {
    const uni = {};
    const { logs, context } = createContext(uni);
    const receiver = { tag: "receiver" };
    const proto = { inheritedValue: "from-prototype" };
    let rawOptions;
    let successThis;
    let successArg;
    let successReturn;
    let completeThis;
    let completeArg;
    let completeReturn;
    let getterReads = 0;

    uni.showModal = function(options) {
      rawOptions = options;
      successReturn = options.success.call(this, { ok: true });
      completeReturn = options.complete.call(this, { done: true });
      return "modal-ret";
    };
    uni.navigateTo = function() {};
    uni.showToast = function() {};
    uni.redirectTo = function() {};
    uni.reLaunch = function() {};

    vm.runInNewContext(routeDiagnostics, context);

    const options = Object.create(proto);
    options.title = "Confirm";
    Object.defineProperty(options, "content", {
      enumerable: true,
      get() {
        getterReads += 1;
        return "Unfinished training exists";
      },
    });
    options.success = function(payload) {
      successThis = this;
      successArg = payload;
      return "success-ret";
    };
    options.complete = function(payload) {
      completeThis = this;
      completeArg = payload;
      return "complete-ret";
    };

    const modalReturn = uni.showModal.call(receiver, options);
    assert.strictEqual(modalReturn, "modal-ret");
    assert.notStrictEqual(rawOptions, options, "callback options are cloned so callbacks can be wrapped");
    assert.strictEqual(Object.getPrototypeOf(rawOptions), proto, "options prototype must be preserved");
    assert.strictEqual(rawOptions.inheritedValue, "from-prototype");
    assert.strictEqual(typeof Object.getOwnPropertyDescriptor(rawOptions, "content").get, "function");
    assert("success" in rawOptions, "existing success must be preserved");
    assert(!("fail" in rawOptions), "missing fail callback must not be added");
    assert("complete" in rawOptions, "existing complete must be preserved");
    assert.strictEqual(successThis, receiver, "success this must be preserved");
    assert.deepStrictEqual(successArg, { ok: true });
    assert.strictEqual(successReturn, "success-ret", "success return value must be preserved");
    assert.strictEqual(completeThis, receiver, "complete this must be preserved");
    assert.deepStrictEqual(completeArg, { done: true });
    assert.strictEqual(completeReturn, "complete-ret", "complete return value must be preserved");
    assert(getterReads >= 1, "logging may read content but clone must preserve descriptor");
    assert.strictEqual(countLogs(logs, "ui_api_call", "showModal"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_success", "showModal"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_complete", "showModal"), 1);
  }

  {
    const uni = {};
    const { logs, context } = createContext(uni);
    const receiver = { tag: "receiver" };
    let failArg;
    let failReturn;
    let toastOptions;

    uni.navigateTo = function(options) {
      failReturn = options.fail.call(this, { errMsg: "route fail" });
    };
    uni.showToast = function(options) {
      toastOptions = options;
      return "toast-ret";
    };
    uni.redirectTo = function() {};
    uni.reLaunch = function() {};
    uni.showModal = function() {};

    vm.runInNewContext(routeDiagnostics, context);

    uni.navigateTo.call(receiver, {
      url: "/pages/words/study?prePracticeId=1",
      fail(payload) {
        failArg = payload;
        const toastReturn = uni.showToast({ title: "Training page failed", icon: "none" });
        assert.strictEqual(toastReturn, "toast-ret");
        return "fail-ret";
      },
    });
    assert.deepStrictEqual(failArg, { errMsg: "route fail" });
    assert.strictEqual(failReturn, "fail-ret", "fail return value must be preserved");
    assert.strictEqual(toastOptions.title, "Training page failed");
    assert.strictEqual(countLogs(logs, "ui_api_call", "navigateTo"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_fail", "navigateTo"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_call", "showToast"), 1);
  }

  {
    const uni = {};
    const { logs, context } = createContext(uni);
    const rejected = Promise.reject(new Error("blocked"));
    let redirectOptions;
    let relaunchOptions;

    uni.redirectTo = function(options) {
      redirectOptions = options;
      return rejected;
    };
    uni.reLaunch = function(options) {
      relaunchOptions = options;
      return "relaunch-ret";
    };
    uni.navigateTo = function() {};
    uni.showToast = function() {};
    uni.showModal = function() {};

    vm.runInNewContext(routeDiagnostics, context);

    const redirectReturn = uni.redirectTo({ url: "/pages/login/index" });
    assert.strictEqual(redirectReturn, rejected);
    await redirectReturn.catch(() => {});
    await Promise.resolve();
    assert.strictEqual(redirectOptions.url, "/pages/login/index");

    const relaunchReturn = uni.reLaunch({ url: "/pages/home/index" });
    assert.strictEqual(relaunchReturn, "relaunch-ret");
    assert.strictEqual(relaunchOptions.url, "/pages/home/index");

    assert.strictEqual(countLogs(logs, "ui_api_call", "redirectTo"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_fail", "redirectTo"), 1);
    assert.strictEqual(countLogs(logs, "ui_api_call", "reLaunch"), 1);
  }
}

exerciseRuntimeWrapper()
  .then(() => {
    console.log("route diagnostics tests passed");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
