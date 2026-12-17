import { describe, expect, it } from "vitest";
import { recoverDesktopOwner } from "./desktop-owner";
import type { SessionState } from "./session";

const refused: SessionState = { kind: "unauthenticated", error: "unauthorized: this browser is not signed in" };
const owner = { kind: "loopback" } as SessionState;
const noWait = () => Promise.resolve();

describe("recoverDesktopOwner", () => {
  it("pairs as before when the page is not the desktop app's own server", async () => {
    expect(await recoverDesktopOwner(undefined, async () => owner, noWait)).toBe("pair");
    expect(await recoverDesktopOwner({ ownerResync: async () => null }, async () => owner, noWait)).toBe("pair");
  });

  it("hands the key over again and opens once the server lets the window in", async () => {
    let sent = 0;
    const reads = [refused, owner];
    const result = await recoverDesktopOwner({ ownerResync: async () => { sent++; return true; } }, async () => reads.shift() ?? owner, noWait);
    expect(result).toBe(owner);
    expect(sent).toBe(2);
  });

  it("gives up after a few tries, so the window offers a restart instead of a pairing form", async () => {
    let sent = 0;
    const result = await recoverDesktopOwner({ ownerResync: async () => { sent++; return true; } }, async () => refused, noWait);
    expect(result).toBe("refused");
    expect(sent).toBe(4);
  });

  it("waits while the server is still starting, then opens once main can hand it the key", async () => {
    const answers = [false, false, false, true];
    let reads = 0;
    const result = await recoverDesktopOwner({ ownerResync: async () => answers.shift() ?? true }, async () => (++reads, owner), noWait);
    expect(result).toBe(owner);
    expect(reads).toBe(1);
  });

  it("stops waiting on a server that never finishes starting", async () => {
    let waited = 0;
    const result = await recoverDesktopOwner({ ownerResync: async () => false }, async () => refused, async (ms) => { waited += ms; });
    expect(result).toBe("refused");
    expect(waited).toBeGreaterThanOrEqual(90_000);
  });

  it("pairs as before at once when main can't answer, instead of waiting for a server that is not starting", async () => {
    let waited = 0;
    const result = await recoverDesktopOwner({ ownerResync: () => Promise.reject(new Error("No handler registered")) }, async () => refused, async (ms) => { waited += ms; });
    expect(result).toBe("pair");
    expect(waited).toBe(0);
  });
});
