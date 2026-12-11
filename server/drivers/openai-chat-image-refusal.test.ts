// A picture sent to a model that takes none: the own-API-key chat engine against a fake provider on a real socket. The
// turn must end in an answer, never in the provider's refusal.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RuntimeEvent, SendTurnInput } from "../contracts.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";
import { sseText, startFakeOpenAIProvider, type FakeOpenAIProvider, type FakeProviderReply, type FakeProviderRequest } from "../testing/fake-openai-provider.ts";

const REMOTE = "https://api.example.test/v1";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

let provider: FakeOpenAIProvider | undefined, folder: string | undefined;
afterEach(async () => {
  vi.unstubAllGlobals();
  await provider?.close(); provider = undefined;
  if (folder) rmSync(folder, { recursive: true, force: true });
  folder = undefined;
});

const hasImage = (request: FakeProviderRequest) => JSON.stringify(request.body.messages).includes("image_url");
const userText = (request: FakeProviderRequest) => JSON.stringify(request.body.messages.at(-1).content);

async function setup(model: string, reply: (request: FakeProviderRequest) => FakeProviderReply, models: unknown[] = []) {
  provider = await startFakeOpenAIProvider(reply, models);
  vi.stubGlobal("fetch", provider.routeFetch(new URL(REMOTE).origin));
  folder = mkdtempSync(join(tmpdir(), "dusk-image-refusal-"));
  const image = join(folder, "photo.png");
  writeFileSync(image, PNG);
  const instance = await OpenAICompatDriver.create({
    instanceId: "own-key", displayName: "My key", enabled: true,
    config: OpenAICompatDriver.decodeConfig({ url: REMOTE, apiKeyEnv: "K", model, tools: false }),
    environment: { K: "fixture-key" },
  });
  const turn = async (extra: Partial<SendTurnInput> = {}) => {
    const events: RuntimeEvent[] = [];
    const off = instance.adapter.onEvent((event) => events.push(event));
    await instance.adapter.sendTurn({ threadId: `t${Math.random()}`, text: "What is in this picture?", approvalMode: "full",
      images: [{ path: image, mime: "image/png", bytes: PNG.length }], ...extra });
    await vi.waitFor(() => expect(events.some((event) => event.type === "turn.completed")).toBe(true), { timeout: 20_000 });
    (off as unknown as (() => void) | undefined)?.();
    return {
      text: events.filter((event) => event.type === "item.completed" && (event as any).itemType === "assistant_text").map((event) => (event as any).text).join(""),
      errors: events.filter((event) => event.type === "runtime.error").map((event) => (event as any).message as string),
      ok: (events.find((event) => event.type === "turn.completed") as any)?.ok,
    };
  };
  return { instance, turn };
}

describe("a picture for a model that takes none", () => {
  it("answers in words when the provider refuses the picture, and sends that model no picture again in the same run only", async () => {
    const { instance, turn } = await setup("reflection/beam-1.0:free", (request) => hasImage(request)
      ? { status: 400, json: { error: { message: "model reflection/beam-1.0:free does not accept images", code: 400 } } }
      : { stream: sseText("I can't see pictures with this model.") });
    try {
      const first = await turn();
      expect(first.errors).toEqual([]);
      expect(first.ok).toBe(true);
      expect(first.text).toBe("I can't see pictures with this model.");
      expect(provider!.requests.map(hasImage)).toEqual([true, false]);
      expect(userText(provider!.requests[1]!)).toContain("What is in this picture?");
      expect(userText(provider!.requests[1]!)).toContain("this model cannot see images");

      // the refusal is remembered for that run, not for the life of the process: the next run asks again
      const second = await turn();
      expect(second.errors).toEqual([]);
      expect(second.text).toBe("I can't see pictures with this model.");
      expect(provider!.requests.map(hasImage)).toEqual([true, false, true, false]);
    } finally { await instance.dispose(); }
  });

  it("sends no picture to a model the provider lists as reading text only", async () => {
    const { instance, turn } = await setup("vendor/words-only:free", (request) => hasImage(request) && request.body.model === "vendor/words-only:free"
      ? { status: 400, json: { error: { message: "model vendor/words-only:free does not accept images" } } }
      : { stream: sseText("Text only here.") }, [
      { id: "vendor/words-only:free", architecture: { input_modalities: ["text"], output_modalities: ["text"] } },
      { id: "vendor/sees:free", architecture: { input_modalities: ["text", "image"] } },
    ]);
    try {
      await instance.refreshModels?.();
      const result = await turn();
      expect(result.errors).toEqual([]);
      expect(result.text).toBe("Text only here.");
      expect(provider!.requests.map(hasImage)).toEqual([false]);
      const seeing = await turn({ model: "vendor/sees:free" });
      expect(seeing.errors).toEqual([]);
      expect(provider!.requests.map(hasImage)).toEqual([false, true]);
    } finally { await instance.dispose(); }
  });
});
