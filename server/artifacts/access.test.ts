import { afterEach, describe, expect, it } from "vitest";
import { createArtifacts, resendConfig } from "./service.ts";
import { applyIncludedArtifactsMessage, artifactsAvailable, artifactsEnabled, HOME_RECHECK_MS, noteHomeOffered, onArtifactsOfferChange, requestDesktopAccess } from "./access.ts";

const HOME = { adminOrigin: "https://admin.test", machineId: "cloud-1", bootstrapSecret: "s".repeat(43) };
afterEach(() => {
  applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null });
  noteHomeOffered(true);
});

describe("the Artifacts switch", () => {
  it("is on by default, and DUSK_ARTIFACTS=0 is the off switch", () => {
    expect(artifactsEnabled({})).toBe(true);
    expect(artifactsEnabled({ DUSK_ARTIFACTS: "1" })).toBe(true);
    expect(artifactsEnabled({ DUSK_ARTIFACTS: "0" })).toBe(false);
    expect(artifactsAvailable(null, {})).toBe(true);
    expect(artifactsAvailable(null, { DUSK_ARTIFACTS: "0" })).toBe(false);
  });

  it("hides Artifacts on a desktop whose account service offers none, and shows them again when one is handed over", () => {
    applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null, offered: false });
    expect(artifactsAvailable(null, {})).toBe(false);
    // signed out is not "not offered": the tool still tells the person to sign in
    applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null });
    expect(artifactsAvailable(null, {})).toBe(true);
  });

  it("keeps Artifacts hidden on a Cloud home while the account service offers none, until an answer says otherwise", () => {
    noteHomeOffered(false);
    expect(artifactsAvailable(HOME, {})).toBe(false);
    noteHomeOffered(false);
    expect(artifactsAvailable(HOME, {})).toBe(false);
    noteHomeOffered(true);
    expect(artifactsAvailable(HOME, {})).toBe(true);
  });

  it("tells the apps when the desktop's account service starts or stops offering Artifacts, and only then", () => {
    let changes = 0;
    const off = onArtifactsOfferChange(() => { changes++; });
    try {
      applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null, offered: false });
      expect(changes).toBe(1);
      applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null, offered: false });
      expect(changes).toBe(1);
      applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null });
      expect(changes).toBe(2);
      noteHomeOffered(false);
      noteHomeOffered(true);
      expect(changes).toBe(4);
    } finally { off(); }
  });

  it("asks the desktop's main process for a token and waits for its answer, or gives up after a moment", async () => {
    const posted: unknown[] = [];
    const answered = requestDesktopAccess(5_000, { postMessage: (message) => { posted.push(message); applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null }); } });
    expect(await answered).toBe("answered");
    expect(posted).toEqual([{ type: "duskbot:artifacts-refresh" }]);
    const started = Date.now();
    await requestDesktopAccess(30, { postMessage: () => {} });
    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
    expect(await requestDesktopAccess(30, undefined)).toBe("timeout");
    const failing = requestDesktopAccess(5_000, { postMessage: () => { applyIncludedArtifactsMessage({ type: "duskbot:artifacts-refresh-failed" }); } });
    expect(await failing).toBe("failed");
  });

  it("a Cloud home asks the account service once at start, and hides Artifacts when it offers none", async () => {
    let asked = 0;
    const fetch = async () => { asked++; return Response.json({ error: "not_found" }, { status: 404 }); };
    createArtifacts({ cloudHome: HOME, fetch: fetch as typeof globalThis.fetch, botName: () => "Nova", post: () => null });
    await expect.poll(() => artifactsAvailable(HOME, {})).toBe(false);
    expect(asked).toBe(1);
  });

  it("a Cloud home asks again every few minutes, so Artifacts turned on at the account service reach it without a restart", async () => {
    let answer = 404;
    const waits: Array<{ fn: () => void; ms: number }> = [];
    const token = `dusk_ar_${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.${"s".repeat(86)}`;
    const fetch = async () => answer === 404 ? Response.json({ error: "not_found" }, { status: 404 }) : Response.json({ cloudContractVersion: 1, url: "https://artifacts.test", token });
    let changes = 0;
    createArtifacts({ cloudHome: HOME, fetch: fetch as typeof globalThis.fetch, botName: () => "Nova", post: () => null, offerChanged: () => { changes++; }, setTimer: (fn, ms) => { waits.push({ fn, ms }); } });
    await expect.poll(() => waits.length).toBe(1);
    expect(artifactsAvailable(HOME, {})).toBe(false);
    expect(waits[0]!.ms).toBe(HOME_RECHECK_MS);
    expect(HOME_RECHECK_MS).toBeLessThanOrEqual(5 * 60_000);
    answer = 200;
    waits.shift()!.fn();
    await expect.poll(() => artifactsAvailable(HOME, {})).toBe(true);
    expect(changes).toBe(2);
  });

  it("sends every app the config again when a desktop's account service stops or starts offering Artifacts", () => {
    const frames: Array<Record<string, unknown>> = [];
    let offered = true;
    const off = onArtifactsOfferChange(() => { offered = artifactsAvailable(null, {}); });
    createArtifacts({ cloudHome: null, botName: () => "Nova", post: () => null, offerChanged: resendConfig((frame) => frames.push(frame), () => ({ features: { artifacts: artifactsAvailable(null, {}) } })) });
    try {
      applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null, offered: false });
      expect(frames).toEqual([{ kind: "config", features: { artifacts: false } }]);
      expect(offered).toBe(false);
      applyIncludedArtifactsMessage({ type: "duskbot:included-artifacts", access: null });
      expect(frames.at(-1)).toEqual({ kind: "config", features: { artifacts: true } });
      expect(frames).toHaveLength(2);
    } finally { off(); }
  });
});
