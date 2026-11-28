// Main's side of deliberate Vault copy between the person's own places (vault-copy.mjs): lists destinations and runs a
// copy the Settings page asks for. Values never enter the page.
import { ownRemotePlaces } from "./connector-sync-main.mjs";
import { copyVaultItems } from "./vault-copy.mjs";

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const sentence = (value) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : null);
const ID = /^[\w-]{1,128}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

async function answer(response) {
  const text = await response.text().catch(() => "");
  try { return { ok: response.ok, status: response.status, body: text ? JSON.parse(text) : null }; }
  catch { return { ok: response.ok, status: response.status, body: null }; }
}

/**
 * @param {{
 *   ipcMain: { handle(channel: string, handler: (...args: any[]) => unknown): void },
 *   accept(event: unknown): boolean,
 *   localRequest(route: string, init?: RequestInit): Promise<Response>,
 *   handoff(what: object): Promise<any>,
 *   fetch: typeof fetch,
 *   environments(): any[],
 *   cloud(): { origin: string | null, asleep: boolean, sleeps?: boolean },
 *   ownHome: { owns(place: any): boolean },
 *   pageOrigin(event: unknown): string | null,
 *   localOrigin(): string,
 *   log?(line: string): void,
 * }} deps
 */
export function installVaultCopyMain({
  ipcMain, accept, localRequest, handoff, fetch: fetchImpl, environments, cloud, ownHome, pageOrigin, localOrigin, log = () => {},
}) {
  const guard = (handler) => (event, ...args) => {
    if (!accept(event)) throw new Error("Vault copy is only available in this app's window.");
    return handler(event, ...args);
  };
  const places = () => {
    const local = { key: "local", kind: "local", label: "This computer" };
    const remote = ownRemotePlaces({ fetch: fetchImpl, environments, cloud, ownHome }).map(({ call, ...place }) => ({ ...place, call }));
    return [local, ...remote];
  };

  const currentKey = (event) => {
    const origin = pageOrigin(event);
    if (!origin || origin === localOrigin()) return "local";
    const mine = cloud();
    if (mine.origin && origin === mine.origin) return `cloud:${mine.origin}`;
    const server = environments().find((entry) => entry?.origin === origin);
    return server?.origin ? `server:${server.origin}` : "local";
  };

  const placeOf = (key) => places().find((place) => place.key === key) ?? null;

  ipcMain.handle("vault-copy:places", guard(async (event) => {
    const here = currentKey(event);
    const source = placeOf(here);
    // Only the person's own places: a team Cloud has no Vault copy.
    if (!source) return { here, places: [] };
    return {
      here,
      places: places().filter((place) => place.key !== here).map(({ key, kind, label }) => ({ key, kind, label })),
    };
  }));

  ipcMain.handle("vault-copy:run", guard(async (event, raw) => {
    if (!record(raw) || typeof raw.dest !== "string") throw new Error("Choose a place to copy to.");
    const destPlace = placeOf(raw.dest);
    if (!destPlace) throw new Error("That place is not available right now.");
    const here = currentKey(event);
    const sourcePlace = placeOf(here);
    if (!sourcePlace) throw new Error("Vault items can only be copied from a place of your own.");
    if (sourcePlace.key === destPlace.key) throw new Error("Pick a different place to copy to.");

    const logins = Array.isArray(raw.logins) ? raw.logins.filter((id) => typeof id === "string" && ID.test(id)).slice(0, 200) : [];
    const secrets = Array.isArray(raw.secrets) ? raw.secrets.filter((id) => typeof id === "string" && UUID.test(id)).slice(0, 200) : [];
    const secretLabels = Array.isArray(raw.secretLabels)
      ? raw.secretLabels.filter((label) => typeof label === "string" && label.trim()).map((label) => label.trim()).slice(0, 200)
      : [];
    const onePassword = raw.onePassword === true;
    if (!logins.length && !secrets.length && !onePassword) throw new Error("Choose at least one Vault item to copy.");

    const source = sourcePlace.kind === "local"
      ? { key: sourcePlace.key, kind: "local", label: sourcePlace.label }
      : { key: sourcePlace.key, kind: "remote", label: sourcePlace.label, call: sourcePlace.call };
    const dest = destPlace.kind === "local"
      ? { key: destPlace.key, kind: "local", label: destPlace.label }
      : { key: destPlace.key, kind: "remote", label: destPlace.label, call: destPlace.call };

    try {
      return await copyVaultItems({
        source, dest,
        items: { logins, secrets, secretLabels, onePassword },
        localRequest, handoff, log,
      });
    } catch (error) {
      throw new Error(sentence(error?.message) ?? "The Vault items could not be copied.");
    }
  }));
}

/** Local loopback as a place `call`, for tests. */
export function localCall(localRequest) {
  return async (method, route, body) => answer(await localRequest(route, {
    method, signal: AbortSignal.timeout(30_000),
    ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  }));
}
