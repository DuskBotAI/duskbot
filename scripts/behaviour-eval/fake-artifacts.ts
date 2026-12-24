// A fake artifacts service for the artifacts suite: the sandbox server is handed a desktop sign-in that points here
// (fake-artifacts-access.mjs), so create_artifact, update_artifact and list_artifacts run the real harness route and
// client end to end and only the remote store is in memory. It answers the bot routes the way
// server/artifacts/client.ts reads them, and checks baseVersion like the real service (409 with head).
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

export interface FakeArtifact { id: string; title: string; kind: "doc" | "app"; format: string; head: number; content: string; createdAt: number; updatedAt: number; by?: string }
export interface FakeArtifacts { url: string; artifacts: Map<string, FakeArtifact>; reset(): void; seed(input: { title: string; content: string; by: string }): FakeArtifact; close(): Promise<void> }

const id = () => `a${Array.from(randomBytes(21), (b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("")}`;

/** A token the harness accepts as a desktop sign-in (shape and `exp` only; the fake does not check the signature). */
export function fakeArtifactToken(): string {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 86_400 })).toString("base64url");
  return `dusk_ar_${payload}.${"x".repeat(86)}`;
}

export async function startFakeArtifacts(): Promise<FakeArtifacts> {
  const artifacts = new Map<string, FakeArtifact>();
  let url = "";
  const meta = (a: FakeArtifact) => ({ id: a.id, title: a.title, kind: a.kind, format: a.format, head: a.head, url: `${url}/a/${a.id}`,
    share: { level: "private" }, createdBy: a.by ? { kind: "person", name: a.by } : { kind: "bot", botName: "Sage" }, createdAt: a.createdAt, updatedAt: a.updatedAt });
  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      const send = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
      if (!String(req.headers.authorization ?? "").startsWith("Bearer dusk_ar_")) return send(401, { message: "signed out" });
      let body: Record<string, unknown> = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { return send(400, { message: "bad json" }); }
      const path = (req.url ?? "/").split("?")[0]!;
      const one = /^\/v1\/bot\/artifacts\/(a[a-z0-9]{21})$/.exec(path);
      if (path === "/v1/bot/artifacts" && req.method === "POST") {
        const now = Date.now(), a: FakeArtifact = { id: id(), title: String(body.title), kind: body.kind === "app" ? "app" : "doc", format: String(body.format), head: 1, content: String(body.content), createdAt: now, updatedAt: now };
        artifacts.set(a.id, a);
        return send(201, { artifact: meta(a), version: 1 });
      }
      if (path === "/v1/bot/artifacts" && req.method === "GET") return send(200, { artifacts: [...artifacts.values()].sort((x, y) => y.updatedAt - x.updatedAt).map(meta), next: null });
      const a = one ? artifacts.get(one[1]!) : undefined;
      if (!a) return send(404, { message: "There is no such artifact." });
      if (req.method === "GET") return send(200, { artifact: meta(a), version: a.head, content: a.content });
      if (req.method === "PUT") {
        if (Number.isSafeInteger(body.baseVersion) && body.baseVersion !== a.head) return send(409, { message: "newer version", head: a.head });
        if (typeof body.title === "string") a.title = body.title;
        if (typeof body.content === "string") a.content = body.content;
        a.head += 1;
        a.updatedAt = Date.now();
        return send(200, { artifact: meta(a), version: a.head });
      }
      return send(405, { message: "method" });
    });
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const seed = (input: { title: string; content: string; by: string }) => {
    const now = Date.now() - 86_400_000, a: FakeArtifact = { id: id(), title: input.title, kind: "doc", format: "pm", head: 1, content: input.content, createdAt: now, updatedAt: now, by: input.by };
    artifacts.set(a.id, a);
    return a;
  };
  return { url, artifacts, seed, reset: () => artifacts.clear(), close: () => new Promise((done) => server.close(() => done())) };
}
