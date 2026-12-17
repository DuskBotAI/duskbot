import { ARTIFACT_ID, ARTIFACT_ROUTES, ARTIFACT_TOKEN_REQUEST, type ArtifactFormat, type BotShareLevel, type ArtifactKind, type ArtifactMeta } from "../../shared/artifacts.ts";
import { artifactTokenExpiry, artifactsHomeHeaders, artifactsServiceUrl, noteHomeOffered, type ArtifactsAccess, type DesktopRefresh } from "./access.ts";

export type ArtifactsFailure = {
  ok: false;
  /** sign_in: no dusk account here, or its sign-in ended. link: a self-hosted server with no working link to one. conflict: someone saved after `baseVersion`. refused: the
   * content itself was refused (too big, a JSX error with its line). */
  reason: "sign_in" | "link" | "limit" | "rate_limited" | "gone" | "conflict" | "refused" | "unavailable";
  message: string;
  head?: number;
};
/** A bot's tool call. Security: each token mint and each write is preceded by `assertActive`, so a stopped turn changes
 * no artifact. */
export interface ArtifactsCall {
  assertActive?: () => void; signal?: AbortSignal;
  /** Get a new credential first rather than reuse the one held: the person asked to try again. */
  fresh?: boolean;
}
export type Saved = { ok: true; artifact: ArtifactMeta; version: number };
export type Read = { ok: true; artifact: ArtifactMeta; version: number; content: string };
export type Exported = { ok: true; artifact: ArtifactMeta | null; bytes: Buffer; extension: "md" | "html" | "docx" };
export type Listed = { ok: true; artifacts: ArtifactMeta[]; cursor: string | null };

export const SIGN_IN_MESSAGE = "Making an artifact needs a dusk bot account. Sign in to dusk bot in the app's Settings, then ask again.";
const UNAVAILABLE = "Artifacts aren't available right now. Try again in a few minutes.";
const NOT_TURNED_ON = "Artifacts aren't turned on for this account yet. There is no setting the person can change for it, so don't send them to Settings: use create_document instead.";
export const NOT_LINKED_MESSAGE = "Nothing was saved: artifacts live on the person's dusk bot account, and this server isn't linked to it yet. Tell them to open this server once in the dusk bot app on their computer while signed in, which links it by itself, then ask again. Don't tell them artifacts can't be saved here.";
const LINK_ENDED = "Nothing was saved: this server's link to the person's dusk bot account stopped working. Tell them to open this server once in the dusk bot app on their computer while signed in, which links it again by itself, then ask again.";
const ENDED = "Your dusk bot sign-in has ended. Sign in to dusk bot again in the app's Settings, then ask again.";
// FRESH_GAP_MS: a Cloud home mints for Try again at most this often
const TOKEN_TIMEOUT_MS = 15_000, CALL_TIMEOUT_MS = 60_000, EXPIRY_MARGIN_MS = 60_000, FRESH_GAP_MS = 10_000;

const fail = (reason: ArtifactsFailure["reason"], message: string, extra: Partial<ArtifactsFailure> = {}): ArtifactsFailure => ({ ok: false, reason, message, ...extra });
const readJson = async (response: Response): Promise<Record<string, unknown>> => {
  try {
    const body = await response.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : {};
  } catch {
    return {};
  }
};
const callSignal = (call: ArtifactsCall, ms: number) => call.signal ? AbortSignal.any([call.signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms);
const said = (body: Record<string, unknown>, fallback: string) => typeof body.message === "string" && body.message.trim() ? body.message.trim().slice(0, 500) : fallback;

function openableLink(value: unknown): boolean {
  if (typeof value !== "string" || value.length > 2048) return false;
  try { return artifactsServiceUrl(new URL(value).origin) !== null; } catch { return false; }
}
function artifactOf(value: unknown): ArtifactMeta | null {
  const a = value as Partial<ArtifactMeta> | null;
  return a && typeof a === "object" && typeof a.id === "string" && ARTIFACT_ID.test(a.id) && typeof a.title === "string" && (a.kind === "app" || a.kind === "doc")
    && typeof a.format === "string" && Number.isSafeInteger(a.head) && openableLink(a.url)
    && a.share && typeof a.share === "object" ? a as ArtifactMeta : null;
}
/** `version` is a number or a version record; the artifact's head when it is missing. */
const versionOf = (value: unknown, artifact: ArtifactMeta) => Number.isSafeInteger(value) ? Number(value)
  : value && typeof value === "object" && Number.isSafeInteger((value as { n?: unknown }).n) ? Number((value as { n: number }).n) : artifact.head;

export function createArtifactsClient(options: {
  access: () => ArtifactsAccess | null; notOffered?: () => boolean; selfHosted?: boolean; fetch?: typeof fetch; now?: () => number;
  /** A self-hosted server's grant the account service refused: the link is spent until the owner's app links it again. */
  serverRefused?: (grant: string) => void;
  /** The desktop's: asks its main process for the sign-in's token now and resolves once it answered (or gave up). */
  refreshAccess?: () => Promise<DesktopRefresh>;
}) {
  const http = options.fetch ?? fetch, now = options.now ?? Date.now;
  type Minting = Extract<ArtifactsAccess, { kind: "home" | "server" }>;
  const keyOf = (access: Minting) => access.kind === "home" ? `home:${access.machineId}` : `server:${access.grant}`;
  let minted: { key: string; url: string; token: string; expiresAt: number } | null = null;
  let minting: { key: string; done: Promise<unknown> } | null = null;
  let freshAt = -Infinity;

  const desktopUsable = (access: ArtifactsAccess | null) => access?.kind === "desktop" && access.expiresAt - EXPIRY_MARGIN_MS > now();
  const credential = async (call: ArtifactsCall): Promise<{ url: string; token: string; desktop: boolean } | ArtifactsFailure> => {
    let access = options.access();
    // a desktop token that is missing, ran out (a sleep, a server restart) or was asked fresh: the main process may have a
    // good one; "not offered" is only asked again when the person asks
    if (options.refreshAccess && access?.kind !== "home" && (call.fresh || (!desktopUsable(access) && !(access === null && options.notOffered?.())))) {
      const outcome = await options.refreshAccess();
      access = options.access();
      // signed in but no token could be had just now: a retry fixes it, signing in again does not
      if (!access && outcome !== "answered") return fail("unavailable", UNAVAILABLE);
    }
    if (call.fresh && (access?.kind === "home" || access?.kind === "server") && now() - freshAt >= FRESH_GAP_MS) { freshAt = now(); minted = null; }
    if (!access) {
      if (options.notOffered?.()) return fail("unavailable", NOT_TURNED_ON);
      return options.selfHosted ? fail("link", NOT_LINKED_MESSAGE) : fail("sign_in", SIGN_IN_MESSAGE);
    }
    if (access.kind === "desktop") {
      // the desktop renews its token before it ends; one that ran out means the app is offline or signed out meanwhile
      return desktopUsable(access) ? { url: access.url, token: access.token, desktop: true } : fail("unavailable", UNAVAILABLE);
    }
    const key = keyOf(access);
    const held = () => minted && minted.key === key && minted.expiresAt - EXPIRY_MARGIN_MS > now() ? { url: minted.url, token: minted.token, desktop: false } : null;
    if (minting?.key === key) await minting.done.catch(() => {});
    const reuse = held();
    if (reuse) return reuse;
    call.assertActive?.();
    let finish = () => {};
    const mine = { key, done: new Promise<void>((resolve) => { finish = resolve; }) };
    minting = mine;
    try { return await mint(access, call); } finally { finish(); if (minting === mine) minting = null; }
  };

  const mint = async (access: Minting, call: ArtifactsCall): Promise<{ url: string; token: string; desktop: boolean } | ArtifactsFailure> => {
    const body = JSON.stringify(ARTIFACT_TOKEN_REQUEST);
    let response: Response;
    try {
      response = await http(access.tokenUrl, { method: "POST", redirect: "error", signal: callSignal(call, TOKEN_TIMEOUT_MS), body,
        headers: { "content-type": "application/json", accept: "application/json", ...(access.kind === "home" ? artifactsHomeHeaders(access, body, now()) : { authorization: `Bearer ${access.grant}` }) } });
    } catch {
      return fail("unavailable", UNAVAILABLE);
    }
    const answer = await readJson(response);
    if (response.status === 401 && access.kind === "server") { options.serverRefused?.(access.grant); return fail("link", LINK_ENDED); }
    if (response.status === 404) { noteHomeOffered(false); return fail("unavailable", NOT_TURNED_ON); }
    const url = artifactsServiceUrl(answer.url), token = typeof answer.token === "string" ? answer.token : "", expiresAt = artifactTokenExpiry(token);
    if (!response.ok || answer.cloudContractVersion !== 1 || !url || expiresAt === null) return fail("unavailable", UNAVAILABLE);
    minted = { key: keyOf(access), url, token, expiresAt };
    noteHomeOffered(true);
    return { url, token, desktop: false };
  };

  const failure = (status: number, body: Record<string, unknown>, desktop: boolean): ArtifactsFailure => {
    if (status === 401) {
      minted = null;
      return fail(desktop ? "sign_in" : "unavailable", desktop ? ENDED : UNAVAILABLE);
    }
    if (status === 402 || body.error === "quota_exceeded") return fail("limit", `${said(body, "This account's artifacts are used up.")} Nothing was saved. Tell the person; trying again won't help until they make room.`);
    if (status === 404 || status === 410) return fail("gone", said(body, "There is no such artifact, or it was moved to the trash."));
    if (status === 409) return fail("conflict", said(body, "Someone saved a newer version first."), Number.isSafeInteger(body.head) ? { head: Number(body.head) } : {});
    if (status === 429) return fail("rate_limited", said(body, "You've written a lot of artifacts this hour. Try again in a few minutes."));
    if (status === 400 || status === 403 || status === 413 || status === 415 || status === 422) return fail("refused", said(body, "The artifacts service couldn't take this."));
    return fail("unavailable", UNAVAILABLE);
  };

  const request = async (call: ArtifactsCall, path: string, init: { method: string; body?: unknown; write: boolean }): Promise<{ response: Response; desktop: boolean } | ArtifactsFailure> => {
    const cred = await credential(call);
    if ("ok" in cred) return cred;
    if (init.write) call.assertActive?.();
    try {
      const response = await http(`${cred.url}${path}`, { method: init.method, redirect: "error", signal: callSignal(call, CALL_TIMEOUT_MS),
        headers: { authorization: `Bearer ${cred.token}`, accept: "application/json", ...(init.body === undefined ? {} : { "content-type": "application/json" }) },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }) });
      return { response, desktop: cred.desktop };
    } catch {
      return fail("unavailable", UNAVAILABLE);
    }
  };

  const saved = async (sent: { response: Response; desktop: boolean } | ArtifactsFailure): Promise<Saved | ArtifactsFailure> => {
    if ("ok" in sent) return sent;
    const body = await readJson(sent.response);
    if (!sent.response.ok) return failure(sent.response.status, body, sent.desktop);
    const artifact = artifactOf(body.artifact);
    return artifact ? { ok: true, artifact, version: versionOf(body.version, artifact) } : fail("unavailable", UNAVAILABLE);
  };

  const one = (id: string) => ARTIFACT_ROUTES.botOne.replace(":id", id);

  return {
    /** Asks for a credential without using it, so a Cloud home learns early whether the account service offers artifacts. */
    async check(call: ArtifactsCall = {}): Promise<boolean> {
      return !("ok" in await credential(call));
    },
    create(input: { title: string; kind: ArtifactKind; format: ArtifactFormat; content: string; botName: string }, call: ArtifactsCall = {}) {
      return request(call, ARTIFACT_ROUTES.botCreate, { method: "POST", body: input, write: true }).then(saved);
    },
    update(id: string, input: { content?: string; title?: string; baseVersion?: number; note?: string; botName: string; personNamed?: true }, call: ArtifactsCall = {}) {
      return request(call, one(id), { method: "PUT", body: input, write: true }).then(saved);
    },
    /** Security: callers send it only for the person's own request (server/artifacts/share-ask.ts). */
    setShare(id: string, input: { level: BotShareLevel; botName: string; chat: string; askHash: string }, call: ArtifactsCall = {}) {
      return request(call, ARTIFACT_ROUTES.botShare.replace(":id", id), { method: "PUT", body: { ...input, personAsked: true }, write: true }).then(saved);
    },
    async read(id: string, call: ArtifactsCall = {}): Promise<Read | ArtifactsFailure> {
      const sent = await request(call, one(id), { method: "GET", write: false });
      if ("ok" in sent) return sent;
      const body = await readJson(sent.response);
      if (!sent.response.ok) return failure(sent.response.status, body, sent.desktop);
      const artifact = artifactOf(body.artifact);
      return artifact && typeof body.content === "string" ? { ok: true, artifact, version: versionOf(body.version, artifact), content: body.content } : fail("unavailable", UNAVAILABLE);
    },
    async exportFile(id: string, extension: Exported["extension"], call: ArtifactsCall = {}): Promise<Exported | ArtifactsFailure> {
      const sent = await request(call, `${one(id)}?export=${extension}`, { method: "GET", write: false });
      if ("ok" in sent) return sent;
      if (!sent.response.ok) return failure(sent.response.status, await readJson(sent.response), sent.desktop);
      const body = await readJson(sent.response), artifact = artifactOf(body.artifact), file = body.file as { data?: unknown } | undefined;
      if (file && typeof file.data === "string" && /^[A-Za-z0-9+/=]*$/.test(file.data)) return { ok: true, artifact, bytes: Buffer.from(file.data, "base64"), extension };
      return typeof body.content === "string" ? { ok: true, artifact, bytes: Buffer.from(body.content, "utf8"), extension } : fail("unavailable", UNAVAILABLE);
    },
    async list(cursor: string | null, call: ArtifactsCall = {}): Promise<Listed | ArtifactsFailure> {
      const sent = await request(call, `${ARTIFACT_ROUTES.botCreate}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { method: "GET", write: false });
      if ("ok" in sent) return sent;
      const body = await readJson(sent.response);
      // the list itself is never gone: a 404 there is a service not (yet) answering at its address
      if (sent.response.status === 404 || sent.response.status === 410) return fail("unavailable", UNAVAILABLE);
      if (!sent.response.ok) return failure(sent.response.status, body, sent.desktop);
      const artifacts = Array.isArray(body.artifacts) ? body.artifacts.map(artifactOf).filter((a): a is ArtifactMeta => a !== null) : [];
      const next = typeof body.next === "string" ? body.next : body.cursor;
      return { ok: true, artifacts, cursor: typeof next === "string" && next ? next : null };
    },
  };
}
export type ArtifactsClient = ReturnType<typeof createArtifactsClient>;
