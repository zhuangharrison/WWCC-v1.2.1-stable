const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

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
const activityPath = path.join(
  workspaceRoot,
  "simpleDemo",
  "src",
  "main",
  "java",
  "com",
  "c8codex",
  "forgetMe",
  "MyPandoraEntryActivity.java"
);
const source = fs.readFileSync(appServicePath, "utf8");
const activitySource = fs.readFileSync(activityPath, "utf8");
const fragmentPath = path.join(__dirname, "local-audio-v125-segment.jsfrag");
const fragmentSource =
  fs
    .readFileSync(fragmentPath, "utf8")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\s+$/, "") + "\n";

const startAnchor =
  'let Dt=uni.getStorageSync("soundType"),vt=uni.createInnerAudioContext(),gateCAudioPlaySeq=0;';
const legacyEndAnchor = ',Ct=((e="needLogin")=>';
const patchedEndAnchor = 'const Ct=((e="needLogin")=>';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolveFn, rejectFn) => {
    resolve = resolveFn;
    reject = rejectFn;
  });
  return { promise, resolve, reject };
}

function extractAudioSegment() {
  const start = source.indexOf(startAnchor);
  let end = source.indexOf(patchedEndAnchor, start);
  if (end < 0) {
    end = source.indexOf(legacyEndAnchor, start);
  }
  if (start < 0 || end < 0) {
    throw new Error("Failed to extract audio segment from app-service.js");
  }
  return source.slice(start, end);
}

function createScheduler() {
  let nextId = 1;
  const shortTimers = [];
  const longTimers = [];

  function removeTimer(collection, id) {
    const index = collection.findIndex((timer) => timer.id === id);
    if (index >= 0) {
      collection.splice(index, 1);
    }
  }

  return {
    setTimeout(fn, ms) {
      const timer = { id: nextId++, fn, ms: Number(ms || 0) };
      if (timer.ms <= 200) {
        shortTimers.push(timer);
      } else {
        longTimers.push(timer);
      }
      return timer.id;
    },
    clearTimeout(id) {
      removeTimer(shortTimers, id);
      removeTimer(longTimers, id);
    },
    async runShortTimers(limit = Infinity) {
      let count = 0;
      while (count < limit && shortTimers.length) {
        const timer = shortTimers.shift();
        timer.fn();
        count += 1;
        await Promise.resolve();
      }
      return count;
    },
    async runLongTimers(limit = Infinity) {
      let count = 0;
      while (count < limit && longTimers.length) {
        const timer = longTimers.shift();
        timer.fn();
        count += 1;
        await Promise.resolve();
      }
      return count;
    },
    pendingShortTimers() {
      return shortTimers.length;
    }
  };
}

async function flushMicrotasks(turns = 12) {
  for (let index = 0; index < turns; index += 1) {
    await Promise.resolve();
  }
}

function createHarness(options = {}) {
  const scheduler = createScheduler();
  const logs = [];
  const contexts = [];
  const metadataCalls = [];
  const downloadCalls = [];
  const fileInfoCalls = [];
  const permissionCalls = [];
  const localFiles = new Map(Object.entries(options.localFiles || {}));
  const tempFiles = new Map(Object.entries(options.tempFiles || {}));
  const permissionState = {
    sdkInt: 33,
    permission: "android.permission.READ_MEDIA_AUDIO",
    granted: true,
    requesting: false,
    deniedOnce: false,
    error: "",
    status: "granted",
    ...(options.permissionState || {})
  };

  function normalizePermissionState(extra = {}) {
    const granted = !!permissionState.granted;
    const requesting = !!permissionState.requesting;
    const deniedOnce = !!permissionState.deniedOnce;
    return {
      sdkInt: Number(permissionState.sdkInt || 33),
      permission: String(
        permissionState.permission || "android.permission.READ_MEDIA_AUDIO"
      ),
      granted,
      requesting,
      deniedOnce,
      canRequest:
        permissionState.canRequest !== false &&
        !granted &&
        !requesting &&
        !deniedOnce,
      status:
        permissionState.status ||
        (granted
          ? "granted"
          : requesting
            ? "requesting"
            : deniedOnce
              ? "denied_once"
              : "idle"),
      error: String(permissionState.error || ""),
      requestTriggered: false,
      ...extra
    };
  }

  const activityToken = {};
  const metadataHandler =
    options.metadata ||
    (() => ({
      status: 200,
      data: ""
    }));
  const downloadHandler =
    options.download ||
    ((url) => {
      throw new Error(`Unexpected download: ${url}`);
    });
  const packStatusHandler =
    options.packStatus ||
    (() => ({
      status: "missing",
      entryCount: 0,
      error: "test_pack_missing"
    }));
  const packExtractHandler =
    options.packExtract ||
    (() => ({
      status: "missing",
      source: "",
      cachePath: "",
      bytes: 0,
      error: "test_pack_missing"
    }));
  const fileInfoHandler =
    options.fileInfo ||
    ((filePath) => {
      const entry = tempFiles.get(filePath) || localFiles.get(filePath);
      if (!entry || entry.exists === false) {
        throw { errMsg: `missing:${filePath}` };
      }
      return { size: Number(entry.size || 0) };
    });
  const javaFileHandler =
    options.javaFile ||
    ((filePath) => {
      const entry = localFiles.get(filePath);
      if (!entry || entry.exists === false) {
        return { exists: false, isFile: false, size: 0 };
      }
      return { exists: true, isFile: true, size: Number(entry.size || 0) };
    });
  const teardownErrorMode = options.teardownErrorMode || "";
  const teardownErrorPayload =
    options.teardownErrorPayload || { errMsg: "sync_teardown_error" };
  const nowHandler = options.now || (() => Date.now());

  const sandbox = {
    console,
    Promise,
    Date: class FakeDate extends Date {
      static now() {
        return Number(nowHandler());
      }
    },
    globalThis: {},
    setTimeout: scheduler.setTimeout,
    clearTimeout: scheduler.clearTimeout,
    plus: {
      io: {
        convertLocalFileSystemURL(value) {
          return value;
        }
      },
      android: {
        runtimeMainActivity() {
          return activityToken;
        },
        invoke(_activity, methodName, ...args) {
          permissionCalls.push(methodName);
          if (methodName === "getAudioPackStatus") {
            return JSON.stringify(packStatusHandler());
          }
          if (methodName === "extractAudioEntryByUrl") {
            return JSON.stringify(packExtractHandler(args[0]));
          }
          if (methodName === "peekAudioReadPermissionState") {
            return JSON.stringify(normalizePermissionState());
          }
          if (methodName === "requestAudioReadPermissionIfNeeded") {
            if (!permissionState.granted && !permissionState.deniedOnce) {
              permissionState.requesting = true;
              permissionState.status = "requesting";
            }
            return JSON.stringify(
              normalizePermissionState({ requestTriggered: true })
            );
          }
          return JSON.stringify({
            status: "unavailable",
            error: `unknown_method:${methodName}`
          });
        },
        importClass(name) {
          if (name === "android.util.Log") {
            return { i() {} };
          }
          if (name === "java.io.File") {
            if (options.disableJavaFileProbe) {
              throw new Error("java_file_probe_disabled");
            }
            return function FakeFile(filePath) {
              const entry = javaFileHandler(filePath);
              this.exists = () => !!entry.exists;
              this.isFile = () =>
                entry.isFile !== false && !!entry.exists;
              this.length = () => Number(entry.size || 0);
            };
          }
          throw new Error(`Unsupported importClass target: ${name}`);
        }
      }
    },
    t(...args) {
      if (args[0] === "log") {
        logs.push({ event: args[2], payload: args[3] });
      }
    },
    ve: {
      get(_url, params = {}) {
        metadataCalls.push(params);
        return Promise.resolve().then(() => metadataHandler(params));
      }
    },
    uni: {
      getStorageSync(key) {
        if (key === "soundType") {
          return options.soundType ?? 2;
        }
        return "";
      },
      getSystemInfoSync() {
        return { platform: "android" };
      },
      createInnerAudioContext() {
        const handlers = {};
        const context = {
          src: "",
          stopCount: 0,
          destroyCount: 0,
          playCount: 0,
          teardownErrorCount: 0,
          onPlay(fn) {
            handlers.play = fn;
          },
          onCanplay(fn) {
            handlers.canplay = fn;
          },
          onError(fn) {
            handlers.error = fn;
          },
          stop() {
            this.stopCount += 1;
            if (
              teardownErrorMode === "stop" &&
              handlers.error &&
              this.teardownErrorCount === 0
            ) {
              this.teardownErrorCount += 1;
              handlers.error(teardownErrorPayload);
            }
          },
          destroy() {
            this.destroyCount += 1;
            if (
              teardownErrorMode === "destroy" &&
              handlers.error &&
              this.teardownErrorCount === 0
            ) {
              this.teardownErrorCount += 1;
              handlers.error(teardownErrorPayload);
            }
          },
          play() {
            this.playCount += 1;
            if (options.autoEmitPlay !== false && handlers.play) {
              handlers.play({});
            }
          },
          triggerPlay(payload = {}) {
            if (handlers.play) {
              handlers.play(payload);
            }
          },
          triggerCanplay(payload = {}) {
            if (handlers.canplay) {
              handlers.canplay(payload);
            }
          },
          triggerError(payload = { errMsg: "mock_error" }) {
            if (handlers.error) {
              return handlers.error(payload);
            }
            return undefined;
          }
        };
        contexts.push(context);
        return context;
      },
      getFileInfo({ filePath, success, fail }) {
        fileInfoCalls.push(filePath);
        Promise.resolve()
          .then(() => fileInfoHandler(filePath))
          .then((result) => success(result))
          .catch((error) => fail(error));
      },
      downloadFile({ url, success, fail }) {
        downloadCalls.push(url);
        Promise.resolve()
          .then(() => downloadHandler(url))
          .then((result) => success(result))
          .catch((error) => fail(error));
      }
    },
    __spreadValues(target, sourceValue) {
      return Object.assign(target, sourceValue || {});
    },
    __spreadProps(target, sourceValue) {
      return Object.assign(target, sourceValue || {});
    },
    __async(_this, _args, generator) {
      return new Promise((resolve, reject) => {
        const iterator = generator.apply(_this, _args || []);
        function step(method, value) {
          let result;
          try {
            result = iterator[method](value);
          } catch (error) {
            reject(error);
            return;
          }
          if (result.done) {
            resolve(result.value);
            return;
          }
          Promise.resolve(result.value).then(
            (nextValue) => step("next", nextValue),
            (error) => step("throw", error)
          );
        }
        step("next");
      });
    }
  };

  const script = new vm.Script(
    `(()=>{${extractAudioSegment()};return globalThis.__gateCAudioTestApi;})()`
  );
  const api = script.runInNewContext(sandbox);
  return {
    api,
    contexts,
    logs,
    metadataCalls,
    downloadCalls,
    fileInfoCalls,
    permissionCalls,
    scheduler,
    setPermissionState(patch) {
      Object.assign(permissionState, patch || {});
    }
  };
}

function countEvents(logs, eventName) {
  return logs.filter((entry) => entry.event === eventName).length;
}

async function testWordUsMapping() {
  const { api } = createHarness();
  assert(api, "Expected __gateCAudioTestApi to be exposed");

  const wordsUs = api.resolveLocalPath(
    "words-us/oss_upload_us_part1_10000/Apple__us__1234abcd.mp3"
  );
  assert.strictEqual(wordsUs.ok, true);
  assert.strictEqual(
    wordsUs.localPath,
    "/sdcard/word/words-us/oss_upload_us_part1_10000/a/Apple__us__1234abcd.mp3"
  );

  const wordUs = api.resolveLocalPath(
    "word-us/oss_upload_us_part2_219/Zebra__us__89abcdef.mp3"
  );
  assert.strictEqual(wordUs.ok, true);
  assert.strictEqual(
    wordUs.localPath,
    "/sdcard/word/words-us/oss_upload_us_part2_219/z/Zebra__us__89abcdef.mp3"
  );

  assert.strictEqual(
    api.normalizeRelativeOssPath(
      "word-us/oss_upload_us_part2_219/Zebra__us__89abcdef.mp3"
    ),
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word-us/oss_upload_us_part2_219/Zebra__us__89abcdef.mp3"
  );
}

async function testLateLocalErrorIsolation() {
  const alphaLocal =
    "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3";
  const betaLocal =
    "/sdcard/word/oss_upload_part1_10000/b/beta.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: ({ word }) => ({
      status: 200,
      data:
        word === "alpha"
          ? "word/oss_upload_part1_10000/alpha.mp3"
          : "word/oss_upload_part1_10000/beta.mp3"
    }),
    localFiles: {
      [alphaLocal]: { exists: true, size: 4096 },
      [betaLocal]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "alpha" });
  const alphaContext = harness.contexts[harness.contexts.length - 1];

  await harness.api.playWord({ word: "beta" });
  const betaContext = harness.contexts[harness.contexts.length - 1];
  const downloadCountBefore = harness.downloadCalls.length;

  await alphaContext.triggerError({ errMsg: "late_alpha_error" });
  await flushMicrotasks();

  assert.strictEqual(harness.downloadCalls.length, downloadCountBefore);
  assert.strictEqual(harness.api.getActiveContext(), betaContext);
  assert.strictEqual(betaContext.src, betaLocal);
  assert.strictEqual(countEvents(harness.logs, "stale_result_discarded") > 0, true);
}

async function testSyncTeardownErrorIsolation(mode) {
  const alphaLocal =
    "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3";
  const betaLocal =
    "/sdcard/word/oss_upload_part1_10000/b/beta.mp3";
  const harness = createHarness({
    teardownErrorMode: mode,
    teardownErrorPayload: { errMsg: `${mode}_sync_alpha_error` },
    permissionState: { granted: true, status: "granted" },
    metadata: ({ word }) => ({
      status: 200,
      data:
        word === "alpha"
          ? "word/oss_upload_part1_10000/alpha.mp3"
          : "word/oss_upload_part1_10000/beta.mp3"
    }),
    localFiles: {
      [alphaLocal]: { exists: true, size: 4096 },
      [betaLocal]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "alpha" });
  await harness.api.playWord({ word: "beta" });
  await flushMicrotasks();

  const betaContext = harness.api.getActiveContext();
  const alphaCloudSideEffects = harness.logs.filter(
    (entry) =>
      entry.payload &&
      entry.payload.word === "alpha" &&
      (entry.event === "cloud_fallback" ||
        entry.event === "cloud_download_start" ||
        entry.event === "cloud_download_failed")
  );

  assert.strictEqual(harness.api.getActiveContext(), betaContext);
  assert.strictEqual(betaContext.src, betaLocal);
  assert.strictEqual(harness.downloadCalls.length, 0);
  assert.deepStrictEqual(alphaCloudSideEffects, []);
  assert.strictEqual(
    harness.logs.some(
      (entry) =>
        entry.event === "stale_result_discarded" &&
        entry.payload &&
        entry.payload.word === "alpha" &&
        entry.payload.error === "stale_context_detached"
    ),
    true
  );
}

async function testStaleMetadataDoesNotOverrideLastClick() {
  const alphaMetadata = deferred();
  const betaLocal =
    "/sdcard/word/oss_upload_part1_10000/b/beta.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: ({ word }) =>
      word === "alpha"
        ? alphaMetadata.promise
        : {
            status: 200,
            data: "word/oss_upload_part1_10000/beta.mp3"
          },
    localFiles: {
      [betaLocal]: { exists: true, size: 4096 }
    }
  });

  const alphaPromise = harness.api.playWord({ word: "alpha" });
  const betaPromise = harness.api.playWord({ word: "beta" });
  await betaPromise;

  const betaContext = harness.api.getActiveContext();
  alphaMetadata.resolve({
    status: 200,
    data: "word/oss_upload_part1_10000/alpha.mp3"
  });
  await alphaPromise;
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext(), betaContext);
  assert.strictEqual(betaContext.src, betaLocal);
  assert.strictEqual(harness.downloadCalls.length, 0);
}

async function testStalePermissionDoesNotOverrideLastClick() {
  const harness = createHarness({
    permissionState: {
      granted: false,
      requesting: false,
      deniedOnce: false,
      status: "idle"
    },
    metadata: ({ word }) =>
      word === "alpha"
        ? {
            status: 200,
            data: "word/oss_upload_part1_10000/alpha.mp3"
          }
        : {
            status: 500,
            data: ""
          },
    localFiles: {
      "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3": {
        exists: true,
        size: 4096
      }
    },
    download: (url) => ({
      statusCode: 200,
      tempFilePath: `/tmp/${encodeURIComponent(url)}.mp3`
    }),
    tempFiles: {
      "/tmp/http%3A%2F%2Fdict.youdao.com%2Fdictvoice%3Ftype%3D2%26audio%3Dbeta.mp3":
        { exists: true, size: 4096 }
    }
  });

  const alphaPromise = harness.api.playWord({ word: "alpha" });
  await flushMicrotasks();
  assert.strictEqual(harness.scheduler.pendingShortTimers() > 0, true);

  const betaPromise = harness.api.playWord({ word: "beta" });
  await betaPromise;
  const betaContext = harness.api.getActiveContext();

  harness.setPermissionState({
    granted: true,
    requesting: false,
    status: "granted"
  });
  await harness.scheduler.runShortTimers(1);
  await alphaPromise;
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext(), betaContext);
  assert.strictEqual(
    betaContext.src,
    "/tmp/http%3A%2F%2Fdict.youdao.com%2Fdictvoice%3Ftype%3D2%26audio%3Dbeta.mp3"
  );
  assert.deepStrictEqual(harness.downloadCalls, [
    "http://dict.youdao.com/dictvoice?type=2&audio=beta"
  ]);
}

async function testStaleProbeDoesNotOverrideLastClick() {
  const alphaProbe = deferred();
  const betaLocal =
    "/sdcard/word/oss_upload_part1_10000/b/beta.mp3";
  const harness = createHarness({
    disableJavaFileProbe: true,
    permissionState: { granted: true, status: "granted" },
    metadata: ({ word }) => ({
      status: 200,
      data:
        word === "alpha"
          ? "word/oss_upload_part1_10000/alpha.mp3"
          : "word/oss_upload_part1_10000/beta.mp3"
    }),
    fileInfo(filePath) {
      if (filePath === "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3") {
        return alphaProbe.promise;
      }
      if (filePath === betaLocal) {
        return { size: 4096 };
      }
      throw { errMsg: `missing:${filePath}` };
    }
  });

  const alphaPromise = harness.api.playWord({ word: "alpha" });
  await flushMicrotasks();

  const betaPromise = harness.api.playWord({ word: "beta" });
  await betaPromise;
  const betaContext = harness.api.getActiveContext();

  alphaProbe.resolve({ size: 4096 });
  await alphaPromise;
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext(), betaContext);
  assert.strictEqual(betaContext.src, betaLocal);
}

async function testStaleDownloadDoesNotOverrideLastClick() {
  const alphaDownload = deferred();
  const betaLocal =
    "/sdcard/word/oss_upload_part1_10000/b/beta.mp3";
  const alphaTemp = "/tmp/alpha-youdao.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: ({ word }) =>
      word === "alpha"
        ? { status: 500, data: "" }
        : { status: 200, data: "word/oss_upload_part1_10000/beta.mp3" },
    localFiles: {
      [betaLocal]: { exists: true, size: 4096 }
    },
    download: (url) => {
      if (url === "http://dict.youdao.com/dictvoice?type=2&audio=alpha") {
        return alphaDownload.promise;
      }
      throw new Error(`Unexpected download: ${url}`);
    },
    tempFiles: {
      [alphaTemp]: { exists: true, size: 4096 }
    }
  });

  const alphaPromise = harness.api.playWord({ word: "alpha" });
  await flushMicrotasks();

  const betaPromise = harness.api.playWord({ word: "beta" });
  await betaPromise;
  const betaContext = harness.api.getActiveContext();

  alphaDownload.resolve({
    statusCode: 200,
    tempFilePath: alphaTemp
  });
  await alphaPromise;
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext(), betaContext);
  assert.strictEqual(betaContext.src, betaLocal);
}

async function testEachCloudUrlAttemptedOncePerClick() {
  const localPath =
    "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3";
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part1_10000/alpha.mp3";
  const youdaoUrl =
    "http://dict.youdao.com/dictvoice?type=2&audio=alpha";
  const ossTemp = "/tmp/alpha-oss.mp3";
  const youdaoTemp = "/tmp/alpha-youdao.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: "word/oss_upload_part1_10000/alpha.mp3"
    }),
    localFiles: {
      [localPath]: { exists: true, size: 4096 }
    },
    download: (url) => {
      if (url === ossUrl) {
        return { statusCode: 200, tempFilePath: ossTemp };
      }
      if (url === youdaoUrl) {
        return { statusCode: 200, tempFilePath: youdaoTemp };
      }
      throw new Error(`Unexpected download: ${url}`);
    },
    tempFiles: {
      [ossTemp]: { exists: true, size: 4096 },
      [youdaoTemp]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "alpha" });
  const activeContext = harness.api.getActiveContext();

  await activeContext.triggerError({ errMsg: "local_fail" });
  await flushMicrotasks();
  await activeContext.triggerError({ errMsg: "oss_fail" });
  await flushMicrotasks();
  await activeContext.triggerError({ errMsg: "youdao_fail" });
  await flushMicrotasks();

  assert.strictEqual(
    harness.downloadCalls.filter((url) => url === ossUrl).length,
    1
  );
  assert.strictEqual(
    harness.downloadCalls.filter((url) => url === youdaoUrl).length,
    1
  );
}

async function testRuntimeCloudTempCacheReusesConfirmedOssTemp() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/lytcaa111111111111111111111111111111.mp3";
  const localPath =
    "/sdcard/word/lytc/aa/lytcaa111111111111111111111111111111.mp3";
  const ossTemp = "/tmp/gesture-oss.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    download: (url) => {
      assert.strictEqual(url, ossUrl);
      return { statusCode: 200, tempFilePath: ossTemp };
    },
    tempFiles: {
      [ossTemp]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "gesture" });
  await flushMicrotasks();
  await harness.api.playWord({ word: "gesture" });
  await flushMicrotasks();

  assert.strictEqual(harness.metadataCalls.length, 1);
  assert.deepStrictEqual(harness.downloadCalls, [ossUrl]);
  assert.strictEqual(countEvents(harness.logs, "metadata_cache_hit"), 1);
  assert.strictEqual(countEvents(harness.logs, "local_miss_cache_hit"), 1);
  assert.strictEqual(countEvents(harness.logs, "cloud_temp_cache_hit"), 1);
  assert.strictEqual(countEvents(harness.logs, "cloud_download_start"), 1);
  assert.strictEqual(harness.api.getActiveContext().src, ossTemp);
  const cacheSizes = harness.api.getRuntimeCacheSizes();
  assert.strictEqual(cacheSizes.metadata, 1);
  assert.strictEqual(cacheSizes.localMiss, 1);
  assert.strictEqual(cacheSizes.cloudTemp, 1);
  assert(
    harness.logs.some(
      (entry) =>
        entry.event === "local_miss" &&
        entry.payload &&
        entry.payload.localPath === localPath
    ),
    "Expected the first click to record the local miss before caching it"
  );
}

async function testRuntimeCloudTempCacheErrorEvictsAndRedownloadsOnce() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/lytcbb222222222222222222222222222222.mp3";
  const firstTemp = "/tmp/platform-oss.mp3";
  const secondTemp = "/tmp/platform-oss-redownload.mp3";
  let downloadCount = 0;
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    download: (url) => {
      assert.strictEqual(url, ossUrl);
      downloadCount += 1;
      return {
        statusCode: 200,
        tempFilePath: downloadCount === 1 ? firstTemp : secondTemp
      };
    },
    tempFiles: {
      [firstTemp]: { exists: true, size: 4096 },
      [secondTemp]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "platform" });
  await flushMicrotasks();
  await harness.api.playWord({ word: "platform" });
  const cacheContext = harness.api.getActiveContext();
  assert.strictEqual(cacheContext.src, firstTemp);

  await cacheContext.triggerError({ errMsg: "cached_temp_corrupt" });
  await flushMicrotasks();
  assert.deepStrictEqual(harness.downloadCalls, [ossUrl, ossUrl]);
  assert.strictEqual(harness.api.getActiveContext().src, secondTemp);

  await cacheContext.triggerError({ errMsg: "redownload_failed_to_play" });
  await flushMicrotasks();
  assert.strictEqual(
    harness.downloadCalls.filter((url) => url === ossUrl).length,
    2
  );
  assert.strictEqual(countEvents(harness.logs, "cloud_temp_cache_hit"), 1);
  assert.strictEqual(countEvents(harness.logs, "play_error"), 2);
}

async function testFreshOssPlayErrorEvictsRuntimeCache() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/lytccc333333333333333333333333333333.mp3";
  const firstTemp = "/tmp/fresh-oss-failed.mp3";
  const secondTemp = "/tmp/fresh-oss-redownload.mp3";
  let ossDownloadCount = 0;
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    download: (url) => {
      if (url !== ossUrl) {
        return { statusCode: 404, tempFilePath: "" };
      }
      ossDownloadCount += 1;
      return {
        statusCode: 200,
        tempFilePath: ossDownloadCount === 1 ? firstTemp : secondTemp
      };
    },
    tempFiles: {
      [firstTemp]: { exists: true, size: 4096 },
      [secondTemp]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "freshfail" });
  await flushMicrotasks();
  const firstContext = harness.api.getActiveContext();
  assert.strictEqual(firstContext.src, firstTemp);
  assert.strictEqual(harness.api.getRuntimeCacheSizes().cloudTemp, 1);

  await firstContext.triggerError({ errMsg: "fresh_oss_decode_error" });
  await flushMicrotasks();
  assert.strictEqual(harness.api.getRuntimeCacheSizes().cloudTemp, 0);

  await harness.api.playWord({ word: "freshfail" });
  await flushMicrotasks();
  assert.strictEqual(
    harness.downloadCalls.filter((url) => url === ossUrl).length,
    2
  );
  assert.strictEqual(countEvents(harness.logs, "cloud_temp_cache_hit"), 0);
  assert.strictEqual(harness.api.getActiveContext().src, secondTemp);
}

async function testPackExtractPlaysBeforeLegacyLocal() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part1_10000/alpha.mp3";
  const packPath = "/storage/emulated/0/Android/data/app/cache/wwcc-audio-pack/v1/alpha.mp3";
  const legacyLocal = "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    packStatus: () => ({
      status: "ready",
      entryCount: 31839,
      error: ""
    }),
    packExtract: (url) => {
      assert.strictEqual(url, ossUrl);
      return {
        status: "ok",
        source: "pack_extract",
        cachePath: packPath,
        bytes: 4096,
        error: ""
      };
    },
    localFiles: {
      [legacyLocal]: { exists: true, size: 4096 }
    },
    download: (url) => {
      throw new Error(`Pack hit must not download: ${url}`);
    }
  });

  await harness.api.playWord({ word: "alpha" });
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext().src, packPath);
  assert.strictEqual(countEvents(harness.logs, "pack_extract_hit"), 1);
  assert.strictEqual(countEvents(harness.logs, "local_hit"), 0);
  assert.strictEqual(
    harness.permissionCalls.includes("requestAudioReadPermissionIfNeeded"),
    false
  );
}

async function testPackMissFallsBackToLegacyLocal() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part1_10000/beta.mp3";
  const legacyLocal = "/sdcard/word/oss_upload_part1_10000/b/beta.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    packStatus: () => ({
      status: "ready",
      entryCount: 31839,
      error: ""
    }),
    packExtract: () => ({
      status: "missing",
      source: "",
      cachePath: "",
      bytes: 0,
      error: "entry_not_found"
    }),
    localFiles: {
      [legacyLocal]: { exists: true, size: 4096 }
    },
    download: (url) => {
      throw new Error(`Legacy local fallback must not download: ${url}`);
    }
  });

  await harness.api.playWord({ word: "beta" });
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext().src, legacyLocal);
  assert.strictEqual(countEvents(harness.logs, "pack_miss"), 1);
  assert.strictEqual(countEvents(harness.logs, "local_hit"), 1);
}

async function testPackCorruptFallsBackToCloudWhenLegacyMissing() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/lytcdd444444444444444444444444444444.mp3";
  const ossTemp = "/tmp/pack-corrupt-cloud.mp3";
  const harness = createHarness({
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    packStatus: () => ({
      status: "ready",
      entryCount: 31839,
      error: ""
    }),
    packExtract: () => ({
      status: "corrupt",
      source: "",
      cachePath: "",
      bytes: 0,
      error: "sha1_mismatch"
    }),
    download: (url) => {
      assert.strictEqual(url, ossUrl);
      return { statusCode: 200, tempFilePath: ossTemp };
    },
    tempFiles: {
      [ossTemp]: { exists: true, size: 4096 }
    }
  });

  await harness.api.playWord({ word: "delta" });
  await flushMicrotasks();

  assert.strictEqual(harness.api.getActiveContext().src, ossTemp);
  assert.strictEqual(countEvents(harness.logs, "pack_corrupt"), 1);
  assert.strictEqual(countEvents(harness.logs, "cloud_download_start"), 1);
}

async function testPackStatusMissingRetriesAfterTtl() {
  const ossUrl =
    "https://mrzai.oss-cn-shenzhen.aliyuncs.com/word/oss_upload_part1_10000/retry.mp3";
  const legacyLocal = "/sdcard/word/oss_upload_part1_10000/r/retry.mp3";
  const packPath =
    "/storage/emulated/0/Android/data/app/cache/wwcc-audio-pack/v1/retry.mp3";
  let now = 1000;
  let packReady = false;
  let statusCalls = 0;
  let extractCalls = 0;
  const harness = createHarness({
    now: () => now,
    permissionState: { granted: true, status: "granted" },
    metadata: () => ({
      status: 200,
      data: ossUrl
    }),
    packStatus: () => {
      statusCalls += 1;
      return packReady
        ? { status: "ready", entryCount: 31839, error: "" }
        : { status: "missing", entryCount: 0, error: "ready_marker_missing" };
    },
    packExtract: (url) => {
      extractCalls += 1;
      assert.strictEqual(url, ossUrl);
      return {
        status: "ok",
        source: "pack_extract",
        cachePath: packPath,
        bytes: 4096,
        error: ""
      };
    },
    localFiles: {
      [legacyLocal]: { exists: true, size: 4096 }
    },
    fileInfo: (filePath) => {
      if (filePath === legacyLocal) {
        return { size: 4096 };
      }
      throw new Error(`Unexpected fileInfo: ${filePath}`);
    }
  });

  await harness.api.playWord({ word: "retry" });
  await flushMicrotasks();
  assert.strictEqual(harness.api.getActiveContext().src, legacyLocal);
  assert.strictEqual(statusCalls, 1);
  assert.strictEqual(extractCalls, 0);

  packReady = true;
  now += 4999;
  await harness.api.playWord({ word: "retry" });
  await flushMicrotasks();
  assert.strictEqual(harness.api.getActiveContext().src, legacyLocal);
  assert.strictEqual(statusCalls, 1);
  assert.strictEqual(extractCalls, 0);

  now += 2;
  await harness.api.playWord({ word: "retry" });
  await flushMicrotasks();
  assert.strictEqual(harness.api.getActiveContext().src, packPath);
  assert.strictEqual(statusCalls, 2);
  assert.strictEqual(extractCalls, 1);
  assert.strictEqual(countEvents(harness.logs, "pack_extract_hit"), 1);
}

async function testPermissionPendingTimeoutDoesNotFallback() {
  const harness = createHarness({
    permissionState: {
      granted: false,
      requesting: false,
      deniedOnce: false,
      status: "idle"
    },
    metadata: () => ({
      status: 200,
      data: "word/oss_upload_part1_10000/alpha.mp3"
    }),
    localFiles: {
      "/sdcard/word/oss_upload_part1_10000/a/alpha.mp3": {
        exists: true,
        size: 4096
      }
    },
    download: (url) => {
      throw new Error(`Permission timeout must not fallback: ${url}`);
    }
  });

  const resultPromise = harness.api.playWord({ word: "alpha" });
  await flushMicrotasks();
  await harness.scheduler.runShortTimers(120);
  const result = await resultPromise;
  await flushMicrotasks();

  assert.strictEqual(result, "");
  assert.strictEqual(harness.downloadCalls.length, 0);
  assert.strictEqual(countEvents(harness.logs, "permission_pending"), 1);
  assert.strictEqual(countEvents(harness.logs, "permission_denied"), 0);
  assert.strictEqual(harness.permissionCalls.includes("requestAudioReadPermissionIfNeeded"), true);
}

async function main() {
  new vm.Script(fragmentSource);
  assert.strictEqual(
    extractAudioSegment(),
    fragmentSource,
    "Expected app-service audio segment to match local fragment"
  );

  await testWordUsMapping();
  await testLateLocalErrorIsolation();
  await testSyncTeardownErrorIsolation("stop");
  await testSyncTeardownErrorIsolation("destroy");
  await testStaleMetadataDoesNotOverrideLastClick();
  await testStalePermissionDoesNotOverrideLastClick();
  await testStaleProbeDoesNotOverrideLastClick();
  await testStaleDownloadDoesNotOverrideLastClick();
  await testEachCloudUrlAttemptedOncePerClick();
  await testRuntimeCloudTempCacheReusesConfirmedOssTemp();
  await testRuntimeCloudTempCacheErrorEvictsAndRedownloadsOnce();
  await testFreshOssPlayErrorEvictsRuntimeCache();
  await testPackExtractPlaysBeforeLegacyLocal();
  await testPackMissFallsBackToLegacyLocal();
  await testPackCorruptFallsBackToCloudWhenLegacyMissing();
  await testPackStatusMissingRetriesAfterTtl();
  await testPermissionPendingTimeoutDoesNotFallback();

  assert(
    source.includes("requestAudioReadPermissionIfNeeded"),
    "Expected click-time permission bridge in app-service.js"
  );
  assert(
    source.includes("peekAudioReadPermissionState"),
    "Expected permission state polling bridge in app-service.js"
  );
  assert(
    source.includes("permission_pending"),
    "Expected pending permission logging in app-service.js"
  );
  assert(
    source.includes("stale_result_discarded"),
    "Expected stale result logging in app-service.js"
  );
  assert(
    source.includes("cloud_temp_cache_hit"),
    "Expected runtime cloud temp cache hit logging in app-service.js"
  );
  assert(
    source.includes("metadata_cache_hit"),
    "Expected runtime metadata cache hit logging in app-service.js"
  );
  assert(
    source.includes("local_miss_cache_hit"),
    "Expected runtime local miss cache hit logging in app-service.js"
  );
  assert(
    source.includes("getAudioPackStatus") &&
      source.includes("extractAudioEntryByUrl"),
    "Expected audio pack bridge calls in app-service.js"
  );
  assert(
    source.includes("pack_extract_hit") && source.includes("pack_miss"),
    "Expected audio pack result logging in app-service.js"
  );
  assert(
    source.includes("const gateCPreloadAudioBatch=e=>__async"),
    "Expected preload function to remain defined"
  );
  assert(
    !source.includes("uni.saveFile"),
    "Cloud temp playback must not persist via uni.saveFile"
  );
  assert(
    !source.includes("gateCAudioCacheV1") && !source.includes("gateCAudioCacheV2"),
    "Old audio cache keys must not remain in the main chain"
  );

  assert(
    /public synchronized String requestAudioReadPermissionIfNeeded\(\)/.test(
      activitySource
    ),
    "Expected Activity permission request bridge"
  );
  assert(
    /public synchronized String peekAudioReadPermissionState\(\)/.test(
      activitySource
    ),
    "Expected Activity permission state bridge"
  );
  assert(
    /public synchronized String getAudioPackStatus\(\)/.test(activitySource),
    "Expected Activity audio pack status bridge"
  );
  assert(
    /public synchronized String extractAudioEntryByUrl\(String audioUrl\)/.test(
      activitySource
    ),
    "Expected Activity audio pack extract bridge"
  );
  const onCreateMatch = activitySource.match(
    /public void onCreate\(Bundle bundle\)\s*\{([\s\S]*?)\n\s*\}/
  );
  assert(onCreateMatch, "Expected to locate Activity onCreate method");
  assert(
    !onCreateMatch[1].includes("requestAudioReadPermission"),
    "Activity onCreate must not request audio permission"
  );

  console.log("local-audio-v125 tests passed");
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error));
  process.exit(1);
});
