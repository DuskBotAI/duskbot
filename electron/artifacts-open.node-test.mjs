import assert from "node:assert/strict";
import test from "node:test";
import { createArtifactsOpener, usercontentFromShell } from "./artifacts-open.mjs";

const ID = `a${"b".repeat(21)}`, BASE = "https://artifacts.dusk.bot", SHELL = '<head><meta name="dusk-usercontent" content="opaque https://usercontent.dusk.bot" /></head>';

function fixture({ base = BASE, shell = SHELL, handoff = { opened: true }, link = "https://dusk.bot/handoff#t=x", windowFails = false, enabled = true } = {}) {
  const asked = [], windows = [], external = [], fetched = [];
  const opener = createArtifactsOpener({
    electron: { BrowserWindow: class {}, session: {}, shell: { openExternal: async (url) => { external.push(url); } } },
    account: () => ({
      accountOrigin: () => "https://dusk.bot",
      webHandoff: async (input) => { asked.push(input); if (input.open && !handoff.signedOut) await input.open(link); return handoff; },
    }),
    artifactsUrl: () => base,
    fetch: async (url) => { fetched.push(url); return new Response(shell, { status: shell === null ? 503 : 200 }); },
    createWindow: (input) => { if (windowFails) throw new Error("no window"); windows.push(input); },
    enabled,
  });
  return { opener, asked, windows, external, fetched };
}

test("reads the user-content host from the shell's meta, and nothing else", () => {
  assert.equal(usercontentFromShell(SHELL), "https://usercontent.dusk.bot");
  assert.equal(usercontentFromShell('<meta name="dusk-usercontent" content="site https://x.example/path">'), "https://x.example");
  assert.equal(usercontentFromShell('<meta name="dusk-usercontent" content="__DUSK_USERCONTENT__">'), null);
  assert.equal(usercontentFromShell('<meta name="dusk-usercontent" content="opaque javascript:alert(1)">'), null);
});

test("Artifacts off: opens nothing, no handoff, no window, no browser", async () => {
  const f = fixture({ enabled: false });
  await assert.rejects(f.opener(ID), /Unknown account page/);
  assert.deepEqual([f.asked, f.windows, f.external, f.fetched], [[], [], [], []]);
});

test("opens the signed-in handoff link in the artifacts window, never the system browser", async () => {
  const f = fixture();
  assert.deepEqual(await f.opener(ID), { opened: true });
  assert.equal(f.asked[0].artifactId, ID);
  assert.equal(typeof f.asked[0].open, "function");
  assert.deepEqual(f.windows.map(({ url, artifactsUrl, usercontentOrigin, accountUrl }) => ({ url, artifactsUrl, usercontentOrigin, accountUrl })),
    [{ url: "https://dusk.bot/handoff#t=x", artifactsUrl: BASE, usercontentOrigin: "https://usercontent.dusk.bot", accountUrl: "https://dusk.bot" }]);
  assert.deepEqual(f.external, []);
  await f.opener(ID);
  assert.equal(f.fetched.length, 1, "the hosts are read once");
});

test("signed out: the window opens the artifact itself, whose own sign-in goes to the account", async () => {
  const f = fixture({ handoff: { signedOut: true } });
  assert.deepEqual(await f.opener(ID), { opened: true });
  assert.equal(f.windows[0].url, `${BASE}/a/${ID}`);
});

test("no artifacts service known, or its hosts unreadable: the handoff goes to the system browser as before", async () => {
  for (const f of [fixture({ base: null }), fixture({ shell: null })]) {
    await f.opener(ID);
    assert.equal(f.asked[0].open, undefined);
    assert.deepEqual(f.windows, []);
  }
});

test("a window that can't open falls back to the browser with the same link", async () => {
  const f = fixture({ windowFails: true });
  await f.opener(ID);
  assert.deepEqual(f.external, ["https://dusk.bot/handoff#t=x"]);
});

test("refuses anything but an artifact id", async () => {
  await assert.rejects(fixture().opener("../x"));
});

test("beside the chat: the first open signs in through the handoff, later ones load the artifact straight away", async () => {
  const shown = [];
  let signedIn = false;
  const panel = { show: (input) => { shown.push(input); }, signedInTo: () => signedIn };
  const asked = [];
  const opener = createArtifactsOpener({
    electron: { BrowserWindow: class {}, session: {}, shell: { openExternal: async () => {} } },
    account: () => ({ accountOrigin: () => "https://dusk.bot", webHandoff: async (input) => { asked.push(input); await input.open?.("https://dusk.bot/handoff#t=x"); return { opened: true }; } }),
    artifactsUrl: () => BASE,
    fetch: async () => new Response(SHELL),
    createWindow: () => { throw new Error("no window here"); },
    panel,
  });
  assert.deepEqual(await opener(ID, { panel: { version: 3, theme: "dark" } }), { opened: true, panel: true });
  assert.deepEqual(shown.map(({ id, url, hash }) => ({ id, url, hash })), [{ id: ID, url: "https://dusk.bot/handoff#t=x", hash: "#v=3&theme=dark" }]);
  signedIn = true;
  await opener(ID, { panel: { version: 4, theme: "light" } });
  assert.equal(asked.length, 1, "no second handoff");
  assert.deepEqual({ url: shown[1].url, hash: shown[1].hash }, { url: `${BASE}/a/${ID}`, hash: "#v=4&theme=light" });
});

test("a second open of the same artifact brings its window forward, and an account change closes them", async () => {
  const made = [];
  const opener = createArtifactsOpener({
    electron: { BrowserWindow: class {}, session: {}, shell: { openExternal: async () => {} } },
    account: () => ({ accountOrigin: () => "https://dusk.bot", webHandoff: async (input) => { await input.open?.("https://dusk.bot/handoff#t=x"); return { opened: true }; } }),
    artifactsUrl: () => BASE,
    fetch: async () => new Response(SHELL),
    createWindow: (input) => { const win = { input, focused: 0, closed: false, focus() { this.focused++; }, close() { this.closed = true; }, isDestroyed() { return this.closed; }, once() {} }; made.push(win); return win; },
    panel: { show() {}, signedInTo: () => false, partition: () => "persist:artifacts-abc" },
  });
  await opener(ID);
  await opener(ID);
  assert.equal(made.length, 1);
  assert.equal(made[0].focused, 1);
  assert.equal(made[0].input.partition, "persist:artifacts-abc");
  opener.closeWindows();
  assert.equal(made[0].closed, true);
  await opener(ID);
  assert.equal(made.length, 2);
});

test("a window opened once the panel's session is signed in loads the artifact itself, with no handoff to confirm", async () => {
  const made = [], asked = [];
  const opener = createArtifactsOpener({
    electron: { BrowserWindow: class {}, session: {}, shell: { openExternal: async () => {} } },
    account: () => ({ accountOrigin: () => "https://dusk.bot", webHandoff: async (input) => { asked.push(input); await input.open?.("https://dusk.bot/handoff#t=x"); return { opened: true }; } }),
    artifactsUrl: () => BASE,
    fetch: async () => new Response(SHELL),
    createWindow: (input) => { const win = { input, isDestroyed: () => false, once() {} }; made.push(win); return win; },
    panel: { show() {}, signedInTo: (base) => base === BASE, partition: () => "persist:artifacts-abc" },
  });
  assert.deepEqual(await opener(ID), { opened: true });
  assert.equal(asked.length, 0);
  assert.equal(made[0].input.url, `${BASE}/a/${ID}`);
});

test("Open in browser hands the artifact's page to the person's own browser, signed in, never a window or the panel", async () => {
  const f = fixture();
  await f.opener.inBrowser(ID);
  assert.deepEqual(f.asked, [{ page: "artifacts", artifactId: ID }], "the default handoff opens the system browser");
  assert.deepEqual(f.windows, []);
  assert.deepEqual(await f.opener.inBrowser("not-an-id"), { opened: false });
  assert.equal(f.asked.length, 1);
});
