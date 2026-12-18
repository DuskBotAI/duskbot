import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { json, readBody } from "../harness/http.ts";
import { requiredScope } from "../request-auth.ts";
import { WebhookManager } from "../webhooks.ts";
import { dispatchRoutes } from "./table.ts";
import { createWebhookRoutes } from "./webhooks.ts";

const servers: Server[] = [];
const folders: string[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function folder(): string {
  const made = mkdtempSync(join(tmpdir(), "dusk-webhook-routes-"));
  folders.push(made);
  return made;
}
type Routines = Record<string, { botId: string; groupId?: string }>;
const manager = (file: string, routines: Routines = {}) => new WebhookManager({ file, botState: () => "ready", enqueue: () => ({ id: "run-1" }), roomMember: () => ({ ok: true }),
  roomPost: async (trigger) => ({ posted: true, attachments: 0, threadId: `${trigger.groupId}-thread` }),
  routinePrompt: (id) => routines[id] ? { name: id, prompt: "Check it" } : null });

async function serve(seen: (botId: string) => boolean = () => true, file = join(folder(), "webhooks.json"), seesRoom: (groupId: string) => boolean = () => true, routines: Routines = {}) {
  const webhooks = manager(file, routines);
  const routes = [createWebhookRoutes({ webhooks, ingress: () => ({ available: true, baseUrl: "http://127.0.0.1:8800" }), visible: () => ({ everything: false, bot: seen, group: seesRoom }), routine: (id) => routines[id] ?? null })];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const handled = await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth: { kind: "loopback", scopes: ["admin", "client"] }, json, readBody });
    if (!handled) json(res, 404, { from: "inline routes" });
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(base + path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: await response.json() as any };
  };
  return { webhooks, file, call };
}

describe("a webhook's address for the person", () => {
  it("is an admin route that reads the kept address without replacing it, so a setup the bot made keeps working", async () => {
    expect(requiredScope("GET", "/api/webhooks/hook-1/address")).toBe("admin");
    const { webhooks, call } = await serve();
    const created = webhooks.create({ name: "Watcher", prompt: "Summarize it", botId: "bot-a" });
    const read = await call("GET", `/api/webhooks/${created.webhook.id}/address`);
    expect(read).toMatchObject({ status: 200, body: { credential: { url: `http://127.0.0.1:8800/hooks/${created.webhook.endpointId}/${created.secret}`, secret: created.secret } } });
    expect(read.body.webhook).not.toHaveProperty("sealedSecret");
    expect(webhooks.authorize(created.webhook.endpointId, created.secret)).toBe(true);
    // Replace address is the only way to a new one.
    const rotated = await call("POST", `/api/webhooks/${created.webhook.id}/rotate`);
    expect((await call("GET", `/api/webhooks/${created.webhook.id}/address`)).body.credential.secret).toBe(rotated.body.credential.secret);
    expect(webhooks.authorize(created.webhook.endpointId, created.secret)).toBe(false);
  });

  it("answers as for a missing id when the viewer cannot see the bot, and never mints one from before addresses were kept", async () => {
    const hidden = await serve((botId) => botId !== "bot-hidden");
    const theirs = hidden.webhooks.create({ name: "Hidden", prompt: "", botId: "bot-hidden" });
    expect(await hidden.call("GET", `/api/webhooks/${theirs.webhook.id}/address`)).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect((await hidden.call("GET", "/api/webhooks")).body.webhooks).toEqual([]);

    const file = join(folder(), "webhooks.json");
    const old = manager(file).create({ name: "Old", prompt: "", botId: "bot-a" });
    const disk = JSON.parse(readFileSync(file, "utf8"));
    delete disk.webhooks[0].sealedSecret;
    writeFileSync(file, JSON.stringify(disk));
    const legacy = await serve(() => true, file);
    expect(await legacy.call("GET", `/api/webhooks/${old.webhook.id}/address`)).toEqual({ status: 404, body: { error: "this address was made before addresses were kept", kept: false } });
    // The address a person copied before still works: reading never replaced it.
    expect(legacy.webhooks.authorize(old.webhook.endpointId, old.secret)).toBe(true);
    expect(legacy.webhooks.currentSecret(old.webhook.id, false)?.secret).toBeNull();
  });

  it("refuses to change or remove a webhook whose bot or room the viewer cannot see", async () => {
    const hidden = await serve((botId) => botId !== "bot-hidden");
    const theirs = hidden.webhooks.create({ name: "Hidden", prompt: "Summarize it", botId: "bot-hidden" });
    const before = hidden.webhooks.list().find((hook) => hook.id === theirs.webhook.id);

    expect(await hidden.call("PATCH", `/api/webhooks/${theirs.webhook.id}`, { name: "Renamed" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("POST", `/api/webhooks/${theirs.webhook.id}/rotate`)).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("POST", `/api/webhooks/${theirs.webhook.id}/signing`, { scheme: "standard" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("DELETE", `/api/webhooks/${theirs.webhook.id}`)).toEqual({ status: 404, body: { error: "no such webhook" } });

    // Nothing about it changed: the name, the secret and the signing scheme are as they were.
    const after = hidden.webhooks.list().find((hook) => hook.id === theirs.webhook.id);
    expect(after).toBeDefined();
    expect(after!.name).toBe(before!.name);
    expect(hidden.webhooks.currentSecret(theirs.webhook.id, false)?.secret).toBe(theirs.secret);
    expect(hidden.webhooks.authorize(theirs.webhook.endpointId, theirs.secret)).toBe(true);
  });

  it("refuses to make a webhook for a bot or room the viewer cannot see, as for a missing one", async () => {
    const hidden = await serve((botId) => botId !== "bot-hidden", undefined, (groupId) => groupId !== "room-private");

    expect(await hidden.call("POST", "/api/webhooks", { name: "Sneaky", prompt: "", botId: "bot-hidden" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("POST", "/api/webhooks", { name: "Sneaky", prompt: "", botId: " bot-hidden " })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("POST", "/api/webhooks", { name: "Sneaky", prompt: "", botId: "bot-a", delivery: "post", groupId: "room-private" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(hidden.webhooks.list()).toEqual([]);

    // A bot and room the viewer sees still work.
    expect((await hidden.call("POST", "/api/webhooks", { name: "Mine", prompt: "", botId: "bot-a", delivery: "post", groupId: "room-open" })).status).toBe(201);
    expect(hidden.webhooks.list().map((hook) => hook.name)).toEqual(["Mine"]);
  });

  it("refuses to make a webhook that runs a routine the viewer cannot see, answering as for a missing one", async () => {
    const routines: Routines = { "routine-mine": { botId: "bot-a" }, "routine-hidden-bot": { botId: "bot-hidden" }, "routine-private-room": { botId: "bot-a", groupId: "room-private" } };
    const hidden = await serve((botId) => botId !== "bot-hidden", undefined, (groupId) => groupId !== "room-private", routines);

    // The viewer's own bot is named, so only the routine gives it away; a missing routine reads the same.
    for (const routineId of ["routine-hidden-bot", "routine-private-room", "routine-missing"]) {
      expect(await hidden.call("POST", "/api/webhooks", { name: "Sneaky", prompt: "", botId: "bot-a", routineId })).toEqual({ status: 404, body: { error: "no such webhook" } });
    }
    expect(hidden.webhooks.list()).toEqual([]);
    expect(hidden.webhooks.forRoutine("routine-hidden-bot")).toBeNull();

    // A routine the viewer sees still gets its address.
    const made = await hidden.call("POST", "/api/webhooks", { name: "Mine", prompt: "", botId: "bot-a", routineId: "routine-mine" });
    expect(made.status).toBe(201);
    expect(made.body.webhook).toMatchObject({ routineId: "routine-mine", botId: "bot-a" });
  });

  it("never lets an edit point a webhook at a routine", async () => {
    const hidden = await serve((botId) => botId !== "bot-hidden", undefined, () => true, { "routine-hidden-bot": { botId: "bot-hidden" } });
    const mine = hidden.webhooks.create({ name: "Mine", prompt: "", botId: "bot-a" });
    await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { name: "Renamed", routineId: "routine-hidden-bot" });
    expect(hidden.webhooks.list().find((hook) => hook.id === mine.webhook.id)?.routineId).toBeUndefined();
    expect(hidden.webhooks.forRoutine("routine-hidden-bot")).toBeNull();
  });

  it("refuses to move a webhook to a bot or room the viewer cannot see, and leaves it where it was", async () => {
    const hidden = await serve((botId) => botId !== "bot-hidden", undefined, (groupId) => groupId !== "room-private");
    const mine = hidden.webhooks.create({ name: "Mine", prompt: "", botId: "bot-a", delivery: "post", groupId: "room-open" });

    expect(await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { botId: "bot-hidden" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { groupId: "room-private" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { botId: "bot-b", groupId: "room-private" })).toEqual({ status: 404, body: { error: "no such webhook" } });
    expect(hidden.webhooks.list().find((hook) => hook.id === mine.webhook.id)).toMatchObject({ botId: "bot-a", groupId: "room-open" });

    // A seen bot, a seen room, or leaving the room altogether are still allowed.
    expect((await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { botId: "bot-b" })).body.webhook).toMatchObject({ botId: "bot-b", groupId: "room-open" });
    expect((await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { groupId: null })).body.webhook.groupId).toBeUndefined();
    expect((await hidden.call("PATCH", `/api/webhooks/${mine.webhook.id}`, { name: "Renamed" })).body.webhook.name).toBe("Renamed");
  });

  it("shows a room webhook, and what it posted, only to someone who sees the room as well as the bot", async () => {
    const member = await serve(() => true, undefined, (groupId) => groupId !== "room-private");
    member.webhooks.create({ name: "Open room", prompt: "", botId: "bot-a", delivery: "post", groupId: "room-open" });
    const closed = member.webhooks.create({ name: "Closed room", prompt: "", botId: "bot-a", delivery: "post", groupId: "room-private" });
    await member.webhooks.receive(closed.webhook.endpointId, closed.secret, { payload: { text: "The salary review moved to Friday" } });
    const listed = (await member.call("GET", "/api/webhooks")).body;
    expect(listed.webhooks.map((hook: { name: string }) => hook.name)).toEqual(["Open room"]);
    expect(listed.attempts).toEqual([]);
    expect(await member.call("GET", `/api/webhooks/${closed.webhook.id}/address`)).toEqual({ status: 404, body: { error: "no such webhook" } });
  });
});
