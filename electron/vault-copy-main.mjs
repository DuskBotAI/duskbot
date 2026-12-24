// Main's side of Settings > Vault's Copy to (vault-copy.mjs). Security: it answers only this computer's page and the
// page of one of the person's own places open as this window's server, and copies only between those places, each
// reached over this window's own sign-in there. Values never enter a page.
import { ownRemotePlaces } from "./connector-sync-main.mjs";
import { copyVaultItems, listBots } from "./vault-copy.mjs";

const record = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const ID = /^[\w-]{1,128}$/u;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const MAX_ITEMS = 200;
const LABEL_MAX = 80;

const ids = (value, pattern) => (Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string" && pattern.test(id)))].slice(0, MAX_ITEMS) : []);

/**
 * @param {{
 *   ipcMain: { handle(channel: string, handler: (...args: any[]) => unknown): void },
 *   isLocal(event: unknown): boolean,
 *   pageOrigin(event: unknown): string | null,
 *   localRequest(route: string, init?: RequestInit): Promise<Response>,
 *   handoff(what: object): Promise<any>,
 *   fetch: typeof fetch,
 *   environments(): any[],
 *   cloud(): { origin: string | null, asleep: boolean, sleeps?: boolean },
 *   ownHome: { owns(place: any): boolean },
 *   log?(line: string): void,
 * }} deps
 */
export function installVaultCopyMain({ ipcMain, isLocal, pageOrigin, localRequest, handoff, fetch: fetchImpl, environments, cloud, ownHome, log = () => {} }) {
  const places = () => [
    { key: "local", kind: "local", label: "This computer" },
    ...ownRemotePlaces({ fetch: fetchImpl, environments, cloud, ownHome }).map((place) => ({ ...place, kind: "remote", shown: place.kind })),
  ];
  /** The place whose page asks, or null for any page that is not one of the person's own. */
  const asking = (event, all) => {
    if (isLocal(event)) return all.find((place) => place.key === "local");
    const origin = pageOrigin(event);
    if (!origin) return null;
    return all.find((place) => place.kind === "remote" && place.key.slice(place.key.indexOf(":") + 1) === origin) ?? null;
  };

  ipcMain.handle("vault-copy:places", (event) => {
    const all = places();
    const here = asking(event, all);
    if (!here) return { here: null, places: [] };
    return { here: here.key, places: all.filter((place) => place.key !== here.key).map((place) => ({ key: place.key, kind: place.shown ?? place.kind, label: place.label })) };
  });

  ipcMain.handle("vault-copy:bots", async (event, key) => {
    const all = places();
    const here = asking(event, all);
    const dest = all.find((place) => place.key === key);
    if (!here || !dest || dest.key === here.key) return [];
    return listBots(dest, localRequest);
  });

  ipcMain.handle("vault-copy:run", async (event, raw) => {
    const all = places();
    const source = asking(event, all);
    if (!source) throw new Error("Vault items can only be copied from a place of your own.");
    if (!record(raw) || typeof raw.dest !== "string") throw new Error("Choose a place to copy to.");
    const dest = all.find((place) => place.key === raw.dest);
    if (!dest) throw new Error("That place isn't available right now. Open it in this app, then try again.");
    if (dest.key === source.key) throw new Error("Pick a different place to copy to.");
    const secretLabels = Array.isArray(raw.secretLabels)
      ? [...new Set(raw.secretLabels.filter((label) => typeof label === "string" && label.trim() && label.length <= LABEL_MAX).map((label) => label.trim()))].slice(0, MAX_ITEMS)
      : [];
    const items = { logins: ids(raw.logins, ID), secrets: ids(raw.secrets, UUID), secretLabels, onePassword: raw.onePassword === true,
      bots: raw.bots === "all" ? "all" : ids(raw.bots, ID) };
    return copyVaultItems({ source, dest, items, localRequest, handoff, log });
  });
}
