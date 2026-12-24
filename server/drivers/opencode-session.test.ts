import { afterEach, describe, expect, it, vi } from "vitest";

import type { RuntimeEvent } from "../contracts.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";
import { conversationSession, opencodeSessionHeaders } from "./opencode-session.ts";
import { sseText, startFakeOpenAIProvider, type FakeOpenAIProvider } from "../testing/fake-openai-provider.ts";

const GO = "https://opencode.ai/inference/go/openai/v1";

let provider: FakeOpenAIProvider | undefined;
afterEach(async () => {
  vi.unstubAllGlobals();
  await provider?.close(); provider = undefined;
});

describe("OpenCode Go session header", () => {
  it("is sent only to opencode.ai, stable per conversation and unrelated to the thread id", () => {
    expect(opencodeSessionHeaders("https://api.openai.com/v1", "ses_x")).toEqual({});
    expect(opencodeSessionHeaders("not a url")).toEqual({});
    expect(opencodeSessionHeaders(GO, "ses_a")["x-opencode-session"]).toBe("ses_a");
    expect(opencodeSessionHeaders("https://opencode.ai/zen/v1")["x-opencode-session"]).toMatch(/^ses_[0-9a-f]{26}$/);
    expect(opencodeSessionHeaders(GO)["user-agent"]).toMatch(/^dusk-bot\//);
    expect(conversationSession("thread-1")).toBe(conversationSession("thread-1"));
    expect(conversationSession("thread-1")).not.toBe(conversationSession("thread-2"));
    expect(conversationSession("thread-1")).not.toContain("thread");
  });

  it("an own-key OpenCode Go connection answers, with one session id across a conversation's turns", async () => {
    provider = await startFakeOpenAIProvider((request) => request.headers["x-opencode-session"]
      ? { stream: sseText("hello") }
      : { status: 400, json: { type: "error", error: { type: "MissingSessionID", message: "Request is missing x-opencode-session and cannot be routed efficiently." } } });
    vi.stubGlobal("fetch", provider.routeFetch("https://opencode.ai"));
    const instance = await OpenAICompatDriver.create({
      instanceId: "go-key", displayName: "OpenCode Go", enabled: true,
      config: OpenAICompatDriver.decodeConfig({ url: GO, apiKeyEnv: "K", model: "kimi-k2.6" }),
      environment: { K: "fixture-key" },
    });
    const turn = async (threadId: string) => {
      const events: RuntimeEvent[] = [];
      const off = instance.adapter.onEvent((event) => events.push(event));
      await instance.adapter.sendTurn({ threadId, text: "hi", approvalMode: "full" });
      await vi.waitFor(() => expect(events.some((event) => event.type === "turn.completed")).toBe(true), { timeout: 20_000 });
      (off as unknown as (() => void) | undefined)?.();
      return events.filter((event) => event.type === "item.completed" && (event as any).itemType === "assistant_text").map((event) => (event as any).text).join("");
    };
    expect(await turn("chat-a")).toBe("hello");
    expect(await turn("chat-a")).toBe("hello");
    expect(await turn("chat-b")).toBe("hello");
    const sessions = provider.requests.map((request) => request.headers["x-opencode-session"]);
    expect(sessions[0]).toBe(sessions[1]);
    expect(sessions[2]).not.toBe(sessions[0]);
    expect(provider.requests.every((request) => String(request.headers["user-agent"]).startsWith("dusk-bot/"))).toBe(true);
    await instance.dispose();
  });
});
