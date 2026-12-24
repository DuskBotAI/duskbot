import { describe, expect, it } from "vitest";
import { DEFAULT_VOICE_PREFS } from "./prefs";
import { providerReady, providerRunsOn, resolveEngine, type VoiceDevice } from "./engines";
import { hearsLanguage, listHearModels, localTranscriber } from "./local-hearing";

const mac: VoiceDevice = { kind: "desktop", os: "mac", system: "apple-speech", providers: true, ownServer: true };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("speech-to-text on this computer", () => {
  it("runs only in the desktop app on its own server, with nothing to set up first", () => {
    expect(providerRunsOn("local", mac)).toBe(true);
    expect(providerRunsOn("local", { ...mac, ownServer: false })).toBe(false);
    expect(providerRunsOn("local", { kind: "phone", os: "ios", system: "phone-native", providers: true })).toBe(false);
    expect(providerRunsOn("local", { kind: "browser", system: "web-speech", providers: false })).toBe(false);
    expect(providerReady("local", DEFAULT_VOICE_PREFS, {})).toBe(true);
    expect(resolveEngine({ ...DEFAULT_VOICE_PREFS, engine: "local" }, mac, {})).toEqual({ kind: "provider", provider: "local" });
  });

  it("Soniox needs its key like the other services", () => {
    expect(providerReady("soniox", DEFAULT_VOICE_PREFS, {})).toBe(false);
    expect(resolveEngine({ ...DEFAULT_VOICE_PREFS, engine: "soniox" }, mac, { soniox: true })).toEqual({ kind: "provider", provider: "soniox" });
  });

  it("sends each piece to the chosen model with the language, and a model not downloaded yet says where to get it", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    const answers = [json({ text: " ola mundo " }), json({ error: "getting ready" }, 409)];
    const fetchImpl = (async (url: string, init?: RequestInit) => { calls.push([url, init]); return answers.shift()!; }) as typeof fetch;
    const hear = localTranscriber("parakeet-v3", "pt-BR", fetchImpl);
    const wav = new Uint8Array([1, 2, 3]);
    await expect(hear(wav, new AbortController().signal)).resolves.toBe("ola mundo");
    expect(calls[0]![0]).toBe("/api/voice/local/transcribe?model=parakeet-v3&language=pt-BR");
    expect(calls[0]![1]?.headers).toEqual({ "content-type": "audio/wav" });
    expect(calls[0]![1]?.body).toBe(wav);
    await expect(hear(wav, new AbortController().signal)).rejects.toMatchObject({ reason: "not-set-up" });
  });

  it("reads the model list defensively and knows which languages each model hears", async () => {
    const list = await listHearModels((async () => json({ available: true, models: [
      { id: "parakeet-v3", bytes: 670619706, languages: ["en", "pt", "es"], state: { phase: "downloading", received: 10, total: 20 } },
      { id: "moonshine-base", bytes: 66773687, languages: "en", state: { phase: "ready" } },
      { id: "whisper", bytes: 1, languages: "en", state: { phase: "ready" } },
    ] })) as typeof fetch);
    expect(list.models.map((model) => model.id)).toEqual(["parakeet-v3", "moonshine-base"]);
    expect(list.models[0]!.state).toEqual({ phase: "downloading", received: 10, total: 20 });
    expect(hearsLanguage(list.models[0]!, "pt-BR")).toBe(true);
    expect(hearsLanguage(list.models[1]!, "pt-BR")).toBe(false);
    expect(hearsLanguage(list.models[1]!, "")).toBe(true);
    expect(await listHearModels((async () => json({}, 404)) as typeof fetch)).toEqual({ available: false, models: [] });
  });
});
