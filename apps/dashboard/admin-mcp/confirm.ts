import { createHash, randomInt, timingSafeEqual } from "node:crypto";

export const CONFIRM_TTL_MS = 5 * 60_000;
/** how long the same change is not put to the person again after a no */
export const REFUSED_MS = 2 * 60_000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const hash = (value: string) => createHash("sha256").update(value).digest();
/** the same value whatever order its keys came in */
export function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

/** how far a prorated charge may drop between the code and its use, in cents. it may never rise */
export const DRIFT_CENTS = 10;
/** what a change would do, as it stands: `charge` in cents apart, since proration moves it by the minute */
export interface Shown { state: unknown; charge?: number | null }
export function sameChange(before: Shown, now: Shown): boolean {
  if (stable(before.state) !== stable(now.state)) return false;
  const then = before.charge ?? null, today = now.charge ?? null;
  return then === null || today === null ? then === today : today <= then && then - today <= DRIFT_CENTS;
}

/** one-time codes for the actions that ask twice: each is good for five minutes, one use, the exact arguments it was given for, and
 *  only while what the action would change still looks the same */
export function createConfirmations(now: () => number = Date.now) {
  const codes = new Map<string, { args: Buffer; shown: Shown; expiresAt: number }>(), refused = new Map<string, number>();
  const keyOf = (args: unknown) => hash(stable(args)).toString("hex");
  return {
    refuse(args: unknown) { refused.set(keyOf(args), now() + REFUSED_MS); },
    wasRefused(args: unknown) { const until = refused.get(keyOf(args)); if (until !== undefined && until <= now()) refused.delete(keyOf(args)); return until !== undefined && until > now(); },
    issue(args: unknown, shown: Shown) {
      const time = now();
      for (const [code, item] of codes) if (item.expiresAt <= time) codes.delete(code);
      const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
      codes.set(code, { args: hash(stable(args)), shown, expiresAt: time + CONFIRM_TTL_MS });
      return { code, expiresAt: time + CONFIRM_TTL_MS };
    },
    /** spends the code whatever the verdict, so a wrong use never leaves it lying around */
    redeem(code: string, args: unknown, shown: Shown): "ok" | "unknown" | "other_arguments" | "changed" {
      const item = codes.get(code);
      codes.delete(code);
      if (!item || item.expiresAt <= now()) return "unknown";
      if (!timingSafeEqual(item.args, hash(stable(args)))) return "other_arguments";
      return sameChange(item.shown, shown) ? "ok" : "changed";
    },
  };
}
export type Confirmations = ReturnType<typeof createConfirmations>;
