import { describe, expect, it } from "vitest";
import type { InstanceInfo, ModelSelection } from "@/state/store";
import { dropAi, inAiOrder, parseAiOrder, savedAiOrder, stepAi } from "./ai-order";
import { simpleModelMenu } from "./simple-model-menu";

const ai = (instanceId: string) => ({ instanceId });

describe("the order of a person's AIs", () => {
  it("reads only a list of ids, once each", () => {
    expect(parseAiOrder(null)).toEqual([]);
    expect(parseAiOrder("not json")).toEqual([]);
    expect(parseAiOrder('{"a":1}')).toEqual([]);
    expect(parseAiOrder('["codex", 3, "claude", "codex"]')).toEqual(["codex", "claude"]);
  });

  it("puts placed AIs first in the person's order and the rest after, as they were", () => {
    const list = [ai("claude"), ai("codex"), ai("groq"), ai("ollama")];
    expect(inAiOrder(list, []).map((one) => one.instanceId)).toEqual(["claude", "codex", "groq", "ollama"]);
    expect(inAiOrder(list, ["groq", "gone", "codex"]).map((one) => one.instanceId)).toEqual(["groq", "codex", "claude", "ollama"]);
  });

  it("steps an AI up or down, and stays put at either end", () => {
    expect(stepAi(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(stepAi(["a", "b", "c"], "a", 1)).toEqual(["b", "a", "c"]);
    expect(stepAi(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
    expect(stepAi(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
  });

  it("drops an AI before or after another", () => {
    expect(dropAi(["a", "b", "c"], "c", "a", "before")).toEqual(["c", "a", "b"]);
    expect(dropAi(["a", "b", "c"], "a", "c", "after")).toEqual(["b", "c", "a"]);
    expect(dropAi(["a", "b", "c"], "a", "a", "after")).toEqual(["a", "b", "c"]);
    expect(dropAi(["a", "b"], "x", "a", "before")).toEqual(["a", "b"]);
  });

  it("keeps AIs not shown now beside the ones they were saved next to", () => {
    expect(savedAiOrder(["a", "hidden", "b", "c"], ["c", "a", "b"])).toEqual(["c", "a", "hidden", "b"]);
    expect(savedAiOrder([], ["b", "a"])).toEqual(["b", "a"]);
  });
});

describe("the picker in the person's order", () => {
  const engine = (instanceId: string, driverKind: string, access: InstanceInfo["access"], id: string): InstanceInfo => ({
    instanceId, driverKind, displayName: instanceId, access,
    snapshot: { state: "available", authenticated: true },
    models: { default: id, options: [{ id, label: id }, { id: `${id}-2`, label: `${id} 2` }] },
  });
  const instances = [engine("claude", "claudeAgent", "subscription", "sonnet"), engine("codex", "codex", "subscription", "gpt"), engine("groq", "openaiCompat", "api", "llama")];
  const menu = (selection: ModelSelection, order?: string[]) => simpleModelMenu({
    instances, listed: instances, selection, bot: { name: "Pepper", selection }, query: "", expanded: new Set(), probing: new Set(), loading: false,
    ...(order ? { order } : {}),
  }).groups.map((group) => group.instance.instanceId);

  it("lifts the AI in use to the top until the person puts their AIs in order", () => {
    expect(menu({ instanceId: "codex", model: "gpt" })).toEqual(["codex", "claude", "groq"]);
  });

  it("keeps the person's order, even for the AI in use", () => {
    expect(menu({ instanceId: "codex", model: "gpt" }, ["groq", "claude"])).toEqual(["groq", "claude", "codex"]);
  });
});
