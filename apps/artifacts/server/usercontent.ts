// The user-content host: the shim at /shim/v1, robots.txt, and 404 for everything else. It holds no secrets and sets
// no cookies. server/main.ts can mount the same handler for requests whose Host is the user-content origin.
import type { IncomingMessage, ServerResponse } from "node:http";

import { webOrigin } from "../../../shared/app-frame/csp.ts";
import { SHIM_PATH, type UsercontentMode } from "../usercontent/protocol.ts";
import { plainHeaders, shimHeaders, shimHtml, USERCONTENT_ROBOTS } from "../usercontent/shim-page.ts";

export const BUILT_IN_PARENT_ORIGINS = ["https://artifacts.dusk.bot"] as const;
const DEV_PORT = 5410;

export interface UsercontentConfig {
  origin: string;
  mode: UsercontentMode;
  /** Origins allowed to frame the shim and to receive its hello. */
  parents: string[];
  host: string;
  port: number;
}

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost");
}

/** A registrable domain's last two labels; enough to tell a dusk.bot host from a separate domain. */
function siteOf(hostname: string): string {
  return hostname.split(".").slice(-2).join(".");
}

/** Throws with a plain reason when the env would serve an unsafe shim. */
export function usercontentConfig(env: Record<string, string | undefined>): UsercontentConfig {
  const rawOrigin = env.DUSK_ARTIFACTS_USERCONTENT_ORIGIN?.trim() || `http://usercontent.localhost:${DEV_PORT}`;
  const origin = webOrigin(rawOrigin);
  if (!origin) throw new Error("DUSK_ARTIFACTS_USERCONTENT_ORIGIN must be a bare origin such as https://usercontent.dusk.bot");
  const { hostname, protocol, port: originPort } = new URL(origin);
  const local = isLocalHost(hostname);
  if (protocol !== "https:" && !local) throw new Error("DUSK_ARTIFACTS_USERCONTENT_ORIGIN must be https off loopback");

  const rawMode = env.DUSK_ARTIFACTS_USERCONTENT_MODE?.trim() || "opaque";
  if (rawMode !== "opaque" && rawMode !== "site") throw new Error("DUSK_ARTIFACTS_USERCONTENT_MODE must be opaque or site");
  const mode: UsercontentMode = rawMode;

  const parents = new Set<string>(BUILT_IN_PARENT_ORIGINS);
  for (const entry of (env.DUSK_ARTIFACTS_PARENT_ORIGINS ?? "").split(",").map((part) => part.trim()).filter(Boolean)) {
    const parent = webOrigin(entry);
    if (!parent) throw new Error(`DUSK_ARTIFACTS_PARENT_ORIGINS has ${JSON.stringify(entry)}, which is not a bare origin`);
    const url = new URL(parent);
    if (url.protocol !== "https:" && !isLocalHost(url.hostname)) throw new Error(`DUSK_ARTIFACTS_PARENT_ORIGINS has ${parent}, which is not https`);
    parents.add(parent);
  }
  if (local) parents.add(`http://artifacts.localhost:${originPort || DEV_PORT}`);
  if (parents.has(origin)) throw new Error("the user-content origin cannot be its own parent");

  // site mode trusts the browser's origin isolation alone, so the shim must not share a site with any parent
  if (mode === "site" && !local) {
    for (const parent of parents) {
      if (siteOf(new URL(parent).hostname) === siteOf(hostname)) throw new Error(`site mode needs its own registrable domain, but ${hostname} shares a site with ${parent}`);
    }
  }

  const rawPort = env.DUSK_ARTIFACTS_USERCONTENT_PORT?.trim();
  const port = rawPort ? Number(rawPort) : DEV_PORT + 1;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("DUSK_ARTIFACTS_USERCONTENT_PORT must be a port number");
  return { origin, mode, parents: [...parents], host: env.DUSK_ARTIFACTS_HOST?.trim() || "127.0.0.1", port };
}

/** For server/main.ts, where one port answers both hosts: the env as usercontent-main.ts reads it, with the service's
 * own origin and mode. */
export function createUsercontentHandler(options: { env: Record<string, string | undefined>; origin: string; mode: UsercontentMode }): (req: IncomingMessage, res: ServerResponse) => void {
  return usercontentHandler(usercontentConfig({ ...options.env, DUSK_ARTIFACTS_USERCONTENT_ORIGIN: options.origin, DUSK_ARTIFACTS_USERCONTENT_MODE: options.mode }));
}

export function usercontentHandler(config: UsercontentConfig): (req: IncomingMessage, res: ServerResponse) => void {
  const page = Buffer.from(shimHtml({ parents: config.parents, mode: config.mode }));
  const pageHeaders = shimHeaders(config.parents);
  const robots = Buffer.from(USERCONTENT_ROBOTS);
  const missing = Buffer.from("Not found\n");
  return (req, res) => {
    const send = (status: number, headers: Record<string, string>, body: Buffer) => {
      res.writeHead(status, { ...headers, "content-length": String(body.length) });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    if (req.method !== "GET" && req.method !== "HEAD") {
      return send(405, { ...plainHeaders("no-store"), allow: "GET, HEAD" }, Buffer.from("Method not allowed\n"));
    }
    const path = (req.url ?? "/").split("?")[0];
    if (path === SHIM_PATH) return send(200, pageHeaders, page);
    if (path === "/robots.txt") return send(200, plainHeaders("public, max-age=3600"), robots);
    return send(404, plainHeaders("no-store"), missing);
  };
}
