// A provider's rate limit (HTTP 429, "too many requests") is waited out like a usage limit, whatever engine met it: the
// failure carries `limit: "engine"` and the time it is worth trying again, so the engine is held, the person's turn waits
// and carries on, queued work waits and routines defer instead of failing. That time is the provider's own Retry-After or
// reset when the failure names one, else a backoff that doubles with each rate limit in a row on that engine, up to a cap.
import type { RuntimeEvent } from "../shared/runtime-events.ts";
import { engineFailureKind, limitResetFromWords } from "./drivers/engine-errors.ts";
import { classifyError } from "./drivers/retry.ts";

export const RATE_LIMIT_FIRST_WAIT_MS = 60_000;
export const RATE_LIMIT_MAX_WAIT_MS = 15 * 60_000;
/** A run of rate limits ends this long after its last one, so a limit next week starts from the first wait again. */
const STREAK_FORGET_MS = 60 * 60_000;

/** A failure that is the provider's rate limit: never an account out of credit (402, insufficient_quota) or a plan's usage limit. */
export function isRateLimitFailure(text: string): boolean {
  if (!text) return false;
  const kind = engineFailureKind(text);
  return kind !== "credits" && kind !== "usage_limit" && classifyError({ text }).reason === "rate_limited";
}

/** The wait after the `streak`-th rate limit in a row (0-based). */
export function rateLimitWait(streak: number): number {
  return Math.min(RATE_LIMIT_MAX_WAIT_MS, RATE_LIMIT_FIRST_WAIT_MS * 2 ** Math.max(0, Math.min(streak, 16)));
}

type ErrorEvent = Extract<RuntimeEvent, { type: "runtime.error" }>;

const WAIT_CHECK_MS = 1_000;

export function createRateLimitWaits(options: { now?: () => number; sleep?: (ms: number) => Promise<void> } = {}) {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms).unref?.(); }));
  const engines = new Map<string, { streak: number; until: number; at: number }>();

  /** A tool's own failure, a sign-in problem or another kind of limit is not this one's to time. */
  const timed = (event: ErrorEvent): boolean =>
    !event.partial && !event.setup && (event.limit === undefined || event.limit === "engine") && isRateLimitFailure(event.message);

  const until = (engine: string): number | null => {
    const entry = engines.get(engine);
    return entry && entry.until > now() ? entry.until : null;
  };

  return {
    /** Every event an engine emits, with the engine it ran on: a rate-limit failure comes back with its limit facts. All
     * the refusals of one wait (several turns meeting the same limit at once) are one stretch: only a refusal after the
     * wait has passed doubles the next one. */
    mark(engine: string | undefined, event: RuntimeEvent): RuntimeEvent {
      if (!engine) return event;
      if (event.type === "turn.completed" && event.ok) {
        engines.delete(engine);
        return event;
      }
      if (event.type !== "runtime.error" || !timed(event)) return event;
      const at = now();
      const named = event.limitResetsAt !== undefined && event.limitResetsAt > at ? event.limitResetsAt : limitResetFromWords(event.message, at);
      const before = engines.get(engine);
      if (before && at < before.until) {
        before.until = Math.max(before.until, named ?? 0);
        before.at = at;
        return { ...event, limit: "engine", limitResetsAt: before.until };
      }
      const streak = before && at - before.at < STREAK_FORGET_MS ? before.streak + 1 : 0;
      const next = named ?? at + rateLimitWait(streak);
      engines.set(engine, { streak, until: next, at });
      return { ...event, limit: "engine", limitResetsAt: next };
    },

    /** Until when this engine waits out a rate limit; null when it is free to try. */
    until,

    /** The person's own message tries the engine now; a refusal of it counts as the next in the row. */
    release(engine: string): void {
      const entry = engines.get(engine);
      if (entry && entry.until > now()) entry.until = now();
    },

    /** When the stretch of rate limits on this engine is over if none comes again: the notices it gets are one stretch's. */
    stretchEnd(engine: string): number | null {
      const entry = engines.get(engine);
      return entry && now() - entry.at < STREAK_FORGET_MS ? Math.max(entry.until, entry.at) + STREAK_FORGET_MS : null;
    },

    /** Waits until the engine is free, looking every second whether the turn is still wanted. True once it may go, false
     * when it was no longer wanted. */
    async waitOut(engine: string, wanted: () => boolean): Promise<boolean> {
      for (let left = until(engine); left !== null; left = until(engine)) {
        if (!wanted()) return false;
        await sleep(Math.min(WAIT_CHECK_MS, Math.max(1, left - now())));
      }
      return wanted();
    },
  };
}

export type RateLimitWaits = ReturnType<typeof createRateLimitWaits>;
