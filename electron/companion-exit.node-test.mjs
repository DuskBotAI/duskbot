import assert from "node:assert/strict";
import test from "node:test";
import { COMPANION_PORT_TAKEN_EXIT, companionExit } from "./companion-exit.mjs";

test("a companion asked to stop from outside (exit 0) is not a crash", () => {
  assert.deepEqual(companionExit({ code: 0, started: true }), { crash: null, error: null });
  assert.deepEqual(companionExit({ code: 0, started: false }), { crash: null, error: null });
});

test("a stop main asked for is never a crash", () => {
  assert.deepEqual(companionExit({ code: 1, expected: true, started: true }), { crash: null, error: null });
});

test("a taken port is told to the person, not reported", () => {
  const { crash, error } = companionExit({ code: COMPANION_PORT_TAKEN_EXIT, started: false, port: 8810 });
  assert.equal(crash, null);
  assert.match(error, /port 8810/);
});

test("any other failure is reported once with its cause", () => {
  assert.deepEqual(companionExit({ code: 1, started: false, problem: "Error: boom" }), { crash: "companion process could not start (exit 1): Error: boom", error: null });
  assert.deepEqual(companionExit({ code: 1, started: true }), { crash: "companion process stopped (exit 1)", error: null });
});
