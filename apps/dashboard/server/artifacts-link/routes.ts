// POST /api/cloud/desktop/services/artifacts (a signed-in app's bot token), POST /api/cloud/artifacts/token (a Cloud
// home's, signed), POST /api/cloud/desktop/services/artifacts/server (a signed-in app's grant for its self-hosted server),
// POST /api/cloud/artifacts/server-token (that server's token, asked with the grant), GET /v1/artifacts/handoff (the web sign-in), GET {pageBase}/artifacts (where an app's web handoff
// lands), and the internal redeem, account, address lookup and invite routes the artifacts service calls with
// DUSK_ARTIFACTS_INTERNAL_SECRET. All 404 while artifacts are off.
import type { IncomingMessage, ServerResponse } from "node:http";
import { ARTIFACTS_DESKTOP_PATH, ARTIFACTS_TOKEN_PATH } from "../../../../server/artifacts/access.ts";
import { ARTIFACTS_SERVER_LINK_PATH, ARTIFACTS_SERVER_TOKEN_PATH } from "../../../../server/artifacts/server-link.ts";
import { ARTIFACT_ID, ARTIFACT_ACCOUNT_ROUTES, requestsShare } from "../../../../shared/artifacts.ts";
import type { AccountRef } from "../billing/types.ts";
import type { ArtifactsLink } from "./service.ts";

export const ARTIFACTS_HANDOFF_PATH = "/v1/artifacts/handoff";
export const ARTIFACTS_REDEEM_PATH = ARTIFACT_ACCOUNT_ROUTES.redeem;
const ACCOUNT_PATH = /^\/v1\/internal\/artifacts\/accounts\/([A-Za-z0-9_-]{1,128})$/;
const STATE = /^[A-Za-z0-9_-]{16,128}$/;
const SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/;

async function readBody(req: IncomingMessage, limit: number): Promise<string | null> {
  if (Number(req.headers["content-length"]) > limit) { req.resume(); return null; }
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const body = Buffer.from(chunk);
    bytes += body.length;
    if (bytes > limit) { req.resume(); return null; }
    chunks.push(body);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
function redirect(res: ServerResponse, location: string): void {
  res.writeHead(302, { location, "cache-control": "no-store", "referrer-policy": "no-referrer" });
  res.end();
}
const bearer = (req: IncomingMessage) => /^Bearer (\S{1,512})$/.exec(req.headers.authorization ?? "")?.[1] ?? "";
/** Only a path of the artifacts app: its list, or one artifact. */
const artifactPath = (value: string | null) => value === null || value === "/" ? "/" : /^\/[ap]\/(a[a-z0-9]{21})$/.test(value) ? value : null;

export function createArtifactsLinkRoutes(link: ArtifactsLink | null, deps: {
  pageBase: string; pagesUrl: string;
  fromBearer: (req: IncomingMessage) => AccountRef | null;
  fromCookie: (req: IncomingMessage) => AccountRef | null;
  /** the id of the web sign-in the cookie belongs to */
  webSessionOf?: (req: IncomingMessage) => string | null;
}) {
  const landing = `${deps.pageBase}/artifacts`;
  const paths = new Set([ARTIFACTS_DESKTOP_PATH, ARTIFACTS_TOKEN_PATH, ARTIFACTS_SERVER_LINK_PATH, ARTIFACTS_SERVER_TOKEN_PATH, ARTIFACTS_HANDOFF_PATH, ARTIFACTS_REDEEM_PATH, ARTIFACT_ACCOUNT_ROUTES.lookup, ARTIFACT_ACCOUNT_ROUTES.invites, landing]);
  return {
    async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
      const method = req.method ?? "GET";
      const accountMatch = ACCOUNT_PATH.exec(url.pathname);
      if (!paths.has(url.pathname) && !accountMatch) return false;
      if (!link) { send(res, 404, { error: "not_found" }); return true; }
      try {
        if (url.pathname === ARTIFACTS_DESKTOP_PATH && method === "POST") {
          const account = /^Bearer omc_[A-Za-z0-9_-]{43}$/.test(req.headers.authorization ?? "") ? deps.fromBearer(req) : null;
          if (!account) { send(res, 401, { error: "invalid_token" }); return true; }
          const raw = await readBody(req, 4096);
          let body: unknown = null;
          try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
          send(res, 200, link.issue(account.id, "desktop", requestsShare(body)));
          return true;
        }
        if (url.pathname === ARTIFACTS_SERVER_LINK_PATH && method === "POST") {
          const account = /^Bearer omc_[A-Za-z0-9_-]{43}$/.test(req.headers.authorization ?? "") ? deps.fromBearer(req) : null;
          if (!account) { send(res, 401, { error: "invalid_token" }); return true; }
          const raw = await readBody(req, 4096);
          let body: unknown = null;
          try { body = raw ? JSON.parse(raw) : null; } catch { body = null; }
          const answer = link.linkServer(account.id, body);
          if (answer === "full") { send(res, 503, { error: "unavailable", message: "Artifacts are unavailable. Try again later." }); return true; }
          send(res, answer ? 200 : 400, answer ?? { error: "invalid_request" });
          return true;
        }
        if (url.pathname === ARTIFACTS_SERVER_TOKEN_PATH && method === "POST") {
          const body = await readBody(req, 4096);
          if (body === null) { send(res, 413, { error: "too_large" }); return true; }
          const answer = link.issueForServer(req.headers.authorization, body);
          send(res, answer ? 200 : 401, answer ?? { error: "invalid_token", message: "This server's artifacts link is not valid." });
          return true;
        }
        if (url.pathname === ARTIFACTS_TOKEN_PATH && method === "POST") {
          const body = await readBody(req, 4096);
          if (body === null) { send(res, 413, { error: "too_large" }); return true; }
          const answer = link.issueForHome(req.headers, body);
          send(res, answer ? 200 : 401, answer ?? { error: "invalid_token", message: "This artifacts credential is not valid." });
          return true;
        }
        if (url.pathname === landing && (method === "GET" || method === "HEAD")) {
          const id = url.searchParams.get("artifact");
          redirect(res, `${link.url}/auth/sign-in?next=${encodeURIComponent(id && ARTIFACT_ID.test(id) ? `/a/${id}` : "/")}`);
          return true;
        }
        if (url.pathname === ARTIFACTS_HANDOFF_PATH && method === "GET") {
          const state = url.searchParams.get("state"), next = artifactPath(url.searchParams.get("next"));
          if (!state || !STATE.test(state) || next === null) { send(res, 400, { error: "invalid_request" }); return true; }
          const account = deps.fromCookie(req);
          const switching = url.searchParams.get("switch") === "1";
          if (!account || switching) {
            // the dashboard's sign-in comes back to its own /artifacts page, which starts the artifacts sign-in afresh;
            // switching only shows the signed-in account there, the sign-out stays a click (a POST with its CSRF)
            const back = `/artifacts${next.startsWith("/a/") ? `?artifact=${next.slice(3)}` : ""}`;
            redirect(res, `${deps.pagesUrl}/sign-in?next=${encodeURIComponent(back)}${account ? "&switch=1" : ""}`);
            return true;
          }
          const code = link.mintCode(account.id, state, deps.webSessionOf?.(req) ?? null);
          if (!code) { send(res, 503, { error: "unavailable" }); return true; }
          redirect(res, `${link.url}/auth/callback?${new URLSearchParams({ code, state }).toString()}`);
          return true;
        }
        if (url.pathname === ARTIFACTS_REDEEM_PATH && method === "POST") {
          const raw = await readBody(req, 4096);
          let body: { code?: unknown; state?: unknown } = {};
          try { body = raw ? JSON.parse(raw) as typeof body : {}; } catch { send(res, 400, { error: "invalid_request" }); return true; }
          const found = link.redeem(bearer(req), body.code, body.state);
          if (found === "forbidden") { send(res, 401, { error: "invalid_token" }); return true; }
          send(res, found ? 200 : 410, found ? { account: found } : { error: "expired" });
          return true;
        }
        if (accountMatch && method === "GET") {
          const session = url.searchParams.get("session");
          const found = link.lookup(bearer(req), accountMatch[1]!, session && SESSION_ID.test(session) ? session : null);
          if (found === "forbidden") { send(res, 401, { error: "invalid_token" }); return true; }
          send(res, found ? 200 : 404, found ? { account: found } : { error: "not_found" });
          return true;
        }
        if ((url.pathname === ARTIFACT_ACCOUNT_ROUTES.lookup || url.pathname === ARTIFACT_ACCOUNT_ROUTES.invites) && method === "POST") {
          const raw = await readBody(req, 4096);
          let body: Record<string, unknown> = {};
          try { body = raw ? JSON.parse(raw) as typeof body : {}; } catch { send(res, 400, { error: "invalid_request" }); return true; }
          if (!body || typeof body !== "object") { send(res, 400, { error: "invalid_request" }); return true; }
          const answer = url.pathname === ARTIFACT_ACCOUNT_ROUTES.lookup ? link.lookupEmail(bearer(req), body.email) : link.sendInvite(bearer(req), body);
          if (answer === "forbidden") { send(res, 401, { error: "invalid_token" }); return true; }
          send(res, answer ? 200 : 400, answer ?? { error: "invalid_request" });
          return true;
        }
        send(res, 405, { error: "method_not_allowed" });
      } catch (error) {
        console.warn(`artifacts link: ${url.pathname} failed: ${(error as Error)?.message ?? error}`);
        send(res, 503, { error: "unavailable", message: "Artifacts are unavailable. Try again later." });
      }
      return true;
    },
  };
}
