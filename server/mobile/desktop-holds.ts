// Phone pushes a desktop put in front of the person while they were at it: each goes once they leave that computer, if
// still unread; what needs the person goes after URGENT_HOLD_MS whatever the desktop says.
import type { createDesktopPresence } from "./presence.ts";
import type { PushMessage } from "./push.ts";

/** a banner Focus or a system setting hid looks shown to the app, so an ask or a failure waits no longer than this */
export const URGENT_HOLD_MS = 2 * 60_000;
const URGENT_KINDS = new Set(["approval", "question", "sign-in", "secret", "turn-failed", "incident", "routine-failed"]);
const MAX_HELD = 500;

/** a push waiting on a desktop, as it will go: the message with its ask id, its preview, and when it began to wait */
export interface HeldPush { message: PushMessage; preview: string; at: number; desktops: string[] }

export function createDesktopHolds<Device extends { id: string }>(deps: {
  now: () => number;
  desktops: ReturnType<typeof createDesktopPresence>;
  /** whose phone this is, null once its session is gone */
  person: (device: Device) => string | null;
  /** the phone can still take it and it is still news there */
  deliverable: (device: Device, message: PushMessage) => boolean;
  deliver: (device: Device, message: PushMessage, preview: string) => void;
  /** keeps it across restarts (null: let go) */
  keep: (device: Device["id"], notificationId: string, held: HeldPush | null) => void;
}) {
  const { now, desktops } = deps;
  type Held = { device: Device; message: PushMessage; preview: string; at: number };
  const held = new Map<string, Held>();
  const until = (one: Held) => URGENT_KINDS.has(one.message.kind) ? one.at + URGENT_HOLD_MS : Infinity;
  const stillHeld = (one: Held) => {
    const person = deps.person(one.device);
    return person !== null && now() < until(one) && desktops.seenHere(one.message.id, person);
  };
  let timer: ReturnType<typeof setTimeout> | null = null;

  function drop(key: string, one: Held) {
    held.delete(key);
    deps.keep(one.device.id, one.message.id, null);
  }
  function send(key: string, one: Held) {
    drop(key, one);
    if (deps.deliverable(one.device, one.message)) deps.deliver(one.device, one.message, one.preview);
  }
  function release() {
    for (const [key, one] of held) if (!stillHeld(one)) send(key, one);
    schedule();
  }
  function schedule() {
    if (timer) clearTimeout(timer);
    timer = null;
    if (!held.size) return;
    const next = Math.min(desktops.nextLapse() ?? Infinity, ...[...held.values()].map(until));
    if (next === Infinity) return;
    timer = setTimeout(release, Math.max(0, next - now()) + 50);
    timer.unref?.();
  }

  return {
    /** at the end of its grace: held when a desktop of the phone's person showed it while they are still there */
    shouldHold(device: Device, message: PushMessage): boolean {
      const person = deps.person(device);
      return person !== null && desktops.seenHere(message.id, person);
    },
    hold(device: Device, message: PushMessage, preview: string, at = now()) {
      held.set(`${device.id}\n${message.id}`, { device, message, preview, at });
      deps.keep(device.id, message.id, { message, preview, at, desktops: desktops.seenBy(message.id) });
      for (const [oldest, one] of held) {
        if (held.size <= MAX_HELD) break;
        send(oldest, one);
      }
      schedule();
    },
    /** a held push kept from before a restart: it waits for one of the desktops that showed it to say the person is there */
    restore(device: Device, kept: HeldPush) {
      for (const client of kept.desktops) desktops.saw(client, [kept.message.id]);
      held.set(`${device.id}\n${kept.message.id}`, { device, message: kept.message, preview: kept.preview, at: kept.at });
    },
    /** gives restored pushes a desktop lease's time to be claimed */
    releaseAfter(ms: number) {
      if (!held.size) return;
      const later = setTimeout(release, ms);
      later.unref?.();
    },
    release,
    read(done: ReadonlySet<string>) {
      for (const [key, one] of held) if (done.has(one.message.id)) drop(key, one);
    },
    forgetDevice(id: Device["id"]) {
      for (const [key, one] of held) if (one.device.id === id) held.delete(key);
    },
  };
}
