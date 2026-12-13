import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";

const dir = mkdtempSync(join(tmpdir(), "dusk-fake-chrome-"));
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.skipIf(process.platform === "win32")("says why Chrome did not start, at once, when it dies before its port file", async () => {
  const fake = join(dir, "chrome");
  writeFileSync(fake, "#!/bin/sh\necho 'Failed to connect to the bus' >&2\necho 'No usable sandbox' >&2\nexit 21\n");
  chmodSync(fake, 0o755);
  vi.stubEnv("DUSK_CDP_CHROME", fake);
  const { openHeadlessChrome } = await import("./headless-chrome.ts");
  const started = Date.now();
  await expect(openHeadlessChrome(mkdtempSync(join(dir, "profile-")))).rejects.toThrow(/did not start in \d+ ms \(exit 21\): .*No usable sandbox/);
  expect(Date.now() - started).toBeLessThan(5_000);
  rmSync(dir, { recursive: true, force: true });
});
