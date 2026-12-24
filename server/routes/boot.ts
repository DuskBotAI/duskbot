import { ServerResponse, type IncomingMessage } from "node:http";
import type { BootRefusal, BootReply } from "../../shared/boot.ts";
import { PASS, type RouteHandler } from "./table.ts";

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => unknown;

function withQuery(path: string, query: URLSearchParams, names: readonly string[]): string {
  const kept = new URLSearchParams();
  for (const name of names) {
    const value = query.get(name);
    if (value !== null) kept.set(name, value);
  }
  const search = kept.toString();
  return search ? `${path}?${search}` : path;
}

/** `path` read through the whole request handler as this request's own GET, so it passes the same sign-in, visibility
 * and refusals as when the client asks for it alone. Its response ends as a real one does ("finish", then "close"), so
 * what the handler holds open until then (the Cloud home's in-flight count) is let go. */
async function readPart(req: IncomingMessage, path: string, handle: RequestHandler): Promise<unknown> {
  try {
    const sub: IncomingMessage = Object.create(req);
    sub.url = path;
    sub.method = "GET";
    const res = new ServerResponse(sub);
    let body: string | undefined;
    res.end = ((chunk?: string | Uint8Array) => {
      body = typeof chunk === "string" ? chunk : Buffer.from(chunk ?? []).toString("utf8");
      return res;
    }) as ServerResponse["end"];
    try {
      await handle(sub, res);
    } finally {
      if (body !== undefined) res.emit("finish");
      res.emit("close");
    }
    if (body === undefined) return { refused: 500, error: `${path} sent no reply` } satisfies BootRefusal;
    const answer: unknown = JSON.parse(body);
    if (res.statusCode >= 200 && res.statusCode < 300) return answer;
    const error = answer && typeof answer === "object" && "error" in answer && typeof answer.error === "string" ? answer.error : undefined;
    return { refused: res.statusCode, ...(error ? { error } : {}) } satisfies BootRefusal;
  } catch (error) {
    return { refused: 500, error: error instanceof Error ? error.message : String(error) } satisfies BootRefusal;
  }
}

/** `GET /api/boot`: see BootReply. `handle` is the server's own request handler. */
export function createBootRoutes(handle: RequestHandler): RouteHandler {
  return async ({ req, res, url, path, method, json }) => {
    if (method !== "GET" || path !== "/api/boot") return PASS;
    const read = (part: string) => readPart(req, part, handle);
    const [chat, instances, config, routines, notifications, webhooks] = await Promise.all([
      read(withQuery("/api/bots", url.searchParams, ["messages", "selected"])),
      read("/api/instances"),
      read("/api/config"),
      read(withQuery("/api/routines", url.searchParams, ["since"])),
      read("/api/notifications"),
      read("/api/webhooks"),
    ]);
    const reply: BootReply = { chat, instances, config, routines, notifications, webhooks };
    return json(res, 200, reply);
  };
}
