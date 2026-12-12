import { afterEach, describe, expect, it, vi } from "vitest";
import { noteCodexRun } from "./codex-launch-watch.ts";
import type { CodexProbe } from "./codex-probe.ts";
import { CodexReleaseRefused, type CheckedCodexRelease } from "./codex-release-check.ts";
import {
  CODEX_CHECK_MS, CODEX_EARLY_MIN_AGE_MS, CODEX_PROBATION_TURNS, CODEX_SOAK_MS, CODEX_UPKEEP_TIMING, codexAutoUpdateEnabled, codexRunSeen, codexUpkeepOnce,
  startCodexUpkeep, type CodexUpkeepDeps,
} from "./codex-upkeep.ts";
import { CODEX_MIN_FREE_BYTES, type CodexVersionsState } from "./codex-versions.ts";
import type { CodexUpdatePolicy } from "./model-catalog/dusk-models.ts";
import type { CodexRelease } from "./drivers/codex-release.ts";

const NOW = Date.UTC(2026, 11, 12, 12);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const OLD_MODELS = ["gpt-6.2-sol", "gpt-6.2-astra", "gpt-6.1-terra"];
const ok = <T,>(value: T): CodexProbe<T> => ({ kind: "ok", value });

type Fake = CodexUpkeepDeps & {
  saved: CodexVersionsState;
  running: string | null;
  lines: string[];
  calls: string[];
  activated: string[];
  deactivations: number;
  refreshes: number;
  release: CodexRelease | null;
  lists: Record<string, CodexProbe<string[]>>;
  versions: Record<string, CodexProbe<string>>;
  turns: number;
  using: boolean;
  hold: CodexUpdatePolicy | null;
  free: number | null;
  refuse: Record<string, Error>;
  battery: boolean;
  lockedElsewhere: boolean;
};

/** Codex set up and signed in, the person's own codex-cli 0.177.0 running; 0.177.3 is out 30 minutes and lists gpt-6.3-astra. */
function fake(over: Partial<Fake> = {}): Fake {
  const d: Fake = {
    saved: { current: null, previous: null, probation: null, bad: [], benched: [], baseline: null, checked: null, staged: null },
    running: "0.177.0",
    lines: [], calls: [], activated: [], deactivations: 0, refreshes: 0, turns: 0, using: true, hold: null, free: 50 * 1024 ** 3, refuse: {},
    release: { version: "0.177.3", publishedAt: NOW - 30 * MIN },
    lists: { "0.177.0": ok(OLD_MODELS), "0.177.3": ok(["gpt-6.3-astra", ...OLD_MODELS]) },
    versions: {},
    keepPrevious: true,
    battery: false,
    lockedElsewhere: false,
    onBattery: () => d.battery,
    exclusive: async (work) => (d.lockedElsewhere ? null : work()),
    inUse: () => d.using,
    installedVersion: async () => { d.calls.push("installed"); return d.running; },
    latestRelease: async () => { d.calls.push("lookup"); return d.release; },
    policy: () => d.hold,
    now: () => NOW,
    turnsRunning: () => d.turns,
    freeBytes: () => d.free,
    state: () => structuredClone(d.saved),
    save: (state) => { d.saved = structuredClone(state); },
    check: async (version) => {
      d.calls.push(`check ${version}`);
      if (d.refuse[version]) throw d.refuse[version];
      return { version, platform: "darwin-arm64", launcher: { name: "@openai/codex", version, integrity: "x" }, build: { name: "@openai/codex", version: `${version}-darwin-arm64`, integrity: "y" } } satisfies CheckedCodexRelease;
    },
    stage: async (release) => { d.calls.push(`stage ${release.version}`); return `/data/tools/codex/${release.version}/node_modules/.bin/codex`; },
    probeVersion: async (_launcher, version) => { d.calls.push(`version ${version}`); return d.versions[version] ?? ok(version); },
    probeModels: async (launcher) => {
      const version = /codex\/([\d.]+)\//.exec(launcher)![1]!;
      d.calls.push(`models ${version}`);
      return d.lists[version] ?? { kind: "inconclusive", why: "no list" };
    },
    currentModels: async () => { d.calls.push("current models"); return d.running ? d.lists[d.running] ?? { kind: "inconclusive", why: "no list" } : { kind: "broken", why: "none" }; },
    managedCli: (cli) => cli === "codex",
    activate: (version) => { d.activated.push(version); d.running = version; },
    deactivate: () => { d.deactivations++; d.running = "0.177.0"; },
    prune: () => {},
    updated: async () => { d.refreshes++; },
    log: (line) => d.lines.push(line),
    ...over,
  };
  return d;
}

const downloads = (d: Fake) => d.calls.filter((call) => call.startsWith("check") || call.startsWith("stage"));

describe("codex upkeep: when to switch", () => {
  afterEach(() => vi.useRealTimers());

  it("switches to a same-major release that lists a new model at the first check once it is 20 minutes old", async () => {
    vi.useFakeTimers();
    const d = fake();
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: CODEX_CHECK_MS }, () => 0.5);
    await vi.advanceTimersByTimeAsync(CODEX_CHECK_MS - 1);
    expect(d.activated).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(d.activated).toEqual(["0.177.3"]);
    // the copy in use is asked before the new build writes Codex's shared model cache
    expect(d.calls).toEqual(["installed", "lookup", "current models", "check 0.177.3", "stage 0.177.3", "version 0.177.3", "models 0.177.3"]);
    // the person's own 0.177.0 is the floor from now on
    expect(d.saved).toMatchObject({ current: "0.177.3", previous: null, baseline: "0.177.0", probation: { version: "0.177.3", okTurns: 0, failedTurns: 0 } });
    expect(d.refreshes).toBe(1);
    expect(d.lines.join("\n")).toContain("0.177.3 lists gpt-6.3-astra that 0.177.0 does not");
    upkeep.stop();
  });

  it("downloads nothing for a release under 20 minutes old", async () => {
    const d = fake();
    d.release = { version: "0.177.3", publishedAt: NOW - CODEX_EARLY_MIN_AGE_MS + 1 };
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "soaking" });
    expect(downloads(d)).toEqual([]);
    d.release = { version: "0.177.3", publishedAt: null };
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "soaking" });
    expect(downloads(d)).toEqual([]);
  });

  it("holds a release that adds no model for 48 hours without asking it again, and removes its files meanwhile", async () => {
    const pruned: Array<ReadonlyArray<string | null>> = [];
    const d = fake({ prune: (keep) => pruned.push(keep) });
    d.lists["0.177.3"] = ok(OLD_MODELS);
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "soaking", release: "0.177.3" });
    expect(d.saved.checked).toEqual({ version: "0.177.3" });
    expect(pruned.at(-1)).toEqual([null, null]);
    d.calls = [];
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "soaking" });
    expect(downloads(d)).toEqual([]);
    d.release = { version: "0.177.3", publishedAt: NOW - CODEX_SOAK_MS };
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "updated", from: "0.177.0", to: "0.177.3" });
  });

  it("fails closed when the copy in use does not answer its list: nothing installed, and the next tries back off", async () => {
    vi.useFakeTimers();
    const d = fake();
    d.lists["0.177.0"] = { kind: "inconclusive", why: "app-server did not answer in time" };
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: 0 }, () => 0.5);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(15 * MIN);
    expect(d.calls.filter((call) => call === "current models")).toHaveLength(2);
    expect(downloads(d)).toEqual([]);
    expect(d.activated).toEqual([]);
    expect(d.saved.checked).toBeNull();
    upkeep.stop();
    d.lists["0.177.0"] = ok(OLD_MODELS);
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "updated" });
  });

  it("always soaks a new major version, even one with new models", async () => {
    const d = fake();
    d.release = { version: "1.0.0", publishedAt: NOW - HOUR };
    d.lists["1.0.0"] = ok(["gpt-7", ...OLD_MODELS]);
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "soaking", release: "1.0.0" });
    expect(downloads(d)).toEqual([]);
    d.release = { version: "1.0.0", publishedAt: NOW - CODEX_SOAK_MS };
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "updated", to: "1.0.0" });
  });

  it("never switches while a turn runs, and switches at the next check without probing again", async () => {
    vi.useFakeTimers();
    const d = fake({ turns: 1 });
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: 0 }, () => 0.5);
    await vi.advanceTimersByTimeAsync(0);
    expect(d.activated).toEqual([]);
    expect(d.saved.staged).toEqual({ version: "0.177.3", at: NOW });
    d.turns = 0;
    d.calls = [];
    await vi.advanceTimersByTimeAsync(CODEX_UPKEEP_TIMING.busy);
    expect(d.activated).toEqual(["0.177.3"]);
    expect(d.calls.filter((call) => call.startsWith("models") || call.startsWith("version"))).toEqual([]);
    upkeep.stop();
  });

  it("keeps only the build in use on a dusk cloud", async () => {
    const d = fake({ keepPrevious: false });
    d.saved = { ...d.saved, current: "0.177.0" };
    await codexUpkeepOnce(d);
    expect(d.saved).toMatchObject({ current: "0.177.3", previous: null });
  });
});

describe("codex upkeep: what marks a release bad", () => {
  it("refuses one whose provenance or integrity does not hold, for good", async () => {
    const d = fake({ refuse: { "0.177.3": new CodexReleaseRefused("@openai/codex@0.177.3 was not built from https://github.com/openai/codex") } });
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "rejected", release: "0.177.3" });
    expect(d.saved.bad).toEqual(["0.177.3"]);
    expect(d.calls).not.toContain("stage 0.177.3");
    d.calls = [];
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "current" });
    expect(downloads(d)).toEqual([]);
  });

  it("sets one aside for a day when it crashes or reports another version, and refuses it on the third strike", async () => {
    let now = NOW;
    const wrong = fake({ now: () => now });
    wrong.versions["0.177.3"] = { kind: "broken", why: "reports 0.177.2, not 0.177.3" };
    await expect(codexUpkeepOnce(wrong)).resolves.toMatchObject({ result: "rejected" });
    expect(wrong.saved).toMatchObject({ bad: [], benched: [{ version: "0.177.3", until: NOW + DAY, strikes: 1 }] });
    wrong.calls = [];
    now = NOW + DAY - 1;
    await expect(codexUpkeepOnce(wrong)).resolves.toMatchObject({ result: "current" });
    expect(downloads(wrong)).toEqual([]);
    now = NOW + DAY;
    await expect(codexUpkeepOnce(wrong)).resolves.toMatchObject({ result: "rejected" });
    expect(wrong.saved.benched).toEqual([{ version: "0.177.3", until: NOW + 2 * DAY, strikes: 2 }]);
    now = NOW + 2 * DAY;
    await codexUpkeepOnce(wrong);
    expect(wrong.saved).toMatchObject({ bad: ["0.177.3"], benched: [] });
    now = NOW + 30 * DAY;
    wrong.calls = [];
    await codexUpkeepOnce(wrong);
    expect(downloads(wrong)).toEqual([]);
    const crashed = fake();
    crashed.lists["0.177.3"] = { kind: "broken", why: "app-server exited 101 before answering" };
    await expect(codexUpkeepOnce(crashed)).resolves.toMatchObject({ result: "rejected" });
    expect(crashed.saved.benched).toHaveLength(1);
    for (const transient of [
      (d: Fake) => { d.versions["0.177.3"] = { kind: "inconclusive", why: "--version timed out" }; },
      (d: Fake) => { d.lists["0.177.3"] = { kind: "inconclusive", why: "answered an error: not signed in" }; },
      (d: Fake) => { d.refuse["0.177.3"] = new Error("registry.npmjs.org answered HTTP 503"); },
      (d: Fake) => { d.stage = async () => { throw new Error("npm could not install @openai/codex@0.177.3 (exit 1)"); }; },
    ]) {
      const d = fake();
      transient(d);
      await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "failed" });
      expect(d.saved.bad).toEqual([]);
      expect(d.activated).toEqual([]);
    }
  });
});

describe("codex upkeep: where and whether it runs", () => {
  it("does nothing, and downloads nothing, where Codex is not set up and signed in", async () => {
    const d = fake({ using: false });
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "absent" });
    expect(d.calls).toEqual([]);
  });

  it("starts nothing on battery, and leaves the check to another server sharing the data folder", async () => {
    const battery = fake({ battery: true });
    await expect(codexUpkeepOnce(battery)).resolves.toEqual({ result: "on-battery" });
    expect(battery.calls).toEqual([]);
    const shared = fake({ lockedElsewhere: true });
    await expect(codexUpkeepOnce(shared)).resolves.toEqual({ result: "elsewhere" });
    expect(shared.calls).toEqual([]);
  });

  it("skips the update when the disk is nearly full", async () => {
    const d = fake({ free: CODEX_MIN_FREE_BYTES - 1 });
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "no-room" });
    expect(downloads(d)).toEqual([]);
  });

  it("stops everywhere when dusk.bot says auto: false", async () => {
    const d = fake({ hold: { auto: false, blocked: [] } });
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "paused" });
    expect(d.calls).toEqual([]);
  });

  it("switches off a version dusk.bot blocks, back to the one before, even where Codex is no longer in use", async () => {
    const d = fake({ using: false, hold: { auto: false, blocked: ["0.177.3"] } });
    d.saved = { ...d.saved, current: "0.177.3", previous: "0.177.0" };
    d.running = "0.177.3";
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "rolled-back", from: "0.177.3", to: "0.177.0" });
    expect(d.activated).toEqual(["0.177.0"]);
    expect(d.saved).toMatchObject({ current: "0.177.0", bad: [] });
    const alone = fake({ hold: { auto: true, blocked: ["0.177.3"] } });
    alone.saved = { ...alone.saved, current: "0.177.3" };
    await expect(codexUpkeepOnce(alone)).resolves.toMatchObject({ result: "rolled-back", to: null });
    expect(alone.deactivations).toBe(1);
  });

  it("installs no newer release than dusk.bot's max, at once since dusk.bot chose it", async () => {
    const d = fake({ hold: { auto: true, max: "0.177.1", blocked: [] } });
    d.lists["0.177.1"] = ok(OLD_MODELS);
    await expect(codexUpkeepOnce(d)).resolves.toEqual({ result: "updated", from: "0.177.0", to: "0.177.1" });
  });

  it("never goes down: not to npm's latest moving back, not to a max below the copy in use, never below 0.166.0 or the person's own version", async () => {
    const back = fake();
    back.saved = { ...back.saved, current: "0.177.3", previous: "0.177.1", baseline: "0.177.0" };
    back.running = "0.177.3";
    back.release = { version: "0.177.1", publishedAt: NOW - CODEX_SOAK_MS };
    await expect(codexUpkeepOnce(back)).resolves.toEqual({ result: "current", version: "0.177.3" });
    for (const [running, hold, latest] of [
      ["0.177.0", { auto: true, max: "0.100.0", blocked: [] }, "0.177.3"],
      ["0.160.0", null, "0.150.0"],
      ["0.177.0", { auto: true, max: "0.176.0", blocked: [] }, "0.177.3"],
    ] as const) {
      const d = fake({ running, hold: hold as CodexUpdatePolicy | null });
      d.release = { version: latest, publishedAt: NOW - CODEX_SOAK_MS };
      await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "current" });
      expect(downloads(d)).toEqual([]);
    }
    const below = fake({ running: null, using: true });
    below.saved = { ...below.saved, baseline: "0.177.1" };
    below.release = { version: "0.177.0", publishedAt: NOW - CODEX_SOAK_MS };
    await expect(codexUpkeepOnce(below)).resolves.toMatchObject({ result: "current" });
  });

  it("does not soak a newer release when the build in use is bad or blocked", async () => {
    const d = fake({ hold: { auto: true, blocked: ["0.177.0"] } });
    d.release = { version: "0.178.0", publishedAt: NOW - HOUR };
    d.lists["0.178.0"] = ok(OLD_MODELS);
    await expect(codexUpkeepOnce(d)).resolves.toMatchObject({ result: "updated", to: "0.178.0" });
    expect(d.calls).not.toContain("current models");
  });
});

describe("codex upkeep: probation", () => {
  const switched = (over: Partial<Fake> = {}) => {
    const d = fake(over);
    d.saved = { ...d.saved, current: "0.177.3", previous: "0.177.0", probation: { version: "0.177.3", okTurns: 0, failedTurns: 0 } };
    d.running = "0.177.3";
    return d;
  };

  it("switches back at once when the new build's app-server crashes or does not start, and marks it bad", async () => {
    const crash = switched();
    await expect(codexRunSeen(crash, { kind: "turn", outcome: "crashed", version: "0.177.3", cli: "codex" })).resolves.toBe("rolled-back");
    expect(crash.saved).toMatchObject({ current: "0.177.0", previous: null, probation: null, bad: [], benched: [{ version: "0.177.3", strikes: 1 }] });
    expect(crash.activated).toEqual(["0.177.0"]);
    const start = switched();
    await expect(codexRunSeen(start, { kind: "launch", started: false, version: null, cli: "codex" })).resolves.toBe("rolled-back");
  });

  it(`switches back after ${CODEX_PROBATION_TURNS} failed turns in a row, unless the build before failed too`, async () => {
    const d = switched();
    const failed = { kind: "turn", outcome: "failed", version: "0.177.3", cli: "codex" } as const;
    await codexRunSeen(d, failed);
    await codexRunSeen(d, failed);
    await expect(codexRunSeen(d, failed)).resolves.toBe("rolled-back");
    const shared = switched();
    for (let i = 0; i < 5; i++) await codexRunSeen(shared, failed, true);
    expect(shared.saved.current).toBe("0.177.3");
  });

  it("ends the probation after good turns, and ignores other versions and commands", async () => {
    const d = switched();
    const good = { kind: "turn", outcome: "ok", version: "0.177.3", cli: "codex" } as const;
    await expect(codexRunSeen(d, { ...good, version: "0.177.0", outcome: "crashed" })).resolves.toBe("none");
    await expect(codexRunSeen(d, { ...good, cli: "/opt/codex", outcome: "crashed" })).resolves.toBe("none");
    await expect(codexRunSeen({ ...d, managedCli: () => false }, { ...good, outcome: "crashed" })).resolves.toBe("none");
    await codexRunSeen(d, good);
    await codexRunSeen(d, good);
    await expect(codexRunSeen(d, good)).resolves.toBe("trusted");
    expect(d.saved.probation).toBeNull();
    await expect(codexRunSeen(d, { ...good, outcome: "crashed" })).resolves.toBe("none");
  });

  it("hears the driver's reports while running", async () => {
    vi.useFakeTimers();
    const d = switched({ using: false });
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: HOUR });
    noteCodexRun({ kind: "turn", outcome: "crashed", version: "0.177.3", cli: "codex" });
    await vi.advanceTimersByTimeAsync(0);
    expect(d.saved.current).toBe("0.177.0");
    upkeep.stop();
    vi.useRealTimers();
  });
});

describe("codex upkeep: timing", () => {
  afterEach(() => vi.useRealTimers());

  it("checks about every 5 minutes with jitter, backs off after failures up to an hour, and never runs two checks at once", async () => {
    vi.useFakeTimers();
    let lookups = 0;
    const d = fake({ latestRelease: async () => { lookups++; return null; } });
    const upkeep = startCodexUpkeep(d, { ...CODEX_UPKEEP_TIMING, first: 0 }, () => 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(lookups).toBe(1);
    await vi.advanceTimersByTimeAsync(12 * MIN - 1);
    expect(lookups).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(lookups).toBe(2);
    await vi.advanceTimersByTimeAsync(10 * HOUR);
    expect(lookups).toBeLessThan(15);
    upkeep.stop();
  });

  it("is on everywhere unless DUSK_CODEX_AUTO_UPDATE=0", () => {
    expect(codexAutoUpdateEnabled({})).toBe(true);
    expect(codexAutoUpdateEnabled({ DUSK_CODEX_AUTO_UPDATE: "0" })).toBe(false);
  });
});
