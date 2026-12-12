import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDashboardApp } from "../app.ts";
import { memoryMailer } from "../auth/mail.ts";
import { answerWhenWritten, useStateBackend } from "./backend.ts";
import { createDiffBackend } from "./diff-backend.ts";
import type { WriteBatch } from "./diff-backend.ts";
import type { AppGrant, EmailStartAnswer } from "../../../../shared/account-api.ts";

describe("answers behind the database", () => {
  let dataDir: string, url: string, server: Server, time: number, app: ReturnType<typeof createDashboardApp>;
  let backend: ReturnType<typeof createDiffBackend>, written: WriteBatch[];
  let gate: Promise<void>, release: () => void;
  const hold = () => { gate = new Promise<void>(resolve => { release = resolve; }); };
  const mailer = memoryMailer();
  const call = (path: string, data?: unknown, headers: Record<string, string> = {}) => fetch(url + path, data === undefined ? { headers }
    : { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(data) });

  beforeEach(async () => {
    dataDir = mkdtempSync(join(tmpdir(), "dusk-written-test-"));
    time = Date.now(); written = []; gate = Promise.resolve(); release = () => {};
    backend = createDiffBackend({ loaded: { roots: new Map(), rows: new Map() }, log: () => {}, writer: { async write(batch) { await gate; written.push(batch); } } });
    useStateBackend(backend);
    app = createDashboardApp({ dataDir, publicUrl: "https://account.example.test", mailer, staticDir: null, now: () => time });
    server = createServer(answerWhenWritten(app.handle, () => {}, 3000));
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Fixture did not start.");
    url = `http://127.0.0.1:${address.port}`;
  });
  afterEach(async () => {
    release();
    app?.close();
    if (server) await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
    useStateBackend(null);
    rmSync(dataDir, { recursive: true, force: true });
  });

  async function appSignIn(email: string) {
    const { attempt } = await (await call("/api/cloud/app/sign-in/start", { email, deviceName: "Fixture Mac", platform: "darwin", appVersion: "1.2.3" })).json() as EmailStartAnswer;
    const code = mailer.outbox.findLast(item => item.to === email)!.text.match(/\b\d{8}\b/)![0];
    return await (await call("/api/cloud/app/sign-in/verify", { attempt, code })).json() as AppGrant;
  }

  it("answers the app's session poll while another request's write is slow, and still writes when it was last seen", async () => {
    const grant = await appSignIn("owner@example.test");
    await backend.flush(2000);
    hold();
    // someone else's sign-in changes the same store and its write hangs
    const other = call("/api/cloud/app/sign-in/start", { email: "other@example.test", deviceName: "Other", platform: "darwin", appVersion: "1.2.3" });
    await new Promise(resolve => setTimeout(resolve, 50));
    time += 61_000;
    const started = Date.now();
    const poll = await call("/api/cloud/desktop/session", undefined, { authorization: `Bearer ${grant.accessToken}` });
    expect(poll.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(1000);
    let otherDone = false;
    void other.then(() => { otherDone = true; }, () => { otherDone = true; });
    await new Promise(resolve => setTimeout(resolve, 100));
    expect(otherDone).toBe(false);
    release();
    expect((await other).status).toBe(200);
    await backend.flush(2000);
    const seen = written.flatMap(batch => [...batch.collections.values()].flatMap(ops => ops.upserts.map(row => row.doc))).filter(doc => doc.lastSeenAt === time);
    expect(seen).toHaveLength(1);
  });

  it("holds a sign-in's answer until the new session is written", async () => {
    hold();
    const { attempt } = await (async () => {
      const start = call("/api/cloud/app/sign-in/start", { email: "owner@example.test", deviceName: "Fixture Mac", platform: "darwin", appVersion: "1.2.3" });
      await new Promise(resolve => setTimeout(resolve, 50));
      release();
      return await (await start).json() as EmailStartAnswer;
    })();
    hold();
    const code = mailer.outbox.findLast(item => item.to === "owner@example.test")!.text.match(/\b\d{8}\b/)![0];
    let answered = false;
    const verify = call("/api/cloud/app/sign-in/verify", { attempt, code }).then(response => { answered = true; return response; });
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(answered).toBe(false);
    const before = written.length;
    release();
    expect((await verify).status).toBe(200);
    expect(written.length).toBeGreaterThan(before);
  });
});
