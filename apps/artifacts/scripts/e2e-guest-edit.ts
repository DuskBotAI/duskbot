// Two strangers in one doc: the owner, signed in, and a guest who never signs in, each in an isolated headless Chromium
// context against the real service, live socket and built web app. Then the guest tries to escalate: member-only REST
// routes from its own page, a forged role, a token for another artifact, writing after the link was turned off and an
// oversized update.
//
//   pnpm build:artifacts && node --experimental-strip-types apps/artifacts/scripts/e2e-guest-edit.ts [--shots <dir>]
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider";
import WebSocket from "ws";
import * as Y from "yjs";

import { createMemoryObjectStore } from "../../dashboard/server/pages/object-store.ts";
import { DOC_FRAGMENT } from "../../../shared/artifacts-doc-schema.ts";
import { Browser, type Page } from "../e2e/cdp.ts";
import { createArtifactsApp } from "../server/app.ts";
import { configFromEnv } from "../server/config.ts";
import { createMemoryRepo } from "../server/db/memory.ts";
import { createLive } from "../server/live/hocuspocus.ts";
import { memoryDocRepo } from "../server/live/persistence.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "web", "dist");
const { values: flags } = parseArgs({ options: { shots: { type: "string" } } });
if (!existsSync(join(DIST, "index.html"))) throw new Error("Build the web app first: pnpm build:artifacts");
const shots = flags.shots ?? null;
if (shots) mkdirSync(shots, { recursive: true });

let app: ReturnType<typeof createArtifactsApp> | null = null;
let live: ReturnType<typeof createLive> | null = null;
const server = createServer((req, res) => app!.handle(req, res));
server.on("upgrade", (req, socket, head) => app!.upgrade(req, socket, head));
await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
const port = (server.address() as { port: number }).port;
const origin = `http://artifacts.localhost:${port}`;
const config = configFromEnv({ HOME: "/nonexistent", DUSK_ARTIFACTS_PORT: String(port), DUSK_ARTIFACTS_PUBLIC_URL: origin, DUSK_ARTIFACTS_USERCONTENT_ORIGIN: `http://usercontent.localhost:${port}`,
  DUSK_ARTIFACTS_SECRET: "e2e-".repeat(10), DUSK_ARTIFACTS_DEV_SIGN_IN: "1", DUSK_ARTIFACTS_STATIC: DIST, DUSK_ARTIFACTS_LINK_EDIT: "1" });
const repo = createMemoryRepo();
live = createLive({ verifyLiveToken: token => app!.verifyLiveToken(token), currentRole: grant => app!.liveAccess(grant), clientKey: req => app!.liveClientKey(req),
  allowedOrigins: [origin], repo: memoryDocRepo(), sink: { cutDocVersion: (id, version) => app!.service.cutDocVersion(id, version), latestVector: id => app!.service.latestVector(id) }, debounceMs: 200, maxDebounceMs: 600, log: () => {} });
app = createArtifactsApp({ config, repo, objects: createMemoryObjectStore(), docs: () => live!.docStore, accounts: null, log: () => {},
  live: { closeArtifact: id => live!.closeArtifact(id), refreshArtifact: id => live!.refreshArtifact(id), purgeArtifact: id => live!.purgeArtifact(id),
    upgrade: (req, socket, head) => { if (!live!.handleUpgrade(req, socket, head)) socket.destroy(); } } });

const failures: string[] = [];
let passed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) { passed++; console.log(`  ok   ${name}`); } else { failures.push(`${name}${detail ? `: ${detail}` : ""}`); console.log(`  FAIL ${name}${detail ? ` (${detail})` : ""}`); }
}
async function waitFor(page: Page, expression: string, ms = 10_000): Promise<boolean> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await page.evaluate<boolean>(`Boolean(${expression})`).catch(() => false)) return true;
    await new Promise(r => setTimeout(r, 100));
  }
  return false;
}
async function shot(page: Page, name: string) {
  if (!shots) return;
  await page.browser.send("Page.bringToFront", {}, page.sessionId);
  await new Promise(r => setTimeout(r, 600));
  const { data } = await page.browser.send("Page.captureScreenshot", { format: "png" }, page.sessionId) as { data: string };
  writeFileSync(join(shots, `${name}.png`), Buffer.from(data, "base64"));
}
async function type(page: Page, text: string) {
  await page.evaluate(`(() => { const el = document.querySelector('.de-doc'); el.focus(); const s = getSelection(); s.selectAllChildren(el); s.collapseToEnd(); })()`);
  await page.browser.send("Input.insertText", { text }, page.sessionId);
}
const docText = (page: Page) => page.evaluate<string>(`document.querySelector('.de-doc')?.innerText ?? ''`);
const call = (page: Page, method: string, path: string, body?: unknown, csrf = "") => page.evaluate<{ status: number; body: any }>(`fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)},
  headers: { "content-type": "application/json", "x-dusk-art-csrf": ${JSON.stringify(csrf)} }, ${body === undefined ? "" : `body: ${JSON.stringify(JSON.stringify(body))},`} credentials: "same-origin" })
  .then(async r => ({ status: r.status, body: await r.json().catch(() => null) }))`);

const browser = await Browser.launch(["--host-resolver-rules=MAP *.localhost 127.0.0.1"]);
try {
  const owner = await browser.newPage({ isolated: true });
  const guest = await browser.newPage({ isolated: true });
  for (const page of [owner, guest]) await browser.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 820, deviceScaleFactor: 2, mobile: false }, page.sessionId);

  console.log("== two strangers, one doc");
  await owner.navigate(`${origin}/`);
  await waitFor(owner, "document.readyState === 'complete'");
  const { csrf } = (await call(owner, "POST", "/auth/dev-sign-in", { id: "acct_owner", name: "Olive Owner", email: "olive@qa.dusk.test" })).body as { csrf: string };
  const made = await call(owner, "POST", "/v1/artifacts", { title: "Weekend trip plan", kind: "doc", content: "# Weekend trip plan\n\nDay one: train at 9, lunch by the lake.\n" }, csrf);
  const id = made.body.artifact.id as string;
  const other = (await call(owner, "POST", "/v1/artifacts", { title: "Private notes", kind: "doc", content: "secret\n" }, csrf)).body.artifact.id as string;
  await call(owner, "PUT", `/v1/artifacts/${other}/share`, { level: "link", linkRole: "edit" }, csrf);
  check("owner shares the doc's link for editing", (await call(owner, "PUT", `/v1/artifacts/${id}/share`, { level: "link", linkRole: "edit" }, csrf)).body?.share?.linkRole === "edit");

  await owner.navigate(`${origin}/a/${id}`);
  check("owner can type", await waitFor(owner, `document.querySelector('.de-doc[contenteditable="true"]')`));
  await guest.navigate(`${origin}/a/${id}`);
  check("guest with no account can type at once", await waitFor(guest, `document.querySelector('.de-doc[contenteditable="true"]')`));
  check("guest has a remembered guest name", await waitFor(guest, `document.querySelector('[data-guest-name]')?.textContent.includes('(guest)') && localStorage.getItem('dusk-art-guest')`));
  const guestName = await guest.evaluate<string>(`JSON.parse(localStorage.getItem('dusk-art-guest')).name`);

  await type(guest, " Guest says: bring snacks.");
  check("owner sees the guest's text", await waitFor(owner, `document.querySelector('.de-doc').innerText.includes('Guest says: bring snacks.')`));
  await type(owner, " Owner: tickets booked.");
  check("guest sees the owner's text", await waitFor(guest, `document.querySelector('.de-doc').innerText.includes('Owner: tickets booked.')`));
  check("owner sees the guest's cursor by name", await waitFor(owner, `[...document.querySelectorAll('.de-caret-flag')].some(f => f.textContent === ${JSON.stringify(`${guestName} (guest)`)})`));
  check("guest sees the owner's cursor without the owner's name", await waitFor(guest, `[...document.querySelectorAll('.de-caret-flag')].some(f => f.textContent === 'Someone')`)
    && !(await guest.evaluate<string>("document.body.innerText")).includes("Olive"));
  check("owner sees how many guests can edit", await waitFor(owner, `document.querySelector('[data-link-edit]')?.textContent.includes('1 guest can edit now')`));
  await shot(owner, "local-1-owner-sees-guest");
  await shot(guest, "local-2-guest-typing");

  // the guest renames themselves
  await guest.evaluate(`[...document.querySelectorAll('[data-guest-name] button')].find(b => b.textContent === 'Change').click()`);
  await waitFor(guest, `document.querySelector('#de-guest-name')`);
  await guest.evaluate(`(() => { const i = document.querySelector('#de-guest-name'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'Marta from book club'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await shot(guest, "local-3-guest-renaming");
  await guest.evaluate(`document.querySelector('[data-guest-name-form]').requestSubmit()`);
  await waitFor(guest, `document.querySelector('[data-guest-name]')?.textContent.includes('Marta from book club')`);
  await type(guest, " Marta: I can drive.");
  check("a new guest name reaches the owner at once", await waitFor(owner, `[...document.querySelectorAll('.de-caret-flag')].some(f => f.textContent === 'Marta from book club (guest)')`));
  check("the new name is remembered in the guest's browser", (await guest.evaluate<string>(`JSON.parse(localStorage.getItem('dusk-art-guest')).name`)) === "Marta from book club");

  // the share dialog says what edit means
  await owner.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Share').click()`);
  check("share dialog shows Can edit and the plain warning", await waitFor(owner, `document.querySelector('[data-link-note="edit"]')?.textContent.includes('without signing in')`));
  await shot(owner, "local-4-share-dialog-edit");
  await owner.evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent === 'Done').click()`);

  console.log("== the guest tries to escalate");
  // a named version, so version 1 is history and no longer the one a viewer reads
  await call(owner, "POST", `/v1/artifacts/${id}/snapshots`, { name: "before attacks" }, csrf);
  const attacks: Array<[string, string, string, unknown, number]> = [
    ["share", "PUT", `/v1/artifacts/${id}/share`, { level: "public" }, 401],
    ["rename", "PATCH", `/v1/artifacts/${id}`, { title: "Pwned" }, 401],
    ["delete", "DELETE", `/v1/artifacts/${id}`, undefined, 401],
    ["restore", "POST", `/v1/artifacts/${id}/versions/1/restore`, undefined, 401],
    ["name a version", "POST", `/v1/artifacts/${id}/snapshots`, { name: "x" }, 401],
    ["save over REST", "POST", `/v1/artifacts/${id}/versions`, { content: "gone" }, 401],
    ["invite", "POST", `/v1/artifacts/${id}/members`, { email: "x@qa.dusk.test", role: "editor" }, 401],
    ["list members", "GET", `/v1/artifacts/${id}/members`, undefined, 403],
    ["read an old version", "GET", `/v1/artifacts/${id}/versions/1`, undefined, 404],
  ];
  for (const [name, method, path, body, want] of attacks) {
    const got = (await call(guest, method, path, body)).status;
    check(`guest cannot ${name} (${want})`, got === want, `got ${got}`);
  }
  const token = (await call(guest, "POST", `/v1/artifacts/${id}/live-token`, { name: "Mallory" })).body.token as string;
  const otherToken = (await call(guest, "POST", `/v1/artifacts/${other}/live-token`, { name: "Mallory" })).body.token as string;

  /** a hand-made live client, as an attacker would write one, from its own address */
  function raw(token: string, ip: string) {
    class Socket extends WebSocket { constructor(url: string, p?: string | string[]) { super(url, p, { origin, headers: { "x-forwarded-for": ip } }); } }
    const doc = new Y.Doc();
    const failed: string[] = [];
    const notes: Array<{ t: string; writable?: boolean }> = [];
    const socket = new HocuspocusProviderWebsocket({ url: `ws://127.0.0.1:${port}/v1/live`, WebSocketPolyfill: Socket, maxAttempts: 1 });
    const provider = new HocuspocusProvider({ websocketProvider: socket, name: `doc:${id}`, token, document: doc,
      onAuthenticationFailed: ({ reason }) => failed.push(reason), onStateless: ({ payload }) => notes.push(JSON.parse(payload)) });
    provider.attach();
    return { doc, failed, notes, provider, close: () => { provider.destroy(); socket.destroy(); } };
  }
  const until = async (test: () => boolean, ms = 5000) => { const end = Date.now() + ms; while (!test() && Date.now() < end) await new Promise(r => setTimeout(r, 50)); return test(); };
  const write = (doc: Y.Doc, words: string) => { const p = new Y.XmlElement("paragraph"); p.insert(0, [new Y.XmlText(words)]); doc.getXmlFragment(DOC_FRAGMENT).push([p]); };
  const stored = async () => JSON.stringify(await live!.docStore.readPm(id));

  const [body, sig] = token.slice("dusk_lt_".length).split(".");
  const claims = JSON.parse(Buffer.from(body!, "base64url").toString());
  const forged = raw(`dusk_lt_${Buffer.from(JSON.stringify({ ...claims, r: "owner", u: "acct_owner" })).toString("base64url")}.${sig}`, "198.51.100.1");
  check("a forged role in the token is refused", await until(() => forged.failed.length > 0));
  forged.close();
  const reused = raw(otherToken, "198.51.100.2");
  check("a token for another artifact is refused", await until(() => reused.failed.length > 0));
  reused.close();
  const big = raw(token, "198.51.100.3");
  await until(() => big.provider.isSynced);
  write(big.doc, "z".repeat(3 * 1024 * 1024));
  await new Promise(r => setTimeout(r, 800));
  check("an oversized guest update is dropped", !(await stored()).includes("zzzzzzzzzz"));
  big.close();

  console.log("== the owner turns link editing off");
  const late = raw((await call(guest, "POST", `/v1/artifacts/${id}/live-token`, { name: "Late" })).body.token, "198.51.100.4");
  await until(() => late.provider.isSynced);
  await owner.evaluate(`[...document.querySelectorAll('[data-link-edit] button')].find(b => b.textContent === 'Turn off').click()`);
  check("the guest's editor locks at once", await waitFor(guest, `document.querySelector('.de-doc[contenteditable="false"]')`, 3000));
  check("the guest sees View only", await waitFor(guest, `document.querySelector('.de-status')?.textContent.includes('View only')`));
  check("a raw client is told it is read-only", await until(() => late.notes.some(n => n.t === "me" && n.writable === false), 3000));
  write(late.doc, "Written after the link stopped editing.");
  await type(guest, " After off.");
  await new Promise(r => setTimeout(r, 800));
  check("nothing written after the link was turned off lands", !(await stored()).includes("after the link stopped") && !(await docText(owner)).includes("After off."));
  late.close();
  check("the owner's line is gone", await waitFor(owner, `!document.querySelector('[data-link-edit]')`));
  await shot(owner, "local-5-owner-after-turn-off");
  await shot(guest, "local-6-guest-view-only");
  check("history shows the guest by name", ((await call(owner, "POST", `/v1/artifacts/${id}/snapshots`, { name: "e2e" }, csrf)).status === 201)
    && JSON.stringify((await call(owner, "GET", `/v1/artifacts/${id}/versions`)).body.versions).includes("Marta from book club"));
} finally {
  await browser.close();
  await live?.destroy();
  server.closeAllConnections();
  server.close();
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const line of failures) console.log(`- ${line}`);
  process.exit(1);
}
process.exit(0);
