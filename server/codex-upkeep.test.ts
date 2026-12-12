import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { noteCodexLaunch } from "./codex-launch-watch.ts";
import {
  CODEX_CHECK_MS, CODEX_MIN_VERSION, CODEX_SOAK_MS, CODEX_UPKEEP_TIMING, codexAutoUpdateEnabled, codexLaunchSettled, codexUpkeepOnce, readCodexVersion,
  startCodexUpkeep, type CodexUpkeepDeps,
} from "./codex-upkeep.ts";
import type { CodexVersionsState } from "./codex-versions.ts";
import type { CodexRelease } from "./drivers/codex-release.ts";
import { registerPathDir, resetPathCacheForTests } from "./env-path.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const NOW = Date.UTC(2026, 11, 12);
const HOUR = 60 * 60_000;
const INTEGRITY = `sha512-${"A".repeat(86)}==`;
const OLD_MODELS = ["gpt-6.2-sol", "gpt-6.2-astra", "gpt-6.1-terra"];

type Fake = CodexUpkeepDeps & {
  saved: CodexVersionsState;
  running: string | null;
  lines: string[];
  staged: string[];
  activated: string[];
  deactivations: number;
  refreshes: number;
  release: CodexRelease | null;
  lists: Record<string, string[] | null>;
  turns: number;
};

/** A person's own codex-cli 0.170.0 on PATH, nothing managed yet; 0.177.3 is out an hour and lists gpt-6.3-astra. */
function fake(over: Partial<Fake> = {}): Fake {
  const d: Fake = {
    saved: { current: null, previous: null, probation: false, bad: [], staged: null },
    running: "0.170.0",
    lines: [], staged: [], activated: [], deactivations: 0, refreshes: 0, turns: 0,
    release: { version: "0.177.3", publishedAt: NOW - HOUR, integrity: INTEGRITY },
    lists: { "0.170.0": OLD_MODELS, "0.177.3": ["gpt-6.3-astra", ...OLD_MODELS] },
    required: false,
    installedVersion: async () => (d.running ? `codex-cli ${d.running}` : null),
    latestRelease: async () => d.release,
    now: () => NOW,
    turnsRunning: () => d.turns,
    state: () => structuredClone(d.saved),
    save: (state) => { d.saved = structuredClone(state); },
    stage: async (version, integrity) => {
      expect(integrity).toBe(INTEGRITY);
      d.staged.push(version);
      return `/data/tools/codex/${version}/node_modules/.bin/codex`;
    },
    verify: async (launcher, version) => {
      expect(launcher).toContain(`/${version}/`);
      const ids = d.lists[version];
      return ids ? { default: ids[0]!, options: ids.map((id) => ({ id, label: id })) } : null;
    },
    currentModels: async () => (d.running ? d.lists[d.running] ?? null : null),
    activate: (version) => { d.activated.push(version); d.running = version; },
    deactivate: () => { d.deactivations++; d.running = "0.170.0"; },
    prune: () => {},
    updated: async () => { d.refreshes++; },
    log: (line) => d.lines.push(line),
    ...over,
  };
  return d;
}

describe("codex upkeep", () => {
  afterEach(() => vi.useRealTimers());

  it("switches to a release that lists a new model within one check, without waiting out the soak", async () => {
    vi.useFakeTimers();
    const d = fake();
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: CODEX_CHECK_MS }, () => 0.5);
    await vi.advanceTimersByTimeAsync(CODEX_CHECK_MS - 1);
    expect(d.activated).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(d.staged).toEqual(["0.177.3"]);
    expect(d.activated).toEqual(["0.177.3"]);
    expect(d.refreshes).toBe(1);
    expect(d.saved).toMatchObject({ current: "0.177.3", previous: null, probation: true, staged: null });
    expect(d.lines.join("\n")).toContain("lists gpt-6.3-astra that codex-cli 0.170.0 does not");
    upkeep.stop();
  });

  it("holds a release that adds no model for 48 hours, installed beside and checked once", async () => {
    const d = fake({ lists: { "0.170.0": OLD_MODELS, "0.177.3": OLD_MODELS } });
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "soaking", version: "codex-cli 0.170.0", release: "0.177.3" });
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "soaking" });
    expect(d.staged).toEqual(["0.177.3"]);
    expect(d.activated).toEqual([]);
    expect(CODEX_SOAK_MS).toBe(48 * HOUR);
    d.release = { ...d.release!, publishedAt: NOW - CODEX_SOAK_MS };
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "updated", from: "0.170.0", to: "0.177.3" });
    expect(d.staged).toEqual(["0.177.3"]);
  });

  it("lifts a copy below the minimum at once, and never treats an unknown publish time as soaked", async () => {
    expect(CODEX_MIN_VERSION).toBe("0.166.0");
    const old = fake({ running: "0.160.0", lists: { "0.160.0": OLD_MODELS, "0.177.3": OLD_MODELS } });
    await expect(codexUpkeepOnce(old)).resolves.toMatchObject({ result: "updated", to: "0.177.3" });
    const unknown = fake({ lists: { "0.170.0": OLD_MODELS, "0.177.3": OLD_MODELS } });
    unknown.release = { ...unknown.release!, publishedAt: null };
    await expect(codexUpkeepOnce(unknown)).resolves.toMatchObject({ result: "soaking" });
  });

  it("never switches while a turn is running, and switches at the next check once none is", async () => {
    vi.useFakeTimers();
    const d = fake({ turns: 1 });
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: 0 }, () => 0.5);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.staged).toEqual(["0.177.3"]);
    expect(d.activated).toEqual([]);
    expect(d.saved.staged).toEqual({ version: "0.177.3", adds: true });
    d.turns = 0;
    await vi.advanceTimersByTimeAsync(CODEX_UPKEEP_TIMING.busy);
    expect(d.activated).toEqual(["0.177.3"]);
    expect(d.staged).toEqual(["0.177.3"]);
    upkeep.stop();
  });

  it("rejects a release that fails its check, remembers it, and never installs it again", async () => {
    const d = fake({ lists: { "0.170.0": OLD_MODELS, "0.177.3": null } });
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "rejected", release: "0.177.3" });
    expect(d.saved.bad).toEqual(["0.177.3"]);
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "current", version: "codex-cli 0.170.0" });
    expect(d.staged).toEqual(["0.177.3"]);
    expect(d.activated).toEqual([]);
  });

  it("installs nothing without the registry's integrity, or when the install fails, and keeps what runs", async () => {
    const noHash = fake();
    noHash.release = { version: "0.177.3", publishedAt: NOW };
    await expect(codexUpkeepOnce(noHash)).resolves.toEqual({ result: "failed" });
    expect(noHash.staged).toEqual([]);
    const broken = fake({ stage: async () => { throw new Error("npm could not install @openai/codex@0.177.3 (exit 1)"); } });
    await expect(codexUpkeepOnce(broken)).resolves.toEqual({ result: "failed" });
    expect(broken.activated).toEqual([]);
    expect(broken.lines[0]).toContain("could not install 0.177.3");
  });

  it("switches back when the new build fails to start during its probation, and marks it bad", async () => {
    const d = fake();
    d.saved = { current: "0.176.1", previous: null, probation: false, bad: [], staged: null };
    d.running = "0.176.1";
    d.lists["0.176.1"] = OLD_MODELS;
    await codexUpkeepOnce(d);
    expect(d.saved).toMatchObject({ current: "0.177.3", previous: "0.176.1", probation: true });
    await expect(codexLaunchSettled(d, false)).resolves.toBe("rolled-back");
    expect(d.activated).toEqual(["0.177.3", "0.176.1"]);
    expect(d.saved).toMatchObject({ current: "0.176.1", previous: null, probation: false, bad: ["0.177.3"] });
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "current" });
    expect(d.staged).toEqual(["0.177.3"]);
  });

  it("hands back to the person's own copy when there was no managed build before, and keeps a build that started", async () => {
    const d = fake();
    vi.useFakeTimers();
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: 0 }, () => 0.5);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.saved.current).toBe("0.177.3");
    noteCodexLaunch(true);
    expect(d.saved.probation).toBe(false);
    noteCodexLaunch(false);
    expect(d.saved.current).toBe("0.177.3");
    upkeep.stop();
    d.saved = { ...d.saved, probation: true };
    await expect(codexLaunchSettled(d, false)).resolves.toBe("rolled-back");
    expect(d.deactivations).toBe(1);
    expect(d.saved).toMatchObject({ current: null, bad: ["0.177.3"] });
  });

  it("does nothing for a person with no Codex, but gives a cloud one", async () => {
    const none = fake({ running: null, latestRelease: async () => { throw new Error("no lookup without Codex"); } });
    await expect(codexUpkeepOnce(none)).resolves.toEqual({ result: "absent" });
    const cloud = fake({ running: null, required: true });
    await expect(codexUpkeepOnce(cloud)).resolves.toMatchObject({ result: "updated", from: null, to: "0.177.3" });
  });

  it("checks about every 5 minutes with jitter, backs off after failures up to an hour, and never runs two checks at once", async () => {
    vi.useFakeTimers();
    let lookups = 0;
    let release: (() => void) | null = null;
    const d = fake({
      latestRelease: async () => {
        lookups++;
        if (lookups === 1) await new Promise<void>((resolve) => { release = resolve; });
        return null;
      },
    });
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: 0 }, () => 1);
    await vi.advanceTimersByTimeAsync(0);
    upkeep.checkSoon();
    upkeep.checkSoon();
    await vi.advanceTimersByTimeAsync(0);
    expect(lookups).toBe(1);
    release!();
    await vi.advanceTimersByTimeAsync(0);
    // failed once: 10 min, +20% jitter at random() = 1
    await vi.advanceTimersByTimeAsync(12 * 60_000 - 1);
    expect(lookups).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(lookups).toBe(2);
    await vi.advanceTimersByTimeAsync(10 * HOUR);
    expect(lookups).toBeLessThanOrEqual(2 + 10 * 60 / 48 + 3);
    upkeep.stop();
  });

  it.skipIf(process.platform === "win32")("reads the copy first on the app's PATH", async () => {
    const root = mkdtempSync(join(tmpdir(), "codex-upkeep-"));
    try {
      const make = (dir: string, version: string) => {
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, "codex"), `#!/bin/sh\necho "codex-cli ${version}"\n`, { mode: 0o755 });
      };
      make(join(root, "own"), "0.170.0");
      make(join(root, "managed"), "0.177.3");
      vi.stubEnv("PATH", `${join(root, "own")}:/usr/bin:/bin`);
      resetPathCacheForTests();
      await expect(readCodexVersion()).resolves.toBe("codex-cli 0.170.0");
      registerPathDir(join(root, "managed"));
      await expect(readCodexVersion()).resolves.toBe("codex-cli 0.177.3");
    } finally {
      vi.unstubAllEnvs();
      resetPathCacheForTests();
      await removeTempDir(root);
    }
  });

  it("is on everywhere unless DUSK_CODEX_AUTO_UPDATE=0", () => {
    expect(codexAutoUpdateEnabled({})).toBe(true);
    expect(codexAutoUpdateEnabled({ DUSK_CODEX_AUTO_UPDATE: "1" })).toBe(true);
    expect(codexAutoUpdateEnabled({ DUSK_CODEX_AUTO_UPDATE: "0" })).toBe(false);
  });
});
