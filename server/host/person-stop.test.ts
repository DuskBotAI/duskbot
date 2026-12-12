import { describe, expect, it } from "vitest";

import type { Message } from "../store.ts";
import { createPersonStop, type PersonStopDeps, type TypedStop } from "./person-stop.ts";

function world(over: { working?: string[]; asking?: boolean; threads?: string[] } = {}) {
  const rows: Partial<Message>[] = [], stopped: string[] = [], dropped: string[] = [], workersStopped: string[] = [];
  const stop = createPersonStop({
    store: {
      appendMessage: (_threadId: string, row: Partial<Message>) => { rows.push(row); return row as Message; },
      bot: () => ({ name: "Ada" }), botByThread: () => undefined, groupByThread: () => undefined, taskByThread: () => undefined,
      tasks: () => (over.threads ?? ["t", "other"]).map((threadId) => ({ threadId })),
    } as unknown as PersonStopDeps["store"],
    routines: () => null, handoffs: () => ({ stoppedByPerson: () => {} }) as never, interruptDirectThread: async (_botId, threadId) => { stopped.push(threadId); },
    clearUnattended: () => {}, markStopped: () => {}, stopGoal: () => {},
    working: (_botId, threadId) => (over.working ?? []).includes(threadId), asking: () => over.asking === true, language: () => undefined,
    dropAsks: (threadId) => { dropped.push(threadId); }, stopWorkers: async (_botId, threadId) => { workersStopped.push(threadId); },
  });
  const send = (text: string, input: Partial<TypedStop> = {}) => stop.stopOnTypedCommand({ botId: "b", threadId: "t", text, trigger: { kind: "user" } as TypedStop["trigger"], personPresent: true, fromApp: false, busy: false, row: {}, ...input });
  return { send, rows, stopped, dropped, workersStopped, stop };
}

describe("a typed stop", () => {
  it("stops the running turn at once, and is never a message to it", async () => {
    const w = world({ working: ["t"] });
    expect(await w.send("alles stoppen", { busy: true })).toMatchObject({ ok: true });
    expect(w.stopped).toEqual(["t"]);
    expect(w.rows).toEqual([expect.objectContaining({ role: "user", text: "alles stoppen" })]);
  });

  it("stops teammates working for this thread, unless the bot is waiting on the person's answer, when it may be that answer", async () => {
    const working = world({ working: ["t"] });
    expect(await working.send("stop")).toMatchObject({ ok: true });
    expect(working.stopped).toEqual(["t"]);
    const asked = world({ working: ["t"], asking: true });
    expect(await asked.send("stop")).toBeNull();
    expect(asked.stopped).toEqual([]);
  });

  it("goes to the bot as any line does when nothing is running: it may mean what the bot just set up", async () => {
    for (const text of ["stop", "cancel that", "stopp"]) {
      const w = world();
      expect(await w.send(text), text).toBeNull();
      expect(w.rows).toEqual([]);
    }
  });

  it("said to @everyone starts no engine where nothing runs, and says so", async () => {
    const w = world();
    expect(await w.send("@everyone alles stoppen")).toMatchObject({ ok: true });
    expect(w.stopped).toEqual([]);
    expect(w.rows.map((row) => row.tool?.name ?? row.text)).toEqual(["@everyone alles stoppen", "Nothing was running here, so nothing needed stopping."]);
  });

  it("said to @everyone stops all of the bot's work, in whichever thread", async () => {
    const w = world({ working: ["other"] });
    expect(await w.send("@everyone stop")).toMatchObject({ ok: true });
    expect(w.stopped).toEqual(["other"]);
    expect(w.rows).toHaveLength(1);
  });

  it("leaves a real sentence, another's tag, an app's message, a routine and a spoken line alone", async () => {
    const quiet = async (text: string, input: Partial<TypedStop> = {}, over = {}) => {
      const w = world({ working: ["t"], ...over });
      expect(await w.send(text, { busy: true, ...input }), text).toBeNull();
      expect(w.stopped).toEqual([]);
    };
    await quiet("stop the server and restart it");
    await quiet("stoppen wir das Projekt?");
    await quiet("@Ben stop");
    await quiet("stop", { fromApp: true });
    await quiet("stop", { trigger: { kind: "routine" } as TypedStop["trigger"] });
    const spoken = world({ working: ["t"] });
    expect(await spoken.send("stop", { row: { via: "call" } })).toBeNull();
  });
});

describe("Stop on a turn waiting for its AI's limit to reset", () => {
  it("ends the wait, and interrupts nothing when nothing runs", async () => {
    const held = new Set(["t"]);
    const interrupted: string[] = [];
    const stop = createPersonStop({
      store: { appendMessage: (_threadId: string, row: Partial<Message>) => row as Message, bot: () => ({ name: "Ada" }), tasks: () => [{ threadId: "t" }] } as unknown as PersonStopDeps["store"],
      routines: () => null, handoffs: () => ({ stoppedByPerson: () => {} }) as never, interruptDirectThread: async (_botId, threadId) => { interrupted.push(threadId); },
      clearUnattended: () => {}, markStopped: () => {}, stopGoal: () => {}, asking: () => false, language: () => undefined,
      working: (_botId, threadId) => held.has(threadId),
      cancelHeld: (threadId) => held.delete(threadId),
    });
    await stop.stopThreadForPerson("b", "t");
    expect(held.size).toBe(0);
    expect(interrupted).toEqual([]);
    held.add("t");
    expect(await stop.stopOnTypedCommand({ botId: "b", threadId: "t", text: "stop", trigger: { kind: "user" } as TypedStop["trigger"], personPresent: true, fromApp: false, busy: false, row: {} }))
      .toMatchObject({ ok: true });
    expect(held.size).toBe(0);
  });
});

describe("Stop means stop everything the request started", () => {
  it("drops the chat's open asks and stops the workers the request started, along with the turn", async () => {
    const w = world({ working: ["t"] });
    await w.send("stop", { busy: true });
    expect(w.stopped).toEqual(["t"]);
    expect(w.dropped).toEqual(["t"]);
    expect(w.workersStopped).toEqual(["t"]);
  });

  it("a stop with nothing running drops and stops nothing", async () => {
    const w = world();
    await w.send("stop");
    expect([...w.dropped, ...w.workersStopped]).toEqual([]);
  });
});

describe("a Stop on a routine's run", () => {
  it("gives the routine's thread the Stop grace too, so a run whose engine never confirms still frees the chat", async () => {
    const graced: string[] = [], cancelled: string[] = [];
    const stop = createPersonStop({
      store: { appendMessage: () => ({}) as Message, bot: () => ({ name: "Ada" }), botByThread: () => undefined, groupByThread: () => undefined, taskByThread: () => undefined, tasks: () => [] } as unknown as PersonStopDeps["store"],
      routines: () => ({ activeBotRunForBot: () => ({ id: "run-1", threadId: "t" }), cancelRun: async (id: string) => { cancelled.push(id); } }) as never,
      handoffs: () => ({ stoppedByPerson: () => {} }) as never, interruptDirectThread: async () => {}, clearUnattended: () => {}, markStopped: () => {}, stopGoal: () => {},
      stopGrace: (threadId) => { graced.push(threadId); }, working: () => true, asking: () => false, language: () => undefined,
    });
    await stop.stopThreadForPerson("b", "t");
    expect([graced, cancelled]).toEqual([["t"], ["run-1"]]);
  });
});
