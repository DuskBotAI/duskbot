// The operator's word that the shared start hold (starts.ts) is keeping customers waiting: one alert when anyone's wake,
// due routine or new setup has waited HOLD_ALERT_MS under it, and one when the hold is over.
import type { StoredCloud } from "../../dashboard/server/clouds/types.ts";
import { outageEntry, type AuditEntry } from "./audit.ts";
import { lateRun } from "./power/schedule.ts";

export const HOLD_ALERT_MS = 5 * 60_000;
/** a hold set again this soon after the last one ended is the same incident */
const HOLD_GAP_MS = 2 * 60_000;
const KEY = "start-hold", TITLE = "dusk cloud: customers' starts are held";

/** what this cloud needs a provider start for right now; null when it waits for none */
export function startWanted(c: StoredCloud, now: number): "wake" | "routine" | "setup" | null {
  const b = c.managed;
  if (!c.backend || !b || c.suspended !== null || c.ended) return null;
  if (c.status === "provisioning") return c.setupStep === "reserving" ? "setup" : null;
  if (c.status !== "sleeping" && c.status !== "stopped") return null;
  if (c.wantPower === "on") return "wake";
  return b.sleptAt !== null && lateRun(b.nextDueAt, b.upcoming, Math.max(b.sleptAt, b.lateRunAt ?? 0), now) !== null ? "routine" : null;
}

export function createStartHoldWatch(options: { now(): number; blockedUntil(): number | null; skip(cloud: StoredCloud): boolean; alert?(entry: AuditEntry): void }) {
  const waiting = new Map<string, { since: number; what: string }>();
  let heldAt = -Infinity, open: string | null = null;
  return {
    /** after each pass over every cloud */
    check(clouds: readonly StoredCloud[]) {
      const now = options.now(), until = options.blockedUntil();
      if (until !== null) heldAt = now;
      if (now - heldAt > HOLD_GAP_MS) {
        waiting.clear();
        if (open !== null) { options.alert?.(outageEntry(false, now, open, KEY, TITLE, "the provider takes starts again: waiting clouds start by themselves.")); open = null; }
        return;
      }
      for (const c of clouds) {
        const what = options.skip(c) ? null : startWanted(c, now);
        if (what === null) waiting.delete(c.id); else if (!waiting.has(c.id)) waiting.set(c.id, { since: now, what });
      }
      const long = [...waiting].filter(([, row]) => now - row.since >= HOLD_ALERT_MS);
      if (open !== null || !long.length) return;
      open = long[0]![0];
      const count = (what: string) => [...waiting.values()].filter(row => row.what === what).length;
      const text = `the provider's start limit has kept customers waiting for over 5 minutes: ${count("wake")} wakes, ${count("routine")} due routines and ${count("setup")} new setups are held${until === null ? "" : `, next try at ${new Date(until).toISOString().slice(11, 16)} utc`}.`;
      console.warn(`managed: ${text}`);
      options.alert?.(outageEntry(true, now, open, KEY, TITLE, text));
    },
  };
}
