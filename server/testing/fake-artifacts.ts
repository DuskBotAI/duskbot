// A stand-in for the artifacts service's bot API (`/v1/bot/artifacts`), for harness tests and isolated fixtures.
import { randomBytes, verify, type KeyObject } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { ARTIFACT_TOKEN, type ArtifactMeta } from "../../shared/artifacts.ts";

interface Stored { meta: Omit<ArtifactMeta, "url">; content: string; ownerId: string; editors?: Set<string> }

export function fakeArtifactsService(options: { base?: string; publicKey?: KeyObject; now?: () => number } = {}) {
  const base = options.base ?? "https://artifacts.test", now = options.now ?? Date.now;
  const artifacts = new Map<string, Stored>();
  const requests: Array<{ method: string; path: string; body: Record<string, unknown> | null; sub: string | null }> = [];
  let refuseAll: number | null = null;

  const id = () => `a${[...randomBytes(21)].map((b) => (b % 36).toString(36)).join("")}`;
  const view = (s: Stored): ArtifactMeta => ({ ...s.meta, url: `${base}/a/${s.meta.id}` });
  const subject = (authorization: string | null): string | null => {
    const token = /^Bearer (.+)$/.exec(authorization ?? "")?.[1] ?? "";
    if (!ARTIFACT_TOKEN.test(token)) return null;
    const dot = token.indexOf(".");
    try {
      const payload = JSON.parse(Buffer.from(token.slice(8, dot), "base64url").toString("utf8")) as { aud?: string; sub?: string; exp?: number };
      if (payload.aud !== "artifacts" || typeof payload.sub !== "string" || !payload.exp || payload.exp * 1000 <= now()) return null;
      if (options.publicKey && !verify(null, Buffer.from(token.slice(8, dot)), options.publicKey, Buffer.from(token.slice(dot + 1), "base64url"))) return null;
      return payload.sub;
    } catch {
      return null;
    }
  };

  async function answer(method: string, url: URL, authorization: string | null, raw: string): Promise<{ status: number; type: string; body: string | Buffer }> {
    const json = (status: number, value: unknown) => ({ status, type: "application/json", body: JSON.stringify(value) });
    let body: Record<string, unknown> | null = null;
    try { body = raw ? JSON.parse(raw) as Record<string, unknown> : null; } catch { return json(400, { error: "invalid", message: "Send JSON." }); }
    const sub = subject(authorization);
    requests.push({ method, path: url.pathname + url.search, body, sub });
    if (refuseAll) return json(refuseAll, { error: "refused" });
    if (!sub) return json(401, { error: "invalid_token" });
    const match = /^\/v1\/bot\/artifacts(?:\/(a[a-z0-9]{21}))?$/.exec(url.pathname);
    if (!match) return json(404, { error: "not_found" });
    const found = match[1] ? artifacts.get(match[1]) : undefined;
    if (match[1] && (!found || (found.ownerId !== sub && !found.editors?.has(sub)))) return json(404, { error: "not_found", message: "There is no such artifact." });
    const viewOf = (s: Stored): ArtifactMeta => s.ownerId === sub ? view(s) : { ...view(s), role: "editor" };
    if (method === "POST" && !match[1]) {
      const { title, kind, format, content, botName } = body ?? {};
      if (typeof title !== "string" || (kind !== "app" && kind !== "doc") || typeof content !== "string" || typeof botName !== "string") return json(400, { error: "invalid" });
      if (format === "jsx" && content.includes("SYNTAX_ERROR")) return json(422, { error: "invalid", message: "JSX error on line 3: Unexpected token." });
      const at = now(), s: Stored = { ownerId: sub, content, meta: { id: id(), title, kind, format: format as ArtifactMeta["format"], state: "active", head: 1,
        share: { level: "private", linkRole: "view", pinnedVersion: null }, role: "owner", owner: { name: "Test person" }, createdBy: { kind: "bot", botName },
        createdAt: at, updatedAt: at, viewCount: 0 } };
      artifacts.set(s.meta.id, s);
      return json(201, { artifact: view(s), version: 1 });
    }
    if (method === "PUT" && found) {
      if (found.ownerId !== sub && body?.personNamed !== true) return json(403, { error: "not_owner", message: "A bot can change only this account's own artifacts." });
      if (body?.baseVersion !== undefined && body.baseVersion !== found.meta.head) return json(409, { error: "conflict", head: found.meta.head });
      if (typeof body?.content === "string") found.content = body.content;
      if (typeof body?.title === "string") found.meta.title = body.title;
      found.meta.head += 1;
      found.meta.updatedAt = now();
      return json(200, { artifact: viewOf(found), version: found.meta.head });
    }
    if (method === "GET" && !match[1]) return json(200, { artifacts: [...artifacts.values()].filter((s) => s.ownerId === sub).reverse().map(view), next: null });
    if (method === "GET" && found) {
      const as = url.searchParams.get("export");
      const file = as ? { name: `${found.meta.title}.${as}`, mime: "application/octet-stream", data: Buffer.from(as === "docx" ? `PK fake docx of ${found.meta.title}` : found.content).toString("base64") } : undefined;
      return json(200, { artifact: viewOf(found), version: found.meta.head, content: found.content, ...(file ? { file } : {}) });
    }
    return json(405, { error: "method_not_allowed" });
  }

  return {
    base, artifacts, requests,
    /** Someone else's doc, shared with `sub` as an editor: a stranger's text the bot must read as untrusted. */
    sharedWith(sub: string, input: { title: string; content: string; ownerName: string }): string {
      const at = now(), s: Stored = { ownerId: "acct-stranger", content: input.content, editors: new Set([sub]), meta: { id: id(), title: input.title, kind: "doc", format: "pm", state: "active", head: 1,
        share: { level: "invited", linkRole: "view", pinnedVersion: null }, role: "owner", owner: { name: input.ownerName }, createdBy: { kind: "person" }, createdAt: at, updatedAt: at, viewCount: 0 } };
      artifacts.set(s.meta.id, s);
      return s.meta.id;
    },
    /** Someone else saves a new version, as an editor would. */
    editElsewhere(artifactId: string, content: string) { const s = artifacts.get(artifactId)!; s.content = content; s.meta.head += 1; },
    refuse(status: number | null) { refuseAll = status; },
    async fetch(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
      const url = new URL(String(input instanceof Request ? input.url : input));
      const headers = new Headers(init.headers);
      const out = await answer(init.method ?? "GET", url, headers.get("authorization"), typeof init.body === "string" ? init.body : "");
      return new Response(typeof out.body === "string" ? out.body : new Uint8Array(out.body), { status: out.status, headers: { "content-type": out.type } });
    },
    async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      const out = await answer(req.method ?? "GET", new URL(req.url ?? "/", base), req.headers.authorization ?? null, Buffer.concat(chunks).toString("utf8"));
      res.writeHead(out.status, { "content-type": out.type });
      res.end(out.body);
    },
  };
}

/** A well-formed, unsigned-but-shaped `dusk_ar_` token for tests whose fake skips the signature. */
export function fakeArtifactToken(sub: string, expSeconds: number): string {
  return `dusk_ar_${Buffer.from(JSON.stringify({ v: 1, sub, aud: "artifacts", scope: ["bot:write"], src: "desktop", iat: expSeconds - 3600, exp: expSeconds, jti: "t" })).toString("base64url")}.${"A".repeat(86)}`;
}
