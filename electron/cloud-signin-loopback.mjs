import { createServer } from "node:http";

/** shared/account-api.ts DESKTOP_HOP_PATH */
export const DESKTOP_HOP_PATH = "/dusk-signin";
const CODE = /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/;
const GRANT = /^[A-Za-z0-9_-]{43}$/;

/** A one-off listener on 127.0.0.1 for one browser sign-in (RFC 8252 loopback redirect): once the person signs in, the website
 * sends the browser here with the sign-in's code and a one-time grant, so no page asks them to approve this computer.
 * `accept` gets { code, grant } and answers the address to send the browser back to, or null for a request that isn't this
 * sign-in's. One request is handled at a time; the listener ends with close() or after `ttlMs`. */
export async function openSignInLoopback({ path, accept, ttlMs, create = createServer }) {
  let busy = false, port = 0, ended = false;
  const server = create((req, res) => {
    const plain = (status, extra = {}) => {
      res.writeHead(status, { "cache-control": "no-store", "referrer-policy": "no-referrer", "content-type": "text/plain; charset=utf-8", connection: "close", ...extra });
      res.end(status === 302 ? "" : "Not found", () => { if (ended) server.closeAllConnections?.(); });
    };
    let url;
    try { url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`); } catch { return plain(404); }
    // a page that rebinds its own name to 127.0.0.1 arrives with that name as its Host: only the address itself counts
    const code = url.searchParams.get("code") ?? "", grant = url.searchParams.get("grant") ?? "";
    if (req.method !== "GET" || req.headers.host !== `127.0.0.1:${port}` || url.pathname !== path || !CODE.test(code) || !GRANT.test(grant) || busy || ended) return plain(404);
    busy = true;
    Promise.resolve().then(() => accept({ code, grant })).then(
      location => { busy = false; if (typeof location === "string" && /^https?:\/\//.test(location)) plain(302, { location }); else plain(404); },
      () => { busy = false; plain(404); });
  });
  server.on("clientError", (_error, socket) => { socket.destroy(); });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", () => { server.off("error", reject); resolve(); }); });
  port = server.address().port;
  const timer = setTimeout(() => close(), ttlMs);
  timer.unref?.();
  server.unref?.();
  function close() {
    if (ended) return;
    ended = true; clearTimeout(timer);
    server.close();
    // a sign-in that ends while its own redirect is being answered: that answer still goes out
    if (!busy) server.closeAllConnections?.();
  }
  return { port, close };
}
/** the listener for one sign-in, or null when there is none (none allowed, or no port would open): the website then shows its
 *  approve page instead */
export async function listenForHop(open, options) {
  if (!open) return null;
  try { return await open(options); } catch { options.warn?.("cloud sign-in: no same-computer listener, the website will ask to approve"); return null; }
}
