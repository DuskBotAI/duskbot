// A dusk cloud that stopped running for its plan (ended, its payment failed, or its trial ended unpaid), in the words
// the desktop and the phone both say: paused, and the day its bots and chats are deleted.
import { activeLocale, t } from "./i18n";

export type PausedKind = "ended" | "payment" | "trial";

/** A day as this person reads it: "December 8", with the year once it isn't this one. */
export function pausedDay(at: number, now = Date.now()): string {
  const year = new Date(at).getFullYear() !== new Date(now).getFullYear();
  return new Intl.DateTimeFormat(activeLocale(), { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) }).format(new Date(at));
}

/** How long its bots and chats are kept, and its one way back. `plain`: only the keeping, for a phone app that may not
 * point at where plans are paid. */
export function pausedLine(kind: PausedKind, deleteAt: number | null, { plain = false, now = Date.now() }: { plain?: boolean; now?: number } = {}): string {
  if (!deleteAt) return t("pausedCloud.keptNoDate");
  const date = pausedDay(deleteAt, now);
  if (plain) return t("pausedCloud.keptPlain", { date });
  return t(kind === "payment" ? "pausedCloud.keptPayment" : kind === "trial" ? "pausedCloud.keptTrial" : "pausedCloud.kept", { date });
}
