import { createHash } from "node:crypto";

import type { ConnectedAccountSummary, ConnectorServiceState } from "./composio.ts";

/** Which installation a connected-apps bridge reaches, and which account each app uses when a call names none, as
 * digests. An app missing from `accounts` is one whose account is not known now, never one known to be unchanged. */
export interface ConnectorReceiptSource {
  backend: string;
  accounts: Record<string, string>;
}

const sources = new WeakMap<object, () => ConnectorReceiptSource>();

/** One-way: the parts may include a credential or an account id, and neither may be kept on a bridge. */
export function connectorDigest(...parts: string[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
}

const activeIds = (accounts: readonly ConnectedAccountSummary[]) =>
  [...new Set(accounts.filter(({ status }) => /^active$/i.test(status)).map(({ id }) => id))].sort();

/** With several active accounts nothing says which one an unnamed call reaches, so all of them are the identity. */
export function implicitAccounts(services: Record<string, ConnectorServiceState>): Record<string, string> {
  return Object.fromEntries(Object.entries(services).flatMap(([slug, { accounts }]) => {
    const ids = activeIds(accounts), app = slug.toLowerCase();
    return ids.length ? [[app, connectorDigest("account", app, ...ids)]] : [];
  }));
}

export function setConnectorReceiptSource(bridge: object, read: () => ConnectorReceiptSource): void {
  sources.set(bridge, read);
}

/** As last read when asked. Undefined for any other object, copies included. It names finished work and never grants access. */
export function connectorReceiptSource(bridge: object): ConnectorReceiptSource | undefined {
  return sources.get(bridge)?.();
}
