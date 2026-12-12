import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Checklist } from "../batch-checklist.ts";
import type { RuntimeEvent } from "../contracts.ts";
import type { LimitHoldState } from "../../shared/wire.ts";
import { AFTER_RESET_MS, AFTER_START_MS, createLimitHold, MAX_HOLD_MS, MAX_RATE_RESUMES, MAX_RESUMES, RATE_SPREAD_MAX_MS, OPEN_RECHECK_MS, PROBE_RECHECK_MS, probeEngine, refusedStartWaits, resumeNote, UNKNOWN_RESET_RECHECK_MS, wallClockTimer, type HeldTurn } from "./limit-hold.ts";

const START = Date.parse("2026-11-17T10:00:00Z");
const HOUR = 3_600_000;
const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

/** A fake clock whose timers fire only when the test moves time past them. */
function fakeTime() {
  let now = START;
  let seq = 0;
  const timers = new Map<number, { at: number; run: () => void }>();
  return {
    now: () => now,
    after: (ms: number, run: () => void) => {
      const id = ++seq;
      timers.set(id, { at: now + ms, run });
      return { cancel: () => timers.delete(id) };
    },
    pending: () => [...timers.values()].map((timer) => timer.at - now).sort((a, b) => a - b),
    async advance(ms: number) {
      const until = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = Math.max(now, due[1].at);
        due[1].run();
        for (let i = 0; i < 10; i++) await Promise.resolve();
      }
      now = until;
      for (let i = 0; i < 10; i++) await Promise.resolve();
    },
  };
}

function harness(options: { file?: string; time?: ReturnType<typeof fakeTime>; blocked?: Map<string, number | null>; resets?: Map<string, number | null>; probe?: () => Promise<boolean | null>; rateLimited?: Set<string>; random?: () => number; unreadable?: Set<string> } = {}) {
  const time = options.time ?? fakeTime();
  const blocked = options.blocked ?? new Map<string, number | null>();
  const resets = options.resets ?? new Map<string, number | null>();
  const lines: Array<{ threadId: string; text: string }> = [];
  const paused: Array<{ threadId: string; state: LimitHoldState }> = [];
  const resumed: Array<{ turn: HeldTurn; note: string }> = [];
  const ended: string[] = [];
  let engine: string | undefined = "claude";
  let busy = false;
  let refreshes = 0;
  let list: Checklist | null = null;
  let resumeFails = false;
  let probes = 0;
  const hold = createLimitHold({
    file: options.file,
    now: time.now,
    after: time.after,
    blockedUntil: (id) => { const until = blocked.get(id) ?? null; return until !== null && until > time.now() ? until : null; },
    resetAt: (id) => resets.get(id) ?? null,
    ...(options.rateLimited ? { rateLimited: (id: string) => options.rateLimited!.has(id) } : {}),
    random: options.random ?? (() => 0),
    refreshUsage: async () => { refreshes += 1; },
    threadEngine: () => engine,
    busy: () => busy,
    checklist: () => list,
    resume: async (turn, note) => { if (resumeFails) throw new Error("engine would not start"); resumed.push({ turn: { ...turn }, note }); },
    line: (threadId, text) => lines.push({ threadId, text }),
    paused: (threadId, state) => paused.push({ threadId, state }),
    waitEnded: (threadId) => ended.push(threadId),
    ...(options.probe ? {
      canProbe: (id: string) => (id === "openrouter" || options.unreadable?.has(id) === true) && blocked.get(id) !== undefined,
      usageUnreadable: (id: string) => options.unreadable?.has(id) === true,
      probe: () => { probes += 1; return options.probe!(); },
      release: (id: string) => { blocked.delete(id); },
    } : {}),
  });
  hold.start();
  return {
    hold, time, lines, paused, resumed, blocked, resets, ended,
    refreshes: () => refreshes,
    probes: () => probes,
    setEngine: (id: string | undefined) => { engine = id; },
    setBusy: (value: boolean) => { busy = value; },
    setList: (value: Checklist | null) => { list = value; },
    failResume: () => { resumeFails = true; },
  };
}

const completed = (threadId: string, ok: boolean): RuntimeEvent =>
  ({ type: "turn.completed", threadId, ok, provider: "claudeAgent", createdAt: new Date(START).toISOString() }) as RuntimeEvent;

describe("holding a turn at a usage limit", () => {
  it("shows until when it is paused only on the card, and carries on 30 s after a known reset with no line in the chat", async () => {
    const h = harness();
    const reset = START + 2 * HOUR;
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: reset, request: "Email the 40 leads" });
    expect(h.paused).toEqual([{ threadId: "t1", state: { resetsAt: reset } }]);
    expect(h.lines).toEqual([]);
    expect(h.time.pending()).toEqual([2 * HOUR + AFTER_RESET_MS]);
    await h.time.advance(2 * HOUR + AFTER_RESET_MS - 1);
    expect(h.resumed).toHaveLength(0);
    await h.time.advance(1);
    expect(h.resumed).toHaveLength(1);
    expect(h.resumed[0]!.turn).toMatchObject({ botId: "kai", threadId: "t1", engine: "claude", resumes: 1 });
    expect(h.ended).toEqual(["t1"]);
    expect(h.resumed[0]!.note).toContain('The person\'s request was: "Email the 40 leads"');
    expect(h.lines).toEqual([]);
    h.hold.onEvent(completed("t1", true));
    expect(h.hold.list()).toEqual([]);
  });

  it("carries the open checklist into the resumed turn", async () => {
    const h = harness();
    h.setList({ title: "Leads", verb: "sent", items: [{ text: "Ana", state: "done" }, { text: "Ben", state: "open" }] });
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    await h.time.advance(HOUR + AFTER_RESET_MS);
    expect(h.resumed[0]!.note).toContain('your checklist "Leads" is not finished');
    expect(h.resumed[0]!.note).toContain("Open: Ben");
  });

  it("without a reset time, rechecks usage every 15 minutes and carries on once the engine is free", async () => {
    const h = harness();
    h.blocked.set("claude", START + HOUR);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude" });
    expect(h.paused).toEqual([{ threadId: "t1", state: {} }]);
    await h.time.advance(UNKNOWN_RESET_RECHECK_MS);
    expect(h.refreshes()).toBe(1);
    expect(h.resumed).toHaveLength(0);
    expect(h.time.pending()).toEqual([UNKNOWN_RESET_RECHECK_MS]);
    await h.time.advance(UNKNOWN_RESET_RECHECK_MS * 2);
    expect(h.refreshes()).toBe(3);
    await h.time.advance(UNKNOWN_RESET_RECHECK_MS);
    expect(h.refreshes()).toBe(4);
    expect(h.resumed).toHaveLength(1);
  });

  it("learns the reset from usage on a recheck and says it once", async () => {
    const h = harness();
    h.blocked.set("claude", START + 3 * HOUR);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude" });
    h.resets.set("claude", START + 3 * HOUR);
    await h.time.advance(UNKNOWN_RESET_RECHECK_MS);
    expect(h.paused.map((entry) => entry.state)).toEqual([{}, { resetsAt: START + 3 * HOUR }]);
    expect(h.time.pending()).toEqual([3 * HOUR + AFTER_RESET_MS - UNKNOWN_RESET_RECHECK_MS]);
  });

  it("survives a restart: the saved turn is armed again and resumes", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-limit-hold-"));
    dirs.push(dir);
    const file = join(dir, "held.json");
    const time = fakeTime();
    const first = harness({ file, time });
    first.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR, request: "Finish the report" });
    first.hold.stop();
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(1);

    const second = harness({ file, time });
    expect(second.hold.held("t1")).toMatchObject({ engine: "claude", resetsAt: START + HOUR, request: "Finish the report" });
    await time.advance(HOUR + AFTER_RESET_MS);
    expect(second.resumed).toHaveLength(1);
  });

  it("a wait that fell due while the app was closed starts a little after the app does", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-limit-hold-"));
    dirs.push(dir);
    const file = join(dir, "held.json");
    const time = fakeTime();
    harness({ file, time }).hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    await time.advance(5 * HOUR);
    const after = harness({ file, time: fakeTimeAt(time.now()) });
    expect(after.time.pending()).toEqual([AFTER_START_MS]);
  });

  it("Stop ends the wait and clears the card, with no line in the chat; nothing resumes", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    expect(h.hold.cancel("t1")).toBe(true);
    expect(h.lines).toEqual([]);
    expect(h.ended).toEqual(["t1"]);
    await h.time.advance(2 * HOUR);
    expect(h.resumed).toHaveLength(0);
    expect(h.time.pending()).toEqual([]);
    expect(h.hold.cancel("t1")).toBe(false);
  });

  it("a new message from the person ends the wait quietly", () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    h.hold.cancel("t1");
    expect(h.lines).toEqual([]);
    expect(h.hold.list()).toEqual([]);
  });

  it("drops the wait when the conversation moved to another AI", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    h.setEngine("codex");
    await h.time.advance(HOUR + AFTER_RESET_MS);
    expect(h.resumed).toHaveLength(0);
    expect(h.hold.list()).toEqual([]);
  });

  it("waits for a busy conversation before carrying on", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    h.setBusy(true);
    await h.time.advance(HOUR + AFTER_RESET_MS);
    expect(h.resumed).toHaveLength(0);
    h.setBusy(false);
    await h.time.advance(60_000);
    expect(h.resumed).toHaveLength(1);
  });

  it("a resume that cannot start says so and stops waiting", async () => {
    const h = harness();
    h.failResume();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    await h.time.advance(HOUR + AFTER_RESET_MS);
    expect(h.lines.at(-1)!.text).toBe("Could not continue after the limit reset. Send your message again.");
    expect(h.hold.list()).toEqual([]);
  });

  it("arms a wait longer than setTimeout allows in steps", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + 30 * 24 * HOUR });
    expect(h.time.pending()[0]).toBeLessThan(2 ** 31);
    await h.time.advance(25 * 24 * HOUR);
    expect(h.resumed).toHaveLength(0);
    expect(h.time.pending()).toHaveLength(1);
  });
});

describe("an AI whose usage can't be read", () => {
  it("checks a reset named days away within minutes, and carries on once the AI answers", async () => {
    let works = false;
    const days = START + 6 * 24 * HOUR;
    const h = harness({ probe: async () => works, unreadable: new Set(["codex"]) });
    h.setEngine("codex");
    h.blocked.set("codex", days);
    h.resets.set("codex", days);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "codex", engineName: "Codex", resetsAt: days, request: "Sort the inbox" });
    expect(h.time.pending()).toEqual([PROBE_RECHECK_MS]);
    await h.time.advance(PROBE_RECHECK_MS);
    expect(h.probes()).toBe(1);
    expect(h.resumed).toHaveLength(0);
    works = true;
    await h.time.advance(2 * PROBE_RECHECK_MS);
    expect(h.probes()).toBe(2);
    expect(h.resumed).toHaveLength(1);
  });

  it("waits for a named reset when the usage reads fine", () => {
    const days = START + 6 * 24 * HOUR;
    const h = harness({ probe: async () => true });
    h.setEngine("codex");
    h.blocked.set("codex", days);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "codex", engineName: "Codex", resetsAt: days });
    expect(h.time.pending()).toEqual([6 * 24 * HOUR + AFTER_RESET_MS]);
  });
});

describe("an API-key AI out of credit", () => {
  it("checks it within minutes, less often after, and carries on as soon as a top-up lets it answer", async () => {
    let works = false;
    const h = harness({ probe: async () => works });
    h.setEngine("openrouter");
    h.blocked.set("openrouter", START + HOUR);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "openrouter", engineName: "OpenRouter", request: "Draft the post" });
    expect(h.paused).toEqual([{ threadId: "t1", state: {} }]);
    expect(h.time.pending()).toEqual([PROBE_RECHECK_MS]);
    await h.time.advance(PROBE_RECHECK_MS);
    expect(h.probes()).toBe(1);
    expect(h.refreshes(), "plan usage says nothing about credit").toBe(0);
    expect(h.resumed).toHaveLength(0);
    expect(h.time.pending()).toEqual([2 * PROBE_RECHECK_MS]);
    await h.time.advance(2 * PROBE_RECHECK_MS);
    expect(h.time.pending()).toEqual([4 * PROBE_RECHECK_MS]);
    works = true;
    await h.time.advance(4 * PROBE_RECHECK_MS);
    expect(h.probes()).toBe(3);
    expect(h.blocked.has("openrouter"), "the engine's hold ends, so its usage no longer reads At its limit").toBe(false);
    expect(h.resumed).toHaveLength(1);
    expect(h.resumed[0]!.note).toContain("Draft the post");
    h.hold.onEvent(completed("t1", true));
    expect(h.hold.list()).toEqual([]);
  });

  it("opening the conversation checks again at once, at most once a minute", async () => {
    let works = false;
    const h = harness({ probe: async () => works });
    h.setEngine("openrouter");
    h.blocked.set("openrouter", START + HOUR);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "openrouter", engineName: "OpenRouter" });
    expect(h.hold.checkNow("t1")).toBe(true);
    await h.time.advance(0);
    expect(h.probes()).toBe(1);
    expect(h.hold.checkNow("t1"), "not again within a minute").toBe(false);
    await h.time.advance(OPEN_RECHECK_MS);
    works = true;
    expect(h.hold.checkNow("t1")).toBe(true);
    await h.time.advance(0);
    expect(h.resumed).toHaveLength(1);
  });

  it("an engine no call can test keeps waiting on plan usage, and an unknown check answer keeps the wait", async () => {
    const h = harness({ probe: async () => null });
    h.blocked.set("claude", START + HOUR);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude" });
    expect(h.hold.checkNow("t1")).toBe(false);
    expect(h.time.pending()).toEqual([UNKNOWN_RESET_RECHECK_MS]);
    const unknown = harness({ probe: async () => null });
    unknown.setEngine("openrouter");
    unknown.blocked.set("openrouter", START + HOUR);
    unknown.hold.hold({ botId: "kai", threadId: "t2", engine: "openrouter", engineName: "OpenRouter" });
    await unknown.time.advance(PROBE_RECHECK_MS);
    expect(unknown.probes()).toBe(1);
    expect(unknown.resumed).toHaveLength(0);
    expect(unknown.blocked.has("openrouter")).toBe(true);
  });
});

describe("probeEngine", () => {
  it("is true when the AI answers, false while credit or a limit refuses it, and unknown otherwise", async () => {
    const asked: Array<{ model?: string }> = [];
    expect(await probeEngine(async (_prompt, options) => { asked.push({ model: options?.model }); return "OK"; }, "moonshotai/kimi-k2")).toBe(true);
    expect(asked).toEqual([{ model: "moonshotai/kimi-k2" }]);
    expect(await probeEngine(async () => { throw new Error('OpenRouter HTTP 402: {"error":{"message":"Insufficient credits"}}'); }, "m")).toBe(false);
    expect(await probeEngine(async () => { throw new Error("upstream HTTP 429: Too Many Requests"); }, "m")).toBe(false);
    expect(await probeEngine(async () => { throw new Error("fetch failed: ECONNREFUSED"); }, "m")).toBeNull();
    expect(await probeEngine(undefined, "m")).toBeNull();
  });
});

describe("never looping", () => {
  it("backs off and tells the person when the resumed turn is refused again, then gives up after MAX_RESUMES", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    const waits: number[] = [];
    for (let resume = 1; resume <= MAX_RESUMES; resume++) {
      await h.time.advance(h.time.pending().at(-1)!);
      expect(h.resumed).toHaveLength(resume);
      h.hold.onEvent(completed("t1", false));
      const again = h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude" });
      if (resume < MAX_RESUMES) {
        expect(again).not.toBeNull();
        waits.push(h.time.pending().at(-1)!);
        expect(h.paused.at(-1)!.state).toEqual({ retryAt: h.time.now() + waits.at(-1)! });
      } else {
        expect(again).toBeNull();
        expect(h.lines.at(-1)!.text).toBe("Claude is still at its limit, so this stopped waiting. Send a message to try again.");
      }
    }
    expect(waits).toEqual([UNKNOWN_RESET_RECHECK_MS, 2 * UNKNOWN_RESET_RECHECK_MS]);
    await h.time.advance(10 * 24 * HOUR);
    expect(h.resumed).toHaveLength(MAX_RESUMES);
  });

  it("a rate limit refusing the resumed turn again waits for the engine's own next try, not 15 minutes, and keeps waiting far longer than a usage limit", async () => {
    const minute = 60_000;
    const h = harness({ rateLimited: new Set(["minimax"]) });
    h.setEngine("minimax");
    const hold = (resetsAt: number) => h.hold.hold({ botId: "kai", threadId: "t1", engine: "minimax", engineName: "MiniMax", resetsAt, request: "Reply to the leads" });
    hold(START + minute);
    expect(h.paused).toEqual([{ threadId: "t1", state: { resetsAt: START + minute } }]);
    expect(h.time.pending()).toEqual([minute + AFTER_RESET_MS]);
    const waits: number[] = [];
    for (let resume = 1; resume <= MAX_RESUMES + 2; resume++) {
      await h.time.advance(h.time.pending().at(-1)!);
      expect(h.resumed).toHaveLength(resume);
      h.hold.onEvent(completed("t1", false));
      expect(hold(h.time.now() + Math.min(15, 2 ** resume) * minute)).not.toBeNull();
      waits.push(h.time.pending().at(-1)!);
    }
    expect(waits).toEqual([2, 4, 8, 15, 15].map((minutes) => minutes * minute + AFTER_RESET_MS));
    expect(h.lines).toEqual([]);
    expect(h.hold.list()).toEqual([expect.objectContaining({ rate: true, resumes: MAX_RESUMES + 2, request: "Reply to the leads" })]);
    expect(MAX_RATE_RESUMES).toBeGreaterThan(MAX_RESUMES + 2);
    await h.time.advance(h.time.pending().at(-1)!);
    h.hold.onEvent(completed("t1", true));
    expect(h.hold.list()).toEqual([]);
  });

  it("stays a rate-limit wait once it is one, and spreads the turns waiting on one limit instead of starting them together", async () => {
    const minute = 60_000;
    const rated = new Set(["minimax"]);
    const h = harness({ rateLimited: rated, random: () => 1 });
    h.setEngine("minimax");
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "minimax", engineName: "MiniMax", resetsAt: START + minute });
    expect(h.time.pending()).toEqual([minute + AFTER_RESET_MS + (minute + AFTER_RESET_MS) / 5]);
    h.hold.hold({ botId: "kai", threadId: "t2", engine: "minimax", engineName: "MiniMax", resetsAt: START + 10 * minute });
    expect(h.time.pending().at(-1)).toBe(10 * minute + AFTER_RESET_MS + RATE_SPREAD_MAX_MS);
    await h.time.advance(h.time.pending()[0]!);
    expect(h.resumed.map((resume) => resume.turn.threadId)).toEqual(["t1"]);
    rated.delete("minimax");
    h.hold.onEvent(completed("t1", false));
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "minimax", engineName: "MiniMax", resetsAt: h.time.now() + 2 * minute });
    expect(h.hold.list().find((turn) => turn.threadId === "t1")).toMatchObject({ rate: true, resumes: 1 });
  });

  it("never wakes sooner than the reset the engine names when refused again", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    await h.time.advance(HOUR + AFTER_RESET_MS);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: h.time.now() + 5 * HOUR });
    expect(h.time.pending()).toEqual([5 * HOUR + AFTER_RESET_MS]);
  });

  it("a resumed turn that fails for another reason ends the wait instead of holding it", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    await h.time.advance(HOUR + AFTER_RESET_MS);
    h.hold.onEvent(completed("t1", false));
    await h.time.advance(20_000);
    expect(h.hold.list()).toEqual([]);
  });

  it("another refusal before the reset only moves the time, with no second paused line for the same reset", () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    expect(h.paused).toHaveLength(1);
    expect(h.time.pending()).toHaveLength(1);
  });

  it("gives up past the longest wait", async () => {
    const h = harness();
    h.blocked.set("claude", START + 30 * 24 * HOUR);
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude" });
    await h.time.advance(MAX_HOLD_MS + UNKNOWN_RESET_RECHECK_MS);
    expect(h.hold.list()).toEqual([]);
    expect(h.lines.at(-1)!.text).toBe("Claude is still at its limit, so this stopped waiting. Send a message to try again.");
    expect(h.refreshes()).toBeLessThanOrEqual(MAX_HOLD_MS / UNKNOWN_RESET_RECHECK_MS + 1);
  });
});

describe("a turn its limit refused before it began", () => {
  it("waits like one refused mid-turn: the person's own request, or a held turn's resume; never another turn or another refusal", () => {
    expect(refusedStartWaits("engine", { person: true, resuming: false })).toBe(true);
    expect(refusedStartWaits("model", { person: false, resuming: true })).toBe(true);
    expect(refusedStartWaits("engine", { person: false, resuming: false }), "a routine's or a relayed turn").toBe(false);
    expect(refusedStartWaits("credits", { person: true, resuming: false }), "credits do not reset").toBe(false);
    expect(refusedStartWaits("provider", { person: true, resuming: false })).toBe(false);
    expect(refusedStartWaits(undefined, { person: true, resuming: false })).toBe(false);
  });

  it("a resume refused before it began waits again with a backoff instead of being left stuck", async () => {
    const h = harness();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + HOUR, request: "Write the report" });
    expect(h.hold.resuming("t1")).toBe(false);
    await h.time.advance(HOUR + AFTER_RESET_MS);
    expect(h.resumed).toHaveLength(1);
    expect(h.hold.resuming("t1")).toBe(true);
    expect(h.hold.held("t1"), "no card while it runs").toBeUndefined();

    expect(h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude" })).not.toBeNull();
    expect(h.hold.resuming("t1")).toBe(false);
    expect(h.hold.held("t1")).toMatchObject({ resumes: 1, request: "Write the report" });
    expect(h.paused.at(-1)!.state).toEqual({ retryAt: h.time.now() + UNKNOWN_RESET_RECHECK_MS });
    await h.time.advance(UNKNOWN_RESET_RECHECK_MS);
    expect(h.resumed).toHaveLength(2);
    expect(h.resumed[1]!.note).toContain("Write the report");
  });
});

describe("resumeNote", () => {
  it("quotes the request without brackets, so it cannot close the note", () => {
    expect(resumeNote({ engineName: "Claude", request: "do [this] now" }, null)).toContain('"do (this) now"');
  });
});

function fakeTimeAt(at: number) {
  const time = fakeTime();
  void time.advance(at - START);
  return time;
}

describe("the wait's own timer", () => {
  it("fires within a minute of waking when the reset passed while the computer slept", () => {
    vi.useFakeTimers({ now: START });
    try {
      let fired = 0;
      wallClockTimer(3 * HOUR, () => { fired += 1; });
      vi.advanceTimersByTime(30 * 60_000);
      expect(fired).toBe(0);
      // asleep: the wall clock moves on, the process's timers do not
      vi.setSystemTime(START + 8 * HOUR);
      vi.advanceTimersByTime(60_000);
      expect(fired).toBe(1);
      vi.advanceTimersByTime(24 * HOUR);
      expect(fired).toBe(1);
    } finally { vi.useRealTimers(); }
  });
  it("waits the whole time when the computer stays awake, and can be cancelled", () => {
    vi.useFakeTimers({ now: START });
    try {
      let fired = 0;
      wallClockTimer(2 * HOUR, () => { fired += 1; });
      vi.advanceTimersByTime(2 * HOUR - 1);
      expect(fired).toBe(0);
      vi.advanceTimersByTime(1);
      expect(fired).toBe(1);
      const cancelled = wallClockTimer(HOUR, () => { fired += 1; });
      cancelled.cancel();
      vi.advanceTimersByTime(2 * HOUR);
      expect(fired).toBe(1);
    } finally { vi.useRealTimers(); }
  });
});

describe("keeping the computer awake for a waiting turn", () => {
  it("names when the soonest waiting turn carries on, and nothing once none waits", async () => {
    const h = harness();
    expect(h.hold.soonestWake()).toBeUndefined();
    h.hold.hold({ botId: "kai", threadId: "t1", engine: "claude", engineName: "Claude", resetsAt: START + 2 * HOUR });
    h.hold.hold({ botId: "kai", threadId: "t2", engine: "claude", engineName: "Claude", resetsAt: START + HOUR });
    expect(h.hold.soonestWake()).toBe(START + HOUR + AFTER_RESET_MS);
    h.hold.cancel("t2");
    h.hold.cancel("t1");
    expect(h.hold.soonestWake()).toBeUndefined();
  });
});
