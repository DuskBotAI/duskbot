import type { ConnectorDraft, ConnectorView, McpTransport } from "./types";

export function draftOf(view: ConnectorView, patch: Partial<ConnectorDraft> = {}): ConnectorDraft {
  return {
    id: view.id,
    kind: view.kind,
    name: view.name,
    enabled: view.enabled,
    botIds: view.botIds,
    toolOverrides: view.toolOverrides,
    preset: view.preset,
    transport: view.transport,
    secrets: {},
    ...patch,
  };
}

export function transportKeys(transport: McpTransport | null): string[] {
  if (!transport) return [];
  return transport.type === "stdio" ? transport.envKeys : transport.headerKeys;
}

export function commandLine(transport: McpTransport): string {
  if (transport.type === "http") return transport.url;
  return [transport.command, ...transport.args].map((part) => (/\s/.test(part) ? `"${part}"` : part)).join(" ");
}

export function splitCommand(line: string): string[] {
  return [...line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
}

const TINTS = ["#5be49b", "#7cc4ff", "#f3bb79", "#c79bff", "#ff8f7e", "#6fe0d6", "#e9e27a"];

export function tint(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return TINTS[Math.abs(hash) % TINTS.length];
}
