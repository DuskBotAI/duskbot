import assert from "node:assert/strict";
import test from "node:test";

import { botsForDestination, copyVaultItems } from "./vault-copy.mjs";

test("bots for the destination keep matching ids, else every bot there", () => {
  const dest = new Set(["quill", "pepper"]);
  assert.equal(botsForDestination("all", dest), "all");
  assert.deepEqual(botsForDestination(["pepper", "ember"], dest), ["pepper"]);
  assert.deepEqual(botsForDestination(["ember"], dest), ["quill", "pepper"]);
  assert.deepEqual(botsForDestination(["ember"], new Set()), []);
});

test("copies a login and a secret from this computer to another place", async () => {
  const handoff = async (what) => {
    if (what.kind === "login" && what.id === "login-1") {
      return { ok: true, login: { site: "accounts.example.test", exactHost: false, username: "alice", password: "fake-pass", totp: null, bots: ["ember"] } };
    }
    if (what.kind === "vault") {
      return { ok: true, vault: { secrets: [{ label: "Notion key", bots: ["ember"], value: "fake-notion" }], files: [] } };
    }
    throw new Error(`unexpected handoff ${JSON.stringify(what)}`);
  };
  const localPosts = [];
  const localRequest = async (route, init = {}) => {
    if (route === "/api/bots?messages=0") return new Response(JSON.stringify({ bots: [{ id: "quill" }] }), { status: 200 });
    localPosts.push({ route, method: init.method, body: init.body ? JSON.parse(init.body) : null });
    return new Response(JSON.stringify({ ok: true }), { status: init.method === "POST" && route === "/api/logins" ? 201 : 200 });
  };
  const result = await copyVaultItems({
    source: { kind: "local", label: "This computer" },
    dest: { kind: "local", label: "This computer copy" },
    items: { logins: ["login-1"], secrets: ["ignored"], secretLabels: ["Notion key"] },
    localRequest,
    handoff,
  });
  assert.deepEqual(result.failed, []);
  assert.equal(result.kept.length, 2);
  assert.equal(localPosts.length, 2);
  assert.equal(localPosts[0].route, "/api/logins");
  assert.equal(localPosts[0].body.password, "fake-pass");
  assert.deepEqual(localPosts[0].body.bots, ["quill"]);
  assert.equal(localPosts[1].route, "/api/saved-secrets");
  assert.equal(localPosts[1].body.value, "fake-notion");
  assert.deepEqual(localPosts[1].body.bots, ["quill"]);
});

test("exports from a remote source through the owner export route", async () => {
  const localPosts = [];
  const localRequest = async (route, init = {}) => {
    if (route === "/api/bots?messages=0") return new Response(JSON.stringify({ bots: [{ id: "local-bot" }] }), { status: 200 });
    localPosts.push({ route, body: JSON.parse(init.body) });
    return new Response("{}", { status: 201 });
  };
  const result = await copyVaultItems({
    source: {
      kind: "remote",
      label: "Ubuntu VPS",
      call: async (method, route, body) => {
        assert.equal(method, "POST");
        assert.equal(route, "/api/vault-copy/export");
        assert.deepEqual(body, { logins: ["a"], onePassword: true });
        return {
          ok: true, status: 200,
          body: {
            logins: [{ site: "ex.test", exactHost: false, username: "u", password: "p", totp: null, bots: "all" }],
            secrets: [],
            onePassword: { token: "ops_fake", grants: {} },
          },
        };
      },
    },
    dest: { kind: "local", label: "This computer" },
    items: { logins: ["a"], onePassword: true },
    localRequest,
    handoff: async () => { throw new Error("local handoff unused"); },
  });
  assert.deepEqual(result.failed, []);
  assert.equal(result.kept.length, 2);
  assert.equal(localPosts[0].route, "/api/logins");
  assert.equal(localPosts[1].route, "/api/logins/1password");
  assert.equal(localPosts[1].body.token, "ops_fake");
});
