import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import assert from "node:assert/strict";

const here = fileURLToPath(new URL(".", import.meta.url));
const swiftc = (() => { try { execFileSync("xcrun", ["--find", "swiftc"], { stdio: "ignore" }); return true; } catch { return false; } })();

test("an iOS share arrives whole and once or reports failure, using an in-memory inbox", { skip: process.platform !== "darwin" || !swiftc }, () => {
  const dir = mkdtempSync(join(tmpdir(), "dusk-share-handoff-"));
  try {
    const binary = join(dir, "check");
    const sources = ["App/Shared/ShareHandoff.swift", "App/Tests/ShareHandoff/main.swift"];
    execFileSync("xcrun", ["swiftc", ...sources.map((file) => join(here, file)), "-o", binary], { stdio: "pipe" });
    assert.match(execFileSync(binary, { encoding: "utf8" }).trim(), /^[1-9]\d* passed, 0 failed$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
