import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("./preload.cjs", import.meta.url), "utf8");

function fixture() {
  const listeners = new Map();
  let bridge;
  const context = vm.createContext({
    process: { platform: "fixture", argv: ["--dusk-local-origin=http://127.0.0.1:48992", "--dusk-company-desktop=1"] },
    location: { origin: "http://127.0.0.1:48992" }, TextEncoder,
    localStorage: { getItem: () => null },
    require: () => ({ webUtils: {}, contextBridge: { exposeInMainWorld: (_key, value) => { bridge = value; } }, ipcRenderer: {
      on: (channel, handler) => { if (!listeners.has(channel)) listeners.set(channel, new Set()); listeners.get(channel).add(handler); },
      removeListener: (channel, handler) => listeners.get(channel)?.delete(handler),
      send: () => {},
      invoke: () => Promise.resolve({}),
    } }),
  });
  vm.runInContext(source, context);
  return { bridge, count: (channel) => listeners.get(channel)?.size ?? 0, emit: (channel, value) => { for (const handler of listeners.get(channel) ?? []) handler({}, value); } };
}

test("every screen following the cloud account shares one IPC listener, and stops hearing it once it lets go", () => {
  const { bridge, count, emit } = fixture();
  const heard = [];
  const stops = Array.from({ length: 14 }, (_, n) => bridge.cloudAccount.onState((state) => heard.push([n, state.status])));
  assert.equal(count("cloud-account:state-changed"), 1);
  emit("cloud-account:state-changed", { status: "connected" });
  assert.equal(heard.length, 14);
  for (const stop of stops.slice(1)) stop();
  emit("cloud-account:state-changed", { status: "signed-out" });
  assert.deepEqual(heard.slice(14), [[0, "signed-out"]]);
  stops[0]();
  emit("cloud-account:state-changed", { status: "connected" });
  assert.equal(heard.length, 15);
});
