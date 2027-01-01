import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createAccountErrors, pageSurface } from "./account-errors.mjs";

function setup(on = true) {
  const calls = [];
  const errors = createAccountErrors({ origin: "https://dusk.bot/x", enabled: () => on, platform: "darwin", release: "25.0.0", version: "0.1.141",
    fetch: async (url, init) => { calls.push({ url, init, body: JSON.parse(init.body) }); return new Response(null, { status: 204 }); } });
  return { errors, calls };
}

test("posts a renderer report once, without credentials, with version and os", () => {
  const { errors, calls } = setup();
  const report = { type: "TypeError", message: "x is undefined", stack: "    at a (/Users/sidd/Library/app.asar/dist/assets/i.js:1:2)", path: "/chat/42?q=secret", extra: "dropped" };
  assert.equal(errors.send(report), true);
  assert.equal(errors.send(report), false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://dusk.bot/v1/errors");
  assert.equal(calls[0].init.credentials, "omit");
  assert.equal(calls[0].init.headers.authorization, undefined);
  assert.deepEqual(calls[0].body, { source: "desktop", type: "TypeError", message: "x is undefined", stack: "    at a (assets/i.js:1:2)", path: "/chat/42qsecret", version: "0.1.141", os: "darwin 25.0.0" });
});

test("scrubs what a person may have typed and their home folder before it leaves", () => {
  const { errors, calls } = setup();
  errors.capture(Object.assign(new Error("cannot open \"my diary.txt\" for me@example.com"), { stack: "Error: x\n    at read (/Users/sidd/notes/app.js:3:4)" }));
  assert.doesNotMatch(JSON.stringify(calls[0].body), /diary|me@example|sidd/);
});

test("sends nothing with reports off, and at most ten an hour", () => {
  const off = setup(false);
  assert.equal(off.errors.capture(new Error("x")), false);
  assert.equal(off.calls.length, 0);
  const { errors, calls } = setup();
  for (let n = 0; n < 15; n++) errors.capture(new Error(`e${n}`));
  assert.equal(calls.length, 10);
  assert.equal(calls[0].body.source, "desktop-main");
});

test("watches the main process and page crashes", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter(), proc = new EventEmitter();
  errors.watch(app, proc);
  proc.emit("uncaughtExceptionMonitor", new RangeError("bad"));
  app.emit("render-process-gone", {}, {}, { reason: "crashed", exitCode: 9 });
  app.emit("render-process-gone", {}, {}, { reason: "clean-exit", exitCode: 0 });
  assert.deepEqual(calls.map(call => call.body.message), ["bad", "page process crashed (exit 9)"]);
});

test("a crashed page names which of the app's pages it was, and only in fixed words", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter();
  const main = { name: "main" }, panel = { name: "panel" }, odd = { name: "odd" }, broken = { name: "broken" };
  const surface = contents => {
    if (contents === broken) throw new Error("destroyed");
    return contents === main ? "main window" : contents === panel ? "panel" : contents === odd ? "C:\\Users\\someone" : null;
  };
  errors.watch(app, new EventEmitter(), { platform: "win32", surface });
  for (const contents of [main, panel, odd, broken]) app.emit("render-process-gone", {}, contents, { reason: "crashed", exitCode: -2147483645 });
  assert.deepEqual(calls.map(call => call.body.message), [
    "main window page process crashed (exit 0x80000003 breakpoint)",
    "panel page process crashed (exit 0x80000003 breakpoint)",
    "page process crashed (exit 0x80000003 breakpoint)",
  ]);
});

test("a gone child names its process and reads its Windows exit code", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter();
  let quitting = false;
  errors.watch(app, new EventEmitter(), { ending: () => quitting, platform: "win32" });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Audio Service", reason: "crashed", exitCode: -36861 });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Network Service", reason: "crashed", exitCode: -1073741819 });
  quitting = true;
  app.emit("child-process-gone", {}, { type: "GPU", reason: "crashed", exitCode: -1073740791 });
  assert.deepEqual(calls.map(call => call.body.message), [
    "Utility process Audio Service crashed (exit 0xFFFF7003 native crash, no crash handler)",
    "Utility process Network Service crashed (exit 0xC0000005 access violation)",
    "GPU process crashed (exit 0xC0000409 fail-fast) while quitting",
  ]);
});

test("a child whose own code reports its exits is not reported again, and a mac exit status reads as its code", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter();
  errors.watch(app, new EventEmitter(), { owned: (details) => details.name === "dusk bot companion", platform: "darwin" });
  app.emit("child-process-gone", {}, { type: "Utility", name: "dusk bot companion", reason: "abnormal-exit", exitCode: 256 });
  app.emit("child-process-gone", {}, { type: "Utility", name: "dusk bot server", reason: "abnormal-exit", exitCode: 19968 });
  assert.deepEqual(calls.map(call => call.body.message), ["Utility process dusk bot server abnormal-exit (exit 78)"]);
});

test("our own server, dev server and companion are reported by the code that forked them, not again as a gone child", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter();
  errors.watch(app, new EventEmitter(), { platform: "win32" });
  for (const name of ["dusk bot server", "dusk bot dev server", "dusk bot companion"]) app.emit("child-process-gone", {}, { type: "Utility", name, reason: "crashed", exitCode: -36861 });
  app.emit("child-process-gone", {}, { type: "GPU", name: "dusk bot server", reason: "crashed", exitCode: -36861 });
  assert.deepEqual(calls.map(call => call.body.message), ["GPU process dusk bot server crashed (exit 0xFFFF7003 native crash, no crash handler)"]);
});

test("a GPU process that keeps crashing in one launch is reported once", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter();
  errors.watch(app, new EventEmitter(), { platform: "win32" });
  for (let n = 0; n < 6; n++) app.emit("child-process-gone", {}, { type: "GPU", reason: "crashed", exitCode: 34 });
  assert.deepEqual(calls.map(call => call.body.message), ["GPU process crashed (exit 34)"]);
});

test("chromium restarting its audio service (exit 1) is not a crash; an audio service crash or another exit still is", () => {
  const { errors, calls } = setup();
  const app = new EventEmitter();
  errors.watch(app, new EventEmitter(), { platform: "darwin" });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Audio Service", serviceName: "audio.mojom.AudioService", reason: "abnormal-exit", exitCode: 256 });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Audio Service", reason: "abnormal-exit", exitCode: 1 });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Audio Service", reason: "abnormal-exit", exitCode: 512 });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Audio Service", reason: "crashed", exitCode: 11 });
  app.emit("child-process-gone", {}, { type: "Utility", name: "Network Service", reason: "abnormal-exit", exitCode: 256 });
  assert.deepEqual(calls.map(call => call.body.message), [
    "Utility process Audio Service abnormal-exit (exit 2)",
    "Utility process Audio Service crashed (exit 11)",
    "Utility process Network Service abnormal-exit (exit 1)",
  ]);
});

test("a page's surface is the main window, a panel, another window, an embedded page or nothing", () => {
  const main = { getType: () => "window" };
  assert.deepEqual([main, { getType: () => "browserView" }, { getType: () => "window" }, { getType: () => "webview" }, { getType: () => "offscreen" }, null].map(contents => pageSurface(contents, main)),
    ["main window", "panel", "another window", "embedded", null, null]);
});
