import { describe, expect, it, vi } from "vitest";

import type { RequestAuth } from "../request-auth.ts";
import type { WaitRecord } from "../waits.ts";
import { createWaitListRoutes } from "./wait-list.ts";
import type { RouteContext } from "./table.ts";

const wait = (id: string, botId: string, extra: Partial<WaitRecord> = {}): WaitRecord => ({
  id, botId, threadId: "t", label: `Wait ${id}`, condition: { kind: "time", at: 5_000 }, createdAt: 1, expiresAt: 9_000, nextCheckAt: 5_000, errors: 0, ...extra,
});

function call(routes: ReturnType<typeof createWaitListRoutes>, method: string, path: string) {
  const sent: Array<{ status: number; body: unknown }> = [];
  const json = ((_res: unknown, status: number, body: unknown) => { sent.push({ status, body }); }) as unknown as RouteContext["json"];
  const ctx = { req: {}, res: {}, url: new URL(`http://x${path}`), path, method, auth: { kind: "loopback", scopes: ["admin"] } as unknown as RequestAuth, json, readBody: async () => null } as unknown as RouteContext;
  return routes(ctx).then((result) => ({ result, sent }));
}

describe("the waits a bot set itself", () => {
  const waits = [wait("w1", "mine"), wait("w2", "hidden"), wait("w3", "mine", { ending: { status: "fired", text: "done" } })];
  const cancel = vi.fn();
  const routes = createWaitListRoutes({ waits: { all: () => waits, cancel }, sees: () => (botId) => botId === "mine" });

  it("lists only open waits of bots the caller sees, as the app reads them", async () => {
    const { sent } = await call(routes, "GET", "/api/waits");
    expect(sent).toEqual([{ status: 200, body: { waits: [{ id: "w1", botId: "mine", label: "Wait w1", at: 5_000, until: 9_000 }] } }]);
  });

  it("cancels a visible open wait, and says no such wait for a hidden or ended one", async () => {
    expect((await call(routes, "POST", "/api/waits/w2/cancel")).sent).toEqual([{ status: 404, body: { error: "no such wait" } }]);
    expect((await call(routes, "POST", "/api/waits/w3/cancel")).sent).toEqual([{ status: 404, body: { error: "no such wait" } }]);
    expect(cancel).not.toHaveBeenCalled();
    expect((await call(routes, "POST", "/api/waits/w1/cancel")).sent).toEqual([{ status: 200, body: { ok: true } }]);
    expect(cancel).toHaveBeenCalledWith("w1", "mine");
  });
});
