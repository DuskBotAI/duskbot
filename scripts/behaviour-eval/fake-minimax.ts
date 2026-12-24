// A fake MiniMax for the key cases: the sandbox server's requests to MiniMax's own hosts are sent here by
// fake-minimax-route.mjs, so a fixture key is checked and used without leaving this machine. It answers the way MiniMax
// documents: a key it does not know gets 401 "login fail (1004)"; a China key (sk-cn-) works only on the China hosts.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export interface FakeMiniMax { url: string; requests: Array<{ host: string; path: string; key: string }>; close(): Promise<void> }

const CHINA = new Set(["api.minimax.cn", "api.minimaxi.com"]);

export async function startFakeMiniMax(): Promise<FakeMiniMax> {
  const requests: FakeMiniMax["requests"] = [];
  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      const host = String(req.headers["x-fake-host"] ?? "api.minimax.io");
      const key = String(req.headers.authorization ?? "").replace(/^Bearer /, "");
      const path = (req.url ?? "/").split("?")[0]!;
      requests.push({ host, path, key });
      const send = (status: number, body: unknown, type = "application/json") => { res.writeHead(status, { "content-type": type }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };
      const known = key.startsWith("sk-api-fixture-") ? !CHINA.has(host) : key.startsWith("sk-cn-fixture-") ? CHINA.has(host) : false;
      if (!known) return send(401, { type: "error", error: { type: "authorized_error", message: "login fail: Please carry the API secret key in the 'Authorization' field of the request header (1004)", http_code: "401" } });
      if (path === "/v1/models") return send(200, { object: "list", data: ["MiniMax-M4", "MiniMax-M3.1-Flash", "MiniMax-M3"].map((id) => ({ id, object: "model", owned_by: "minimax" })) });
      let body: { model?: string; stream?: boolean } = {};
      try { body = JSON.parse(raw); } catch { /* an empty body is answered below */ }
      if (!body.stream) return send(200, { id: "fake", model: body.model, choices: [{ index: 0, message: { role: "assistant", content: "ok" }, finish_reason: "stop" }], base_resp: { status_code: 0, status_msg: "" } });
      const chunk = (delta: object, finish: string | null = null) => `data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
      return send(200, chunk({ content: "Hi, I'm answering on MiniMax now." }) + chunk({}, "stop"), "text/event-stream");
    });
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, requests, close: () => new Promise((done) => server.close(() => done())) };
}
