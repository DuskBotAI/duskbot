import { describe, expect, it } from "vitest";

import { ChatToolCalls } from "./openai-chat-protocol.ts";

const completeCall = {
  id: "call_echo",
  type: "function",
  function: { name: "echo", arguments: "{}" },
};

describe("streamed chat tool calls", () => {
  it("treats explicit null continuation fields as absent", () => {
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, ...completeCall, function: { ...completeCall.function, arguments: "" } }], true);
    calls.add([{ index: 0, id: null, type: null, function: { name: null, arguments: null } }], true);
    calls.add([{ index: 0, id: null, function: { name: null, arguments: "{}" } }], true);

    expect(calls.finish("tool_calls", false)).toEqual([completeCall]);
  });

  it("still rejects incomplete calls after null-only deltas", () => {
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, id: null, type: null, function: { name: null, arguments: null } }], true);

    expect(() => calls.finish("tool_calls", false)).toThrow(/incomplete or duplicate/);
  });

  it.each([
    { index: 0, type: "computer" },
    { index: 0, function: null },
    { index: 0, function: [] },
    { index: 0, function: { name: 1 } },
    { index: 0, function: { arguments: 1 } },
  ])("rejects unsupported or malformed continuation fields", (delta) => {
    const calls = new ChatToolCalls();
    expect(() => calls.add([delta], true)).toThrow();
  });

  it.each([
    { id: "call_large_name", name: "n".repeat(65), arguments: "{}" },
    { id: "call_large_args", name: "echo", arguments: "x".repeat(256_001) },
  ])("preserves tool-call size limits", ({ id, name, arguments: args }) => {
    const calls = new ChatToolCalls();
    expect(() => calls.add([{ index: 0, id, function: { name, arguments: args } }], true)).toThrow(/size limit/);
  });
});

describe("tool calls per reply", () => {
  it("accepts 128 calls in one reply (a batch of 40 sends is one reply) and refuses a 129th", () => {
    const calls = new ChatToolCalls();
    calls.add(Array.from({ length: 128 }, (_, index) => ({ index, ...completeCall, id: `call_${index}` })), true);
    expect(calls.finish("tool_calls", false)).toHaveLength(128);
    expect(() => new ChatToolCalls().add([{ index: 128, ...completeCall }], true)).toThrow(/invalid tool-call index/);
  });
});

describe("complete chat tool calls", () => {
  it.each([
    { ...completeCall, id: null },
    { ...completeCall, type: null },
    { ...completeCall, function: null },
    { ...completeCall, function: { ...completeCall.function, name: null } },
    { ...completeCall, function: { ...completeCall.function, arguments: null } },
  ])("rejects null required fields in non-streaming responses", (call) => {
    const calls = new ChatToolCalls();
    expect(() => calls.add([call], false)).toThrow();
  });
});

describe("streamed tool calls without an index (Gemini's OpenAI-compatible endpoint)", () => {
  const whole = (id: string, name: string, args = "{}") => ({ id, type: "function", function: { name, arguments: args } });

  it("keeps two whole calls sent in one chunk", () => {
    const calls = new ChatToolCalls();
    calls.add([whole("function-call-1", "open_url", '{"url":"https://example.com"}'), whole("function-call-2", "open_url", '{"url":"https://example.org"}')], true);
    expect(calls.finish("tool_calls", false).map((call) => [call.id, call.function.arguments]))
      .toEqual([["function-call-1", '{"url":"https://example.com"}'], ["function-call-2", '{"url":"https://example.org"}']]);
  });

  it("keeps whole calls sent in separate chunks in order, and joins a later part with the same id", () => {
    const calls = new ChatToolCalls();
    calls.add([whole("a", "first", '{"x"')], true);
    calls.add([whole("b", "second")], true);
    calls.add([{ id: "a", function: { arguments: ":1}" } }], true);
    expect(calls.finish("stop", false).map((call) => [call.function.name, call.function.arguments])).toEqual([["first", '{"x":1}'], ["second", "{}"]]);
  });

  it("never puts an id-keyed call into a slot an indexed call holds", () => {
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, ...whole("x", "zero") }, { index: 2, ...whole("y", "two") }], true);
    calls.add([whole("z", "next")], true);
    expect(calls.finish("tool_calls", false).map((call) => call.id)).toEqual(["x", "y", "z"]);
  });

  it("still rejects a part with neither an index nor an id, and more calls than one reply may carry", () => {
    expect(() => new ChatToolCalls().add([{ function: { name: "f", arguments: "{}" } }], true)).toThrow(/invalid tool-call index/);
    const calls = new ChatToolCalls();
    calls.add(Array.from({ length: 128 }, (_, n) => whole(`call_${n}`, "f")), true);
    expect(() => calls.add([whole("call_128", "f")], true)).toThrow(/invalid tool-call index/);
  });
});

describe("arguments sent as a plain JSON object", () => {
  const call = (args: unknown, id = "call_echo") => ({ id, type: "function", function: { name: "echo", arguments: args } });
  const part = (args: unknown) => ({ index: 0, function: { arguments: args } });

  it.each([true, false])("serializes the object once, with its values intact (streaming: %s)", (streaming) => {
    const args = { path: "a \"b\"\n", nested: { list: [1, null, true] } };
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, ...call(args) }, { index: 1, ...call({}, "call_empty") }], streaming);
    expect(calls.finish("tool_calls", false)).toEqual([call(JSON.stringify(args)), call("{}", "call_empty")]);
  });

  it("takes the object after the name, between empty and null parts that carry no arguments", () => {
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, ...call("") }], true);
    calls.add([part({ text: "hi" })], true);
    calls.add([part("")], true);
    calls.add([part(null)], true);
    expect(calls.finish("tool_calls", false)).toEqual([call('{"text":"hi"}')]);
  });

  it.each([
    ["text then an object", '{"a":', { b: 1 }],
    ["an object then text", { a: 1 }, " "],
    ["a repeated object", {}, {}],
  ])("rejects %s for one call", (_name, first, second) => {
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, ...call(first) }], true);
    expect(() => calls.add([part(second)], true)).toThrow(/mixed or repeated/);
  });

  it.each([true, false])("still rejects arrays, scalars and an object for the name (streaming: %s)", (streaming) => {
    for (const args of [[], [{ a: 1 }], 1, true]) {
      expect(() => new ChatToolCalls().add([{ index: 0, ...call(args) }], streaming)).toThrow(/invalid tool-call arguments or name/);
    }
    expect(() => new ChatToolCalls().add([{ index: 0, id: "x", function: { name: {}, arguments: {} } }], streaming)).toThrow(/invalid tool-call arguments or name/);
  });

  it("counts serialized objects and text against the one argument limit", () => {
    const wrapper = JSON.stringify({ text: "" }).length;
    const exact = { text: "x".repeat(256_000 - wrapper) };
    const calls = new ChatToolCalls();
    calls.add([{ index: 0, ...call(exact) }], true);
    expect(() => calls.add([{ index: 1, ...call("1", "call_more") }], true)).toThrow(/size limit/);
    expect(() => new ChatToolCalls().add([call({ text: `${exact.text}x` })], false)).toThrow(/size limit/);
  });

  it("still needs an ID, a name, distinct IDs and a finish that is not a truncation", () => {
    const finish = (raw: unknown[], reason: string | null = "tool_calls", malformedFrame = false) => {
      const calls = new ChatToolCalls();
      calls.add(raw, true);
      return () => calls.finish(reason, malformedFrame);
    };
    expect(finish([part({})])).toThrow(/incomplete or duplicate/);
    expect(finish([{ index: 0, id: "x", function: { arguments: {} } }])).toThrow(/incomplete or duplicate/);
    expect(finish([{ index: 0, ...call({}) }, { index: 1, ...call({}) }])).toThrow(/incomplete or duplicate/);
    expect(finish([{ index: 0, ...call({}) }], "length")).toThrow(/truncated or malformed/);
    expect(finish([{ index: 0, ...call({}) }], "tool_calls", true)).toThrow(/malformed completion frame/);
  });
});
