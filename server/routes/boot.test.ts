import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import type { BootReply } from "../../shared/boot.ts";
import type { NotificationLogEntry } from "../../shared/notification.ts";
import { createCloudPower } from "../cloud-power.ts";
import { json, readBody } from "../harness/http.ts";
import type { RequestAuth } from "../request-auth.ts";
import { createBootRoutes } from "./boot.ts";
import { createNotificationRoutes } from "./notifications.ts";
import { PASS, dispatchRoutes, type RouteHandler } from "./table.ts";

const servers: Server[] = [];
const cleanups: Array<() => void> = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  for (const cleanup of cleanups.splice(0)) cleanup();
});

const OWNER: RequestAuth = { kind: "loopback", scopes: ["admin", "client"] };
const GUEST: RequestAuth = { kind: "loopback", scopes: ["client"], trust: "service" };

const notifications: NotificationLogEntry[] = [
  { id: "n1", kind: "done", botId: "nova", botName: "Nova", threadId: "t1", title: "Nova", body: "done", at: 1, read: false },
  { id: "n2", kind: "spend", botId: "nova", botName: "Nova", threadId: "t1", title: "Spend", body: "limit", at: 2, read: false },
];

/** The old routes, each answering from its query and the caller, so a part read with the wrong query or caller differs. */
const oldRoutes: RouteHandler = async ({ res, url, path, method, auth, json }) => {
  if (method !== "GET") return PASS;
  const query = Object.fromEntries(url.searchParams);
  if (path === "/api/bots") return json(res, 200, { bots: [{ id: "nova", query }], cursor: "c-42" });
  if (path === "/api/instances") return json(res, 200, { instances: [{ instanceId: "a" }] });
  if (path === "/api/config") return json(res, 200, { profile: { name: "Ram" } });
  if (path === "/api/routines") return json(res, 200, { routines: [], runs: [{ query }] });
  if (path === "/api/webhooks") {
    return auth.scopes.includes("admin") ? json(res, 200, { webhooks: [], ingress: { ok: true } }) : json(res, 403, { error: "owners only" });
  }
  return PASS;
};

async function serve() {
  const dataDir = mkdtempSync(join(tmpdir(), "dusk-boot-"));
  const power = createCloudPower({ dataDir, broadcast: () => {}, probes: {
    turn: () => false, run: () => false, liveCall: () => false, computer: () => false, maintenance: () => false, nextDueAt: () => null,
  } });
  cleanups.push(() => { power.close(); rmSync(dataDir, { recursive: true, force: true }); });
  const routes = [
    createBootRoutes((req, res) => handle(req, res)),
    createNotificationRoutes({ recent: () => notifications, markRead: () => [] }),
    oldRoutes,
  ];
  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    const role = req.headers["x-role"];
    if (role !== "owner" && role !== "guest") return json(res, 401, { error: "sign in" });
    power.request(req.url ?? "/", req.headers, res);
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const ctx = { req, res, url, path: url.pathname, method: req.method ?? "GET", auth: role === "owner" ? OWNER : GUEST, json, readBody };
    try {
      if (!(await dispatchRoutes(routes, ctx))) json(res, 404, { error: "no route" });
    } catch (error) {
      json(res, 500, { error: String(error) });
    }
  };
  const server = createServer((req, res) => void handle(req, res));
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const get = async (path: string, role: string): Promise<{ status: number; body: unknown }> => {
    const reply = await fetch(`${base}${path}`, { headers: { "x-role": role } });
    return { status: reply.status, body: await reply.json() };
  };
  const boot = async (query: string, role: string) => {
    const reply = await get(`/api/boot${query}`, role);
    expect(reply.status).toBe(200);
    return reply.body as BootReply;
  };
  return { get, boot, power };
}

describe("GET /api/boot", () => {
  it("answers each part exactly as its own route does, query and cursor included", async () => {
    const { get, boot } = await serve();
    const parts = await boot("?messages=200&selected=nova&since=123", "owner");
    const old: Record<keyof BootReply, string> = {
      chat: "/api/bots?messages=200&selected=nova",
      instances: "/api/instances",
      config: "/api/config",
      routines: "/api/routines?since=123",
      notifications: "/api/notifications",
      webhooks: "/api/webhooks",
    };
    for (const name of Object.keys(old) as Array<keyof BootReply>) {
      expect(await get(old[name], "owner"), name).toEqual({ status: 200, body: parts[name] });
    }
    expect(parts.chat).toMatchObject({ cursor: "c-42", bots: [{ query: { messages: "200", selected: "nova" } }] });
  });

  it("reports a part the caller may not read as refused, and still answers the others as that caller", async () => {
    const { get, boot } = await serve();
    const parts = await boot("?messages=200&selected=nova", "guest");
    expect(await get("/api/webhooks", "guest")).toEqual({ status: 403, body: { error: "owners only" } });
    expect(parts.webhooks).toEqual({ refused: 403, error: "owners only" });
    expect(parts.notifications).toEqual({ notifications: [notifications[0]] });
    expect(await get("/api/notifications", "guest")).toEqual({ status: 200, body: parts.notifications });
    expect(await get("/api/bots?messages=200&selected=nova", "guest")).toEqual({ status: 200, body: parts.chat });
  });

  it("lets go of every part's hold on a Cloud home once the reply is sent", async () => {
    const { boot, power } = await serve();
    await boot("?messages=200&selected=nova", "owner");
    await expect.poll(() => power.report().busy).not.toContain("maintenance");
  });

  it("is refused as a whole only by the sign-in", async () => {
    const { get } = await serve();
    expect((await get("/api/boot", "stranger")).status).toBe(401);
  });
});
