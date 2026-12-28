// Whether our own analytics ever saw a person or a real app behind an account: event names and counts only. The rules ask in the
// middle of a request, so what is known is kept and a read is waited for only a moment.
import type { ClientFacts } from "./trial-risk.ts";
import { NO_FACTS } from "./trial-risk.ts";

/** names only a person's browser or a real app sends; sign-ups, sign-ins and pairings are written by the service and prove nothing */
export const PERSON_EVENTS: ReadonlySet<string> = new Set(["page_view", "page_action", "page_leave", "app_open", "app_screen", "app_action", "app_feature", "identify", "onboarding_step", "plan_chosen"]);
export const APP_EVENTS: ReadonlySet<string> = new Set(["app_open", "app_screen", "app_action"]);
/** a read this old is made again; its "nobody" still stands for ABSENT_MS, since an event in between is seen as it comes in */
const FRESH_MS = 30_000, ABSENT_MS = 5 * 60_000, WAIT_MS = 800, KEPT = 20_000, SCAN = 400;
/** while nobody at all was seen for this long, analytics itself is taken to be down and says nothing about anyone */
const ALIVE_MS = 6 * 3_600_000, ALIVE_FRESH_MS = 10 * 60_000;

export interface ClientActivityOptions {
  events(query: { accountId?: string; name?: string; since?: number; limit: number }): Promise<Array<{ name: string }>>;
  /** turned analytics off: never asked about */
  optedOut(accountId: string): boolean;
  /** a bot of theirs ever took a turn, by the counts their installs report */
  bots(accountId: string): boolean;
  now(): number;
}
export function createClientActivity(options: ClientActivityOptions) {
  const { now } = options, kept = new Map<string, { seen: boolean | null; app: boolean | null; until: number }>(), running = new Map<string, Promise<void>>();
  let alive: { value: boolean; until: number } | null = null;
  async function working() {
    if (alive && alive.until > now()) return alive.value;
    const at = now(), found = await Promise.all(["page_view", "app_open"].map(name => options.events({ name, since: at - ALIVE_MS, limit: 1 })));
    alive = { value: found.some(rows => rows.length > 0), until: at + ALIVE_FRESH_MS };
    return alive.value;
  }
  function keep(accountId: string, seen: boolean | null, app: boolean | null, at = now()) {
    kept.delete(accountId); kept.set(accountId, { seen, app, until: at + FRESH_MS });
    for (const key of kept.keys()) { if (kept.size <= KEPT) break; kept.delete(key); }
  }
  async function read(accountId: string) {
    const at = now(), [rows, works] = await Promise.all([options.events({ accountId, limit: SCAN }), working()]);
    const before = kept.get(accountId), silent = works && rows.length < SCAN ? false : null;
    const app = before?.app || rows.some(row => APP_EVENTS.has(row.name)) || silent;
    keep(accountId, before?.seen || rows.some(row => PERSON_EVENTS.has(row.name)) || silent, app, at);
  }
  return {
    peek(accountId: string): ClientFacts {
      const bots = options.bots(accountId), row = options.optedOut(accountId) ? undefined : kept.get(accountId);
      if (!row) return { ...NO_FACTS, bots };
      // activity once seen stays seen
      const current = row.until + ABSENT_MS - FRESH_MS > now();
      return { seen: row.seen || (current ? row.seen : null), app: row.app || (current ? row.app : null), bots };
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
      if (!accountId || !PERSON_EVENTS.has(name)) return;
      const row = kept.get(accountId);
      if (!row?.seen || APP_EVENTS.has(name) && !row.app) keep(accountId, true, APP_EVENTS.has(name) || (row?.app ?? null));
    },
    forget(accountId: string) { kept.delete(accountId); },
  };
}
export type ClientActivity = ReturnType<typeof createClientActivity>;
