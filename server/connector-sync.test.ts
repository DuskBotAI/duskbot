import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createConnectorSync } from "./connector-sync.ts";
import { McpOAuthManager } from "./mcp-oauth.ts";

const URL = "https://connect.composio.example/mcp";
let dir: string;
let clock: number;

beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "connector-sync-")); clock = 1_000; });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function holderSync() {
  return createConnectorSync({
    dataDir: dir,
    config: () => ({ mcpServers: { notion: { type: "http", url: URL, headers: {}, enabled: true } } }) as never,
    mcpConfig: {} as never,
    mcpOAuth: { syncRole: () => ({ role: "holder", access: "a1" }) } as never,
    place: { id: "here", label: "Here" },
    now: () => clock,
  });
}

describe("connector sync sign-in times", () => {
  it("stamps a sign-in made here when it is made, not when sync first sees the connector", () => {
    const sync = holderSync();
    expect(sync.list().servers[0]!.signIn.signedInAt).toBe(1_000);
    clock = 5_000;
    sync.signedIn(URL);
    expect(sync.list().servers[0]!.signIn.signedInAt).toBe(5_000);
  });

  it("says a holder's time is the one its sign-in was made at only when it was made here", () => {
    const sync = holderSync();
    expect(sync.list().servers[0]!.signIn.madeHere).toBeUndefined();
    sync.signedIn(URL);
    expect(sync.list().servers[0]!.signIn.madeHere).toBe(true);
    sync.signedOut(URL);
    expect(sync.list().servers[0]!.signIn.madeHere).toBeUndefined();
  });
});

describe("connector sync: a sign-in made after the one held here", () => {
  const signedIn = (refresh: string) => ({ url: URL, state: "signed-in" as const, tokenEndpoint: "https://auth.example/token", clientId: "c", tokens: { access: `a-${refresh}`, refresh, expiresAt: clock + 3_600_000 } });
  function cloud() {
    const mcpOAuth = new McpOAuthManager({ file: join(dir, "mcp-oauth.json") });
    const sync = createConnectorSync({
      dataDir: dir,
      config: () => ({ mcpServers: { notion: { type: "http", url: URL, headers: {}, enabled: true } } }) as never,
      mcpConfig: {} as never,
      mcpOAuth,
      place: { id: "cloud", label: "My Cloud" },
      now: () => clock,
    });
    mcpOAuth.adopt("notion", URL, signedIn("r-old"));
    sync.signedIn(URL);
    return { sync, mcpOAuth };
  }

  it("replaces it when the person made it later", () => {
    const { sync, mcpOAuth } = cloud();
    const done = sync.adopt("notion", { record: signedIn("r-new"), signedInAt: 9_000, newer: true }, null);
    expect(done).toEqual({ ok: true, body: { adopted: true } });
    expect(mcpOAuth.signInRecord("notion", URL)?.tokens?.refresh).toBe("r-new");
    const listed = sync.list().servers[0]!.signIn;
    expect([listed.role, listed.signedInAt, listed.madeHere]).toEqual(["holder", 9_000, undefined]);
  });

  it("keeps its own when the one sent was made before it, or is not said to be newer", () => {
    const { sync, mcpOAuth } = cloud();
    expect(sync.adopt("notion", { record: signedIn("r-older"), signedInAt: 500, newer: true }, null)).toEqual({ ok: true, body: { kept: true } });
    expect(sync.adopt("notion", { record: signedIn("r-unsaid"), signedInAt: 9_000 }, null)).toEqual({ ok: true, body: { kept: true } });
    expect(mcpOAuth.signInRecord("notion", URL)?.tokens?.refresh).toBe("r-old");
    expect(sync.list().servers[0]!.signIn.signedInAt).toBe(1_000);
  });
});
