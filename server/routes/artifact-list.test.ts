import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { createServerLink } from "../artifacts/server-link.ts";

import { createArtifactListRoutes } from "./artifact-list.ts";
import { PASS, type RouteContext } from "./table.ts";

const owner = { kind: "loopback", scopes: ["admin", "client"] } as const;
const guest = { kind: "session", via: "bearer", scopes: ["client"], session: {} } as never;

function call(route: ReturnType<typeof createArtifactListRoutes>, input: { path?: string; query?: string; method?: string; auth?: RouteContext["auth"]; body?: unknown }) {
  const sent: Array<{ status: number; body: unknown }> = [];
  const json = ((_res: unknown, status: number, body: unknown) => { sent.push({ status, body }); }) as RouteContext["json"];
  const path = input.path ?? "/api/artifacts";
  return route({ path, url: new URL(`http://127.0.0.1${path}${input.query ?? ""}`), method: input.method ?? "GET", auth: input.auth ?? owner, json, res: {}, req: {}, readBody: async () => input.body } as unknown as RouteContext).then((out) => ({ out, sent }));
}

describe("GET /api/artifacts", () => {
  it("lists the account's artifacts for the owner", async () => {
    const list = vi.fn(async () => ({ ok: true as const, artifacts: [{ id: "a1" }] as never, cursor: null }));
    const { sent } = await call(createArtifactListRoutes({ client: { list } }), {});
    expect(list).toHaveBeenCalledWith(null, {});
    expect(sent).toEqual([{ status: 200, body: { ok: true, artifacts: [{ id: "a1" }] } }]);
  });

  it("Try again (?fresh=1) asks for the list with a new credential", async () => {
    const list = vi.fn(async () => ({ ok: true as const, artifacts: [], cursor: null }));
    await call(createArtifactListRoutes({ client: { list } }), { query: "?fresh=1" });
    expect(list).toHaveBeenCalledWith(null, { fresh: true });
  });

  it("answers a signed-out or unreachable service with its reason and no list", async () => {
    const list = vi.fn(async () => ({ ok: false as const, reason: "sign_in" as const, message: "Sign in" }));
    const { sent } = await call(createArtifactListRoutes({ client: { list } }), {});
    expect(sent).toEqual([{ status: 200, body: { ok: false, reason: "sign_in", artifacts: [] } }]);
  });

  it("refuses a guest, refuses writes, and passes other paths", async () => {
    const list = vi.fn();
    const route = createArtifactListRoutes({ client: { list } as never });
    expect((await call(route, { auth: guest })).sent[0]!.status).toBe(403);
    expect((await call(route, { method: "POST" })).sent[0]!.status).toBe(405);
    expect((await call(route, { path: "/api/artifacts/x" })).out).toBe(PASS);
    expect(list).not.toHaveBeenCalled();
  });
});

describe("/api/artifacts/link", () => {
  const GRANT = `dusk_ag_${"g".repeat(43)}`;
  const withLink = async (run: (dir: string) => Promise<void>) => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-artifact-link-"));
    try { await run(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
  };

  it("tells the owner's app this server's key and whose it is, never the grant, then takes a link and checks it", () => withLink(async (dir) => {
    const link = createServerLink(join(dir, "artifacts-link.json"));
    const check = vi.fn(async () => true);
    const route = createArtifactListRoutes({ client: { list: vi.fn(), check }, serverLink: link });
    const before = (await call(route, { path: "/api/artifacts/link" })).sent[0]!;
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({ linked: false, account: null, refused: false });
    const server = (before.body as { server: string }).server;
    expect(server).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    const put = (await call(route, { path: "/api/artifacts/link", method: "PUT", body: { origin: "https://admin.test", grant: GRANT, account: "acct-1" } })).sent[0]!;
    expect(put).toEqual({ status: 200, body: { server, linked: true, account: "acct-1", refused: false, working: true } });
    expect(check).toHaveBeenCalledWith({ fresh: true });
    expect(JSON.stringify(put.body)).not.toContain(GRANT);
    // Windows has no POSIX file modes
    if (process.platform !== "win32") expect(statSync(join(dir, "artifacts-link.json")).mode & 0o777).toBe(0o600);
    // the same key after a restart, so the account service replaces this server's grant
    expect(createServerLink(join(dir, "artifacts-link.json")).status()).toMatchObject({ server, linked: true });
  }));

  it("refuses a guest, a bad link, a plain-http account service, and a server that signs in another way", () => withLink(async (dir) => {
    const route = createArtifactListRoutes({ client: { list: vi.fn(), check: vi.fn() }, serverLink: createServerLink(join(dir, "artifacts-link.json")) });
    expect((await call(route, { path: "/api/artifacts/link", auth: guest })).sent[0]!.status).toBe(403);
    expect((await call(route, { path: "/api/artifacts/link", method: "PUT", body: { origin: "https://admin.test", grant: "nope", account: "acct-1" } })).sent[0]!.status).toBe(400);
    expect((await call(route, { path: "/api/artifacts/link", method: "PUT", body: { origin: "http://evil.example", grant: GRANT, account: "acct-1" } })).sent[0]!.status).toBe(400);
    expect((await call(route, { path: "/api/artifacts/link", method: "POST" })).sent[0]!.status).toBe(405);
    expect((await call(createArtifactListRoutes({ client: { list: vi.fn() } }), { path: "/api/artifacts/link" })).sent[0]!.status).toBe(404);
  }));
});
