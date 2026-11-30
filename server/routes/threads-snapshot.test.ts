import { rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { StatementSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DATA_DIR } from "../config.ts";
import type { ModelSelection } from "../contracts.ts";
import { VisibleSet } from "../bot-visibility.ts";
import { pageMessage, messagePages, pageSize } from "../host/message-pages.ts";
import { json, readBody } from "../harness/http.ts";
import * as mdb from "../message-db.ts";
import type { RequestAuth } from "../request-auth.ts";
import { flushDeferredSaves } from "../save-batch.ts";
import { Store, type BotRecord } from "../store.ts";
import { dispatchRoutes } from "./table.ts";
import { createThreadRoutes, type ThreadRouteDeps } from "./threads.ts";

const sonnet: ModelSelection = { instanceId: "claude", model: "claude-sonnet-5" };
const DEFAULT_PAGE = 200;
const servers: Server[] = [];

beforeEach(() => rmSync(DATA_DIR, { recursive: true, force: true }));
afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
});

async function serve(store: Store, viewer: { kind: "all" | "member"; email?: string }): Promise<string> {
  const pages = messagePages(store);
  const deps = {
    store, viewerFor: () => viewer, visibleTo: () => new VisibleSet(store.bots, store.groups, viewer),
    groupUsageReader: { refresh() {} }, defaultPage: DEFAULT_PAGE, pageSize, ...pages,
    publicBotQueuedMessages: () => ({}), publicGroupState: (group: object) => ({ ...group }), wireBot: (bot: BotRecord) => ({ ...bot }),
    botComputerControlSnapshot: () => ({ held: false, helpReason: null }),
    desktopMutationToken: () => undefined, companionMutationToken: () => undefined, cliOwnerToken: () => undefined,
  } as unknown as ThreadRouteDeps;
  const routes = [createThreadRoutes(deps)];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const auth = { kind: "loopback", scopes: ["admin"] } as RequestAuth;
    if (!(await dispatchRoutes(routes, { req, res, url, path: url.pathname, method: req.method ?? "GET", auth, json, readBody }))) json(res, 404, {});
  });
  servers.push(server);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** Counts every row read the database runs while `run` goes. */
async function countQueries<T>(run: () => Promise<T>): Promise<{ result: T; queries: number }> {
  let queries = 0;
  for (const method of ["all", "get"] as const) {
    const original = StatementSync.prototype[method] as (...args: unknown[]) => unknown;
    vi.spyOn(StatementSync.prototype, method).mockImplementation(function (this: StatementSync, ...args: unknown[]) { queries += 1; return original.apply(this, args); } as never);
  }
  try { return { result: await run(), queries }; } finally { vi.restoreAllMocks(); }
}

/** A conversation's sidebar fields as the snapshot built them before the batch read: a one-row page, then the preview. */
function oldPreview(store: Store, threadId: string, limit: number) {
  const page = messagePages(store).messagePage(threadId, Math.min(limit, 1));
  store.messagesTail(threadId, 1);
  const previewMessages = store.withMediaSizes(threadId, mdb.readThreadPreview(store.roomThreadOf(threadId), limit)).map(pageMessage);
  return { ...page, messages: previewMessages.length ? [previewMessages.at(-1)!] : [], previewMessages };
}

function chat(store: Store, threadId: string, lines: number) {
  for (let index = 0; index < lines; index += 1) store.appendMessage(threadId, { role: index % 2 ? "bot" : "user", kind: "text", text: `line ${index}` });
}

describe("GET /api/bots with a selected conversation", () => {
  it("answers every other conversation exactly as one-row page plus preview did, in fewer queries", async () => {
    const seed = new Store(() => sonnet);
    const bots = ["Selected", "Long", "Empty", "One", "Loaded", "Hidden", "Member"].map((name) => seed.createBot({ name }, { seedMessages: false }));
    const [selected, long, empty, one, loaded, hidden, member] = bots as [BotRecord, BotRecord, BotRecord, BotRecord, BotRecord, BotRecord, BotRecord];
    chat(seed, selected.threadId, 6);
    chat(seed, long.threadId, 40);
    chat(seed, one.threadId, 1);
    chat(seed, loaded.threadId, 5);
    chat(seed, hidden.threadId, 4);
    chat(seed, member.threadId, 4);
    const room = seed.createGroup("Room", [long.id, member.id]);
    chat(seed, room.threadId, 8);
    flushDeferredSaves();

    // A restart: appended conversations stay loaded in the store that wrote them, and the snapshot is meant for ones that are not.
    const restart = () => {
      const store = new Store(() => sonnet);
      store.bot(hidden.id)!.visibility = "admins";
      store.messagesFor(loaded.threadId);
      return store;
    };
    const store = restart();
    const viewer = { kind: "member", email: "pat@example.com" } as const;
    expect(new VisibleSet(store.bots, store.groups, viewer).bot(hidden.id)).toBe(false);
    const base = await serve(store, viewer);

    const actual = await countQueries(async () => (await fetch(`${base}/api/bots?messages=${DEFAULT_PAGE}&selected=${selected.id}`)).text());

    const before = restart();
    const reference = await countQueries(async () => {
      messagePages(before).messagePage(selected.threadId, DEFAULT_PAGE);
      const others = [long, empty, one, loaded, member].map((bot) => [bot.id, oldPreview(before, bot.threadId, DEFAULT_PAGE)] as const);
      return { others: new Map(others), room: oldPreview(before, room.threadId, DEFAULT_PAGE) };
    });
    const body = JSON.parse(actual.result) as { bots: Array<Record<string, unknown> & { id: string }>; groups: Array<Record<string, unknown>>; loadedThreads: string[] };
    expect(body.bots.map((bot) => bot.id)).not.toContain(hidden.id);
    expect(body.loadedThreads).toEqual([selected.threadId]);
    for (const [id, expected] of reference.result.others) {
      const shown = body.bots.find((bot) => bot.id === id)!;
      expect(JSON.parse(JSON.stringify({ messages: shown.messages, hasMore: shown.hasMore, activeLeafId: shown.activeLeafId, previewMessages: shown.previewMessages })))
        .toEqual(JSON.parse(JSON.stringify(expected)));
      expect(Object.keys(shown).filter((key) => ["messages", "hasMore", "activeLeafId", "previewMessages"].includes(key)))
        .toEqual(["messages", "hasMore", "activeLeafId", "previewMessages"]);
    }
    expect(body.bots.find((bot) => bot.id === empty.id)).toMatchObject({ messages: [], hasMore: false, activeLeafId: null, previewMessages: [] });
    expect(body.bots.find((bot) => bot.id === one.id)).toMatchObject({ hasMore: false });
    expect(body.bots.find((bot) => bot.id === long.id)).toMatchObject({ hasMore: true });
    expect(body.groups[0]).toMatchObject(JSON.parse(JSON.stringify(reference.result.room)));
    expect(body.bots.find((bot) => bot.id === selected.id)!.messages).toHaveLength(6);

    expect(actual.queries).toBeLessThan(reference.queries);
  });
});
