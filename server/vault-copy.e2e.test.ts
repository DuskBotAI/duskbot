// Settings > Vault's Copy to, between this computer's server and My Cloud (scripts/testing/cloud-send-fixture.ts), through
// main's own wiring (electron/vault-copy-main.mjs) signed in to My Cloud by cookie as the app is. Disposable homes, no
// network, obvious fakes only.
import { randomBytes } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { installVaultCopyMain } from "../electron/vault-copy-main.mjs";
import { launchCloudSendFixture, type CloudSendFixture } from "../scripts/testing/cloud-send-fixture.ts";
import { hostTimeout } from "./testing/host-timeout.ts";

const hex = (bytes: number) => randomBytes(bytes).toString("hex");
const PASSWORD = `fake-copy-Passw0rd-${hex(6)}`;
const OTHER_PASSWORD = `fake-copy-other-${hex(6)}`;
const SECRET = `fake-copy-notion-${hex(12)}`;
const VALUES = [PASSWORD, OTHER_PASSWORD, SECRET];

let fx: CloudSendFixture;
let cookie = "";
let mainLog = "";
const sentToCloud: string[] = [];
const handlers = new Map<string, (event: unknown, ...args: unknown[]) => Promise<any>>();
const asLocal = { page: "local" };
let asCloud: { origin: string };

beforeAll(async () => {
  fx = await launchCloudSendFixture({ onePasswordToken: `fake-op-${hex(6)}` });
  asCloud = { origin: fx.cloudBase };
  const grant = await fx.grant("dusk bot app (Cloud)");
  const paired = await fetch(`${fx.cloudBase}/api/auth/pair`, { method: "POST", headers: { ...fx.edge, "content-type": "application/json" },
    body: JSON.stringify({ code: grant.code, cookie: true, label: "dusk bot app (Cloud)" }) });
  expect(paired.status).toBe(200);
  cookie = (paired.headers.get("set-cookie") ?? "").split(";")[0]!;
  expect(cookie).toContain("=");
  installVaultCopyMain({
    ipcMain: { handle: (channel: string, handler: any) => { handlers.set(channel, handler); } },
    isLocal: (event: any) => event?.page === "local",
    pageOrigin: (event: any) => event?.origin ?? null,
    localRequest: (route: string, init: RequestInit = {}) => fetch(`${fx.desktopBase}${route}`, { ...init, headers: { ...init.headers as Record<string, string>, "x-dusk-desktop-owner": fx.ownerCapability } }),
    handoff: (what: any) => fx.handoff(what),
    fetch: (async (url: string, init: RequestInit = {}) => {
      if (typeof init.body === "string") sentToCloud.push(init.body);
      return fetch(url, { ...init, headers: { ...init.headers as Record<string, string>, ...fx.edge, cookie } });
    }) as typeof fetch,
    environments: () => [],
    cloud: () => ({ origin: fx.cloudBase, asleep: false }),
    ownHome: { owns: () => false },
    log: (line: string) => { mainLog += `${line}\n`; },
  });
}, hostTimeout(90_000));
afterAll(async () => { await fx?.close(); });

const ipc = (channel: string, event: unknown, ...args: unknown[]) => handlers.get(channel)!(event, ...args);

function filesHolding(root: string, needle: string): string[] {
  const found: string[] = [];
  const walk = (folder: string) => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      const info = lstatSync(path);
      if (info.isDirectory()) walk(path);
      else if (info.isFile() && readFileSync(path).includes(needle)) found.push(relative(root, path));
    }
  };
  walk(root);
  return found;
}

it("copies a login and a saved secret to My Cloud sealed, for no bot it lacks, and they open there as the same values", async () => {
  const { local, onCloud } = fx;
  const vera = (await local("POST", "/api/bots", { name: "Vera", modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } })).body.bot;
  const moss = (await onCloud("POST", "/api/bots", { name: "Moss", modelSelection: { instanceId: "claude", model: "claude-sonnet-5" } })).body.bot;
  expect(moss?.id).toBeTruthy();
  const alice = (await local("POST", "/api/logins", { site: "accounts.example.test", username: "alice", password: PASSWORD, bots: [vera.id] })).body.login;
  const bob = (await local("POST", "/api/logins", { site: "other.example.test", username: "bob", password: OTHER_PASSWORD, bots: "all" })).body.login;
  expect((await local("POST", "/api/saved-secrets", { label: "Notion key", bots: [vera.id], value: SECRET })).status).toBe(200);
  const secret = (await local("GET", "/api/saved-secrets")).body.secrets.find((entry: { label: string }) => entry.label === "Notion key");

  const places = await ipc("vault-copy:places", asLocal);
  expect(places).toEqual({ here: "local", places: [{ key: `cloud:${fx.cloudBase}`, kind: "cloud", label: "My Cloud" }] });
  expect(await ipc("vault-copy:bots", asLocal, `cloud:${fx.cloudBase}`)).toContainEqual({ id: moss.id, name: "Moss" });
  const copied = await ipc("vault-copy:run", asLocal, { dest: `cloud:${fx.cloudBase}`, logins: [alice.id, bob.id], secrets: [secret.id], secretLabels: ["Notion key"] });
  expect(copied.kept).toEqual([{ kind: "login", label: "accounts.example.test" }, { kind: "login", label: "other.example.test" }]);
  // Vera is not on My Cloud and the person chose no bot there: a saved secret always belongs to a bot, so it waits
  expect(copied.failed).toEqual([{ kind: "secret", label: "Notion key", error: "Choose who can use this secret on My Cloud, then copy it again." }]);
  // what was Vera's is no bot's there; what was every bot's stays every bot's
  const logins = (await onCloud("GET", "/api/logins")).body.logins;
  expect(logins.map((login: { username: string; bots: unknown }) => [login.username, login.bots]).sort()).toEqual([["alice", []], ["bob", "all"]]);

  const forMoss = await ipc("vault-copy:run", asLocal, { dest: `cloud:${fx.cloudBase}`, secrets: [secret.id], secretLabels: ["Notion key"], bots: [moss.id, "not-a-bot-there"] });
  expect(forMoss).toEqual({ kept: [{ kind: "secret", label: "Notion key" }], failed: [] });
  expect((await onCloud("GET", "/api/saved-secrets")).body.secrets.map((entry: { label: string; bots: string[] }) => [entry.label, entry.bots])).toEqual([["Notion key", [moss.id]]]);
  // the page hears labels only
  for (const value of VALUES) expect(JSON.stringify([copied, forMoss])).not.toContain(value);

  // sealed on the way, and at rest on My Cloud
  expect(sentToCloud.some((body) => body.includes("\"sealed\""))).toBe(true);
  for (const value of VALUES) for (const body of sentToCloud) expect(body).not.toContain(value);
  const cloudData = join(fx.root, "cloud", ".duskbot");
  for (const value of VALUES) expect(filesHolding(cloudData, value)).toEqual([]);
  for (const where of [...fx.answers, fx.logs(), mainLog]) for (const value of VALUES) expect(where).not.toContain(value);

  // back from My Cloud's page to this computer: My Cloud opened each value it kept, and hands the same ones over
  for (const login of [alice, bob]) expect((await local("DELETE", `/api/logins/${login.id}`)).status).toBeLessThan(300);
  expect((await local("DELETE", `/api/saved-secrets/${secret.id}`)).status).toBeLessThan(300);
  const onCloudSecret = (await onCloud("GET", "/api/saved-secrets")).body.secrets[0];
  const back = await ipc("vault-copy:run", asCloud, { dest: "local", logins: logins.map((login: { id: string }) => login.id), secrets: [onCloudSecret.id], bots: [vera.id] });
  expect(back.failed).toEqual([]);
  expect(back.kept).toHaveLength(3);
  const here = (await local("GET", "/api/logins")).body.logins;
  expect(here.map((login: { username: string; bots: unknown }) => [login.username, login.bots]).sort()).toEqual([["alice", [vera.id]], ["bob", "all"]]);
  const handed = await Promise.all(here.map((login: { id: string }) => fx.handoff({ kind: "login", id: login.id } as any)));
  expect(handed.map((answer: any) => answer.login.password).sort()).toEqual([PASSWORD, OTHER_PASSWORD].sort());
  const vault = await fx.handoff({ kind: "vault" } as any);
  expect(vault.vault.secrets.find((entry: { label: string }) => entry.label === "Notion key")?.value).toBe(SECRET);
}, hostTimeout(180_000));

it("hands Vault values only to the owner's own app signed in by cookie, never a paired device's bearer or loopback", async () => {
  const ask = (headers: Record<string, string>) => fetch(`${fx.cloudBase}/api/vault-copy/export`, { method: "POST",
    headers: { ...fx.edge, "content-type": "application/json", ...headers }, body: JSON.stringify({ onePassword: true }) });
  const nobody = await ask({});
  const bearer = await ask({ authorization: `Bearer ${fx.owner}` });
  const desktop = await fx.local("POST", "/api/vault-copy/export", { onePassword: true });
  const owner = await ask({ cookie });
  console.info(`export without a session ${nobody.status}, a paired device's bearer ${bearer.status}, this computer's loopback ${desktop.status}, the app's cookie ${owner.status}`);
  expect(nobody.status).toBe(403);
  expect(bearer.status).toBe(403);
  expect(desktop.status).toBe(403);
  // 1Password is not connected on My Cloud here: the owner reaches the export, which says so
  expect(owner.status).toBe(503);

  const plain = await fx.onCloud("POST", "/api/saved-secrets", { label: "Plain", bots: [], value: "fake-plain-value" });
  expect(plain.status).toBe(400);
  const anonymous = await fetch(`${fx.cloudBase}/api/saved-secrets`, { method: "POST", headers: { ...fx.edge, "content-type": "application/json" }, body: JSON.stringify({ label: "Anon", bots: [], sealed: {} }) });
  expect(anonymous.status).toBe(403);
  expect((await fx.onCloud("GET", "/api/saved-secrets")).body.secrets.map((entry: { label: string }) => entry.label)).not.toContain("Plain");
});

it("refuses a page that is not one of the person's own places", async () => {
  expect(await ipc("vault-copy:places", { origin: "https://team.example.test" })).toEqual({ here: null, places: [] });
  await expect(ipc("vault-copy:run", { origin: "https://team.example.test" }, { dest: "local", logins: ["x"] })).rejects.toThrow(/place of your own/);
  await expect(ipc("vault-copy:run", asLocal, { dest: "server:https://elsewhere.example.test", logins: ["x"] })).rejects.toThrow(/isn't available/);
});

