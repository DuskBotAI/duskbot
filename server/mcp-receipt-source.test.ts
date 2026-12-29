import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BOX_BROKER_PORT, type BoxBroker } from "./bot-box/box.ts";
import { brokerRemoteMcp, forgetBrokeredMcp, retryBrokeredMcp } from "./bot-box/broker-mcp.ts";
import { openCredentialBroker, type CredentialBroker } from "./bot-box/broker.ts";
import type { RemoteMcpSpec } from "./contracts.ts";
import { McpOAuthManager } from "./mcp-oauth.ts";
import { engineMcpSignIn } from "./mcp-oauth-proxy.ts";
import { mcpReceiptDigest, mcpReceiptSource } from "./mcp-receipt-source.ts";

const URL_A = "https://docs.example/mcp";
const DIGEST = /^[A-Za-z0-9+/]{43}=$/;
const TURN = { botId: "b1", threadId: "t1" };
const spec = (url = URL_A, headers: Record<string, string> = {}): RemoteMcpSpec => ({ type: "http", url, headers });

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "dusk-receipt-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function signedIn(person: string, access: string, url = URL_A): McpOAuthManager {
  const manager = new McpOAuthManager({ file: join(dir, `${person}.json`) });
  signIn(manager, access, url);
  return manager;
}
/** Every sign-in shares one issuer and client id, as an app registered in advance does. */
function signIn(manager: McpOAuthManager, access: string, url = URL_A): void {
  manager.adopt("docs", url, { url, state: "signed-in", issuer: "https://issuer.example", clientId: "shared-app", tokens: { access } }, () => true);
}
const proxied = async (manager: McpOAuthManager, server = spec()) => (await engineMcpSignIn({ docs: server }, manager, 1234)).docs!;

describe("the receipt source of a signed-in server", () => {
  it("stays the same across a sign-in's turns and never shows in the descriptor", async () => {
    const manager = signedIn("ada", "ada-token");
    const first = await proxied(manager), next = await proxied(manager);
    expect(mcpReceiptSource(first)).toMatch(DIGEST);
    expect(mcpReceiptSource(next)).toBe(mcpReceiptSource(first));
    expect(Reflect.ownKeys(first).sort()).toEqual(["headers", "type", "url"]);
    expect(mcpReceiptSource({ ...first }), "a copy proves nothing").toBeUndefined();
    expect(mcpReceiptSource(spec()), "nor does a server nothing wrapped").toBeUndefined();
  });

  it("changes with the account, though the address and the client id do not", async () => {
    const manager = signedIn("ada", "first-account");
    const before = await proxied(manager);
    await manager.signOut("docs", URL_A);
    signIn(manager, "second-account");
    const after = await proxied(manager);
    expect(after).toEqual(before);
    expect(mcpReceiptSource(after)).not.toBe(mcpReceiptSource(before));
  });

  it("differs between members, upstreams and the server's own headers", async () => {
    const ada = signedIn("ada", "same-text"), cleo = signedIn("cleo", "same-text");
    const elsewhere = signedIn("ada-elsewhere", "same-text", "https://other.example/mcp");
    const sources = [
      await proxied(ada), await proxied(cleo), await proxied(elsewhere, spec("https://other.example/mcp")), await proxied(ada, spec(URL_A, { "x-workspace": "two" })),
    ].map(mcpReceiptSource);
    expect(sources).not.toContain(undefined);
    expect(new Set(sources).size).toBe(sources.length);
  });

  it("is the same after the whole proxy starts again on the same store, though its address is not", async () => {
    const before = await proxied(signedIn("ada", "ada-token"));
    signedIn("cleo", "cleo-token");
    vi.resetModules();
    const [proxy, receipt, oauth] = [await import("./mcp-oauth-proxy.ts"), await import("./mcp-receipt-source.ts"), await import("./mcp-oauth.ts")];
    const restarted = async (person: string) => (await proxy.engineMcpSignIn({ docs: spec() }, new oauth.McpOAuthManager({ file: join(dir, `${person}.json`) }), 1234)).docs!;
    const ada = await restarted("ada");
    expect(ada).not.toEqual(before);
    expect(receipt.mcpReceiptSource(ada)).toBe(mcpReceiptSource(before));
    expect(receipt.mcpReceiptSource(await restarted("cleo")), "another member").not.toBe(mcpReceiptSource(before));
  });

  it("never takes a name another place sent, even that of the sign-in it replaces", async () => {
    const manager = signedIn("ada", "first-account");
    const held = manager.signInRecord("docs", URL_A)!, before = mcpReceiptSource(await proxied(manager));
    manager.adopt("docs", URL_A, { ...held, tokens: { access: "second-account" } }, () => true);
    expect(manager.receiptId("docs", URL_A)).toBeDefined();
    expect(manager.receiptId("docs", URL_A)).not.toBe(held.receiptId);
    expect(mcpReceiptSource(await proxied(manager))).not.toBe(before);
  });

  it("keeps its name when the sign-in moves out and its token stays lent, and takes a new one for each token lent here", async () => {
    const manager = signedIn("ada", "ada-token");
    const before = mcpReceiptSource(await proxied(manager));
    manager.keepAsLent("docs", URL_A, "My Cloud", 1);
    expect(mcpReceiptSource(await proxied(manager))).toBe(before);
    const seen = [before];
    for (const access of ["lent-one", "lent-two"]) {
      manager.borrow("docs", URL_A, { access, from: "My Cloud", grantAt: 1 });
      seen.push(mcpReceiptSource(await proxied(manager)));
    }
    expect(seen).not.toContain(undefined);
    expect(new Set(seen).size).toBe(3);
  });

  it("has no name once the sign-in is gone or refused", () => {
    const manager = signedIn("ada", "ada-token");
    manager.markNeedsSignIn("docs", URL_A);
    expect(manager.receiptId("docs", URL_A)).toBeUndefined();
    expect(manager.receiptId("docs", "https://other.example/mcp")).toBeUndefined();
  });
});

describe.skipIf(process.platform === "win32")("the receipt source of a brokered server", () => {
  const open: CredentialBroker[] = [];
  afterEach(async () => { await Promise.all(open.splice(0).map((one) => one.close())); forgetBrokeredMcp(); });
  const startBroker = async (): Promise<BoxBroker> => {
    const credentials = await openCredentialBroker({ socketPath: join(dir, `b${open.length}.sock`) });
    open.push(credentials);
    return { port: BOX_BROKER_PORT, mintForThread: credentials.mintForThread, touchThread: credentials.touchThread, revokeThread: credentials.revokeThread, lookup: credentials.lookup };
  };
  const brokered = (server: RemoteMcpSpec, broker: BoxBroker, turn = TURN) => brokerRemoteMcp({ docs: server }, turn, broker).docs as RemoteMcpSpec;

  it("survives a new grant and a new broker, whose addresses differ", async () => {
    const broker = await startBroker(), server = spec(URL_A, { authorization: "Bearer own-key" });
    const first = brokered(server, broker);
    retryBrokeredMcp(TURN, ["docs"]);
    const regranted = brokered({ ...server }, broker);
    forgetBrokeredMcp();
    const restarted = brokered({ ...server }, await startBroker());
    expect(new Set([first.url, regranted.url, restarted.url]).size).toBe(3);
    expect(mcpReceiptSource(first)).toMatch(DIGEST);
    expect([regranted, restarted].map(mcpReceiptSource)).toEqual([mcpReceiptSource(first), mcpReceiptSource(first)]);
  });

  it("is the direct server's own digest, whatever order its headers were saved in", async () => {
    const broker = await startBroker();
    const one = brokered(spec(URL_A, { authorization: "Bearer own-key", "x-workspace": "two" }), broker);
    const other = brokered({ headers: { "x-workspace": "two", authorization: "Bearer own-key" }, url: URL_A, type: "http" }, broker);
    expect(mcpReceiptSource(other)).toBe(mcpReceiptSource(one));
    expect(mcpReceiptSource(one)).toBe(mcpReceiptDigest(spec(URL_A, { "x-workspace": "two", authorization: "Bearer own-key" })));
  });

  it("changes with the key, a header or the upstream", async () => {
    const broker = await startBroker();
    const sources = [
      spec(URL_A, { authorization: "Bearer ada" }), spec(URL_A, { authorization: "Bearer cleo" }),
      spec(URL_A, { authorization: "Bearer ada", "x-workspace": "two" }), spec("https://other.example/mcp", { authorization: "Bearer ada" }),
    ].map((server) => mcpReceiptSource(brokered(server, broker)));
    expect(sources).not.toContain(undefined);
    expect(new Set(sources).size).toBe(sources.length);
  });

  it("carries a sign-in through: the same across grants, another for another account behind the same grant", async () => {
    const broker = await startBroker(), manager = signedIn("ada", "first-account");
    const first = brokered(await proxied(manager) as RemoteMcpSpec, broker);
    retryBrokeredMcp(TURN, ["docs"]);
    const regranted = brokered(await proxied(manager) as RemoteMcpSpec, broker);
    expect(regranted.url).not.toBe(first.url);
    expect(mcpReceiptSource(regranted)).toBe(mcpReceiptSource(first));
    signIn(manager, "second-account");
    const switched = brokered(await proxied(manager) as RemoteMcpSpec, broker);
    expect(switched.url).toBe(regranted.url);
    expect(mcpReceiptSource(switched)).toMatch(DIGEST);
    expect(mcpReceiptSource(switched)).not.toBe(mcpReceiptSource(regranted));
  });
});
