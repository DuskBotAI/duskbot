import { MongoClient } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Addition } from "./overlay.ts";
import { emptyState, memoryModelFeedStore, mongoModelFeedStore, type ModelFeedStore } from "./store.ts";

const uri = process.env.DUSK_TEST_MONGODB_URI;
const addition = (addedAt: number): Addition => ({ engine: "gemini", row: { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", add: true }, released: "2026-09-02", addedAt });

async function holds(store: ModelFeedStore) {
  expect(await store.load()).toEqual({ additions: [], state: emptyState() });
  await Promise.all([store.add([addition(1)]), store.add([addition(1)])]);
  await store.add([addition(2)]);
  const state = { ...emptyState(), okAt: { "models.dev": 5 }, unsure: { "codex:gpt-7.1-nova": { since: 1, toldAt: null } } };
  await store.save(state);
  await store.save(state);
  expect(await store.load()).toEqual({ additions: [addition(1)], state });
}

it("keeps the first write of a model, in memory", () => holds(memoryModelFeedStore()));

describe.skipIf(!uri)("in mongodb", () => {
  const client = uri ? new MongoClient(uri) : null, name = `dusk_test_feed_${process.pid}`;
  beforeAll(async () => { await client!.connect(); });
  afterAll(async () => { await client!.db(name).dropDatabase(); await client!.close(); });
  it("keeps the first write of a model, and ids with dots", async () => holds(await mongoModelFeedStore(client!.db(name))));
});
