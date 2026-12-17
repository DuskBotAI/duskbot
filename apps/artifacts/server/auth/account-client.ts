import { ARTIFACT_ACCOUNT_ROUTES } from "../../../../shared/artifacts.ts";

/** An account as the account service describes it to this service. `session`: the dusk bot web sign-in a redeemed code
 * came from; `signedOut`: that sign-in has ended, when the account is asked for with it. */
export interface AccountProfile { id: string; name: string; email: string; avatarUrl?: string; createdAt: number | null; plan: "free" | "paid"; session?: string; signedOut?: boolean }

export class AccountServiceError extends Error {}

/** The account service's internal artifacts routes, called with `Authorization: Bearer $DUSK_ARTIFACTS_INTERNAL_SECRET`. */
export interface AccountClient {
  /** a one-time handoff code for the account it was minted for, with the state it was minted for; null when the code is
   * unknown, used, expired or was minted for another state */
  redeem(code: string, state: string): Promise<AccountProfile | null>;
  /** with `session`, `signedOut` says whether that web sign-in has ended. Throws when the account service cannot say,
   * including its 404, which it also answers while its artifacts link is off: a deleted account is learned only from its
   * deletion notice (`ARTIFACT_ROUTES.internalDeleted`), never inferred here. */
  account(id: string, session?: string): Promise<AccountProfile>;
  /** the account an address belongs to, or null when it has none */
  findByEmail(email: string): Promise<AccountProfile | null>;
  /** the dusk bot sign-up invite: "user" when the address has an account by now, "limited" when it had its invites today */
  sendInvite(input: { email: string; from: string; title: string; artifactId: string }): Promise<"sent" | "user" | "limited">;
}

export function parseProfile(value: unknown): AccountProfile | null {
  const account = (value as { account?: Record<string, unknown> } | null)?.account;
  if (!account || typeof account.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(account.id) || typeof account.email !== "string" || !account.email.includes("@")) return null;
  const created = typeof account.createdAt === "number" ? account.createdAt : typeof account.createdAt === "string" ? Date.parse(account.createdAt) : NaN;
  return {
    id: account.id, email: account.email.trim().toLowerCase().slice(0, 320),
    name: typeof account.name === "string" && account.name.trim() ? account.name.trim().slice(0, 120) : account.email.split("@")[0]!.slice(0, 120),
    ...(typeof account.avatarUrl === "string" && account.avatarUrl.startsWith("https://") ? { avatarUrl: account.avatarUrl.slice(0, 2048) } : {}),
    createdAt: Number.isFinite(created) ? created : null,
    plan: account.plan === "paid" || account.paid === true ? "paid" : "free",
    ...(typeof account.session === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(account.session) ? { session: account.session } : {}),
    ...(account.signedOut === true ? { signedOut: true } : {}),
  };
}

export function createAccountClient(options: { accountUrl: string; secret: string; fetch?: typeof fetch; timeoutMs?: number }): AccountClient {
  const http = options.fetch ?? fetch;
  async function request(path: string, init: { method: string; body?: unknown }) {
    try {
      return await http(`${options.accountUrl}${path}`, { method: init.method, headers: { authorization: `Bearer ${options.secret}`, ...(init.body ? { "content-type": "application/json" } : {}) },
        body: init.body ? JSON.stringify(init.body) : undefined, signal: AbortSignal.timeout(options.timeoutMs ?? 8_000), redirect: "error" });
    } catch (error) { throw new AccountServiceError(`account service unreachable (${(error as Error).name})`); }
  }
  /** null only on a 400 or 410, the account service's own "no" (a bad, used or expired code); a 404 means the route is
   * not served there (its artifacts link is off), never "no account" */
  async function call(path: string, init: { method: string; body?: unknown }) {
    const res = await request(path, init);
    if (res.status === 400 || res.status === 410) return null;
    if (!res.ok) throw new AccountServiceError(`account service answered ${res.status}`);
    const profile = parseProfile(await res.json().catch(() => null));
    if (!profile) throw new AccountServiceError("account service answered an unreadable account");
    return profile;
  }
  /** a status answer; a 404 means an account service without the route, never "no account" */
  async function status(path: string, body: unknown): Promise<{ status?: unknown; account?: unknown }> {
    const res = await request(path, { method: "POST", body });
    if (!res.ok) throw new AccountServiceError(`account service answered ${res.status} on ${path}`);
    const answer = await res.json().catch(() => null) as { status?: unknown; account?: unknown } | null;
    if (!answer || typeof answer !== "object") throw new AccountServiceError(`account service answered unreadably on ${path}`);
    return answer;
  }
  return {
    redeem: (code, state) => call(ARTIFACT_ACCOUNT_ROUTES.redeem, { method: "POST", body: { code, state } }),
    async account(id, session) {
      const profile = await call(`/v1/internal/artifacts/accounts/${encodeURIComponent(id)}${session ? `?session=${encodeURIComponent(session)}` : ""}`, { method: "GET" });
      if (!profile) throw new AccountServiceError("account service refused an account re-check");
      return profile;
    },
    async findByEmail(email) {
      const answer = await status(ARTIFACT_ACCOUNT_ROUTES.lookup, { email });
      if (answer.status === "not_a_user") return null;
      const profile = answer.status === "user" ? parseProfile(answer) : null;
      if (!profile) throw new AccountServiceError("account service answered an unreadable lookup");
      return profile;
    },
    async sendInvite(input) {
      const answer = await status(ARTIFACT_ACCOUNT_ROUTES.invites, input);
      if (answer.status === "sent" || answer.status === "user" || answer.status === "limited") return answer.status;
      throw new AccountServiceError("account service answered an unreadable invite");
    },
  };
}
