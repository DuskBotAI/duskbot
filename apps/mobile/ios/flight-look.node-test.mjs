// node --test apps/mobile/ios/flight-look.node-test.mjs (a Mac with Xcode's swiftc)
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const here = fileURLToPath(new URL(".", import.meta.url));
const swiftc = (() => { try { execFileSync("xcrun", ["--find", "swiftc"], { stdio: "ignore" }); return true; } catch { return false; } })();

test("a send in another chat starts its flight on that chat's colours", { skip: process.platform !== "darwin" || !swiftc }, () => {
  const dir = mkdtempSync(join(tmpdir(), "dusk-flight-look-"));
  try {
    const binary = join(dir, "check");
    const sources = ["App/App/FlightLook.swift", "App/Tests/FlightLook/main.swift"];
    execFileSync("xcrun", ["swiftc", ...sources.map((file) => join(here, file)), "-o", binary], { stdio: "pipe" });
    assert.equal(execFileSync(binary, { encoding: "utf8" }).trim(), "ok");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
