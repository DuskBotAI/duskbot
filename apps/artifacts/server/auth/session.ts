import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AccountRecord, ArtifactsRepo, SessionRecord } from "../db/types.ts";
import type { AccountClient, AccountProfile } from "./account-client.ts";

export const CSRF_HEADER = "x-dusk-art-csrf";
const SESSION_DAYS = 30;
const RECHECK_MS = 10 * 60_000;
/** after a re-check fails, how long sessions are trusted without asking the account service again */
export const RECHECK_HOLD_MS = 60_000;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** `__Host-` cookies need Secure, so a plain-http loopback run uses the same names without the prefix. */
export function cookieNames(secure: boolean) {
  const prefix = secure ? "__Host-" : "";
  return { session: `${prefix}dusk_art`, state: `${prefix}dusk_art_state` };
}

export function readCookie(req: IncomingMessage, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

export function appendCookie(res: ServerResponse, cookie: string) {
  const prior = res.getHeader("set-cookie");
  res.setHeader("set-cookie", [...(Array.isArray(prior) ? prior : prior ? [String(prior)] : []), cookie]);
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("base64url");

export interface SignedIn { session: SessionRecord; account: AccountRecord }

export function accountRecord(profile: AccountProfile, at: Date): AccountRecord {
  return { _id: profile.id, name: profile.name, email: profile.email, ...(profile.avatarUrl ? { avatarUrl: profile.avatarUrl } : {}),
    createdAt: profile.createdAt === null ? null : new Date(profile.createdAt), plan: profile.plan, updatedAt: at, deletedAt: null };
}

export function createSessions(options: { repo: ArtifactsRepo; secret: string; secure: boolean; accounts: AccountClient | null; now?: () => number; log?: (line: string) => void }) {
  const { repo } = options;
  const now = options.now ?? Date.now;
  const names = cookieNames(options.secure);
  const csrfFor = (session: SessionRecord) => createHmac("sha256", options.secret).update(`csrf:${session.tokenHash}`).digest("base64url");
  const flags = `Path=/; HttpOnly; SameSite=Lax${options.secure ? "; Secure" : ""}`;
  let heldUntil = 0;
  const checking = new Map<string, Promise<AccountRecord | "ended" | "unconfirmed">>();

  /** stores what the account service said, and claims the invites sent to its address */
  async function remember(profile: AccountProfile) {
    const at = new Date(now());
    await repo.upsertAccount(accountRecord(profile, at));
    await repo.matchInvites(profile.email, profile.id);
  }

  /** the account as the account service has it now, or whether the session ended. The account service being away (an
   * error, a hang, a 404 while its artifacts link is off) must not sign everyone out, nor make every request wait on it:
   * the session stays, and no session is re-checked for a minute. */
  async function recheck(accounts: AccountClient, session: SessionRecord): Promise<AccountRecord | "ended" | "unconfirmed"> {
    let fresh: AccountProfile;
    try {
      fresh = await accounts.account(session.accountId, session.accountSession ?? undefined);
    } catch (error) {
      heldUntil = now() + RECHECK_HOLD_MS;
      options.log?.(`session: account re-check failed (${(error as Error).message}); trusting sessions for ${RECHECK_HOLD_MS / 1000}s`);
      return "unconfirmed";
    }
    // security: signing out of dusk bot ends the artifacts session made from that sign-in, by this re-check
    if (fresh.signedOut) { await repo.deleteSession(session._id); return "ended"; }
    await remember(fresh);
    await repo.touchSession(session._id, new Date(now()));
    return accountRecord(fresh, new Date(now()));
  }

  return {
    names,
    csrfFor,
    remember,
    async create(res: ServerResponse, profile: AccountProfile): Promise<{ csrf: string }> {
      await remember(profile);
      const token = randomBytes(32).toString("base64url");
      const at = new Date(now());
      const session: SessionRecord = { _id: `ses_${randomBytes(12).toString("base64url")}`, tokenHash: sha256(token), accountId: profile.id, createdAt: at, checkedAt: at,
        expiresAt: new Date(at.getTime() + SESSION_DAYS * 86_400_000), accountSession: profile.session ?? null };
      await repo.insertSession(session);
      appendCookie(res, `${names.session}=${token}; ${flags}; Max-Age=${SESSION_DAYS * 86_400}`);
      return { csrf: csrfFor(session) };
    },
    async read(req: IncomingMessage): Promise<SignedIn | null> {
      const token = readCookie(req, names.session);
      if (!token || !TOKEN.test(token)) return null;
      const session = await repo.sessionByHash(sha256(token));
      if (!session || session.expiresAt.getTime() <= now()) return null;
      let account = await repo.getAccount(session.accountId);
      if (!account || account.deletedAt) { await repo.deleteSession(session._id); return null; }
      if (options.accounts && now() - session.checkedAt.getTime() > RECHECK_MS && now() >= heldUntil) {
        let pending = checking.get(session._id);
        if (!pending) {
          pending = recheck(options.accounts, session).finally(() => checking.delete(session._id));
          checking.set(session._id, pending);
        }
        const fresh = await pending;
        if (fresh === "ended") return null;
        if (fresh !== "unconfirmed") account = fresh;
      }
      return { session, account };
    },
    csrfOk(req: IncomingMessage, session: SessionRecord): boolean {
      const sent = req.headers[CSRF_HEADER];
      const expected = csrfFor(session);
      return typeof sent === "string" && sent.length === expected.length && timingSafeEqual(Buffer.from(sent), Buffer.from(expected));
    },
    async end(res: ServerResponse, session: SessionRecord | null) {
      if (session) await repo.deleteSession(session._id);
      appendCookie(res, `${names.session}=; ${flags}; Max-Age=0`);
    },
  };
}
export type Sessions = ReturnType<typeof createSessions>;
