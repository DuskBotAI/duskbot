// A dusk cloud that stopped running for its plan (ended, its payment failed, or its trial ended unpaid), in the words
// the desktop and the phone both say: paused, and the day its bots and chats are deleted.
import { activeLocale, t } from "./i18n";

export type PausedKind = "ended" | "payment" | "trial" | "hold";

/** A day as this person reads it: "December 8", with the year once it isn't this one. */
export function pausedDay(at: number, now = Date.now()): string {
  const year = new Date(at).getFullYear() !== new Date(now).getFullYear();
  return new Intl.DateTimeFormat(activeLocale(), { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) }).format(new Date(at));
}

/** A free trial paused early, with nothing charged. `plain`: without its way back, for a phone app that may not point at
 * where plans are paid. */
export function trialHoldWords(deleteAt: number | null, { plain = false, now = Date.now() }: { plain?: boolean; now?: number } = {}): { title: string; calm: string; why: string; kept: string } {
  const kept = deleteAt ? t(plain ? "trialHold.keptPlain" : "trialHold.kept", { date: pausedDay(deleteAt, now) }) : t("trialHold.keptNoDate");
  return { title: t("trialHold.title"), calm: t("trialHold.calm"), why: t("trialHold.why"), kept };
}

/** How long its bots and chats are kept, and its one way back. `plain`: only the keeping, for a phone app that may not
 * point at where plans are paid. */
export function pausedLine(kind: Exclude<PausedKind, "hold">, deleteAt: number | null, { plain = false, now = Date.now() }: { plain?: boolean; now?: number } = {}): string {
  if (!deleteAt) return t("pausedCloud.keptNoDate");
  const date = pausedDay(deleteAt, now);
  if (plain) return t("pausedCloud.keptPlain", { date });
  return t(kind === "payment" ? "pausedCloud.keptPayment" : kind === "trial" ? "pausedCloud.keptTrial" : "pausedCloud.kept", { date });
}
