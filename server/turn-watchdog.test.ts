import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

import type { RuntimeEvent } from "./contracts.ts";
import { EngineMemory } from "./engine-memory.ts";
import type { Message } from "./store.ts";
import { stoppedTurnRow } from "./person-stops.ts";
import { TurnStops, stoppedTurnOutcome } from "./turn-outcome.ts";
import { TOOL_LIFE_CEILING, stallLimitMs, TurnWatchdog, type WatchedTurn } from "./turn-watchdog.ts";

const STALL = 10_000;
const TOOL_STALL = 50_000;
const base = { eventId: "e1", provider: "claudeAgent", threadId: "t1", createdAt: "2026-01-01T00:00:00.000Z" };
const text: RuntimeEvent = { ...base, type: "content.delta", streamKind: "assistant_text", delta: "working" };
const toolStarted = (itemId: string): RuntimeEvent => ({ ...base, type: "item.started", itemType: "tool", itemId });
const toolEnded = (itemId: string): RuntimeEvent => ({ ...base, type: "item.completed", itemType: "tool", itemId, ok: true });

function rig(toolQuietMs?: (threadId: string) => number | null) {
  let now = 0;
  const stalls: WatchedTurn[] = [];
  const limits: number[] = [];
  const dog = new TurnWatchdog({
    stallMs: STALL,
    toolStallMs: TOOL_STALL,
    checkMs: 60_000,
    onStall: (turn, silentMs, reason) => { stalls.push(turn); limits.push(silentMs); reasons.push(reason); },
    ...(toolQuietMs ? { toolQuietMs } : {}),
    now: () => now,
  });
  const reasons: string[] = [];
  return { dog, stalls, limits, reasons, tick: (ms: number) => (now += ms) };
}

describe("TurnWatchdog", () => {
  it("measures silence on the monotonic clock: a wall clock set an hour ahead stops nothing, real silence still does", () => {
    const stalls: WatchedTurn[] = [];
    const dog = new TurnWatchdog({ stallMs: STALL, toolStallMs: TOOL_STALL, checkMs: 60_000, onStall: (turn) => stalls.push(turn) });
    let mono = 1_000;
    const wall = vi.spyOn(Date, "now").mockReturnValue(1_800_000_000_000);
    const monotonic = vi.spyOn(performance, "now").mockImplementation(() => mono);
    try {
      dog.watch("t1", "b1");
      wall.mockReturnValue(1_800_000_000_000 + 60 * 60_000);
      dog.sweep();
      expect(stalls).toEqual([]);
      mono += STALL;
      dog.sweep();
      expect(stalls.map((turn) => turn.threadId)).toEqual(["t1"]);
    } finally {
      wall.mockRestore();
      monotonic.mockRestore();
    }
  });

  it("frees a stopped turn once the Stop grace passes, even while it streams, waits on a person or runs a tool", () => {
    for (const hold of ["streams", "person", "tool"] as const) {
      const { dog, stalls, reasons, tick } = rig();
      dog.watch("t1", "bot1");
      if (hold === "person") dog.setWaitingOnHuman("t1", true);
      if (hold === "tool") dog.observe(toolStarted("x"));
      dog.stopRequested("t1", 20_000);
      tick(19_999);
      if (hold === "streams") dog.observe(text);
      dog.sweep();
      expect(stalls).toHaveLength(0);
      tick(2);
      if (hold === "streams") dog.observe(text);
      dog.sweep();
      expect(reasons).toEqual(["stopped"]);
      dog.sweep();
      expect(stalls).toHaveLength(1);
    }
  });

  it("keeps the Stop grace through a discarded-events rewatch, and never carries it to the next turn", () => {
    const { dog, reasons, tick } = rig();
    dog.watch("t1", "bot1");
    dog.stopRequested("t1", 20_000);
    tick(5_000);
    dog.eventsDiscarded("t1");
    tick(15_001);
    dog.sweep();
    expect(reasons).toEqual(["stopped"]);
    dog.watch("t1", "bot1");
    tick(STALL - 1);
    dog.sweep();
    expect(reasons).toEqual(["stopped"]);
  });

  it("remembers whose Stop it was, through a discarded-events rewatch", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    dog.stopRequested("t1", 20_000, false);
    dog.eventsDiscarded("t1");
    tick(20_001);
    dog.sweep();
    expect(stalls.map((turn) => turn.stopByPerson)).toEqual([false]);
  });

  it("does nothing for a Stop whose turn already ended", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    dog.stopRequested("t1", 20_000);
    dog.settle("t1");
    tick(30_000);
    dog.sweep();
    expect(stalls).toHaveLength(0);
  });

  it("stalls a silent turn once, and only once", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    tick(STALL - 1);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    tick(2);
    dog.sweep();
    expect(stalls).toEqual([expect.objectContaining({ threadId: "t1", botId: "bot1" })]);
    dog.sweep();
    expect(stalls).toHaveLength(1);
    expect(dog.watching("t1")).toBe(false);
  });

  it("any event on the thread resets the clock", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    for (let i = 0; i < 10; i++) {
      tick(STALL - 1);
      dog.observe(text);
    }
    dog.sweep();
    expect(stalls).toHaveLength(0);
  });

  it("never stalls a turn waiting on a human, however long they take", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    dog.setWaitingOnHuman("t1", true);
    tick(STALL * 100);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    dog.setWaitingOnHuman("t1", false);
    tick(STALL - 1);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    tick(2);
    dog.sweep();
    expect(stalls).toHaveLength(1);
  });

  it("a settled turn is forgotten", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    dog.settle("t1");
    tick(STALL * 2);
    dog.sweep();
    expect(stalls).toHaveLength(0);
  });

  it("says a turn is waiting exactly while the sweep would spare it", () => {
    const { dog } = rig();
    expect(dog.waiting("t1")).toBe(false);
    dog.watch("t1", "bot1");
    expect(dog.waiting("t1")).toBe(false);
    dog.setWaitingOnHuman("t1", true);
    expect(dog.waiting("t1")).toBe(true);
    dog.setWaitingOnComputer("t1", true);
    dog.setWaitingOnHuman("t1", false);
    expect(dog.waiting("t1")).toBe(true);
    dog.setWaitingOnComputer("t1", false);
    expect(dog.waiting("t1")).toBe(false);
    dog.setWaitingOnHuman("t1", true);
    dog.settle("t1");
    expect(dog.waiting("t1")).toBe(false);
  });

  it("lets the computer wait's own deadline govern, then restarts the stall clock", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    dog.setWaitingOnComputer("t1", true);
    tick(STALL * 100);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    dog.setWaitingOnHuman("t1", false);
    tick(STALL * 100);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    dog.setWaitingOnComputer("t1", false);
    tick(STALL - 1);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    tick(2);
    dog.sweep();
    expect(stalls).toHaveLength(1);
  });

  it("re-watching a thread replaces the previous turn", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    tick(STALL - 1);
    dog.watch("t1", "bot2");
    tick(2);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    tick(STALL);
    dog.sweep();
    expect(stalls).toEqual([expect.objectContaining({ botId: "bot2" })]);
  });

  it("lets a turn stay silent while its tool runs, up to the tool limit", () => {
    const { dog, stalls, limits, tick } = rig();
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("tool-1"));
    tick(TOOL_STALL - 1);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    tick(2);
    dog.sweep();
    expect(stalls).toEqual([expect.objectContaining({ threadId: "t1" })]);
    expect(limits).toEqual([TOOL_STALL]);
  });

  it("keeps a turn whose running tool still prints or works past the tool limit, and stops it once the tool goes quiet", () => {
    let quiet: number | null = 1_000;
    const { dog, stalls, limits, tick } = rig(() => quiet);
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("npm-install"));
    for (let i = 0; i < TOOL_LIFE_CEILING - 1; i++) {
      tick(TOOL_STALL);
      dog.sweep();
    }
    expect(stalls).toHaveLength(0);
    quiet = TOOL_STALL;
    tick(TOOL_STALL);
    dog.sweep();
    expect(stalls).toEqual([expect.objectContaining({ threadId: "t1" })]);
    expect(limits).toEqual([TOOL_STALL]);
  });

  it("stops a turn whose tool keeps printing forever once it has run TOOL_LIFE_CEILING tool limits, so answering() ends", () => {
    const { dog, stalls, tick } = rig(() => 1_000);
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("tail-f"));
    for (let i = 0; i < TOOL_LIFE_CEILING - 1; i++) { tick(TOOL_STALL); dog.sweep(); }
    expect(dog.answering("bot1")).toBe(true);
    tick(TOOL_STALL);
    dog.sweep();
    expect(stalls).toEqual([expect.objectContaining({ threadId: "t1" })]);
    expect(dog.answering("bot1")).toBe(false);
  });

  it("never lets a tool's sign of life keep a turn with no tool running", () => {
    const { dog, stalls, limits, tick } = rig(() => 0);
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("done"));
    dog.observe(toolEnded("done"));
    tick(STALL);
    dog.sweep();
    expect(limits).toEqual([STALL]);
    expect(stalls).toHaveLength(1);
  });

  it("goes back to the turn limit once every running tool has ended", () => {
    const { dog, stalls, limits, tick } = rig();
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("tool-1"));
    dog.observe(toolStarted("tool-2"));
    dog.observe(toolEnded("tool-1"));
    tick(STALL * 2);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    dog.observe(toolEnded("tool-2"));
    tick(STALL - 1);
    dog.sweep();
    expect(stalls).toHaveLength(0);
    tick(2);
    dog.sweep();
    expect(limits).toEqual([STALL]);
  });

  it("sets no deadline of its own on a tool while the turn keeps talking", () => {
    const { dog, stalls, tick } = rig();
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("long"));
    for (let i = 0; i < 6; i++) {
      tick(TOOL_STALL / 2);
      dog.observe(text);
      dog.sweep();
    }
    expect(stalls).toHaveLength(0);
  });

  it("never carries a running tool into a turn that did not start it", () => {
    const { dog, stalls, limits, tick } = rig();
    dog.observe(toolStarted("early"));
    dog.watch("t1", "bot1");
    dog.observe(toolStarted("tool-1"));
    dog.watch("t1", "bot1");
    tick(STALL);
    dog.sweep();
    expect(stalls).toHaveLength(1);
    expect(limits).toEqual([STALL]);
  });

  it("says a bot is answering while one of its turns runs unparked, and not once it waits or ends", () => {
    const { dog } = rig();
    expect(dog.answering("bot1")).toBe(false);
    dog.watch("t1", "bot1");
    dog.watch("t2", "bot2");
    expect(dog.answering("bot1")).toBe(true);
    dog.setWaitingOnHuman("t1", true);
    expect(dog.answering("bot1"), "paused on the person's approval").toBe(false);
    dog.watch("t3", "bot1");
    expect(dog.answering("bot1"), "its other conversation answers").toBe(true);
    dog.setWaitingOnComputer("t3", true);
    expect(dog.answering("bot1"), "waiting for a computer").toBe(false);
    dog.setWaitingOnComputer("t3", false);
    dog.settle("t3");
    expect(dog.answering("bot1")).toBe(false);
    expect(dog.answering("bot2")).toBe(true);
  });
});

// The harness's stall handler (index.ts), run without starting a server.
describe("the stall handler", () => {
  function load(engineMemory = new EngineMemory({ enabled: false }), env: Record<string, string> = {}) {
    const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    const from = source.indexOf("\nconst TURN_STALL_MS"), to = source.indexOf("\nwatchdog.start();");
    if (from < 0 || to <= from) throw new Error("Stall handler section moved");
    const code = ts.transpileModule(`${source.slice(from, to)}\nglobalThis.watchdog = watchdog;`,
      { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const messages: Message[] = [
      { id: "a", role: "bot", kind: "activity", at: 1, turnId: "turn-1", tool: { name: "Bash", ok: true, itemId: "i1" } } as Message,
      { id: "b", role: "bot", kind: "text", at: 2, turnId: "turn-1", text: "Exporting the second half now." } as Message,
    ];
    const settled: Array<{ generation?: string; text: string }> = [], delegations: string[] = [], appended: unknown[] = [], incidents: unknown[] = [], killed: string[] = [];
    const context = vm.createContext({
      process: { env },
      RoomTurnStallRegistry: class { stall() {} },
      TurnStops, stoppedTurnOutcome, reportsToRequester: () => true, stallLimitMs,
      TurnWatchdog: class { options: unknown; constructor(options: { onStall: (turn: WatchedTurn) => void }) { this.options = options; } },
      store: { messagesFor: () => messages, activePath: () => messages, appendMessage: (_threadId: string, row: unknown) => { appended.push(row); } },
      stoppedTurnRow, console: { warn: () => {} },
      turnResourceOwners: new Map(), directTurnGenerationByThread: new Map([["t1", "gen-1"]]), directRequestOwners: new Map(),
      localVmThreadTargets: new Map(), liveTurnByThread: new Map([["t1", "turn-1"]]), turnUsage: new Map(), turnContext: new Map(),
      cancelDirectTurnDispatch() {}, revokeInternalCapabilitiesForThread() {}, repeats: { settle() {} },
      botForThread: () => ({ id: "eli" }), activeRoutineRunForThread: () => undefined,
      runningTurnInstance: () => ({ adapter: { interruptTurn: async () => {}, forceStop: (threadId: string) => { killed.push(threadId); } } }),
      failedTurnRow: (name: string) => ({ name, ok: false }), reportIncident: (incident: unknown) => { incidents.push(incident); }, openAsks: { failed() {} },
      settleDirectFollowup: (generation: string | undefined, outcome: { text: string }) => settled.push({ generation, text: outcome.text }),
      finalizeDelegationWatch: (_threadId: string, _ok: boolean, _reply: string, why: string) => delegations.push(why),
      setTimeout: () => ({ unref() {} }),
      bus: { toolQuietMs: (threadId: string) => (threadId === "t1" ? 5_000 : null) },
      engineMemory,
    });
    vm.runInContext(code, context, { filename: "index.ts (stall handler fixture)" });
    return { context, settled, delegations, appended, incidents, killed };
  }

  it("tells a stalled turn's requester why it stopped and what it did", () => {
    const { context, settled, delegations, killed } = load();
    context.watchdog.options.onStall({ threadId: "t1", botId: "eli" }, 20 * 60_000);
    expect(killed, "a silent turn is interrupted as before, not killed").toEqual([]);
    const told = 'No activity for 20 minutes: the turn was stopped. Before it stopped it made 1 tool call: Bash ×1.\nIts last message, quoted: "Exporting the second half now."';
    expect(settled).toEqual([{ generation: "gen-1", text: told }]);
    expect(delegations).toEqual([]);
  });

  it("ends a Stop its engine never confirmed with the quiet stopped row, never a failure card or an incident", () => {
    const { context, settled, appended, incidents, killed } = load();
    context.watchdog.options.onStall({ threadId: "t1", botId: "eli" }, 20_000, "stopped");
    expect(killed, "the engine that ignored Stop is ended through its own driver, so the next message can start").toEqual(["t1"]);
    expect(appended).toEqual([{ role: "bot", kind: "activity", tool: { name: "stopped: You stopped this.", ok: true }, turnId: "turn-1" }]);
    expect(incidents).toEqual([]);
    expect(settled).toHaveLength(1);
  });

  it("ends an app's own Stop (a bot removed) that its engine never confirmed with the plain stopped row, not 'You stopped this.'", () => {
    const { context, appended } = load();
    context.watchdog.options.onStall({ threadId: "t1", botId: "eli", stopByPerson: false }, 20_000, "stopped");
    expect(appended).toEqual([{ role: "bot", kind: "activity", tool: { name: "stopped: Stopped", ok: true }, turnId: "turn-1" }]);
  });

  it("names the silence that stopped a turn whose tool was running", () => {
    const { context, settled } = load();
    context.watchdog.options.onStall({ threadId: "t1", botId: "eli" }, 120 * 60_000);
    expect(settled[0]!.text).toMatch(/^No activity for 120 minutes: the turn was stopped\. Before it stopped/);
  });

  it("asks the bus how long a running tool has been quiet", () => {
    const { context } = load();
    expect(context.watchdog.options.toolQuietMs("t1")).toBe(5_000);
    expect(context.watchdog.options.toolQuietMs("t2")).toBeNull();
  });

  it("never lets the environment switch the watchdog off", () => {
    for (const endless of ["Infinity", "1e309", "-Infinity"]) {
      const { context } = load(undefined, { DUSK_TURN_STALL_MS: endless, DUSK_TOOL_STALL_MS: endless });
      expect(context.watchdog.options).toMatchObject({ stallMs: 20 * 60_000, toolStallMs: 2 * 60 * 60_000 });
    }
    const { context } = load(undefined, { DUSK_TURN_STALL_MS: "3900000", DUSK_TOOL_STALL_MS: "1e309" });
    expect(context.watchdog.options).toMatchObject({ stallMs: 3_900_000, toolStallMs: 2 * 60 * 60_000 });
  });

  it("says when the Cloud ran out of memory while the stalled turn ran", () => {
    const memory = new EngineMemory({ enabled: true, read: () => ({ totalBytes: 4 * 1024 ** 3, availableBytes: 0, swapFreeBytes: 0, oomKills: 0, fullStall10: 60 }),
      groups: () => new Map(), log: () => {} });
    memory.turnStarted("t1");
    memory.tick();
    const { context, settled } = load(memory);
    context.watchdog.options.onStall({ threadId: "t1", botId: "eli" }, 20 * 60_000);
    expect(settled[0]!.text).toMatch(/^No activity for 20 minutes: the turn was stopped\. This Cloud ran out of memory while 1 task ran at once \(not a problem with the AI provider\)\. Before it stopped/);
  });

  it("gives a stopped turn's own end the cause the harness noted before interrupting it", () => {
    const { context } = load();
    expect(context.stoppedTurnText("t1", "turn-1", undefined, "interrupted")).toMatch(/^The turn did not complete \(interrupted\)\. /);
    vm.runInContext('turnStops.stopping("t1", "turn-1", "turn interrupted: the Company connection changed")', context);
    expect(context.stoppedTurnText("t1", "turn-1", undefined, "interrupted")).toMatch(/^Turn interrupted: the Company connection changed\. Before it stopped/);
  });
});

// The harness's Stop during provider setup (index.ts), run against a real watchdog without starting a server.
describe("a Stop that wins against a provider dispatch", () => {
  function load(watchdog: TurnWatchdog) {
    const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    const section = (from: string, to: string) => {
      const start = source.indexOf(from), end = source.indexOf(to, start);
      if (start < 0 || end <= start) throw new Error(`${from.trim()} moved`);
      return source.slice(start, end);
    };
    const code = ts.transpileModule(section("\nfunction markCancelledProviderHandshake", "\nfunction clearCancelledProviderHandshake") +
      section("\nfunction cancelDirectTurnDispatch", "\nconst {") + "\nglobalThis.cancelDirectTurnDispatch = cancelDirectTurnDispatch;",
    { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const quarantined: string[] = [];
    const context = vm.createContext({
      watchdog,
      pendingCancelledProviderHandshakes: { mark: (threadId: string) => quarantined.push(threadId) },
      store: { bot: () => undefined },
      directTurnDispatchClaims: new Map([["t1", { id: "gen-1", botId: "bot1", threadId: "t1", phase: "dispatching" }]]),
      compactionControllers: new Map(), directTurnGenerationByThread: new Map([["t1", "gen-1"]]), clearTurnDigestState() {},
    });
    vm.runInContext(code, context, { filename: "index.ts (dispatch cancel fixture)" });
    return { cancel: (threadId: string) => context.cancelDirectTurnDispatch("bot1", threadId), quarantined };
  }

  it("gives the stopped turn the silence limit, since its quarantined tool can never report its end", () => {
    const r = rig();
    const { cancel, quarantined } = load(r.dog);
    r.dog.watch("t1", "bot1");
    r.dog.observe(toolStarted("tool-1"));
    r.tick(STALL * 2);
    cancel("t1");
    expect(quarantined).toEqual(["t1"]);
    r.tick(STALL - 1);
    r.dog.sweep();
    expect(r.stalls).toHaveLength(0);
    r.tick(2);
    r.dog.sweep();
    expect(r.limits).toEqual([STALL]);
    // The stall handler cancels the dispatch after the sweep dropped the turn: that must not watch it again.
    r.dog.eventsDiscarded("t1");
    expect(r.dog.watching("t1")).toBe(false);
  });
});
