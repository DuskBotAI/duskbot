import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { json, readBody } from "../harness/http.ts";
import type { RequestAuth } from "../request-auth.ts";
import { dispatchRoutes } from "../routes/table.ts";
import { hearStateOf, localVoiceRoutes, MOONSHINE_BYTES, PARAKEET_BYTES } from "./host.ts";
import { ModelStore, PARAKEET_FILES, PARAKEET_LANGUAGES, type ModelFile } from "./models.ts";
import type { VoiceProcess } from "./voice-process.ts";
import { encodeWav } from "./wav.ts";

const dirs: string[] = [];
const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const weights = Buffer.from("multilingual weights ".repeat(30));
const fakeFile = (name: string): ModelFile => ({ path: `parakeet/${name}`, url: `https://models.example/${name}`, bytes: weights.length, sha256: createHash("sha256").update(weights).digest("hex") });

async function fixture() {
  const dir = mkdtempSync(path.join(tmpdir(), "dusk-voice-host-"));
  dirs.push(dir);
  const calls: string[] = [];
  const engine: VoiceProcess = {
    usable: () => true,
    warm: async () => { calls.push("warm"); },
    speak: async () => new Float32Array(0),
    transcribe: async (_samples, model) => { calls.push(`transcribe:${model}`); return "olá"; },
    warmHear: async (model) => { calls.push(`warmHear:${model}`); },
    unload: async (model) => { calls.push(`unload:${model}`); },
    stop: () => {},
  };
  const fetched: string[] = [];
  const fetchImpl = async (url: string) => { fetched.push(url); return new Response(weights, { status: 200 }); };
  const models = new ModelStore({ dir, files: [], fetchImpl, mirror: null });
  const parakeet = new ModelStore({ dir, files: [fakeFile("encoder.onnx"), fakeFile("vocab.txt")], fetchImpl, mirror: null });
  const routes = [localVoiceRoutes({ busy: () => false, prefetch: false, models, parakeet, engine, installed: true })];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const handled = await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth: { kind: "loopback", scopes: ["admin"] } as RequestAuth, json, readBody });
    if (!handled) json(res, 404, {});
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, calls, fetched, parakeet };
}

describe("the built-in voice's hearing models", () => {
  it("downloads the multilingual model only when asked, hears with it, and deletes it", async () => {
    const { base, calls, fetched, parakeet } = await fixture();
    const listed = async () => ((await (await fetch(`${base}/api/voice/local/hear`)).json()) as { models: Array<{ id: string; bytes: number; languages: unknown; state: unknown }> }).models;
    expect((await listed())[1]).toMatchObject({ id: "parakeet-v3", languages: PARAKEET_LANGUAGES, state: { phase: "missing" } });
    expect(fetched).toEqual([]);
    const wav = encodeWav(new Float32Array(16_000).fill(0.1), 16_000);
    const hear = (model: string) => fetch(`${base}/api/voice/local/transcribe?model=${model}&language=pt`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    expect((await hear("parakeet-v3")).status).toBe(409);

    const prepared = await fetch(`${base}/api/voice/local/hear/prepare`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "parakeet-v3", wait: true }) });
    expect(await prepared.json()).toEqual({ state: { phase: "ready" } });
    expect(fetched).toEqual(["https://models.example/encoder.onnx", "https://models.example/vocab.txt"]);
    expect(calls).toEqual(["warmHear:parakeet-v3"]);

    const heard = await hear("parakeet-v3");
    expect(await heard.json()).toEqual({ text: "olá" });
    expect(calls.at(-1)).toBe("transcribe:parakeet-v3");

    expect((await fetch(`${base}/api/voice/local/hear/parakeet-v3`, { method: "DELETE" })).status).toBe(200);
    expect(calls.at(-1)).toBe("unload:parakeet-v3");
    expect(parakeet.ready("hear")).toBe(false);
    expect((await listed())[1]!.state).toEqual({ phase: "missing" });
  });

  it("keeps hearing English with the default model, never needing the multilingual one", async () => {
    const { base, calls, fetched } = await fixture();
    const wav = encodeWav(new Float32Array(16_000).fill(0.1), 16_000);
    const res = await fetch(`${base}/api/voice/local/transcribe`, { method: "POST", headers: { "content-type": "audio/wav" }, body: wav });
    expect(res.status).toBe(200);
    expect(calls).toEqual(["transcribe:moonshine-base"]);
    expect(fetched).toEqual([]);
  });

  it("reports each model's real download size", () => {
    expect(PARAKEET_BYTES).toBe(PARAKEET_FILES.reduce((sum, file) => sum + file.bytes, 0));
    expect(MOONSHINE_BYTES).toBe(20513063 + 42498870 + 3761754);
  });

  it("gives one hearing model its own share of a shared download", () => {
    expect(hearStateOf({ phase: "downloading", received: 90, total: 200, hear: false, speak: false, background: false }, false, 60)).toEqual({ phase: "downloading", received: 60, total: 60 });
    expect(hearStateOf({ phase: "downloading", received: 90, total: 200, hear: true, speak: false, background: false }, true, 60)).toEqual({ phase: "ready" });
    expect(hearStateOf({ phase: "failed", error: "offline", received: 0, total: 200, hear: false, speak: false }, false, 60)).toEqual({ phase: "failed", error: "offline" });
    expect(hearStateOf({ phase: "missing", hear: false, speak: false }, false, 60)).toEqual({ phase: "missing" });
  });
});
