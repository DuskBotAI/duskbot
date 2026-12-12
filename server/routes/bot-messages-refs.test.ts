import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";

import { BotDocuments } from "../bot-documents.ts";
import type { ModelSelection } from "../contracts.ts";
import { json, readBody } from "../harness/http.ts";
import { createReferences, FILE_REFUSED } from "../references.ts";
import { replyTargetIn } from "../replies.ts";
import type { RequestAuth } from "../request-auth.ts";
import { Store, type Message } from "../store.ts";
import { createBotMessageRoutes, type BotMessageRouteDeps } from "./bot-messages.ts";
import { dispatchRoutes } from "./table.ts";
import { createThreadRoutes, type ThreadRouteDeps } from "./threads.ts";

const sonnet: ModelSelection = { instanceId: "claude", model: "claude-sonnet-5" };
// the native realpath, as the server uses: the JS one keeps Windows 8.3 short names (C:\Users\RUNNER~1)
const base = realpathSync.native(mkdtempSync(join(tmpdir(), "dusk-refs-route-")));
const servers: Server[] = [];
let sends = 0;
const sendId = () => `send-${String(++sends).padStart(16, "0")}`;
afterEach(async () => { await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done)))); });
afterAll(() => rmSync(base, { recursive: true, force: true }));

type AcceptInput = Parameters<BotMessageRouteDeps["acceptDirectSend"]>[0];
type Who = "owner" | "member" | "guest";
const AUTH: Record<Who, RequestAuth> = {
  owner: { kind: "loopback", trust: "owner", scopes: ["admin"] } as unknown as RequestAuth,
  member: { kind: "session", scopes: [], session: { email: "m@example.test" } } as unknown as RequestAuth,
  guest: { kind: "session", scopes: ["guest"], session: { email: "g@example.test" } } as unknown as RequestAuth,
};

async function fixture() {
  const store = new Store(() => sonnet);
  const bot = store.createBot({ name: "Scout" });
  const other = store.createBot({ name: "Quill" });
  const documentsDir = join(base, `docs-${++sends}`);
  const documents = new BotDocuments(documentsDir);
  const own = documents.create(bot.id, { title: "Q3 launch plan", kind: "markdown", content: "Budget: 42,000 for ads." }, "bot");
  const theirs = documents.create(other.id, { title: "Payroll", kind: "markdown", content: "salaries" }, "bot");
  if (!own.ok || !theirs.ok) throw new Error("documents not made");
  const root = join(base, `workspace-${sends}`);
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, "quote.txt"), "Unit price: 3.85");
  writeFileSync(join(root, ".env"), "TOKEN=1");
  const outside = join(base, `outside-${sends}.txt`);
  writeFileSync(outside, "outside");
  store.appendMessage(other.threadId, { role: "user", kind: "text", text: "Okafor ships in 5 weeks" });
  const references = createReferences({
    store, documentsDir, messageFileRoots: () => [root], attachmentsDir: join(base, "attachments"), guestChat: () => false,
    readsThread: () => true, filesAllowed: (auth) => auth === AUTH.owner,
  });
  const accepted: AcceptInput[] = [];
  const turns: Array<{ text: string; refs?: Message["refs"] }> = [];
  const deps = {
    store,
    routines: () => null,
    desktopManaged: true,
    cloudHome: false,
    DirectSendRefused: class extends Error { status = 409; body = {}; },
    acceptDirectSend: async (input: AcceptInput) => {
      accepted.push(input);
      const message = store.appendMessage(input.threadId, { role: "user", kind: "text", text: input.text, ...(input.refs ? { refs: input.refs } : {}) });
      return { ok: true as const, threadId: input.threadId, message };
    },
    startTurn: async (_botId: string, text: string, opts?: { refs?: Message["refs"] }) => {
      turns.push({ text, ...(opts?.refs ? { refs: opts.refs } : {}) });
      return store.appendMessage(bot.threadId, { role: "user", kind: "text", text });
    },
    directSendRefusal: () => null,
    usageTriggerFor: () => ({ kind: "user" }),
    messageSender: () => undefined,
    cloudGuestSendRefusal: () => null,
    cloudThreadRefusal: () => null,
    resolveReplyTarget: (thread: string, value: unknown) => replyTargetIn(store.messagesFor(thread), value),
    requestedTaskBot: (botId: string) => store.bot(botId)!,
    threadBusy: () => false,
    turnSelection: () => sonnet,
    registry: { get: () => ({ instanceId: "claude", driverKind: "claude" }) },
    policyModelRefusal: () => undefined,
    phoneSecretSubmissions: { hasThread: () => false },
    fromPhone: () => false,
    notePhoneSend: () => {},
    referenceSources: references.forSend,
  } as unknown as BotMessageRouteDeps;
  const threadDeps = {
    store, viewerFor: () => ({}), visibleTo: () => ({ bot: () => true, group: () => true, thread: () => true }),
    desktopMutationToken: () => undefined, companionMutationToken: () => undefined, cliOwnerToken: () => undefined,
    referenceFileRoots: references.listRoots,
  } as unknown as ThreadRouteDeps;
  const routes = [createBotMessageRoutes(deps), createThreadRoutes(threadDeps)];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    try {
      const auth = AUTH[(req.headers["x-who"] as Who | undefined) ?? "owner"];
      if (!await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody })) json(res, 404, {});
    } catch (error) {
      json(res, (error as { status?: number }).status ?? 500, { error: error instanceof Error ? error.message : String(error) });
    }
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (path: string, init: { body?: Record<string, unknown>; who?: Who } = {}) => {
    const response = await fetch(`${origin}${path}`, {
      method: init.body ? "POST" : "GET", headers: { "content-type": "application/json", "x-who": init.who ?? "owner" },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    });
    return { status: response.status, body: await response.json() as Record<string, unknown> };
  };
  const post = (body: Record<string, unknown>, who?: Who) => call(`/api/bots/${bot.id}/messages`, { body: { threadId: bot.threadId, sendId: sendId(), ...body }, who });
  return { store, bot, other, own: own.document, theirs: theirs.document, root, outside, accepted, turns, call, post };
}

describe("POST /api/bots/:id/messages with refs", () => {
  it("passes the checked refs to the send beside the message, not as an app's context", async () => {
    const { bot, other, own, root, accepted, post } = await fixture();
    const answer = await post({ text: "compare @Q3 launch plan, @Supplier call and @quote.txt", refs: [
      { kind: "document", id: own.id }, { kind: "thread", threadId: other.threadId }, { kind: "file", path: join(root, "quote.txt") },
    ] });
    expect(answer.status, JSON.stringify(answer.body)).toBe(202);
    // refs alone never make the line an app's: person-first queueing and a typed stop read `app`
    expect(accepted[0]!.app).toBeUndefined();
    expect(accepted[0]!.refs).toEqual([
      { kind: "document", id: own.id, botId: bot.id, label: "Q3 launch plan" },
      { kind: "thread", threadId: other.threadId, label: "New thread" },
      { kind: "file", path: join(root, "quote.txt"), label: "quote.txt" },
    ]);
    expect((answer.body.message as Message).refs).toEqual(accepted[0]!.refs);
  });

  it("refuses another bot's document and any file outside the bot's folders, one answer for missing and outside", async () => {
    const { other, theirs, outside, root, accepted, post } = await fixture();
    expect((await post({ text: "x", refs: [{ kind: "document", id: theirs.id }] })).status).toBe(404);
    expect((await post({ text: "x", refs: [{ kind: "document", id: theirs.id, botId: other.id }] })).status).toBe(404);
    const missing = await post({ text: "x", refs: [{ kind: "file", path: join(root, "nope.txt") }] });
    for (const path of [outside, "/etc/hosts", ".env", join(root, ".env")]) {
      expect(await post({ text: "x", refs: [{ kind: "file", path }] }), path).toEqual(missing);
    }
    expect(missing).toEqual({ status: 403, body: { error: FILE_REFUSED } });
    expect((await post({ text: "x", refs: [{ kind: "file", path: "x", extra: 1 }] })).status).toBe(400);
    expect((await post({ text: "x", mode: "goal", refs: [{ kind: "file", path: "x" }] })).status).toBe(400);
    expect(accepted).toEqual([]);
  });

  it("checks the thread belongs to the bot before it looks at any path", async () => {
    const { bot, other, root, call } = await fixture();
    const answer = await call(`/api/bots/${bot.id}/messages`, { body: { threadId: other.threadId, sendId: sendId(), text: "x", refs: [{ kind: "file", path: join(root, "quote.txt") }] } });
    expect(answer.status).toBe(409);
  });

  it("refuses a member's or a guest's file ref but takes their document ref", async () => {
    const { own, root, accepted, post } = await fixture();
    for (const who of ["member", "guest"] as const) {
      expect(await post({ text: "x", refs: [{ kind: "file", path: join(root, "quote.txt") }] }, who)).toEqual({ status: 403, body: { error: FILE_REFUSED } });
    }
    expect((await post({ text: "@Q3 launch plan", refs: [{ kind: "document", id: own.id }] }, "member")).status).toBe(202);
    expect(accepted).toHaveLength(1);
  });

  it("keeps the refs a send again still tags, checked again for whoever sends it", async () => {
    const { bot, own, root, turns, post, call } = await fixture();
    const sent = await post({ text: "@Q3 launch plan and @quote.txt", refs: [{ kind: "document", id: own.id }, { kind: "file", path: join(root, "quote.txt") }] });
    const id = (sent.body.message as Message).id;
    expect((await call(`/api/bots/${bot.id}/messages/${id}/edit`, { body: { threadId: bot.threadId, text: "@Q3 launch plan and @quote.txt" } })).status).toBe(202);
    expect(turns[0]!.refs?.map((ref) => ref.label)).toEqual(["Q3 launch plan", "quote.txt"]);
    expect((await call(`/api/bots/${bot.id}/messages/${id}/edit`, { body: { threadId: bot.threadId, text: "just @Q3 launch plan" } })).status).toBe(202);
    expect(turns[1]!.refs?.map((ref) => ref.label)).toEqual(["Q3 launch plan"]);
    const asMember = await call(`/api/bots/${bot.id}/messages/${id}/edit`, { body: { threadId: bot.threadId, text: "@Q3 launch plan and @quote.txt" }, who: "member" });
    expect(asMember.status).toBe(403);
    expect(asMember.body.error).toContain("Send it again without that @.");
  });
});

describe("GET /api/threads/:id/reference-files", () => {
  it("lists the bot's files for the owner and refuses a member or a guest", async () => {
    const { bot, root, call } = await fixture();
    expect(await call(`/api/threads/${bot.threadId}/reference-files?q=quote`)).toEqual({ status: 200, body: { files: [{ path: join(root, "quote.txt"), name: "quote.txt", folder: basename(root) }] } });
    expect((await call(`/api/threads/${bot.threadId}/reference-files?q=env`)).body).toEqual({ files: [] });
    expect((await call(`/api/threads/${bot.threadId}/reference-files`, { who: "member" })).status).toBe(403);
    expect((await call(`/api/threads/${bot.threadId}/reference-files`, { who: "guest" })).status).toBe(403);
    expect((await call("/api/threads/no-such-thread/reference-files")).status).toBe(404);
  });
});
