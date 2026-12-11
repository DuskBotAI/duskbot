import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";

import { BotDocuments } from "../bot-documents.ts";
import type { ModelSelection } from "../contracts.ts";
import { json, readBody } from "../harness/http.ts";
import type { ReferenceSources } from "../references.ts";
import { replyTargetIn } from "../replies.ts";
import type { RequestAuth } from "../request-auth.ts";
import { Store } from "../store.ts";
import { createBotMessageRoutes, type BotMessageRouteDeps } from "./bot-messages.ts";
import { dispatchRoutes } from "./table.ts";

const sonnet: ModelSelection = { instanceId: "claude", model: "claude-sonnet-5" };
const base = realpathSync(mkdtempSync(join(tmpdir(), "dusk-refs-route-")));
const servers: Server[] = [];
let sends = 0;
const sendId = () => `send-${String(++sends).padStart(16, "0")}`;
afterEach(async () => { await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done)))); });
afterAll(() => rmSync(base, { recursive: true, force: true }));

type AcceptInput = Parameters<BotMessageRouteDeps["acceptDirectSend"]>[0];

async function fixture() {
  const store = new Store(() => sonnet);
  const bot = store.createBot({ name: "Scout" });
  const other = store.createBot({ name: "Quill" });
  const documents = new BotDocuments(join(base, `docs-${++sends}`));
  const own = documents.create(bot.id, { title: "Q3 launch plan", kind: "markdown", content: "Budget: 42,000 for ads." }, "bot");
  const theirs = documents.create(other.id, { title: "Payroll", kind: "markdown", content: "salaries" }, "bot");
  if (!own.ok || !theirs.ok) throw new Error("documents not made");
  const root = join(base, `workspace-${sends}`);
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, "quote.txt"), "Unit price: 3.85");
  writeFileSync(join(base, `outside-${sends}.txt`), "outside");
  store.appendMessage(other.threadId, { role: "user", kind: "text", text: "Okafor ships in 5 weeks" });
  const accepted: AcceptInput[] = [];
  const deps = {
    store,
    routines: () => null,
    desktopManaged: true,
    cloudHome: false,
    DirectSendRefused: class extends Error { status = 409; body = {}; },
    acceptDirectSend: async (input: AcceptInput) => {
      accepted.push(input);
      const message = store.appendMessage(input.threadId, { role: "user", kind: "text", text: input.text, ...(input.app?.refs ? { refs: input.app.refs } : {}) });
      return { ok: true as const, threadId: input.threadId, message };
    },
    directSendRefusal: () => null,
    usageTriggerFor: () => ({ kind: "user" }),
    messageSender: () => undefined,
    cloudGuestSendRefusal: () => null,
    cloudThreadRefusal: () => null,
    resolveReplyTarget: (thread: string, value: unknown) => replyTargetIn(store.messagesFor(thread), value),
    phoneSecretSubmissions: { hasThread: () => false },
    fromPhone: () => false,
    notePhoneSend: () => {},
    referenceSources: (_auth: RequestAuth, threadId: string, owners: readonly string[]): ReferenceSources => ({
      threadId, documentOwners: owners,
      readsThread: () => true,
      threadTitle: (id) => (store.botByThread(id) ? "Supplier call" : null),
      threadMessages: (id) => store.activePath(id),
      threadBotName: (id) => store.botByThread(id)?.name ?? null,
      document: (botId, id) => documents.get(botId, id),
      fileRoots: [root],
    }),
  } as unknown as BotMessageRouteDeps;
  const routes = [createBotMessageRoutes(deps)];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    try {
      const auth = { kind: "loopback", scopes: ["admin"] } as RequestAuth;
      if (!await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody })) json(res, 404, {});
    } catch (error) {
      json(res, (error as { status?: number }).status ?? 500, { error: error instanceof Error ? error.message : String(error) });
    }
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/bots/${bot.id}/messages`;
  const post = async (body: Record<string, unknown>) => {
    const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ threadId: bot.threadId, sendId: sendId(), ...body }) });
    return { status: response.status, body: await response.json() as Record<string, unknown> };
  };
  return { bot, other, own: own.document, theirs: theirs.document, root, outside: join(base, `outside-${sends}.txt`), accepted, post };
}

describe("POST /api/bots/:id/messages with refs", () => {
  it("hands the bot the document, chat and file it points at, and keeps them on the sent line", async () => {
    const { other, own, root, accepted, post } = await fixture();
    const answer = await post({ text: "compare @Q3 launch plan, @Supplier call and @quote.txt", refs: [
      { kind: "document", id: own.id }, { kind: "thread", threadId: other.threadId }, { kind: "file", path: join(root, "quote.txt") },
    ] });
    expect(answer.status, JSON.stringify(answer.body)).toBe(202);
    const context = accepted[0]!.app!.context!;
    expect(context).toContain("[Records from the document \"Q3 launch plan\"");
    expect(context).toContain("Budget: 42,000 for ads.");
    expect(context).toContain("person: Okafor ships in 5 weeks");
    expect(context).toContain("Unit price: 3.85");
    expect((answer.body.message as { refs?: unknown }).refs).toEqual([
      { kind: "document", id: own.id, botId: accepted[0]!.botId, label: "Q3 launch plan" },
      { kind: "thread", threadId: other.threadId, label: "Supplier call" },
      { kind: "file", path: join(root, "quote.txt"), label: "quote.txt" },
    ]);
  });

  it("refuses another bot's document and a file outside the bot's folders, and sends nothing", async () => {
    const { other, theirs, outside, accepted, post } = await fixture();
    expect((await post({ text: "x", refs: [{ kind: "document", id: theirs.id }] })).status).toBe(404);
    expect((await post({ text: "x", refs: [{ kind: "document", id: theirs.id, botId: other.id }] })).status).toBe(404);
    expect((await post({ text: "x", refs: [{ kind: "file", path: outside }] })).status).toBe(403);
    expect((await post({ text: "x", refs: [{ kind: "file", path: "/etc/hosts" }] })).status).toBe(403);
    expect((await post({ text: "x", refs: [{ kind: "file", path: "x", extra: 1 }] })).status).toBe(400);
    expect((await post({ text: "x", mode: "goal", refs: [{ kind: "file", path: "x" }] })).status).toBe(400);
    expect(accepted).toEqual([]);
  });
});
