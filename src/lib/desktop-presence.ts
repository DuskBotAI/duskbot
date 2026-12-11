import { DESKTOP_HERE_IDLE_MS, DESKTOP_PRESENCE_BEAT_MS, type DesktopPresenceReport } from "../../shared/notification";
import { BACKGROUND_HEADERS, cloudAsleep } from "./cloud-power";

export const PRESENCE_POLL_MS = 5_000;
const SHOWN_KEPT = 100;

export type SystemIdle = { idleSeconds: number; locked: boolean } | null;

/** At this computer: its window has focus, or the person used it within the minute, it is not locked, and a banner would
 * reach them. */
export function personHere(focused: boolean, idle: SystemIdle, permission: string | null): boolean {
  if (focused) return true;
  return idle !== null && !idle.locked && idle.idleSeconds * 1000 < DESKTOP_HERE_IDLE_MS && permission === "granted";
}

export interface DesktopPresenceDeps {
  focused(): boolean;
  idle?: () => Promise<SystemIdle>;
  permission(): string | null;
  send(report: DesktopPresenceReport, keepalive: boolean): Promise<number>;
  client?: string;
  now?: () => number;
}

export interface DesktopPresence {
  check(): Promise<void>;
  shown(id: string): void;
  leave(): void;
  stop(): void;
}

export function newPresenceClient(): string {
  return globalThis.crypto?.randomUUID?.() ?? `c-${Math.random().toString(36).slice(2, 14)}-${Date.now().toString(36)}`;
}

export function createDesktopPresence(deps: DesktopPresenceDeps): DesktopPresence {
  const client = deps.client ?? newPresenceClient(), now = deps.now ?? Date.now;
  const shownIds = new Set<string>();
  let here = false, reported: boolean | null = null, sentAt = 0, stopped = false;

  const send = (report: DesktopPresenceReport, keepalive = false) => {
    if (stopped) return;
    reported = report.here;
    sentAt = now();
    void deps.send(report, keepalive).then((status) => { if (status === 404 || status === 403) stopped = true; }, () => {});
  };

  return {
    async check() {
      if (stopped) return;
      const idle = deps.idle ? await deps.idle().catch(() => null) : null;
      here = personHere(deps.focused(), idle, deps.permission());
      if (here !== reported || (here && now() - sentAt >= DESKTOP_PRESENCE_BEAT_MS)) send({ client, here });
    },
    shown(id) {
      if (stopped || shownIds.has(id)) return;
      shownIds.add(id);
      if (shownIds.size > SHOWN_KEPT) shownIds.delete(shownIds.values().next().value!);
      here ||= deps.focused();
      send({ client, here, shown: [id] });
    },
    leave() {
      if (reported) send({ client, here: (here = false) }, true);
    },
    stop() {
      stopped = true;
    },
  };
}

let active: DesktopPresence | null = null;

/** A notification reached the person on this computer: a banner went up, or the app had focus as it came. Nothing on
 * the phone app, which never starts presence. */
export function reportShown(id: string): void {
  active?.shown(id);
}

function sendReport(report: DesktopPresenceReport, keepalive: boolean): Promise<number> {
  if (cloudAsleep()) return Promise.resolve(0);
  return fetch("/api/mobile/desktop", {
    method: "PUT",
    headers: { "content-type": "application/json", ...BACKGROUND_HEADERS },
    body: JSON.stringify(report),
    keepalive,
  }).then((answer) => answer.status);
}

/** Tells the server, for as long as this page is open, whether the person is at this computer. */
export function startDesktopPresence(): () => void {
  const bridge = window.duskDesktop?.desktopNotifications?.presence;
  const presence = createDesktopPresence({
    focused: () => document.hasFocus(),
    idle: bridge ? () => bridge() : undefined,
    permission: () => (typeof Notification === "undefined" ? null : Notification.permission),
    send: sendReport,
  });
  active = presence;
  const check = () => void presence.check();
  const leave = () => presence.leave();
  const timer = setInterval(check, PRESENCE_POLL_MS);
  window.addEventListener("focus", check);
  window.addEventListener("blur", check);
  window.addEventListener("pageshow", check);
  window.addEventListener("pagehide", leave);
  check();
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", check);
    window.removeEventListener("blur", check);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("pagehide", leave);
    presence.leave();
    presence.stop();
    if (active === presence) active = null;
  };
}
