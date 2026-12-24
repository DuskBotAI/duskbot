import { describe, expect, it } from "vitest";
import { createGoneModel } from "./gone-model.ts";

function fixture(options: { fallback?: { instanceId: string; model: string }[]; settling?: boolean } = {}) {
  const bot = { id: "b1", name: "Pepper", modelSelection: { instanceId: "gw", model: "gpt-x" }, approvalMode: "ask", ...(options.fallback ? { fallback: options.fallback } : {}) };
  const rows: any[] = [], moved: any[] = [], followed: string[][] = [];
  const claude = { instanceId: "claude", driverKind: "claudeAgent", displayName: "Claude", enabled: true, models: { default: "sonnet", options: [] }, adapter: { capabilities: {} } };
  const gone = createGoneModel({
    store: {
      bot: () => bot, taskByThread: () => ({ threadId: "t1" }), projectBotForTask: () => bot, tasks: () => [{ threadId: "t2", modelSelection: { instanceId: "gw", model: "gpt-x" } }],
      applyModelDefault: (_id: string, selection: unknown) => { moved.push(selection); bot.modelSelection = selection as never; return null; },
      followBotModel: (_id: string, threads: readonly string[]) => { followed.push([...threads]); return [...threads]; },
      appendMessage: (_thread: string, row: unknown) => { rows.push(row); return row; },
    } as never,
    registry: { get: (id: string) => id === "claude" ? claude : undefined, instances: () => [claude], access: () => undefined, knownSnapshot: () => ({ state: "available", authenticated: true }) } as never,
    selectable: (list) => [...list], context: {}, recovery: () => undefined, held: () => false, settling: () => options.settling === true,
    withEffort: (pick) => pick, modelName: (selection) => `Claude · ${selection.model}`,
  });
  return { gone, rows, moved, followed };
}

describe("a bot whose model is gone from here", () => {
  it("moves to its backup, takes its threads on that model along, and says so once with Pick a model", () => {
    const { gone, rows, moved, followed } = fixture();
    gone.move("b1", "t1");
    gone.move("b1", "t1");
    expect(moved).toEqual([{ instanceId: "claude", model: "sonnet" }]);
    expect(followed).toEqual([["t2"]]);
    expect(rows).toHaveLength(1);
    expect(rows[0].tool).toMatchObject({ name: "notice: gpt-x isn't available anymore, so Pepper now uses Claude · sonnet.", pickModel: true });
  });
  it("leaves the bot alone, so the card shows, with No backup or while something is settling", () => {
    for (const setup of [{ fallback: [] }, { settling: true }]) {
      const { gone, rows, moved } = fixture(setup);
      gone.move("b1", "t1");
      expect(moved).toEqual([]);
      expect(rows).toEqual([]);
    }
  });
});

describe("a bot whose added account was removed", () => {
  function accounts(options: { mainSignedIn?: boolean } = {}) {
    const bot = { id: "b1", name: "Pepper", modelSelection: { instanceId: "claude-0b5c", model: "opus", effort: "high" }, approvalMode: "ask" };
    const rows: any[] = [], moved: any[] = [];
    const engine = (instanceId: string, driverKind: string, models: string[]) => ({ instanceId, driverKind, displayName: instanceId, enabled: true,
      models: { default: models[0], options: models.map((id) => ({ id, label: id })) }, adapter: { capabilities: {} } });
    const list = [engine("codex", "codex", ["gpt-x"]), engine("claude", "claudeAgent", ["sonnet", "opus"]), engine("claude-77aa", "claudeAgent", ["sonnet", "opus"])];
    const gone = createGoneModel({
      store: {
        bot: () => bot, taskByThread: () => ({ threadId: "t1" }), projectBotForTask: () => bot, tasks: () => [],
        applyModelDefault: (_id: string, selection: unknown) => { moved.push(selection); bot.modelSelection = selection as never; return null; },
        followBotModel: () => [], appendMessage: (_thread: string, row: unknown) => { rows.push(row); return row; },
      } as never,
      registry: { get: (id: string) => list.find((each) => each.instanceId === id), instances: () => list, access: () => undefined,
        knownSnapshot: (id: string) => ({ state: "available", authenticated: id === "claude" ? options.mainSignedIn !== false : true }) } as never,
      selectable: (engines) => [...engines], context: {}, recovery: () => undefined, held: () => false, settling: () => false,
      withEffort: (pick) => pick, modelName: (selection) => `${selection.instanceId} · ${selection.model}`,
    });
    return { gone, rows, moved };
  }

  it("goes on with the same model and effort on the app's own account of that provider, and says the account was removed", () => {
    const { gone, rows, moved } = accounts();
    gone.move("b1", "t1");
    expect(moved).toEqual([{ instanceId: "claude", model: "opus", effort: "high" }]);
    expect(rows[0].tool.name).toBe("notice: Pepper's Claude account was removed, so Pepper now uses claude · opus.");
  });

  it("takes another signed-in account of the provider when the app's own one is signed out", () => {
    const { gone, moved } = accounts({ mainSignedIn: false });
    gone.move("b1", "t1");
    expect(moved).toEqual([{ instanceId: "claude-77aa", model: "opus", effort: "high" }]);
  });
});
