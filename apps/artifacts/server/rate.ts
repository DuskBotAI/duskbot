const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Per-action limits (section 4.6 of the artifacts plan): a fixed window per account or per IP hash. */
export const RATE_LIMITS = {
  creates: { max: 60, windowMs: HOUR },
  versions: { max: 600, windowMs: HOUR },
  botWrites: { max: 120, windowMs: HOUR },
  shareChanges: { max: 60, windowMs: HOUR },
  /** a bot's sharing changes, apart from the person's own Share button */
  botShareChanges: { max: 20, windowMs: HOUR },
  invites: { max: 50, windowMs: DAY },
  /** Security: each answer says whether an address has a dusk bot account, so asking is capped per account */
  lookups: { max: 60, windowMs: HOUR },
  lookupsDaily: { max: 200, windowMs: DAY },
  reportsIp: { max: 10, windowMs: HOUR },
  reportsAccount: { max: 30, windowMs: DAY },
  liveTokens: { max: 120, windowMs: HOUR },
  exports: { max: 60, windowMs: HOUR },
  signIns: { max: 30, windowMs: HOUR },
  views: { max: 600, windowMs: HOUR },
} as const;
export type RateAction = keyof typeof RATE_LIMITS;

export interface Limiter {
  /** counts one hit and says whether it fits */
  hit(action: RateAction, key: string): boolean;
  clear(): void;
}

/** Where the counts outlive the process (MongoDB in production): one hit added to a window, answering its count. */
export type RateStore = (id: string, windowEndsAt: Date) => Promise<number>;

/**
 * Fixed windows counted in memory and, with a store, in the store too, so a restart or deploy does not hand out fresh
 * limits. `hit` answers at once from memory; each counted hit also goes to the store, and the store's count, when it
 * is higher, replaces the memory's. Known open risk: right after a restart, the hits that arrive before the store's
 * first answer for a key are let through on the memory's count.
 */
export function createLimiter(now: () => number = Date.now, store?: RateStore | null, log: (line: string) => void = () => {}): Limiter {
  const counts = new Map<string, { n: number; endsAt: number }>();
  let swept = now();
  function sweep(time: number) {
    if (time - swept < 60_000) return;
    swept = time;
    for (const [id, window] of counts) if (window.endsAt <= time) counts.delete(id);
  }
  return {
    hit(action, key) {
      const time = now();
      sweep(time);
      const { max, windowMs } = RATE_LIMITS[action];
      const startsAt = Math.floor(time / windowMs) * windowMs;
      const id = `${action}|${key}|${startsAt}`;
      const window = counts.get(id) ?? { n: 0, endsAt: startsAt + windowMs };
      counts.set(id, window);
      if (window.n >= max) return false;
      window.n++;
      store?.(id, new Date(window.endsAt)).then(stored => { if (stored > window.n) window.n = stored; },
        error => log(`rate: counting a hit in the store failed (${(error as Error).message})`));
      return true;
    },
    clear() { counts.clear(); },
  };
}
