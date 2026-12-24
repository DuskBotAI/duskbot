import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import { bringSignInsHome, parseListing, syncConnectors, TOPUP_MS } from "./connector-sync.mjs";

const NOW = 1_800_000_000_000;
const URL_A = "https://mcp.notion.example/mcp", URL_B = "https://connect.composio.example/mcp";
const digest = (access) => createHash("sha256").update(`omb-connector:${access}`).digest("hex");
const settingsOf = (server) => createHash("sha256").update(`settings:${server.enabled !== false}`).digest("hex");

/** One place as server/connector-sync.ts answers it, in memory: its servers, sign-ins and times, every call recorded. */
function place(kind, label, { servers = {}, removed = {}, signedOut = {}, refreshEvery = false, names = [], frozen = false, moved = false } = {}) {
  const calls = [];
  const state = { servers: structuredClone(servers), removed: { ...removed }, signedOut: { ...signedOut } };
  let minted = 0;
  const signIn = (server) => {
    const s = server.signIn;
    if (!s || s.role === "none" || s.role === "needs-sign-in") return { role: s?.role ?? "none" };
    return { role: s.role, digest: digest(s.access), ...(s.expiresAt ? { expiresAt: s.expiresAt } : {}), signedInAt: s.signedInAt, ...(s.role === "holder" && s.madeHere ? { madeHere: true } : {}) };
  };
  const client = {
    list: async () => parseListing({ place: { id: label, label }, servers: Object.entries(state.servers).map(([name, server]) => ({ name, url: server.url, enabled: server.enabled !== false, addedAt: server.addedAt, editedAt: server.editedAt ?? 0, settings: settingsOf(server), signIn: signIn(server) })), names: [...Object.keys(state.servers), ...names], removed: state.removed, signedOut: state.signedOut, ...(frozen ? { frozen: true } : {}) }),
    definition: async (name) => { calls.push(["definition", name]); return { server: { type: "http", url: state.servers[name].url, headers: { Authorization: "Bearer k" }, enabled: state.servers[name].enabled !== false }, addedAt: state.servers[name].addedAt, editedAt: state.servers[name].editedAt ?? 0 }; },
    put: async (name, server, addedAt, editedAt = 0) => { calls.push(["put", name]); state.servers[name] = { signIn: { role: "none" }, ...state.servers[name], url: server.url, addedAt, enabled: server.enabled !== false, editedAt: Math.max(editedAt, state.servers[name]?.editedAt ?? 0) }; return {}; },
    remove: async (name, at) => { calls.push(["remove", name]); state.removed[state.servers[name].url] = at; delete state.servers[name]; return {}; },
    signOut: async (name, at) => { calls.push(["signOut", name]); state.signedOut[state.servers[name].url] = at; state.servers[name].signIn = { role: "none" }; return {}; },
    lend: async (name) => {
      calls.push(["lend", name]);
      const s = state.servers[name].signIn;
      if (refreshEvery) { s.access = `${label}-fresh-${++minted}`; s.expiresAt = NOW + 60 * 60_000; }
      return { access: s.access, expiresAt: s.expiresAt, grantAt: s.signedInAt };
    },
    borrow: async (name, lent) => { calls.push(["borrow", name]); state.servers[name].signIn = { role: "lent", access: lent.access, expiresAt: lent.expiresAt, signedInAt: lent.grantAt }; return { borrowed: true }; },
    take: async (name) => { calls.push(["take", name]); const s = state.servers[name].signIn; return { record: { url: state.servers[name].url, state: "signed-in", tokens: { access: s.access, refresh: s.refresh } }, digest: digest(s.refresh), signedInAt: s.signedInAt }; },
    adopt: async (name, taken, replaces) => {
      calls.push(["adopt", name]);
      const own = state.servers[name].signIn;
      if (own?.role === "holder" && replaces !== digest(own.refresh) && !(taken.newer && taken.signedInAt > own.signedInAt)) return { kept: true };
      state.servers[name].signIn = { role: "holder", access: taken.record.tokens.access, refresh: taken.record.tokens.refresh, signedInAt: taken.signedInAt };
      return { adopted: true };
    },
    release: async (name) => { calls.push(["release", name]); const s = state.servers[name].signIn; state.servers[name].signIn = { role: "lent", access: s.access, signedInAt: s.signedInAt }; return { released: true }; },
  };
  if (moved) for (const write of ["put", "remove", "signOut", "borrow", "adopt"]) {
    client[write] = async (name) => { calls.push([write, name]); throw Object.assign(new Error("moved"), { status: 409, code: "moved" }); };
  }
  return { key: `${kind}:${label}`, kind, label, client, calls, state };
}
const holder = (access, signedInAt, expiresAt = NOW + 60 * 60_000) => ({ role: "holder", access, refresh: `r-${access}`, signedInAt, expiresAt });
/** A sign-in the person finished at that place, stamped with its time when it was made. */
const madeHere = (access, signedInAt) => ({ ...holder(access, signedInAt), madeHere: true });
const run = (places) => syncConnectors(places, { now: () => NOW });

test("a server signed in on this computer arrives on My Cloud, which holds it, and this computer borrows", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("a1", 20) } } });
  const cloud = place("cloud", "My Cloud");
  const done = await run([mac, cloud]);
  assert.deepEqual(done.failed, []);
  assert.deepEqual(done.added, [{ name: "notion", place: "My Cloud" }]);
  assert.deepEqual(done.moved, [{ name: "notion", from: "This computer", to: "My Cloud" }]);
  assert.equal(cloud.state.servers.notion.signIn.role, "holder");
  assert.equal(cloud.state.servers.notion.signIn.refresh, "r-a1");
  assert.equal(mac.state.servers.notion.signIn.role, "lent");
  assert.equal(mac.state.servers.notion.signIn.refresh, undefined);
  // level now: another pass changes nothing
  const again = await run([mac, cloud]);
  assert.deepEqual([again.added, again.moved, again.lent, again.failed], [[], [], [], []]);
});

test("a Cloud whose plan sleeps borrows from this computer rather than holding: nothing here wakes it", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("a1", 20) } } });
  const cloud = place("sleeping-cloud", "My Cloud");
  const done = await run([mac, cloud]);
  assert.deepEqual(done.moved, []);
  assert.equal(mac.state.servers.notion.signIn.role, "holder");
  assert.equal(cloud.state.servers.notion.signIn.role, "lent");
});

test("a lent token near its end is topped up from the holder; one with time left is not", async () => {
  const cloud = place("cloud", "My Cloud", { refreshEvery: true, servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("c1", 20) } } });
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: { role: "lent", access: "c1", signedInAt: 20, expiresAt: NOW + TOPUP_MS + 60_000 } } } });
  assert.deepEqual((await run([mac, cloud])).lent, []);
  mac.state.servers.notion.signIn.expiresAt = NOW + TOPUP_MS - 1;
  assert.deepEqual((await run([mac, cloud])).lent, [{ name: "notion", place: "This computer" }]);
  assert.equal(mac.state.servers.notion.signIn.access, cloud.state.servers.notion.signIn.access);
  assert.equal(mac.calls.some(([op]) => op === "lend" || op === "take"), false, "this computer never refreshes it");
});

test("a sign-out anywhere ends every sign-in made before it, and a later sign-in wins over it", async () => {
  const cloud = place("cloud", "My Cloud", { servers: { notion: { url: URL_A, addedAt: 10, signIn: { role: "none" } } }, signedOut: { [URL_A]: 50 } });
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: { role: "lent", access: "c1", signedInAt: 20 } } } });
  const server = place("server", "Studio VPS", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("v1", 60) } } });
  const done = await run([mac, cloud, server]);
  assert.deepEqual(done.signedOut, [{ name: "notion", place: "This computer" }]);
  // the VPS signed in after the sign-out: it stays, and lends to the others (My Cloud holds it from now on)
  assert.equal(cloud.state.servers.notion.signIn.role, "holder");
  assert.equal(mac.state.servers.notion.signIn.role, "lent");
  assert.equal(server.state.servers.notion.signIn.role, "lent");
});

test("a removal wins over an older add, and a newer add wins over an older removal", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: { role: "none" } } } });
  const cloud = place("cloud", "My Cloud", { removed: { [URL_A]: 30 } });
  assert.deepEqual((await run([mac, cloud])).removed, [{ name: "notion", place: "This computer" }]);
  assert.deepEqual(mac.state.servers, {});

  const mac2 = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 40, signIn: { role: "none" } } } });
  const cloud2 = place("cloud", "My Cloud", { removed: { [URL_A]: 30 } });
  assert.deepEqual((await run([mac2, cloud2])).added, [{ name: "notion", place: "My Cloud" }]);
});

test("a name another server holds is never overwritten, and places with their own sign-ins keep them", async () => {
  const mac = place("local", "This computer", { servers: { apps: { url: URL_B, addedAt: 10, signIn: holder("m1", 20) } } });
  const cloud = place("cloud", "My Cloud", { servers: { apps: { url: URL_A, addedAt: 5, signIn: { role: "none" } } } });
  const done = await run([mac, cloud]);
  assert.ok(done.failed.some((line) => /another server has this name/u.test(line)));
  assert.equal(cloud.state.servers.apps.url, URL_A);

  // a later time first seen in a listing does not show which sign-in was made later: each keeps its own
  const both = [place("local", "This computer", { servers: { c: { url: URL_B, addedAt: 1, signIn: holder("m1", 20) } } }),
    place("cloud", "My Cloud", { servers: { c: { url: URL_B, addedAt: 1, signIn: holder("k1", 10) } } })];
  const level = await run(both);
  assert.deepEqual([level.moved, level.lent], [[], []]);
  assert.equal(both[0].state.servers.c.signIn.access, "m1");
});

test("a sign-in made on this computer after the one My Cloud holds replaces it there, and this computer borrows", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: madeHere("m2", 100) } } });
  const cloud = place("cloud", "My Cloud", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("c1", 20) } } });
  const done = await run([mac, cloud]);
  assert.deepEqual(done.failed, []);
  assert.deepEqual(done.moved, [{ name: "notion", from: "This computer", to: "My Cloud" }]);
  assert.deepEqual(done.lent, [{ name: "notion", place: "This computer" }]);
  assert.equal(cloud.state.servers.notion.signIn.refresh, "r-m2");
  assert.equal(cloud.state.servers.notion.signIn.signedInAt, 100);
  assert.equal(mac.state.servers.notion.signIn.role, "lent");
  assert.equal(mac.state.servers.notion.signIn.access, "m2");
  const again = await run([mac, cloud]);
  assert.deepEqual([again.moved, again.lent, again.failed], [[], [], []]);
});

test("a sign-in made on this computer before the one My Cloud holds stays where it is", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: madeHere("m1", 20) } } });
  const cloud = place("cloud", "My Cloud", { servers: { notion: { url: URL_A, addedAt: 10, signIn: madeHere("c2", 100) } } });
  const done = await run([mac, cloud]);
  assert.deepEqual([done.moved, done.lent, done.failed], [[], [], []]);
  assert.equal(cloud.state.servers.notion.signIn.refresh, "r-c2");
  assert.equal(mac.state.servers.notion.signIn.refresh, "r-m1");
});

test("a Cloud that keeps its own sign-in all the same leaves this computer's newer one where it is", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: madeHere("m2", 100) } } });
  const cloud = place("cloud", "My Cloud", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("c1", 20) } } });
  cloud.client.adopt = async (name) => { cloud.calls.push(["adopt", name]); return { kept: true }; };
  const done = await run([mac, cloud]);
  assert.deepEqual(done.moved, []);
  assert.equal(done.failed.length, 1);
  assert.equal(mac.state.servers.notion.signIn.refresh, "r-m2", "nothing let go of here");
  assert.equal(mac.calls.some(([op]) => op === "release"), false);
});

test("reconnected on this computer, then closed: My Cloud holds the new sign-in and refreshes it by itself", async () => {
  // signed in on this computer earlier; it moved to My Cloud, which holds it, and this computer borrows
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: madeHere("a1", 20) } } });
  const cloud = place("cloud", "My Cloud", { refreshEvery: true });
  await run([mac, cloud]);
  assert.equal(cloud.state.servers.notion.signIn.refresh, "r-a1");
  assert.equal(mac.state.servers.notion.signIn.role, "lent");
  // the person connects it again here: a new sign-in, which may end the one My Cloud has at the provider
  mac.state.servers.notion.signIn = madeHere("a2", 500);
  const after = await run([mac, cloud]);
  assert.deepEqual(after.failed, []);
  assert.deepEqual(after.moved, [{ name: "notion", from: "This computer", to: "My Cloud" }]);
  assert.equal(cloud.state.servers.notion.signIn.refresh, "r-a2", "My Cloud holds the new sign-in, refresh token and all");
  assert.equal(cloud.state.servers.notion.signIn.signedInAt, 500);
  assert.equal(mac.state.servers.notion.signIn.role, "lent");
  assert.equal(mac.state.servers.notion.signIn.refresh, undefined);
  // this computer closes: nothing syncs any more, and My Cloud needs nothing from it
  const listed = (await cloud.client.list()).servers[0].signIn;
  assert.deepEqual([listed.role, listed.signedInAt], ["holder", 500]);
});

test("one place alone has nothing to bring level, and one that does not answer is left out", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("a1", 20) } } });
  assert.deepEqual(await run([mac]), { added: [], removed: [], edited: [], signedOut: [], moved: [], lent: [], failed: [] });
  const gone = { key: "cloud", kind: "cloud", label: "My Cloud", client: { list: async () => { throw new Error("asleep"); } } };
  assert.deepEqual((await run([mac, gone])).failed, []);
  assert.deepEqual(mac.calls, []);
});

test("coming home from a Cloud that ended brings its sign-ins, with servers this computer lacks", async () => {
  const cloud = place("cloud", "My Cloud", { servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("c1", 20) } } });
  const mac = place("local", "This computer");
  assert.deepEqual(await bringSignInsHome(cloud.client, mac.client), ["notion"]);
  assert.equal(mac.state.servers.notion.signIn.role, "holder");
  assert.equal(mac.state.servers.notion.signIn.refresh, "r-c1");
  assert.equal(cloud.state.servers.notion.signIn.role, "lent");
});

test("an app switched off in one place is switched off in the others, and an older change never wins", async () => {
  const mac = place("local", "This computer", { servers: { notion: { url: URL_A, addedAt: 10, enabled: false, editedAt: 500 } } });
  const cloud = place("cloud", "My Cloud", { servers: { notion: { url: URL_A, addedAt: 10, editedAt: 300 } } });
  const server = place("server", "vps", { servers: { notion: { url: URL_A, addedAt: 10 } } });
  const done = await run([mac, cloud, server]);
  assert.deepEqual(done.failed, []);
  assert.deepEqual(done.edited, [{ name: "notion", place: "My Cloud" }, { name: "notion", place: "vps" }]);
  assert.equal(cloud.state.servers.notion.enabled, false);
  assert.equal(server.state.servers.notion.enabled, false);
  assert.deepEqual(mac.calls.filter(([op]) => op === "put"), []);
  const again = await run([mac, cloud, server]);
  assert.deepEqual(again.edited, []);
  // switched on again on My Cloud, later: that wins everywhere
  cloud.state.servers.notion.enabled = true;
  cloud.state.servers.notion.editedAt = 900;
  const later = await run([mac, cloud, server]);
  assert.deepEqual(later.edited.map((entry) => entry.place).sort(), ["This computer", "vps"]);
  assert.equal(mac.state.servers.notion.enabled, true);
  assert.equal(server.state.servers.notion.enabled, true);
});

test("a place whose bots moved elsewhere is written to no more, and its sign-in still goes to My Cloud", async () => {
  const mac = place("local", "This computer", { frozen: true, servers: { notion: { url: URL_A, addedAt: 10, signIn: holder("a1", 20) }, gone: { url: URL_B, addedAt: 10 } } });
  const cloud = place("cloud", "My Cloud", { servers: { hindsight: { url: "https://memory.example/mcp", addedAt: 30 } }, removed: { [URL_B]: 50 } });
  const lines = [];
  for (let pass = 0; pass < 3; pass++) assert.deepEqual((await syncConnectors([mac, cloud], { now: () => NOW, log: (line) => lines.push(line) })).failed, []);
  assert.deepEqual(lines, []);
  const writes = mac.calls.filter(([op]) => ["put", "remove", "signOut", "borrow", "adopt"].includes(op));
  assert.deepEqual(writes, [], "nothing written to the frozen copy");
  assert.equal(cloud.state.servers.notion.signIn.role, "holder", "its sign-in still went to the place that is always on");
});

test("a server too old to list itself frozen says so once a pass, and is written to no more that pass", async () => {
  const mac = place("local", "This computer", { moved: true });
  const cloud = place("cloud", "My Cloud", { servers: { hindsight: { url: "https://memory.example/mcp", addedAt: 30 }, "composio-connect": { url: URL_B, addedAt: 40 } } });
  const lines = [];
  const done = await syncConnectors([mac, cloud], { now: () => NOW, log: (line) => lines.push(line) });
  assert.deepEqual(lines, ["connector sync: This computer takes no changes while its bots live elsewhere"]);
  assert.equal(mac.calls.filter(([op]) => op === "put").length, 1);
  assert.equal(done.failed.length, 1);
});

test("a name taken here by a server that does not follow the person is not asked for", async () => {
  const mac = place("local", "This computer", { names: ["hindsight"] });
  const cloud = place("cloud", "My Cloud", { servers: { hindsight: { url: "https://memory.example/mcp", addedAt: 30 } } });
  const lines = [];
  const done = await syncConnectors([mac, cloud], { now: () => NOW, log: (line) => lines.push(line) });
  assert.deepEqual([mac.calls, cloud.calls, lines], [[], [], []]);
  assert.deepEqual(done.failed, ["hindsight at This computer: another server has this name"]);
});
