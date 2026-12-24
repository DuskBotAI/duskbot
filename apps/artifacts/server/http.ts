import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  status: number;
  code: string;
  fields?: Record<string, unknown>;
  constructor(status: number, code: string, message: string, fields?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export const fail = (status: number, code: string, message: string, fields?: Record<string, unknown>): never => { throw new HttpError(status, code, message, fields); };

export function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "content-length": Buffer.byteLength(text), ...headers });
  res.end(text);
}

export function sendBytes(res: ServerResponse, status: number, body: Buffer | string, headers: Record<string, string>) {
  const data = typeof body === "string" ? Buffer.from(body) : body;
  res.writeHead(status, { "cache-control": "no-store", "content-length": data.length, ...headers });
  res.end(data);
}

export function redirect(res: ServerResponse, location: string) {
  res.writeHead(302, { location, "cache-control": "no-store", "content-length": 0 });
  res.end();
}

/** A JSON object body, refused past `maxBytes` before it is all read. */
export async function readJson(req: IncomingMessage, maxBytes: number): Promise<Record<string, unknown>> {
  const type = req.headers["content-type"] ?? "";
  if (!/^application\/json\s*(;|$)/i.test(type)) fail(415, "invalid", "Send JSON.");
  const declared = Number(req.headers["content-length"] ?? 0);
  if (declared > maxBytes) fail(413, "too_large", "That is too large.");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > maxBytes) { req.resume(); fail(413, "too_large", "That is too large."); }
    chunks.push(chunk as Buffer);
  }
  let value: unknown;
  try { value = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch { fail(400, "invalid", "The request body is not valid JSON."); }
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(400, "invalid", "The request body must be a JSON object.");
  return value as Record<string, unknown>;
}

export type Handler<C> = (ctx: C, params: Record<string, string>) => Promise<void> | void;
export interface Route<C> { method: string; pattern: RegExp; keys: string[]; handler: Handler<C> }

/** `/v1/artifacts/:id` into a matcher; a parameter is one path segment. */
export function route<C>(method: string, path: string, handler: Handler<C>): Route<C> {
  const keys: string[] = [];
  const source = path.split("/").map(part => {
    if (!part.startsWith(":")) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    keys.push(part.slice(1));
    return "([^/]+)";
  }).join("/");
  return { method, pattern: new RegExp(`^${source}$`), keys, handler };
}

export function match<C>(routes: Route<C>[], method: string, path: string): { route: Route<C>; params: Record<string, string> } | "method" | null {
  let pathMatched = false;
  for (const item of routes) {
    const found = item.pattern.exec(path);
    if (!found) continue;
    pathMatched = true;
    if (item.method !== method) continue;
    const params: Record<string, string> = {};
    try { item.keys.forEach((key, i) => { params[key] = decodeURIComponent(found[i + 1]!); }); } catch { return null; }
    return { route: item, params };
  }
  return pathMatched ? "method" : null;
}
