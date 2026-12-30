import { describe, expect, it } from "vitest";
import { connectorOperationScope } from "./chat-mcp-tools.ts";

const source = "base-source";
const mount = (backend: string, accounts: Record<string, string>, nonce: string) => ({ receipt: { backend, accounts }, nonce });
const gmailSend = [{ slug: "GMAIL_SEND_EMAIL" }];

describe("connectorOperationScope", () => {
  it("is stable across mounts of the same backend with the same accounts", () => {
    const a = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const b = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-b"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(a).toBe(b);
  });

  it("changes when the account behind the same app is replaced", () => {
    const before = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const after = connectorOperationScope(source, mount("backend-1", { gmail: "acct-2" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(before).not.toBe(after);
  });

  it("changes when the same accounts move to a replacement installation", () => {
    const before = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const after = connectorOperationScope(source, mount("backend-2", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(before).not.toBe(after);
  });

  it("never matches another mount when the called app's account is unknown", () => {
    const first = connectorOperationScope(source, mount("backend-1", {}, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const second = connectorOperationScope(source, mount("backend-1", {}, "nonce-b"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(first).not.toBe(second);
  });

  it("stays stable within one mount even when the account is unknown, so a same-turn retry reads consistently", () => {
    const identity = mount("backend-1", {}, "nonce-a");
    const first = connectorOperationScope(source, identity, "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const second = connectorOperationScope(source, identity, "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(first).toBe(second);
  });

  it("keeps a known app's scope stable across mounts even while another app's account is unknown", () => {
    const a = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const b = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-b"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(a).toBe(b);
  });

  it("treats connection management with no resolved app as unknown identity", () => {
    const first = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MANAGE_CONNECTIONS", []);
    const second = connectorOperationScope(source, mount("backend-1", { gmail: "acct-1" }, "nonce-b"), "COMPOSIO_MANAGE_CONNECTIONS", []);
    expect(first).not.toBe(second);
  });

  it("never matches a different base source even with identical accounts", () => {
    const a = connectorOperationScope("source-a", mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    const b = connectorOperationScope("source-b", mount("backend-1", { gmail: "acct-1" }, "nonce-a"), "COMPOSIO_MULTI_EXECUTE_TOOL", gmailSend);
    expect(a).not.toBe(b);
  });
});
