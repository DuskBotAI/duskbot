// node --test apps/mobile/ios/keyboard-landing.node-test.mjs (a Mac with Xcode's swiftc)
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const here = fileURLToPath(new URL(".", import.meta.url));
const swiftc = (() => { try { execFileSync("xcrun", ["--find", "swiftc"], { stdio: "ignore" }); return true; } catch { return false; } })();

test("a stopped keyboard drops the status bar band and the frozen safe area once the page is back down, even with the keyboard still on screen", { skip: process.platform !== "darwin" || !swiftc }, () => {
  const dir = mkdtempSync(join(tmpdir(), "dusk-keyboard-landing-"));
  try {
    const binary = join(dir, "check");
    const sources = ["App/App/KeyboardLanding.swift", "App/Tests/KeyboardLanding/main.swift"];
    execFileSync("xcrun", ["swiftc", ...sources.map((file) => join(here, file)), "-o", binary], { stdio: "pipe" });
    assert.equal(execFileSync(binary, { encoding: "utf8" }).trim(), "ok");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
