import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { json, readBody } from "../harness/http.ts";
import type { RequestAuth } from "../request-auth.ts";
import type { DownloadState } from "../local-voice/models.ts";
import { decodeWav, encodeWav } from "../local-voice/wav.ts";
import { createLocalVoiceRoutes, LOCAL_SPEAK_MAX_CHARS, type HearState, type LocalVoiceDeps } from "./local-voice.ts";
import { dispatchRoutes } from "./table.ts";

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
});

async function fixture(over: Partial<LocalVoiceDeps> = {}) {
  const state = {
    model: { phase: "ready", hear: true, speak: true } as DownloadState,
    parakeet: { phase: "missing" } as HearState,
    spoken: [] as Array<[string, string, number]>,
    heard: [] as Array<[number, string]>,
    prepared: 0,
    preparedHear: [] as string[],
    removed: [] as string[],
  };
  const deps: LocalVoiceDeps = {
    unavailable: () => null,
    status: () => state.model,
    prepare: async () => { state.prepared += 1; },
    speak: async (text, voice, speed) => {
      state.spoken.push([text, voice, speed]);
      return new Float32Array(2400).fill(0.25);
    },
    transcribe: async (samples, model) => {
      state.heard.push([samples.length, model]);
      return "hello there";
    },
    hearModels: () => [
      { id: "moonshine-base", bytes: 66_773_687, languages: "en", state: { phase: state.model.hear ? "ready" : "missing" } },
      { id: "parakeet-v3", bytes: 670_619_706, languages: ["en", "pt"], state: state.parakeet },
    ],
    prepareHear: async (model) => {
      state.preparedHear.push(model);
      if (model === "parakeet-v3") state.parakeet = { phase: "ready" };
    },
    removeHear: async (model) => {
      state.removed.push(model);
      state.parakeet = { phase: "missing" };
    },
    ...over,
  };
  const routes = [createLocalVoiceRoutes(deps)];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const auth = { kind: "loopback", scopes: ["admin"] } as RequestAuth;
    const handled = await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody });
    if (!handled) json(res, 404, {});
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { state, base };
}

describe("built-in voice routes", () => {
  it("reports the voices and whether the model is ready", async () => {
    const { base } = await fixture();
    const body = await (await fetch(`${base}/api/voice/local`)).json() as { voices: Array<{ id: string }> };
    expect(body).toMatchObject({ available: true, model: { phase: "ready" }, defaultVoice: "af_heart" });
    expect(body.voices.map((voice: { id: string }) => voice.id)).toContain("bm_george");
  });

  it("says it cannot run on a computer without the runtime", async () => {
    const reason = "ONNX Runtime is missing.";
    const { base, state } = await fixture({ unavailable: () => reason });
    expect(await (await fetch(`${base}/api/voice/local`)).json()).toMatchObject({ available: false, reason, model: { phase: "missing" } });
    const headers = { "content-type": "application/json" };
    const requests = [
      ["/prepare", { headers, body: "{}" }],
      ["/speak", { headers, body: JSON.stringify({ text: "Hello." }) }],
      ["/transcribe", { headers: { "content-type": "audio/wav" }, body: encodeWav(new Float32Array(16_000), 16_000) }],
    ] as const;
    for (const [route, options] of requests) {
      const res = await fetch(`${base}/api/voice/local${route}`, { method: "POST", ...options });
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: reason });
    }
    expect(state.prepared).toBe(0);
    expect(state.spoken).toEqual([]);
    expect(state.heard).toEqual([]);
  });

  it("speaks a line as a WAV in the chosen voice, speed held to a sane range", async () => {
    const { base, state } = await fixture();
    const res = await fetch(`${base}/api/voice/local/speak`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Sure thing.", voice: "bf_emma", speed: 3 }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/wav");
    expect(decodeWav(new Uint8Array(await res.arrayBuffer()), 24_000)).toHaveLength(2400);
    expect(state.spoken).toEqual([["Sure thing.", "bf_emma", 1.4]]);
  });

  it("falls back to the default voice and refuses empty or long lines", async () => {
    const { base, state } = await fixture();
    const post = (body: unknown) => fetch(`${base}/api/voice/local/speak`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    expect((await post({ text: "Hi", voice: "../../etc" })).status).toBe(200);
    expect(state.spoken[0]![1]).toBe("af_heart");
    expect((await post({ text: "   " })).status).toBe(400);
    expect((await post({ text: "a".repeat(LOCAL_SPEAK_MAX_CHARS + 1) })).status).toBe(413);
  });

  it("never speaks a secret it can recognise", async () => {
    const { base, state } = await fixture();
    await fetch(`${base}/api/voice/local/speak`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "Your key is sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCD" }) });
    expect(state.spoken[0]![0]).not.toContain("abcdefghijklmnop");
  });

  it("hears a spoken turn sent as a WAV", async () => {
    const { base, state } = await fixture();
    const wav = encodeWav(new Float32Array(16_000).fill(0.1), 16_000);
    const res = await fetch(`${base}/api/voice/local/transcribe`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    expect(await res.json()).toEqual({ text: "hello there" });
    expect(state.heard).toEqual([[16_000, "moonshine-base"]]);
  });

  it("lists the hearing models with their size, languages and state", async () => {
    const { base, state } = await fixture();
    state.parakeet = { phase: "downloading", received: 5, total: 670_619_706 };
    const body = await (await fetch(`${base}/api/voice/local/hear`)).json();
    expect(body).toEqual({
      available: true,
      models: [
        { id: "moonshine-base", bytes: 66_773_687, languages: "en", state: { phase: "ready" } },
        { id: "parakeet-v3", bytes: 670_619_706, languages: ["en", "pt"], state: { phase: "downloading", received: 5, total: 670_619_706 } },
      ],
    });
  });

  it("lists every hearing model as missing where the runtime cannot run, and refuses to prepare one", async () => {
    const { base, state } = await fixture({ unavailable: () => "ONNX Runtime is missing." });
    state.parakeet = { phase: "ready" };
    const body = await (await fetch(`${base}/api/voice/local/hear`)).json() as { available: boolean; models: Array<{ state: HearState }> };
    expect(body.available).toBe(false);
    expect(body.models.map((entry) => entry.state)).toEqual([{ phase: "missing" }, { phase: "missing" }]);
    const res = await fetch(`${base}/api/voice/local/hear/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "parakeet-v3" }) });
    expect(res.status).toBe(409);
    expect(state.preparedHear).toEqual([]);
  });

  it("prepares the hearing model asked for, and refuses one it does not know", async () => {
    const { base, state } = await fixture();
    const post = (body: unknown) => fetch(`${base}/api/voice/local/hear/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    expect((await post({ model: "whisper" })).status).toBe(400);
    expect((await post({})).status).toBe(400);
    const res = await post({ model: "parakeet-v3", wait: true });
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ state: { phase: "ready" } });
    expect(state.preparedHear).toEqual(["parakeet-v3"]);
  });

  it("answers 502 with the state when waiting on a hearing model that fails", async () => {
    const { base, state } = await fixture({
      prepareHear: async () => {
        state.parakeet = { phase: "failed", error: "downloading encoder-model.int8.onnx failed (503)" };
        throw new Error("downloading encoder-model.int8.onnx failed (503)");
      },
    });
    const res = await fetch(`${base}/api/voice/local/hear/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "parakeet-v3", wait: true }) });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "downloading encoder-model.int8.onnx failed (503)", state: { phase: "failed", error: "downloading encoder-model.int8.onnx failed (503)" } });
  });

  it("starts each hearing model's download once, however many clients ask", async () => {
    let finish: () => void = () => {};
    const { base, state } = await fixture({ prepareHear: (model) => { state.preparedHear.push(model); return new Promise<void>((resolve) => { finish = resolve; }); } });
    await Promise.all([1, 2, 3].map(() => fetch(`${base}/api/voice/local/hear/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "parakeet-v3" }) })));
    expect(state.preparedHear).toEqual(["parakeet-v3"]);
    finish();
  });

  it("hears with the model named in the query, ignoring the language hint", async () => {
    const { base, state } = await fixture();
    state.parakeet = { phase: "ready" };
    const wav = encodeWav(new Float32Array(16_000).fill(0.1), 16_000);
    const res = await fetch(`${base}/api/voice/local/transcribe?model=moonshine-base&language=pt-BR`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    expect(res.status).toBe(200);
    expect(state.heard).toEqual([[16_000, "moonshine-base"]]);
    await fetch(`${base}/api/voice/local/transcribe?model=parakeet-v3&language=zz-not-a-language`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    expect(state.heard.at(-1)).toEqual([16_000, "parakeet-v3"]);
  });

  it("hears an unnamed turn with Parakeet once it is on this computer, else Moonshine", async () => {
    const { base, state } = await fixture();
    const wav = encodeWav(new Float32Array(16_000).fill(0.1), 16_000);
    const unnamed = () => fetch(`${base}/api/voice/local/transcribe`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    state.parakeet = { phase: "downloading", received: 5, total: 670_619_706 };
    await unnamed();
    state.parakeet = { phase: "ready" };
    await unnamed();
    expect(state.heard).toEqual([[16_000, "moonshine-base"], [16_000, "parakeet-v3"]]);
  });

  it("answers 409 when the chosen hearing model is not downloaded, and 400 for one it does not know", async () => {
    const { base, state } = await fixture();
    const wav = encodeWav(new Float32Array(16_000).fill(0.1), 16_000);
    const missing = await fetch(`${base}/api/voice/local/transcribe?model=parakeet-v3`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    expect(missing.status).toBe(409);
    expect(await missing.json()).toMatchObject({ error: "The built-in voice is still getting ready.", state: { phase: "missing" } });
    expect((await fetch(`${base}/api/voice/local/transcribe?model=whisper`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav })).status).toBe(400);
    expect(state.heard).toEqual([]);
  });

  it("removes a downloaded hearing model, but never the default one or one still downloading", async () => {
    const { base, state } = await fixture();
    const remove = (model: string) => fetch(`${base}/api/voice/local/hear/${model}`, { method: "DELETE" });
    expect((await remove("moonshine-base")).status).toBe(400);
    expect((await remove("whisper")).status).toBe(400);
    state.parakeet = { phase: "downloading", received: 1, total: 2 };
    expect((await remove("parakeet-v3")).status).toBe(409);
    state.parakeet = { phase: "ready" };
    const res = await remove("parakeet-v3");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ state: { phase: "missing" } });
    expect(state.removed).toEqual(["parakeet-v3"]);
  });

  it("refuses audio that is not a WAV, and answers 409 while the model downloads", async () => {
    const { base, state } = await fixture();
    expect((await fetch(`${base}/api/voice/local/transcribe`, { method: "POST", headers: { "content-type": "audio/webm" }, body: "x" })).status).toBe(400);
    expect((await fetch(`${base}/api/voice/local/transcribe`, { method: "POST", headers: { "content-type": "audio/wav" }, body: "not a wav" })).status).toBe(400);
    state.model = { phase: "downloading", received: 10, total: 100, hear: true, speak: false, background: false };
    const busy = await fetch(`${base}/api/voice/local/speak`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "hi" }) });
    expect(busy.status).toBe(409);
    expect(await busy.json()).toMatchObject({ model: { phase: "downloading", received: 10 } });
  });

  it("starts preparing once, however many clients ask", async () => {
    let finish: () => void = () => {};
    const { base, state } = await fixture({ prepare: () => { state.prepared += 1; return new Promise<void>((resolve) => { finish = resolve; }); } });
    await Promise.all([1, 2, 3].map(() => fetch(`${base}/api/voice/local/prepare`, { method: "POST" })));
    expect(state.prepared).toBe(1);
    finish();
  });
});
