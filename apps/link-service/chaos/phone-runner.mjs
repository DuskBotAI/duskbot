// the phone side of a chaos run: the phone app's own relay transport (src/mobile/transport/relay.ts) on a channel the
// stand-in server handed out, behind a small local http server so the run's probe talks to it like to the desktop's.
// DUSK_CHAOS_PHONE_RELAY runs another relay.ts (an older one, to compare)
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

const { open } = await import(process.env.DUSK_CHAOS_PHONE_RELAY ? pathToFileURL(process.env.DUSK_CHAOS_PHONE_RELAY).href : "../../../src/mobile/transport/relay.ts");
let channel = null, server = null, linked = null;
const timing = process.env.DUSK_CHAOS_RELAY_AHEAD_MS ? { aheadMs: Number(process.env.DUSK_CHAOS_RELAY_AHEAD_MS) } : undefined;
/** one request on `on`, timed: what the person waits for, or the error they see */
async function timed(on, path) {
  const started = Date.now();
  try {
    const answer = await on.request("GET", path, { accept: "*/*" }, null, AbortSignal.timeout(60_000));
    await answer.arrayBuffer();
    return { ok: answer.status === 200, ms: Date.now() - started, status: answer.status };
  } catch (error) { return { ok: false, ms: Date.now() - started, error: String(error?.message ?? error) }; }
}
const ops = {
  /** a phone opening the app again: its channel replaced by a fresh one, and that one's first answer. a phone has one
   * channel at a time; two reading the same queue would take each other's frames */
  async cold({ path = "/api/ping" } = {}) {
    channel?.close();
    channel = open(linked.base, linked.id, linked.token, Buffer.from(linked.key, "base64url"), undefined, timing);
    return timed(channel, path);
  },
  /** a request on the running channel */
  timed({ path = "/api/ping" } = {}) { return timed(channel, path); },
  async start({ base, id, token, key }) {
    linked = { base, id, token, key };
    channel = open(base, id, token, Buffer.from(key, "base64url"), undefined, timing);
    server = createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const abort = new AbortController();
      res.on("close", () => abort.abort());
      try {
        const answer = await channel.request(req.method, req.url, { accept: req.headers.accept ?? "*/*" }, chunks.length ? new Uint8Array(Buffer.concat(chunks)) : null, abort.signal);
        res.writeHead(answer.status, Object.fromEntries(answer.headers));
        if (answer.body) for await (const part of answer.body) res.write(part);
        res.end();
      } catch (error) {
        if (!res.headersSent) { res.writeHead(502, { "content-type": "application/json" }); res.end(JSON.stringify({ error: String(error?.message ?? error) })); }
        else res.destroy();
      }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    return { origin: `http://127.0.0.1:${server.address().port}` };
  },
  nudge() { return { ok: true }; },
  useProxy() { return { ok: true }; },
  node() { return { node: null }; },
  async close() { channel?.close(); server?.close(); return { ok: true }; },
};
process.on("message", (message) => {
  if (!message || message.chaos || !ops[message.op]) return;
  Promise.resolve().then(() => ops[message.op](message.data)).then(
    (data) => process.send({ seq: message.seq, data }),
    (error) => process.send({ seq: message.seq, error: error?.message ?? String(error) }),
  );
});
