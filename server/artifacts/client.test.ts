import { describe, expect, it } from "vitest";
import { createArtifactsClient } from "./client.ts";

const access = () => ({ kind: "desktop" as const, url: "http://127.0.0.1:5410", token: "t", expiresAt: Date.now() + 3_600_000 });
const answering = (status: number, body: unknown): typeof fetch => async () => Response.json(body, { status });

describe("artifacts client failures", () => {
  it("reports an artifact quota as a limit the model should tell the person about", async () => {
    const artifacts = createArtifactsClient({ access, fetch: answering(403, { error: "quota_exceeded", message: "You have reached the free plan's 100 artifacts. Move some to the trash or upgrade." }) });
    const out = await artifacts.create({ title: "x", kind: "doc", format: "pm", content: "x", botName: "Nova" });
    expect(out).toEqual({ ok: false, reason: "limit", message: "You have reached the free plan's 100 artifacts. Move some to the trash or upgrade. Nothing was saved. Tell the person; trying again won't help until they make room." });
  });

  it("still reports other refusals as refused", async () => {
    const artifacts = createArtifactsClient({ access, fetch: answering(403, { error: "not_owner", message: "A bot can change only this account's own artifacts." }) });
    expect(await artifacts.update("a".padEnd(22, "b"), { content: "x", botName: "Nova" })).toMatchObject({ ok: false, reason: "refused" });
  });
});

describe("artifacts client credential on a desktop", () => {
  const listing: typeof fetch = async () => Response.json({ artifacts: [] });

  it("asks the main process for a token when the one it holds ran out (a sleep), then uses the new one", async () => {
    let held = { kind: "desktop" as const, url: "http://127.0.0.1:5410", token: "old", expiresAt: Date.now() - 1_000 };
    const used: string[] = [];
    let asked = 0;
    const artifacts = createArtifactsClient({
      access: () => held,
      refreshAccess: async () => { asked++; held = { ...held, token: "new", expiresAt: Date.now() + 3_600_000 }; return "answered" as const; },
      fetch: (async (_url: string, init: RequestInit) => { used.push((init.headers as Record<string, string>).authorization); return Response.json({ artifacts: [] }); }) as typeof fetch,
    });
    expect(await artifacts.list(null)).toMatchObject({ ok: true });
    expect(asked).toBe(1);
    expect(used).toEqual(["Bearer new"]);
  });

  it("waits for a token that is a moment late at start instead of asking the person to sign in", async () => {
    let held: ReturnType<typeof access> | null = null;
    const artifacts = createArtifactsClient({ access: () => held, refreshAccess: async () => { held = access(); return "answered" as const; }, fetch: listing });
    expect(await artifacts.list(null)).toMatchObject({ ok: true });
  });

  it("Try again gets a fresh credential even while the one held is still good", async () => {
    let asked = 0;
    const artifacts = createArtifactsClient({ access, refreshAccess: async () => { asked++; return "answered" as const; }, fetch: listing });
    await artifacts.list(null);
    expect(asked).toBe(0);
    await artifacts.list(null, { fresh: true });
    expect(asked).toBe(1);
  });

  it("does not ask again for each bot call while the account service offers no artifacts", async () => {
    let asked = 0;
    const artifacts = createArtifactsClient({ access: () => null, notOffered: () => true, refreshAccess: async () => { asked++; return "answered" as const; }, fetch: listing });
    expect(await artifacts.list(null)).toMatchObject({ ok: false, reason: "unavailable" });
    expect(asked).toBe(0);
  });

  it("signed in but no token could be fetched just now: unavailable (a retry fixes it), never 'sign in'", async () => {
    for (const outcome of ["failed", "timeout"] as const) {
      const artifacts = createArtifactsClient({ access: () => null, refreshAccess: async () => outcome, fetch: listing });
      expect(await artifacts.list(null)).toMatchObject({ ok: false, reason: "unavailable" });
    }
    const signedOut = createArtifactsClient({ access: () => null, refreshAccess: async () => "answered", fetch: listing });
    expect(await signedOut.list(null)).toMatchObject({ ok: false, reason: "sign_in" });
  });

  it("reads a 404 on the list as the service not answering yet, not as a missing artifact", async () => {
    const artifacts = createArtifactsClient({ access, fetch: answering(404, { error: "not_found" }) });
    expect(await artifacts.list(null)).toMatchObject({ ok: false, reason: "unavailable" });
  });
});

describe("artifacts client credential on a Cloud home", () => {
  it("Try again mints a new token at most every ten seconds", async () => {
    let clock = 1_000_000, mints = 0;
    const token = `dusk_ar_${Buffer.from(JSON.stringify({ exp: 1_000_000 / 1000 + 3600 })).toString("base64url")}.${"s".repeat(86)}`;
    const home = { kind: "home" as const, tokenUrl: "https://admin.test/api/cloud/artifacts/token", machineId: "m1", secret: "s".repeat(43) };
    const fetch = (async (url: string) => {
      if (url === home.tokenUrl) { mints++; return Response.json({ cloudContractVersion: 1, url: "https://artifacts.test", token }); }
      return Response.json({ artifacts: [] });
    }) as typeof globalThis.fetch;
    const artifacts = createArtifactsClient({ access: () => home, fetch, now: () => clock });
    await artifacts.list(null);
    await artifacts.list(null, { fresh: true });
    await artifacts.list(null, { fresh: true });
    expect(mints).toBe(2);
    clock += 10_000;
    await artifacts.list(null, { fresh: true });
    expect(mints).toBe(3);
  });
});
