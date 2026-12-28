import { createHash, randomInt, timingSafeEqual } from "node:crypto";

export const CONFIRM_TTL_MS = 5 * 60_000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const hash = (value: string) => createHash("sha256").update(value).digest();
/** the same value whatever order its keys came in */
export function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

/** one-time codes for the actions that ask twice: each is good for five minutes, one use, the exact arguments it was given for, and
 *  only while what the action would change still looks the same */
export function createConfirmations(now: () => number = Date.now) {
  const codes = new Map<string, { args: Buffer; state: Buffer; expiresAt: number }>();
  return {
    issue(args: unknown, state: unknown) {
      const time = now();
      for (const [code, item] of codes) if (item.expiresAt <= time) codes.delete(code);
      const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
      codes.set(code, { args: hash(stable(args)), state: hash(stable(state)), expiresAt: time + CONFIRM_TTL_MS });
      return { code, expiresAt: time + CONFIRM_TTL_MS };
    },
    /** spends the code whatever the verdict, so a wrong use never leaves it lying around */
    redeem(code: string, args: unknown, state: unknown): "ok" | "unknown" | "other_arguments" | "changed" {
      const item = codes.get(code);
      codes.delete(code);
      if (!item || item.expiresAt <= now()) return "unknown";
      if (!timingSafeEqual(item.args, hash(stable(args)))) return "other_arguments";
      return timingSafeEqual(item.state, hash(stable(state))) ? "ok" : "changed";
    },
  };
}
export type Confirmations = ReturnType<typeof createConfirmations>;
