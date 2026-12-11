// Where each paired phone is: away (in the background, closed, or silent past its lease), or open and on which
// conversation. A phone open on a conversation is reading it, so nothing about that conversation pushes to it.
import { DESKTOP_PRESENCE_LEASE_MS } from "../../shared/notification.ts";
/** an open app says so at least this often; one that stops (killed, suspended, out of signal) counts as away */
export const PRESENCE_LEASE_MS = 60_000;
/** an open app checks in every 25 s; one silent this long may have been suspended before its "away" got out (iOS stops
 * a backgrounded WebView within seconds), so what it was shown may never have been seen */
export const PRESENCE_OVERDUE_MS = 30_000;

interface Phone {
  away: boolean;
  leaseUntil: number;
  viewing: string | null;
  reportedAt: number;
}

export function createPhonePresence(deps: { now?: () => number } = {}) {
  const now = deps.now ?? Date.now;
  const phones = new Map<string, Phone>();

  /** open and checked in within its lease */
  const open = (deviceId: string) => {
    const phone = phones.get(deviceId);
    return phone && !phone.away && now() < phone.leaseUntil ? phone : null;
  };

  return {
    /** what the phone says about itself: away when the app went to the background, else open on `viewing` (null: no chat) */
    report(deviceId: string, away: boolean, viewing: string | null = null) {
      phones.set(deviceId, { away, leaseUntil: away ? 0 : now() + PRESENCE_LEASE_MS, viewing: away ? null : viewing, reportedAt: now() });
    },
    /** how long until an open phone that stays silent counts as overdue (zero or less: it already is) */
    overdueIn: (deviceId: string): number => (phones.get(deviceId)?.reportedAt ?? -Infinity) + PRESENCE_OVERDUE_MS - now(),
    /** the phone said anything after `at` */
    reportedSince: (deviceId: string, at: number): boolean => (phones.get(deviceId)?.reportedAt ?? -Infinity) > at,
    /** a phone that never said anything (an older app, or this server just started) is away */
    away: (deviceId: string): boolean => !open(deviceId),
    /** the app is open on this conversation now */
    viewing: (deviceId: string, threadId: string): boolean => open(deviceId)?.viewing === threadId,
    forget(deviceId: string) {
      phones.delete(deviceId);
    },
  };
}

const MAX_DESKTOPS = 32;
const MAX_SEEN = 1_000;

/** Which desktop app pages say the person is at their computer, and which notifications each put in front of them. A
 * page that stops saying so (a closed lid, a quit app, a lost connection) counts as away once its lease runs out. */
export function createDesktopPresence(deps: { now?: () => number } = {}) {
  const now = deps.now ?? Date.now;
  const leases = new Map<string, number>();
  const seen = new Map<string, Set<string>>();
  const here = (client: string) => (leases.get(client) ?? 0) > now();

  return {
    report(client: string, isHere: boolean) {
      leases.delete(client);
      if (isHere) leases.set(client, now() + DESKTOP_PRESENCE_LEASE_MS);
      if (leases.size > MAX_DESKTOPS) leases.delete(leases.keys().next().value!);
    },
    saw(client: string, ids: readonly string[]) {
      for (const id of ids) {
        const clients = seen.get(id) ?? new Set<string>();
        seen.delete(id);
        seen.set(id, clients.add(client));
      }
      while (seen.size > MAX_SEEN) seen.delete(seen.keys().next().value!);
    },
    /** the desktops this notification was put in front of */
    seenBy: (id: string): string[] => [...(seen.get(id) ?? [])],
    /** it was put in front of the person on a desktop they are still at */
    seenHere: (id: string): boolean => [...(seen.get(id) ?? [])].some(here),
    /** when the first desktop that says the person is here lapses, if one does */
    nextLapse(): number | null {
      const live = [...leases.values()].filter((until) => until > now());
      return live.length ? Math.min(...live) : null;
    },
    forget(id: string) {
      seen.delete(id);
    },
  };
}
