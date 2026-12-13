import { DESKTOP_HERE_IDLE_MS, DESKTOP_PRESENCE_BEAT_MS, type DesktopPresenceReport, type NotifyPhoneState } from "../../shared/notification";
import { BACKGROUND_HEADERS, cloudAsleep } from "./cloud-power";

export const PRESENCE_POLL_MS = 5_000;
const INPUT = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;
const SHOWN_KEPT = 100;

export type SystemIdle = { idleSeconds: number; locked: boolean } | null;

/** At this computer: input within the minute (the system's, or in a browser the page's own) and not locked, so a
 * window left in front of a sleeping display is not; and the window has focus, or a banner would reach them. */
export function personHere(focused: boolean, idle: SystemIdle, permission: string | null, pageIdleMs: number): boolean {
  const recent = idle !== null ? !idle.locked && idle.idleSeconds * 1000 < DESKTOP_HERE_IDLE_MS : pageIdleMs < DESKTOP_HERE_IDLE_MS;
  return recent && (focused || (idle !== null && permission === "granted"));
}

export interface DesktopPresenceDeps {
  focused(): boolean;
  idle?: () => Promise<SystemIdle>;
  permission(): string | null;
  /** since the last pointer or key input in this page */
  pageIdleMs?: () => number;
  send(report: DesktopPresenceReport, keepalive: boolean): Promise<{ status: number; person?: string }>;
  client?: string;
  now?: () => number;
}

export interface DesktopPresence {
  check(): Promise<void>;
  shown(id: string): void;
  /** this person's phone app for a notify frame's `phones` */
  phone(phones: Readonly<Record<string, NotifyPhoneState>> | undefined): NotifyPhoneState | undefined;
  leave(): void;
  stop(): void;
}

export function newPresenceClient(): string {
  return globalThis.crypto?.randomUUID?.() ?? `c-${Math.random().toString(36).slice(2, 14)}-${Date.now().toString(36)}`;
}

export function createDesktopPresence(deps: DesktopPresenceDeps): DesktopPresence {
  const client = deps.client ?? newPresenceClient(), now = deps.now ?? Date.now;
  const shownIds = new Set<string>();
  let here = false, reported: boolean | null = null, sentAt = 0, stopped = false, person: string | null = null;

  const send = (report: DesktopPresenceReport, keepalive = false) => {
    if (stopped) return;
    reported = report.here;
    sentAt = now();
    void deps.send(report, keepalive).then((answer) => {
      if (answer.status === 404 || answer.status === 403) stopped = true;
      if (answer.person) person = answer.person;
    }, () => {});
  };

  return {
    async check() {
      if (stopped) return;
      const idle = deps.idle ? await deps.idle().catch(() => null) : null;
      here = personHere(deps.focused(), idle, deps.permission(), deps.pageIdleMs?.() ?? 0);
      if (here !== reported || (here && now() - sentAt >= DESKTOP_PRESENCE_BEAT_MS)) send({ client, here });
    },
    shown(id) {
      if (stopped || shownIds.has(id)) return;
      shownIds.add(id);
      if (shownIds.size > SHOWN_KEPT) shownIds.delete(shownIds.values().next().value!);
      send({ client, here, shown: [id] });
    },
    phone: (phones) => (person && phones ? phones[person] : undefined),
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

/** This computer's person's phone app in a notify frame's `phones`; unknown until the server said whose this desktop is. */
export function ownPhone(phones: Readonly<Record<string, NotifyPhoneState>> | undefined): NotifyPhoneState | undefined {
  return active?.phone(phones);
}

function sendReport(report: DesktopPresenceReport, keepalive: boolean): Promise<{ status: number; person?: string }> {
  if (cloudAsleep()) return Promise.resolve({ status: 0 });
  return fetch("/api/mobile/desktop", {
    method: "PUT",
    headers: { "content-type": "application/json", ...BACKGROUND_HEADERS },
    body: JSON.stringify(report),
    keepalive,
  }).then(async (answer) => {
    const body = answer.ok ? await answer.json().catch(() => null) as { person?: unknown } | null : null;
    return { status: answer.status, ...(typeof body?.person === "string" ? { person: body.person } : {}) };
  });
}

/** Tells the server, for as long as this page is open, whether the person is at this computer. */
export function startDesktopPresence(): () => void {
  const bridge = window.duskDesktop?.desktopNotifications?.presence;
  let inputAt = Date.now();
  const input = () => { inputAt = Date.now(); };
  const presence = createDesktopPresence({
    focused: () => document.hasFocus(),
    pageIdleMs: () => Date.now() - inputAt,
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
  for (const name of INPUT) window.addEventListener(name, input, { passive: true, capture: true });
  check();
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", check);
    window.removeEventListener("blur", check);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("pagehide", leave);
    for (const name of INPUT) window.removeEventListener(name, input, { capture: true });
    presence.leave();
    presence.stop();
    if (active === presence) active = null;
  };
}
