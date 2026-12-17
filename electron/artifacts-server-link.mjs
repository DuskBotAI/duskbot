// Links each of the person's own servers (a VPS, a server they set up) to this app's dusk account for artifacts: the
// server keeps the account service's grant and mints its own tokens with it, so its bots save artifacts with this app
// closed (server/artifacts/server-link.ts). Only servers that say they are the person's alone, over this window's own
// owner sign-in there; never a team's Cloud. Security: the grant goes from the account service to that server only.

const EVERY_MS = 5 * 60_000, FIRST_MS = 15_000;
/** how often one server is linked again while its link does not hold, so a refusing server costs one grant an hour */
const RELINK_GAP_MS = 60 * 60_000;

/**
 * @param {{
 *   places(): Array<{ key: string, kind: string, label: string, call(method: string, route: string, body?: unknown): Promise<{ ok: boolean, status: number, body: any }> }>,
 *   account(): { state(): any, artifactsServerGrant(server: string, name: string): Promise<{ origin: string, grant: string, account: string } | null> } | null,
 *   enabled?: boolean,
 *   now?(): number,
 *   log?(line: string): void,
 *   timers?: boolean,
 * }} deps
 */
export function createArtifactsServerLink({ places, account, enabled = process.env.DUSK_ARTIFACTS !== "0", now = Date.now, log = () => {}, timers = true }) {
  const tried = new Map();
  let running = null, lastAccount = null;

  async function linkOne(place, accountId, force) {
    const status = await place.call("GET", "/api/artifacts/link");
    // an older server, a desktop's own or a Cloud home: nothing to link there
    if (!status.ok || typeof status.body?.server !== "string") return false;
    if (status.body.linked && status.body.account === accountId) return false;
    const key = `${place.key}\n${status.body.server}`;
    if (!force && now() - (tried.get(key) ?? -Infinity) < RELINK_GAP_MS) return false;
    tried.set(key, now());
    const grant = await account()?.artifactsServerGrant(status.body.server, place.label);
    if (!grant) return false;
    const put = await place.call("PUT", "/api/artifacts/link", grant);
    if (!put.ok) { log(`artifacts link: ${place.label} refused the link (${put.status})`); return false; }
    log(`artifacts link: ${place.label} linked${put.body?.working === false ? ", but its first token did not come" : ""}`);
    return put.body?.working !== false;
  }

  async function pass(force = false) {
    if (!enabled) return { linked: 0 };
    if (running) { await running.catch(() => {}); if (!force) return { linked: 0 }; }
    running = (async () => {
      const state = account()?.state();
      const accountId = state?.status === "connected" && typeof state.account?.id === "string" ? state.account.id : null;
      if (!accountId) return { linked: 0 };
      let linked = 0;
      for (const place of places().filter((entry) => entry.kind === "server")) {
        try { if (await linkOne(place, accountId, force)) linked += 1; }
        catch (error) { log(`artifacts link: ${place.label} could not be linked (${error?.message ?? error})`); }
      }
      return { linked };
    })();
    try { return await running; } finally { running = null; }
  }

  let interval = null, first = null;
  if (timers && enabled) {
    interval = setInterval(() => void pass(), EVERY_MS);
    interval.unref?.();
    first = setTimeout(() => void pass(), FIRST_MS);
    first.unref?.();
  }
  return {
    pass,
    /** The person asked (Link now in the server's page): link every own server that needs it now. */
    now: () => pass(true),
    /** The sign-in changed: a server linked to another account follows this one. */
    accountChanged: (accountId) => { if (accountId === lastAccount) return; lastAccount = accountId; tried.clear(); if (accountId) void pass(); },
    close: () => { if (interval) clearInterval(interval); if (first) clearTimeout(first); },
  };
}
