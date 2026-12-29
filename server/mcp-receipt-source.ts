import { createHash } from "node:crypto";

import type { McpServerSpec } from "./contracts.ts";

const sources = new WeakMap<McpServerSpec, string>();

const sorted = (_key: string, value: unknown): unknown =>
  value && typeof value === "object" && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value;

/** One digest for the same identity in any key order. Security invariant: `identity` never holds an OAuth token. */
export function mcpReceiptDigest(identity: unknown): string {
  return createHash("sha256").update(JSON.stringify(identity, sorted)).digest("base64");
}

export function setMcpReceiptSource(server: McpServerSpec, source: string): void {
  sources.set(server, source);
}

/** Which server and account a proxied or brokered descriptor reaches, as a digest that outlives its per-boot and
 * per-turn address. Undefined for any other object, copies included. It names finished work and never grants access. */
export function mcpReceiptSource(server: McpServerSpec): string | undefined {
  return sources.get(server);
}
