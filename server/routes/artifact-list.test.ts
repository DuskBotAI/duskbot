import { describe, expect, it, vi } from "vitest";

import { createArtifactListRoutes } from "./artifact-list.ts";
import { PASS, type RouteContext } from "./table.ts";

const owner = { kind: "loopback", scopes: ["admin", "client"] } as const;
const guest = { kind: "session", via: "bearer", scopes: ["client"], session: {} } as never;

function call(route: ReturnType<typeof createArtifactListRoutes>, input: { path?: string; query?: string; method?: string; auth?: RouteContext["auth"] }) {
  const sent: Array<{ status: number; body: unknown }> = [];
  const json = ((_res: unknown, status: number, body: unknown) => { sent.push({ status, body }); }) as RouteContext["json"];
  const path = input.path ?? "/api/artifacts";
  return route({ path, url: new URL(`http://127.0.0.1${path}${input.query ?? ""}`), method: input.method ?? "GET", auth: input.auth ?? owner, json, res: {} } as unknown as RouteContext).then((out) => ({ out, sent }));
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
