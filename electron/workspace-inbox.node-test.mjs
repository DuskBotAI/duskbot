import assert from "node:assert/strict";
import test from "node:test";
import { installWorkspaceInbox } from "./workspace-inbox.mjs";

test("the combined inbox answers and opens a card only in the workspace that owns that selection", async () => {
  const handlers = new Map();
  const requests = [];
  const opens = [];
  const places = ["work", "personal", "signed-out"].map(id => ({ id, name: id, origin: `https://${id}.test` }));
  const ask = {
    id: "ask-1", kind: "ask", tab: "needs-you", at: 1, from: { name: "Bot" }, text: "Pick one",
    card: { requestId: "req-1" }, origin: { botId: "bot-1", threadId: "chat-1", messageId: "msg-1" },
  };
  installWorkspaceInbox({
    ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) },
    guard: (_channel, handler) => (event, ...args) => event.local ? handler(event, ...args) : false,
    places: () => places,
    fetch: async (url, init) => {
      requests.push({ url, init });
      const { hostname, pathname } = new URL(url);
      if (hostname === "signed-out.test") return new Response(null, { status: 401 });
      if (pathname === "/api/inbox") {
        return Response.json({ threadId: hostname === "work.test" ? "inbox-copy" : null, rows: [
          ask,
          { ...ask, id: "private-news", tab: "info" },
          { ...ask, id: "review", card: { ...ask.card, tool: "apply", skillRequest: {} } },
          { ...ask, id: "sign-in", card: undefined, signIn: { site: "Example" } },
        ] });
      }
      return Response.json({ ok: true });
    },
    open: (origin, target) => { opens.push({ origin, target }); return true; },
  });
  const call = (action, ...args) => handlers.get(`workspace-inbox:${action}`)({ local: true }, ...args);
  assert.equal(await handlers.get("workspace-inbox:list")({ local: false }), false);
  const list = await call("list");
  assert.deepEqual(list.map(place => [place.id, place.available, place.rows.map(row => row.id)]),
    [["work", true, ["ask-1", "review", "sign-in"]], ["personal", true, ["ask-1", "review", "sign-in"]], ["signed-out", false, []]]);
  assert.equal(await call("answer", "work", "ask-1", { behavior: "answer", message: "A" }), true);
  assert.equal(await call("answer", "personal", "ask-1", { behavior: "answer", message: "B" }), true);
  assert.equal(await call("answer", "work", "review", { behavior: "allow" }), false);
  assert.equal(await call("answer", "https://elsewhere.test", "ask-1", { behavior: "answer", message: "X" }), false);
  assert.deepEqual(requests.filter(one => one.init.method === "POST").map(one => [one.url, JSON.parse(one.init.body), one.init.credentials]), [
    ["https://work.test/api/threads/inbox-copy/respond", { requestId: "req-1", behavior: "answer", message: "A" }, "include"],
    ["https://personal.test/api/threads/chat-1/respond", { requestId: "req-1", behavior: "answer", message: "B" }, "include"],
  ]);
  assert.equal(await call("open", "personal", "ask-1"), true);
  assert.equal(await call("open", "work", "sign-in"), true);
  assert.deepEqual(opens, [
    { origin: "https://personal.test", target: { botId: "bot-1", threadId: "chat-1", messageId: "msg-1" } },
    { origin: "https://work.test", target: { botId: "bot-1", threadId: "chat-1", messageId: "msg-1", inboxRowId: "sign-in" } },
  ]);
});
