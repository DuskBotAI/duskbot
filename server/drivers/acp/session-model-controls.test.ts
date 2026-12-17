import { describe, expect, it, vi } from "vitest";
import { pickSessionModel, SessionModelControls } from "./session-model-controls.ts";

const thought = (value = "low") => ({ id: "thought_level", type: "select", category: "thought_level", currentValue: value,
  options: [{ value: "low", name: "Low" }, { value: "max", name: "Max" }] });
const modern = (model: string) => ({ configOptions: [
  { id: "model", type: "select", currentValue: model, options: [{ value: "one", name: "One" }, { value: "two", name: "Two" }] }, thought(),
] });
const legacy = (model: string) => ({ models: { currentModelId: model, availableModels: [{ modelId: "one", name: "One" }, { modelId: "two", name: "Two" }] }, configOptions: [thought()] });

function fixture(model = "two") {
  let state: any;
  const report = vi.fn();
  const controls = new SessionModelControls({
    selection: { configId: "model", agentDefault: "agent-default", allowLegacy: true }, variants: true,
    displayName: "Custom ACP", model: () => model, reportedModel: () => model,
    state: () => state, store: (value) => { state = value; }, report,
  });
  return { controls, report, state: () => state };
}

describe("ACP session model controls", () => {
  it("keeps a confirmed notification when the modern setter replies with an empty acknowledgement", async () => {
    const { controls } = fixture();
    controls.receive(modern("one"), true);
    const request = vi.fn(async (_method, _params, _timeout, receive) => { controls.receive(modern("two")); receive({}); return {}; });
    await expect(controls.select(request, "s", 100)).resolves.toBe("two");
    expect(request).toHaveBeenCalledWith("session/set_config_option", { sessionId: "s", configId: "model", value: "two" }, 100, expect.any(Function));
    expect(controls.variant("max").options).toHaveLength(2);
  });

  it("rejects a modern acknowledgement that never confirms the requested model", async () => {
    const { controls } = fixture();
    controls.receive(modern("one"), true);
    await expect(controls.select(async () => ({}), "s", 100)).rejects.toThrow("did not switch to two");
  });

  it("accepts a legacy model response with model-specific thought options and preserves the model on thought updates", async () => {
    const { controls, state } = fixture();
    controls.receive(legacy("one"), true);
    await expect(controls.select(async (_method, _params, _timeout, receive) => { const result = legacy("two"); receive?.(result); return result; }, "s", 100)).resolves.toBe("two");
    controls.receive({ configOptions: [thought("max")] });
    expect(controls.modelOf(state())).toBe("two");
    expect(controls.variant("max").currentValue).toBe("max");
  });

  it("accepts a legacy fresh notification followed by an empty acknowledgement", async () => {
    const { controls } = fixture();
    controls.receive(legacy("one"), true);
    const request = vi.fn(async (_method, _params, _timeout, receive) => { controls.receive(legacy("two")); receive({}); return {}; });
    await expect(controls.select(request, "s", 100)).resolves.toBe("two");
    expect(request).toHaveBeenCalledWith("session/set_model", { sessionId: "s", modelId: "two" }, 100, expect.any(Function));
    expect(controls.variant("max").options).toHaveLength(2);
  });

  it("does not carry the previous model's thoughts across an empty legacy setter acknowledgement", async () => {
    const { controls } = fixture();
    controls.receive(legacy("one"), true);
    await expect(controls.select(async (_method, _params, _timeout, receive) => { receive?.({}); return {}; }, "s", 100)).resolves.toBe("two");
    expect(() => controls.variant("max")).toThrow("does not advertise variant");
  });

  it("preserves agent-default without issuing a model setter, including agents with no catalog", async () => {
    const { controls } = fixture("agent-default");
    controls.receive({}, true);
    const request = vi.fn();
    await expect(controls.select(request, "s", 100)).resolves.toBeNull();
    expect(request).not.toHaveBeenCalled();
    expect(controls.usesAgentDefault()).toBe(true);
  });

  it.each([modern, legacy])("does not overwrite a newer notification with an earlier model-set response", async (stateFor) => {
    const { controls } = fixture();
    controls.receive(stateFor("one"), true);
    const request = async (_method: string, _params: unknown, _timeout: number, receive?: (result: unknown) => void) => {
      const response = stateFor("two");
      receive?.(response);
      controls.receive(stateFor("one"));
      return response;
    };
    await expect(controls.select(request, "s", 100)).rejects.toThrow("did not switch to two");
  });

  it("accepts an unset currentValue only for an id the driver names", async () => {
    let state: any;
    const modelOption = (currentValue?: string) => ({ configOptions: [{ id: "model", type: "select", ...(currentValue === undefined ? {} : { currentValue }),
      options: [{ value: "auto", name: "Auto" }, { value: "one", name: "One" }] }] });
    const controlsFor = (model: string) => new SessionModelControls({
      selection: { configId: "model", unsetIds: ["auto"] }, variants: false, displayName: "GitHub Copilot",
      model: () => model, reportedModel: () => model, state: () => state, store: (value) => { state = value; }, report: () => {},
    });
    const unset = modelOption();
    controlsFor("auto").receive(modelOption("one"), true);
    await expect(controlsFor("auto").select(async (_method, _params, _timeout, receive) => { receive?.(unset); return unset; }, "s", 100)).resolves.toBe("auto");
    expect(controlsFor("auto").confirms("auto")).toBe(true);
    expect(controlsFor("one").confirms("one")).toBe(false);
    controlsFor("one").receive(modelOption("one"), true);
    await expect(controlsFor("auto").select(async (_method, _params, _timeout, receive) => { receive?.(modelOption("one")); return modelOption("one"); }, "s", 100)).rejects.toThrow("did not switch to auto (still one)");
    controlsFor("one").receive(modelOption(), true);
    await expect(controlsFor("one").select(async () => ({}), "s", 100)).rejects.toThrow("did not switch to one (still unknown)");
  });

  it("clears the previous native session's settings when a new session has none", () => {
    const { controls, state } = fixture();
    controls.receive(modern("two"), true);
    controls.receive({}, true);
    expect(controls.modelOf(state())).toBeNull();
    expect(() => controls.variant("low")).toThrow("does not advertise variant");
  });
});

describe("picking the session model before the setter runs", () => {
  const catalog = { default: "one", options: [{ id: "one", label: "One" }, { id: "two", label: "Two" }] };
  const pick = (support: Parameters<typeof pickSessionModel>[0], model: string, session: any = { sessionConfigResult: modern("one") }) =>
    pickSessionModel(support, { configId: "model", session, requested: { threadId: "t", text: "hi", model }, turn: { threadId: "t", text: "hi", model },
      variant: undefined, reportedModel: model, catalog, launchedThisTurn: true });

  it("maps a legacy pick onto the live catalog before the stale and fallback checks", () => {
    const normalizeSessionSelection = vi.fn((turn, offered: readonly string[]) => offered.includes("two") ? { ...turn, model: "two", variant: "max" } : turn);
    const picked = pick({ displayName: "Agent", normalizeSessionSelection, fallbackModel: () => "one" }, "two-max");
    expect(normalizeSessionSelection).toHaveBeenCalledWith(expect.objectContaining({ model: "two-max" }), ["one", "two"]);
    expect(picked).toMatchObject({ turn: { model: "two", variant: "max" }, variant: "max", reportedModel: "two-max", staleProcess: false, notice: null });
  });

  it("falls back to the driver's pick with one notice per session for a model the session no longer offers", () => {
    const session = { sessionConfigResult: modern("one") };
    const support = { displayName: "Agent", fallbackModel: () => "one" };
    expect(pick(support, "retired", session)).toMatchObject({ turn: { model: "one" }, reportedModel: "one", notice: expect.stringContaining("retired isn't available anymore") });
    expect(pick(support, "retired", session)).toMatchObject({ turn: { model: "one" }, notice: null });
    expect(pick({ displayName: "Agent" }, "retired", session)).toMatchObject({ turn: { model: "retired" }, notice: null });
  });

  // a saved list still naming Gemini 3.8 Flash after Google retired it made every pooled turn ask for it (-32602)
  it("respawns a pooled process only for a catalog model the account's latest list offers, else falls back", () => {
    const listed = { default: "one", options: [{ id: "one", label: "One" }, { id: "gone", label: "Gone" }] };
    const pooled = (accountModels: ReadonlySet<string> | null) => pickSessionModel({ displayName: "Agent", fallbackModel: () => "one" }, {
      configId: "model", session: { sessionConfigResult: modern("one") }, requested: { threadId: "t", text: "hi", model: "gone" },
      turn: { threadId: "t", text: "hi", model: "gone" }, variant: undefined, reportedModel: "gone", catalog: listed, accountModels, launchedThisTurn: false,
    });
    expect(pooled(null)).toMatchObject({ staleProcess: true, turn: { model: "gone" } });
    expect(pooled(new Set(["one", "gone"]))).toMatchObject({ staleProcess: true, turn: { model: "gone" } });
    expect(pooled(new Set(["one", "two"]))).toMatchObject({ staleProcess: false, turn: { model: "one" }, notice: expect.stringContaining("gone isn't available anymore") });
  });

  it("learns the account's models only from a process started for this turn whose default it did not take unchecked", () => {
    const support = { displayName: "Agent", sessionModelEnv: "AGENT_DEFAULT_MODEL" };
    const learn = (launchedThisTurn: boolean, launchModel?: string) => pickSessionModel(support, {
      configId: "model", session: { sessionConfigResult: modern("one"), ...(launchModel ? { launchModel } : {}) }, requested: { threadId: "t", text: "hi", model: "one" },
      turn: { threadId: "t", text: "hi", model: "one" }, variant: undefined, reportedModel: "one", catalog, launchedThisTurn,
    }).accountModels;
    expect(learn(true)).toEqual(new Set(["one", "two"]));
    expect(learn(false)).toBeNull();
    expect(learn(true, "one")).toBeNull();
    expect(learn(true, "gone")).toEqual(new Set(["one", "two"]));
  });
});
