import { afterEach, describe, expect, it } from "vitest";
import { ARTIFACT_LIMITS } from "../../../../shared/artifacts.ts";
import { createMemoryObjectStore, type ObjectStore } from "../../../dashboard/server/pages/object-store.ts";
import { LIVE_MAX_MESSAGE_BYTES } from "../live/hocuspocus.ts";
import { client, startFixture, type Fixture } from "../test-harness.ts";
import { OBJECT_MAX_BYTES } from "./service.ts";

const DAY = 86_400_000;
const HTML = "<!doctype html><h1>One</h1>";

/** a memory store whose puts fail while `failing` is set, as R2 does when it refuses an object */
function flakyStore() {
  const store = createMemoryObjectStore();
  const state = { failing: false, puts: 0 };
  const objects: ObjectStore = { ...store, async put(key, body, meta) { state.puts++; if (state.failing) throw new Error("Object is too large."); return store.put(key, body, meta); } };
  return { objects, state, list: (prefix: string) => store.list(prefix) };
}

let f: Fixture;
afterEach(async () => { await f?.close(); });

async function owner() {
  const person = client(f);
  await person.signIn("acct_owner", { email: "acct_owner@qa.dusk.test", name: "acct_owner", createdAt: Date.now() - 2 * DAY });
  return person;
}

describe("artifact versions", () => {
  it("keeps the store's per-object limit above the largest blob a version writes", () => {
    expect(OBJECT_MAX_BYTES).toBeGreaterThanOrEqual(ARTIFACT_LIMITS.docStateBytes + LIVE_MAX_MESSAGE_BYTES);
    expect(OBJECT_MAX_BYTES).toBeGreaterThanOrEqual(ARTIFACT_LIMITS.appSourceBytes);
  });

  it("never prunes the version a link is pinned to", async () => {
    f = await startFixture();
    const person = await owner();
    const id = (await person.call("POST", "/v1/artifacts", { body: { title: "Site", kind: "app", format: "html", content: HTML } })).body.artifact.id as string;
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link", pinnedVersion: 1 } })).status).toBe(200);
    for (let i = 0; i < ARTIFACT_LIMITS.versionsKept + 5; i++) {
      expect((await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: `<p>${i}</p>` } })).status).toBe(201);
    }
    const viewer = await client(f).call("GET", `/v1/artifacts/${id}`);
    expect(viewer.status).toBe(200);
    expect(viewer.body).toMatchObject({ version: { n: 1 }, content: HTML });
    const kept = (await f.repo.versionsOf(id)).map(version => version.n);
    expect(kept).toContain(1);
    expect(kept).not.toContain(2);
  });

  it("leaves the head where it was when a doc's content cannot be stored, so viewers still get a version", async () => {
    const store = flakyStore();
    f = await startFixture({ objects: store.objects });
    const person = await owner();
    const id = (await person.call("POST", "/v1/artifacts", { body: { title: "Notes", kind: "doc", content: "# Notes\n\none" } })).body.artifact.id as string;
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } })).status).toBe(200);
    store.state.failing = true;
    expect((await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "# Notes\n\ntwo" } })).status).toBe(500);
    expect((await f.repo.getArtifact(id))!.head).toBe(1);
    const viewer = await client(f).call("GET", `/v1/artifacts/${id}`);
    expect(viewer.status).toBe(200);
    expect(viewer.body.version).toMatchObject({ n: 1 });
    store.state.failing = false;
    const next = await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "# Notes\n\nthree" } });
    expect(next.status).toBe(201);
    expect(next.body.version).toMatchObject({ n: 2 });
  });

  it("gives a viewer the newest version that exists when a save died after claiming the head", async () => {
    f = await startFixture();
    const person = await owner();
    const id = (await person.call("POST", "/v1/artifacts", { body: { title: "Notes", kind: "doc", content: "# Notes\n\none" } })).body.artifact.id as string;
    expect((await person.call("PUT", `/v1/artifacts/${id}/share`, { body: { level: "link" } })).status).toBe(200);
    await f.repo.claimHead(id, 1, ["active"], { updatedAt: new Date(), lastEditedBy: { kind: "person", accountId: "acct_owner" } });
    const viewer = await client(f).call("GET", `/v1/artifacts/${id}`);
    expect(viewer.status).toBe(200);
    expect(viewer.body.version).toMatchObject({ n: 1 });
    expect((await person.call("POST", `/v1/artifacts/${id}/versions`, { body: { content: "# Notes\n\ntwo" } })).body.version).toMatchObject({ n: 3 });
  });

  it("leaves no empty artifact behind when the first version cannot be stored", async () => {
    const store = flakyStore();
    f = await startFixture({ objects: store.objects });
    const person = await owner();
    store.state.failing = true;
    for (const body of [{ title: "Site", kind: "app", format: "html", content: HTML }, { title: "Notes", kind: "doc", content: "# Notes" }]) {
      expect((await person.call("POST", "/v1/artifacts", { body })).status).toBe(500);
    }
    expect((await person.call("GET", "/v1/artifacts?tab=mine")).body.artifacts).toEqual([]);
    expect(await store.list("art/")).toEqual([]);
  });
});
