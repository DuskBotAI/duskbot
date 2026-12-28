// Whether our own analytics ever saw a person or a real app behind an account: event names and counts only. The rules ask in the
// middle of a request, so what is known is kept and a read is waited for only a moment.
import type { ClientFacts } from "./trial-risk.ts";
import { NO_FACTS } from "./trial-risk.ts";

/** names only a person's browser or a real app sends; sign-ups, sign-ins and pairings are written by the service and prove nothing */
export const PERSON_EVENTS: ReadonlySet<string> = new Set(["page_view", "page_action", "page_leave", "app_open", "app_screen", "app_action", "app_feature", "identify", "onboarding_step", "plan_chosen"]);
export const APP_EVENTS: ReadonlySet<string> = new Set(["app_open", "app_screen", "app_action"]);
/** a read this old is made again; its "nobody" still stands for ABSENT_MS, since an event in between is seen as it comes in */
const FRESH_MS = 30_000, ABSENT_MS = 5 * 60_000, WAIT_MS = 800, KEPT = 20_000, SCAN = 400;
/** written by the service when an app signs in or is used: such an account has an app behind it */
export const PAIRED_EVENTS: ReadonlySet<string> = new Set(["app_paired", "app_active"]);
/** analytics is taken to work only while signed-in events of this many other accounts came in this lately. anything less, a quiet
 *  night or a restart included, and nobody's silence means anything */
export const ALIVE_ACCOUNTS = 3, ALIVE_MS = 10 * 60_000;

export interface ClientActivityOptions {
  events(query: { accountId: string; limit: number }): Promise<Array<{ name: string }>>;
  /** turned analytics off: never asked about */
  optedOut(accountId: string): boolean;
  /** a bot of theirs ever took a turn, by the counts their installs report */
  bots(accountId: string): boolean;
  now(): number;
}
export function createClientActivity(options: ClientActivityOptions) {
  const { now } = options, kept = new Map<string, { seen: boolean | null; app: boolean | null; paired: boolean; until: number }>(), running = new Map<string, Promise<void>>();
  /** when each account was last seen, newest last, as events come in; and the ones whose browser asked not to be tracked */
  const lately = new Map<string, number>(), quiet = new Set<string>();
  function working(accountId: string) {
    const since = now() - ALIVE_MS;
    for (const [id, at] of lately) { if (at > since) break; lately.delete(id); }
    return lately.size - (lately.has(accountId) ? 1 : 0) >= ALIVE_ACCOUNTS;
  }
  function keep(accountId: string, seen: boolean | null, app: boolean | null, paired: boolean, at = now()) {
    kept.delete(accountId); kept.set(accountId, { seen, app, paired, until: at + FRESH_MS });
    for (const key of kept.keys()) { if (kept.size <= KEPT) break; kept.delete(key); }
  }
  async function read(accountId: string) {
    const at = now(), rows = await options.events({ accountId, limit: SCAN });
    const before = kept.get(accountId), silent = rows.length < SCAN ? false : null;
    const app = before?.app || rows.some(row => APP_EVENTS.has(row.name)) || silent;
    keep(accountId, before?.seen || rows.some(row => PERSON_EVENTS.has(row.name)) || silent, app, before?.paired === true || rows.some(row => PAIRED_EVENTS.has(row.name)), at);
  }
  return {
    peek(accountId: string): ClientFacts {
      const bots = options.bots(accountId), row = options.optedOut(accountId) || quiet.has(accountId) ? undefined : kept.get(accountId);
      if (!row) return { ...NO_FACTS, bots };
      // activity once seen stays seen
      const current = row.until + ABSENT_MS - FRESH_MS > now() && working(accountId);
      return { seen: row.seen || (current ? row.seen : null), app: row.app || (current ? row.app : null), bots, ...(row.paired ? { paired: true } : {}) };
    },
    /** waits a moment for a fresh read; one that fails or takes longer leaves the answer unknown */
    ready(accountId: string): Promise<void> | undefined {
      const row = kept.get(accountId);
      if (options.optedOut(accountId) || row && (row.until > now() || row.seen && row.app)) return undefined;
      let run = running.get(accountId);
      if (!run) {
        run = read(accountId).catch(error => { console.warn(`billing: whether an account was ever seen could not be read, so it counts for nothing (${(error as Error).message})`); }).finally(() => { running.delete(accountId); });
        running.set(accountId, run);
      }
      let timer: ReturnType<typeof setTimeout>;
      return Promise.race([run, new Promise<void>(resolve => { timer = setTimeout(resolve, WAIT_MS); timer.unref?.(); })]).finally(() => clearTimeout(timer));
    },
    /** an event as it comes in, before any read could find it */
    saw(name: string, accountId: string | null | undefined) {
      if (!accountId) return;
      const row = kept.get(accountId);
      if (PAIRED_EVENTS.has(name) && !row?.paired) return keep(accountId, row?.seen ?? null, row?.app ?? null, true);
      if (!PERSON_EVENTS.has(name)) return;
      lately.delete(accountId); lately.set(accountId, now());
      if (!row?.seen || APP_EVENTS.has(name) && !row.app) keep(accountId, true, APP_EVENTS.has(name) || (row?.app ?? null), row?.paired === true);
    },
    /** a signed-in browser of theirs asked not to be tracked: nothing was or will be seen of it, which means nothing */
    declined(accountId: string) { if (quiet.size >= KEPT) quiet.clear(); quiet.add(accountId); },
    forget(accountId: string) { kept.delete(accountId); lately.delete(accountId); quiet.delete(accountId); },
  };
}
export type ClientActivity = ReturnType<typeof createClientActivity>;
