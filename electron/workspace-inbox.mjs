import { BACKGROUND_HEADERS } from "./cloud-power.mjs";
import environments from "./environments.cjs";
import { serverRequests } from "./own-home-main.mjs";

const ID = /^[\w-]{1,128}$/;
const TIMEOUT_MS = 8_000;
const isId = value => typeof value === "string" && ID.test(value);

export function workspaceInboxPlaces(railRows, savedEnvironments) {
  return railRows.flatMap(row => {
    if (row.account || row.ended || row.pairs || !row.opens) return [];
    const entry = environments.savedPlace(savedEnvironments, row.id);
    return entry?.kind === "remote" && entry.origin ? [{ id: row.id, name: row.name, origin: entry.origin }] : [];
  });
}

/** Inbox responses use the chosen workspace's own signed-in session. Only fixed routes are allowed across the bridge. */
export function installWorkspaceInbox({ ipcMain, guard, places, fetch, open }) {
  const find = (id) => places().find(place => place.id === id);
  const request = (place, method, route, init) => serverRequests(place, fetch).request(method, route, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    ...init,
  });

  const read = async (place) => {
    const response = await request(place, "GET", "/api/inbox", { headers: BACKGROUND_HEADERS });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    const view = await response.json();
    if (!Array.isArray(view?.rows)) return null;
    return {
      threadId: isId(view.threadId) ? view.threadId : null,
      rows: view.rows.filter(row => row?.kind === "ask" && row.tab === "needs-you" && isId(row.id)
        && typeof row.from?.name === "string" && typeof row.text === "string" && Number.isFinite(row.at)),
    };
  };

  ipcMain.handle("workspace-inbox:list", guard("workspace-inbox:list", async () => Promise.all(places().map(async place => {
    const view = await read(place).catch(() => null);
    return { id: place.id, name: place.name, available: view !== null, rows: view?.rows ?? [] };
  }))));

  const target = async (placeId, rowId) => {
    const place = find(placeId);
    if (!place || !isId(rowId)) return null;
    const view = await read(place);
    const row = view?.rows.find(candidate => candidate.id === rowId);
    return row ? { place, row, threadId: view.threadId ?? row.origin?.threadId } : null;
  };

  ipcMain.handle("workspace-inbox:answer", guard("workspace-inbox:answer", async (_event, placeId, rowId, answer) => {
    const item = await target(placeId, rowId);
    const card = item?.row.card;
    if (!card || !isId(item.threadId) || !isId(card.requestId)) return false;
    if (!["allow", "deny", "answer"].includes(answer?.behavior)
      || (answer.message !== undefined && (typeof answer.message !== "string" || answer.message.length > 8_192))) return false;
    if (card.tool ? answer.behavior === "answer" : answer.behavior !== "answer") return false;
    if (card.skillRequest || card.routineRequest || card.profileRequest || card.modelRequest || card.teamSetupRequest
      || card.mcpRequest || card.quotaSwitch || card.purchase || card.outboundRequest?.purchase) return false;
    const response = await request(item.place, "POST", `/api/threads/${item.threadId}/respond`, {
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requestId: card.requestId, behavior: answer.behavior, message: answer.message }),
    });
    if (!response.ok) { await response.body?.cancel(); return false; }
    const result = await response.json().catch(() => null);
    return result !== null && result.outcome !== "unavailable" && result.settlementPending !== true;
  }));

  ipcMain.handle("workspace-inbox:open", guard("workspace-inbox:open", async (_event, placeId, rowId) => {
    const item = await target(placeId, rowId);
    const origin = item?.row.origin;
    if (!origin || !isId(origin.botId) || !isId(origin.threadId)) return false;
    const { row } = item;
    return open(item.place.origin, {
      botId: origin.botId, threadId: origin.threadId, messageId: origin.messageId,
      ...(row.signIn || row.secret || row.connector ? { inboxRowId: row.id } : {}),
    });
  }));
}
