import { afterEach, describe, expect, it } from "vitest";
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { signedPayload } from "../../../shared/dashboard-protocol.ts";
import { createDashboardApp } from "./app.ts";
import { useStateBackend, type StateBackend } from "./persistence/backend.ts";
import { createDiffBackend } from "./persistence/diff-backend.ts";
import { memoryMailer } from "./auth/mail.ts";

const STORE = 3_000, REQUESTS = 40, DAY = 86_400_000;
const sha = (value: string) => createHash("sha256").update(value).digest("hex");

/** counts every walk or copy (array methods and iteration) of the array at `holder[field]`, and of every array assigned there
 *  later; the counters are non-enumerable, so nothing written changes */
function counted(holder: Record<string, unknown>, field: string) {
  const count = { walks: 0 };
  const prototype = Array.prototype as unknown as Record<PropertyKey, (...args: unknown[]) => unknown>;
  const watch = (rows: unknown[]) => {
    for (const name of ["filter", "map", "find", "findIndex", "some", "every", "forEach", "includes", "indexOf", "reduce", "slice", "concat", "flatMap", Symbol.iterator] as PropertyKey[]) {
      const original = prototype[name]!;
      Object.defineProperty(rows, name, { enumerable: false, configurable: true, value(this: unknown[], ...args: unknown[]) { count.walks++; return original.apply(this, args); } });
    }
    return rows;
  };
  let rows = watch(holder[field] as unknown[]);
  Object.defineProperty(holder, field, { enumerable: true, configurable: true, get: () => rows, set: (next: unknown[]) => { rows = watch(next); } });
  return count;
}

describe("work per request against a large store", () => {
  const cleanup: Array<() => unknown> = [];
  afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); useStateBackend(null); });

  async function fixture() {
    const dir = mkdtempSync(join(tmpdir(), "dusk-request-work-")); cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
    let time = Date.UTC(2026, 11, 1, 12);
    const accounts = Array.from({ length: STORE }, (_, i) => ({ id: `acct_${i}`, email: `person${i}@example.com`, name: null, createdAt: time - 30 * DAY }));
    const appTokens: string[] = [];
    const sessions = accounts.map((account, i) => {
      const token = `omc_${randomBytes(32).toString("base64url")}`;
      if (i < REQUESTS) appTokens.push(token);
      return { id: `ses_${i}`, accountId: account.id, tokenHash: sha(token), kind: "desktop", name: "Mac", platform: "darwin", appVersion: "0.2.31", createdAt: time - DAY, lastSeenAt: time, expiresAt: i === 0 ? time + 2_000 : time + 60 * DAY };
    });

    const keys: Array<{ id: string; key: KeyObject }> = [];
    const workspaces = accounts.map((account, i) => {
      const pair = i < REQUESTS ? generateKeyPairSync("ed25519") : null, id = `ws_${i}`;
      if (pair) keys.push({ id, key: pair.privateKey });
      return { id, publicKey: pair ? pair.publicKey.export({ type: "spki", format: "der" }).toString("base64") : `key${i}`, ownerAccountId: account.id, claimHash: null, claimExpiresAt: 0,
        name: `computer ${i}`, kind: "mac", version: "0.2.31", connectedAt: time - DAY, lastReportAt: null, lastSeq: 0, lastSeqAt: 0, report: null, sectionAt: {} };
    });
    let n = 0;
    const rows = (list: Array<Record<string, unknown>>) => list.map(row => ({ ...row, _id: row.id as string, _n: ++n }));
    const backend = createDiffBackend({ loaded: { roots: new Map([["auth", { _id: "auth" }], ["state", { _id: "state", accounts: [], sessions: [] }]]),
      rows: new Map([["accounts", rows(accounts)], ["sessions", rows(sessions)], ["identities", []], ["workspaces", rows(workspaces)], ["workspace_accounts", []], ["workspace_commands", []]]) },
      writer: { async write() {} }, log: () => {} });
    const opened = new Map<string, Record<string, unknown>>();
    const capturing: StateBackend = { ...backend, open(name, initial, valid) { const handle = backend.open(name, initial, valid); opened.set(name, handle.state as Record<string, unknown>); return handle; } };
    useStateBackend(capturing);
    const app = createDashboardApp({ dataDir: dir, publicUrl: "http://dashboard.test", mailer: memoryMailer(), staticDir: null, now: () => time });
    cleanup.push(() => app.close());
    const server: Server = createServer(app.handle);
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    cleanup.push(() => new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }));
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    let nonce = 0;
    const wait = (k: number) => {
      const { id, key } = keys[k]!, path = "/v1/wait?wait=1", at = time + nonce++;
      const signature = sign(null, Buffer.from(signedPayload("GET", path, at, sha(""))), key).toString("base64");
      return fetch(`${url}${path}`, { headers: { "x-dusk-workspace": id, "x-dusk-time": String(at), "x-dusk-signature": signature } });
    };
    const session = (k: number) => fetch(`${url}/api/cloud/desktop/session`, { headers: { authorization: `Bearer ${appTokens[k]}` } });
    return { wait, session, advance: (ms: number) => { time += ms; }, sessions: () => counted(opened.get("auth")!, "sessions"), workspaces: () => counted(opened.get("state")!, "workspaces") };
  }

  it("answers app session reads without walking or copying every session per read", async () => {
    const { session, sessions } = await fixture();
    expect((await session(0)).status).toBe(200);
    const count = sessions();
    for (let k = 1; k < REQUESTS; k++) expect((await session(k)).status).toBe(200);
    expect(count.walks).toBeLessThanOrEqual(3);
  });

  it("refuses a session that expired since the last sweep", async () => {
    const { session, advance } = await fixture();
    expect((await session(1)).status).toBe(200);
    advance(3_000);
    expect((await session(0)).status).toBe(401);
    expect((await session(1)).status).toBe(200);
  });

  it("answers workspace waits without walking or copying every workspace per wait", async () => {
    const { wait, workspaces } = await fixture();
    expect((await wait(0)).status).toBe(200);
    const count = workspaces();
    const answers = await Promise.all(Array.from({ length: REQUESTS }, (_, k) => wait(k)));
    expect(answers.map(answer => answer.status)).toEqual(Array(REQUESTS).fill(200));
    expect(count.walks).toBeLessThanOrEqual(3);
  });
});
