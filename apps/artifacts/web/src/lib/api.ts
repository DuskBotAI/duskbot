import {
  ARTIFACT_ROUTES, type ArtifactFormat, type ArtifactKind, type ArtifactListItem, type ArtifactMeta, type ArtifactShare,
  type ArtifactVersionMeta, type ListTab, type MeResponse, type Member, type MemberRole, type ReportReason,
  type ArtifactInviteResult, type ArtifactLookupResult, type ArtifactSignupInviteResult, type PendingInvite,
} from "./contract";
import type { ArtifactViewer } from "./frame-user";

export interface Reply { status: number; data: unknown }
export type Transport = (method: string, path: string, body?: unknown, headers?: Record<string, string>) => Promise<Reply>;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly data: Record<string, unknown>;
  constructor(status: number, data: unknown) {
    const body = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
    super(typeof body.message === "string" ? body.message : `request failed (${status})`);
    this.status = status;
    this.code = typeof body.error === "string" ? body.error : "failed";
    this.data = body;
  }
}

export const fetchTransport: Transport = async (method, path, body, headers = {}) => {
  const init: RequestInit = { method, credentials: "same-origin", headers: { accept: "application/json", ...headers } };
  if (body !== undefined) {
    init.headers = { ...init.headers, "content-type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const res = await fetch(path, init);
  const text = await res.text();
  let data: unknown = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: "bad_json" }; }
  return { status: res.status, data };
};

export function route(template: string, params: Record<string, string | number>): string {
  return template.replace(/:(\w+)/g, (_, key: string) => encodeURIComponent(String(params[key])));
}

export interface ArtifactWithContent { artifact: ArtifactMeta; version: ArtifactVersionMeta | null; content: string; viewer?: ArtifactViewer }
export interface SaveResult { artifact: ArtifactMeta; version: ArtifactVersionMeta }

export function createApi(transport: Transport) {
  let csrf = "";
  let refreshing: Promise<void> | null = null;
  // another sign-in in the same browser (the desktop app's handoff for a window) replaces the session cookie, so the
  // CSRF token this page read at load stops matching; the service then answers as if signed out
  const refreshCsrf = () => (refreshing ??= call<MeResponse>("GET", ARTIFACT_ROUTES.me)
    .then((me) => { csrf = me.csrf ?? ""; }, () => {})
    .finally(() => { refreshing = null; }));
  const call = async <T>(method: string, path: string, body?: unknown, retried = false): Promise<T> => {
    const headers = method === "GET" || !csrf ? undefined : { "x-dusk-art-csrf": csrf };
    const reply = await transport(method, path, body, headers);
    if (reply.status >= 400) {
      const error = new ApiError(reply.status, reply.data);
      if (error.code === "csrf" && !retried) { await refreshCsrf(); return call<T>(method, path, body, true); }
      throw error;
    }
    return reply.data as T;
  };
  const one = (id: string) => route(ARTIFACT_ROUTES.one, { id });
  return {
    async me(): Promise<MeResponse> {
      const me = await call<MeResponse>("GET", ARTIFACT_ROUTES.me);
      csrf = me.csrf ?? "";
      return me;
    },
    list: (tab: ListTab, q = "", cursor?: string) =>
      call<{ artifacts: ArtifactListItem[]; next: string | null }>("GET", `${ARTIFACT_ROUTES.list}?tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ""}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`),
    create: (input: { title: string; kind: ArtifactKind; format: ArtifactFormat; content?: string }) =>
      call<SaveResult>("POST", ARTIFACT_ROUTES.list, input),
    get: (id: string) => call<ArtifactWithContent>("GET", one(id)),
    rename: (id: string, title: string) => call<{ artifact: ArtifactMeta }>("PATCH", one(id), { title }),
    trash: (id: string) => call<{ ok: true }>("DELETE", one(id)),
    versions: (id: string, before?: number) =>
      call<{ versions: ArtifactVersionMeta[]; next: number | null }>("GET", `${route(ARTIFACT_ROUTES.versions, { id })}${before ? `?before=${before}` : ""}`),
    version: (id: string, n: number) => call<{ version: ArtifactVersionMeta; content: string }>("GET", route(ARTIFACT_ROUTES.version, { id, n })),
    /** 409 with `{error: "conflict", head}` when someone saved after `baseVersion`. */
    save: (id: string, input: { content: string; baseVersion: number; note?: string }) =>
      call<SaveResult>("POST", route(ARTIFACT_ROUTES.versions, { id }), input),
    restore: (id: string, n: number) => call<SaveResult>("POST", route(ARTIFACT_ROUTES.restore, { id, n })),
    /** 403 with `{error: "share_gate", until}` when the account is too new for link or public sharing. */
    share: (id: string, share: ArtifactShare) => call<{ artifact: ArtifactMeta; share: ArtifactShare }>("PUT", route(ARTIFACT_ROUTES.share, { id }), share),
    members: (id: string) => call<{ members: Member[] }>("GET", route(ARTIFACT_ROUTES.members, { id })),
    /** "added" for a dusk bot account; "not_a_user" changes nothing, so offer `signupInvite`. */
    invite: (id: string, email: string, role: MemberRole) => call<ArtifactInviteResult>("POST", route(ARTIFACT_ROUTES.members, { id }), { email, role }),
    /** Owner or editor, rate-limited: whether an address can be added as is. */
    lookup: (id: string, email: string) => call<ArtifactLookupResult>("POST", route(ARTIFACT_ROUTES.memberLookup, { id }), { email }),
    /** The dusk bot sign-up invite for an address with no account; 429 `rate_limited` after too many. */
    signupInvite: (id: string, email: string, role: MemberRole) => call<ArtifactSignupInviteResult>("POST", route(ARTIFACT_ROUTES.signupInvite, { id }), { email, role }),
    setRole: (id: string, memberId: string, role: MemberRole) =>
      call<{ member: Member; members: Member[] }>("PATCH", route(ARTIFACT_ROUTES.member, { id, memberId }), { role }),
    removeMember: (id: string, memberId: string) => call<{ ok: true }>("DELETE", route(ARTIFACT_ROUTES.member, { id, memberId })),
    report: (id: string, input: { reason: ReportReason; details?: string; version?: number }) =>
      call<{ ok: true }>("POST", route(ARTIFACT_ROUTES.report, { id }), input),
    /** Counts a non-owner view; only the owner ever sees the count. */
    view: (id: string) => call<{ ok: true }>("POST", route(ARTIFACT_ROUTES.view, { id })),
    /** `guest`: the name and colour someone not signed in goes by; the server ignores it for a signed-in person. A refusal
     *  may only mean the CSRF token went stale, so it reads a fresh one and asks once more before giving up. */
    async liveToken(id: string, guest?: { name: string; color: string }) {
      const ask = () => call<{ token: string; expiresAt: number }>("POST", route(ARTIFACT_ROUTES.liveToken, { id }), guest ?? {}, true);
      try {
        return await ask();
      } catch (error) {
        if (!(error instanceof ApiError) || ![401, 403, 404].includes(error.status)) throw error;
        await refreshCsrf();
        return ask();
      }
    },
    /** Offers that wait for this person's answer; an invite's `id` is its artifact's. */
    pending: () => call<{ invites: PendingInvite[] }>("GET", ARTIFACT_ROUTES.invites),
    acceptInvite: (id: string) => call<{ artifact: ArtifactListItem }>("POST", route(ARTIFACT_ROUTES.inviteAccept, { id }), {}),
    declineInvite: (id: string) => call<{ ok: true }>("POST", route(ARTIFACT_ROUTES.inviteDecline, { id }), {}),
    exportUrl: (id: string, as: "md" | "docx" | "html", n?: number) =>
      `${route(ARTIFACT_ROUTES.exportFile, { id })}?as=${as}${n ? `&n=${n}` : ""}`,
  };
}

export type Api = ReturnType<typeof createApi>;
