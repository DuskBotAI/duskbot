#!/usr/bin/env node
// The dusk bot admin panel as MCP tools (docs/admin-mcp.md).
//   node apps/dashboard/admin-mcp/main.ts [serve|login|status|logout] [--env production|preview]
//   for a fixture on this computer: --url http://127.0.0.1:PORT --credentials <file>
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { createClient, environmentOf, type Environment } from "./client.ts";
import { defaultStore, fileStore, type CredentialStore } from "./credential.ts";
import { serve } from "./server.ts";

async function login(environment: Environment, store: CredentialStore) {
  const client = createClient({ environment, store }), held = client.credential();
  if (held) return console.log(`Already signed in to ${environment.name} as ${held.email} until ${new Date(held.expiresAt).toISOString()}.`);
  const { url, approvalCode } = await client.signIn();
  console.log(`Approve admin access to ${environment.name} in your browser:\n  ${url}\nType this approval code there: ${approvalCode}`);
  if (process.platform === "darwin" && environment.name !== "local") spawn("/usr/bin/open", [url], { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  while (client.pending) await client.settled(60_000);
  const now = client.credential();
  if (!now) throw new Error(client.lastFailure ?? "Not signed in.");
  console.log(`Signed in to ${environment.name} as ${now.email} until ${new Date(now.expiresAt).toISOString()}. Kept in: ${client.where}`);
}

try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { env: { type: "string" }, url: { type: "string" }, credentials: { type: "string" } } });
  const environment = environmentOf(values.env, values.url), command = positionals[0] ?? "serve";
  if (environment.name === "local" && !values.credentials) throw new Error("--url needs --credentials <file>, so a fixture never shares the real sign-in's place.");
  const store = values.credentials ? fileStore(values.credentials) : defaultStore(environment.name);
  if (command === "serve") await serve({ environment, store, version: (JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { version: string }).version });
  else if (command === "login") await login(environment, store);
  else if (command === "status") {
    const held = createClient({ environment, store }).credential();
    console.log(held ? `Signed in to ${environment.name} as ${held.email} until ${new Date(held.expiresAt).toISOString()}.` : `Not signed in to ${environment.name}.`);
  } else if (command === "logout") console.log(await createClient({ environment, store }).signOut() ? `Signed out of ${environment.name}.` : `There was no live access to ${environment.name}.`);
  else throw new Error("Use serve, login, status or logout.");
} catch (error) { console.error((error as Error).message); process.exitCode = 1; }
