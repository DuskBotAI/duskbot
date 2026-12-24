import assert from "node:assert/strict";
import test from "node:test";

import { installVaultCopyMain } from "./vault-copy-main.mjs";
import { copyVaultItems } from "./vault-copy.mjs";

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });

test("a copy keeps only the bots the destination has, adds those the person chose there, and holds back a secret no bot there may use", async () => {
  const handoff = async (what) => {
    if (what.kind === "login" && what.id === "login-1") {
      return { ok: true, login: { site: "accounts.example.test", exactHost: false, username: "alice", password: "fake-pass", totp: null, bots: ["ember", "quill"] } };
    }
    if (what.kind === "login" && what.id === "login-2") {
      return { ok: true, login: { site: "other.example.test", exactHost: false, username: "bob", password: "fake-pass-2", totp: null, bots: "all" } };
    }
    if (what.kind === "vault") return { ok: true, vault: { secrets: [{ label: "Notion key", bots: ["ember"], value: "fake-notion" }], files: [] } };
    throw new Error(`unexpected handoff ${JSON.stringify(what)}`);
  };
  const posts = [];
  const localRequest = async (route, init = {}) => {
    if (route === "/api/bots?messages=0") return reply({ bots: [{ id: "quill" }, { id: "moss" }] });
    posts.push({ route, body: JSON.parse(init.body) });
    return reply({ ok: true }, route === "/api/logins" ? 201 : 200);
  };
  const copy = (bots) => copyVaultItems({
    source: { key: "local", kind: "local", label: "This computer" },
    dest: { key: "local-2", kind: "local", label: "Another computer" },
    items: { logins: ["login-1", "login-2"], secrets: ["00000000-0000-4000-8000-000000000000"], secretLabels: ["Notion key"], bots },
    localRequest, handoff,
  });
  const first = await copy([]);
  assert.equal(first.kept.length, 2);
  assert.deepEqual(first.failed, [{ kind: "secret", label: "Notion key", error: "Choose who can use this secret on Another computer, then copy it again." }]);
  assert.deepEqual(posts.splice(0).map((post) => [post.route, post.body.bots]), [["/api/logins", ["quill"]], ["/api/logins", "all"]]);
  const chosen = await copy(["moss", "elsewhere"]);
  assert.deepEqual(chosen.failed, []);
  assert.deepEqual(posts.map((post) => [post.route, post.body.bots]), [["/api/logins", ["quill", "moss"]], ["/api/logins", "all"], ["/api/saved-secrets", ["moss"]]]);
});

test("a copy from another place asks its owner export route, and a refusal reads as a plain sentence", async () => {
  const lines = [];
  const asked = [];
  const source = {
    key: "server:https://vps.example.test", kind: "remote", label: "Ubuntu VPS",
    call: async (method, route, body) => { asked.push([method, route, body]); return { ok: false, status: 403, body: { error: "forbidden: this session lacks the admin scope" } }; },
  };
  await assert.rejects(copyVaultItems({
    source, dest: { key: "local", kind: "local", label: "This computer" }, items: { logins: ["a"], onePassword: true },
    localRequest: async () => reply({ bots: [] }), handoff: async () => { throw new Error("unused"); }, log: (line) => lines.push(line),
  }), { message: "Open Ubuntu VPS in this app and sign in, then try again." });
  assert.deepEqual(asked, [["POST", "/api/vault-copy/export", { logins: ["a"], onePassword: true }]]);
  assert.match(lines.join("\n"), /403/);
});

test("a destination's refusal stays in the log; the page gets one plain sentence", async () => {
  const lines = [];
  const result = await copyVaultItems({
    source: { key: "local", kind: "local", label: "This computer" },
    dest: { key: "local-2", kind: "local", label: "My Cloud" },
    items: { logins: ["login-1"] },
    handoff: async () => ({ ok: true, login: { site: "ex.test", exactHost: false, username: "u", password: "fake-p", totp: null, bots: "all" } }),
    localRequest: async (route) => route.startsWith("/api/bots") ? reply({ bots: [] }) : reply({ error: "send a password of at most 4096 characters" }, 400),
    log: (line) => lines.push(line),
  });
  assert.deepEqual(result.failed, [{ kind: "login", label: "ex.test", error: "My Cloud could not keep this login." }]);
  assert.match(lines.join("\n"), /400: send a password/);
  assert.doesNotMatch(lines.join("\n"), /fake-p/);
});

function wired({ environments = [], cloudOrigin = "https://cloud.example.test" } = {}) {
  const handlers = new Map();
  const copied = [];
  installVaultCopyMain({
    ipcMain: { handle: (channel, handler) => handlers.set(channel, handler) },
    isLocal: (event) => event.page === "local",
    pageOrigin: (event) => event.origin ?? null,
    localRequest: async (route) => { copied.push(route); return reply({ bots: [] }); },
    handoff: async () => ({ ok: true, login: { site: "ex.test", exactHost: false, username: "u", password: "fake-p", totp: null, bots: "all" } }),
    fetch: async (url, init) => { copied.push(`${init.method} ${url}`); return reply({ bots: [] }); },
    environments: () => environments,
    cloud: () => ({ origin: cloudOrigin, asleep: false }),
    ownHome: { owns: () => false },
  });
  return { places: (event) => handlers.get("vault-copy:places")(event), run: (event, items) => handlers.get("vault-copy:run")(event, items), copied };
}

test("only this computer's page and the person's own place's page may copy, and only to the person's own places", async () => {
  const main = wired();
  assert.deepEqual(await main.places({ page: "local" }), { here: "local", places: [{ key: "cloud:https://cloud.example.test", kind: "cloud", label: "My Cloud" }] });
  assert.deepEqual(await main.places({ origin: "https://cloud.example.test" }), { here: "cloud:https://cloud.example.test", places: [{ key: "local", kind: "local", label: "This computer" }] });
  // a team's Cloud or anyone else's server open in this window is no place of the person's own
  assert.deepEqual(await main.places({ origin: "https://team.example.test" }), { here: null, places: [] });
  assert.deepEqual(await main.places({}), { here: null, places: [] });
  await assert.rejects(main.run({ origin: "https://team.example.test" }, { dest: "cloud:https://cloud.example.test", logins: ["l1"] }), /place of your own/);
  await assert.rejects(main.run({ page: "local" }, { dest: "server:https://attacker.example.test", logins: ["l1"] }), /isn't available/);
  await assert.rejects(main.run({ page: "local" }, { dest: "local", logins: ["l1"] }), /different place/);
  await assert.rejects(main.run({ page: "local" }, { dest: "cloud:https://cloud.example.test", logins: ["../x"] }), /at least one/);
  assert.equal(main.copied.some((line) => line.includes("attacker")), false);
});
