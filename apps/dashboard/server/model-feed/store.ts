import type { Db } from "mongodb";
import type { Addition } from "./overlay.ts";

/** an open incident; its id is null until it could be reported */
export interface Mark { incidentId: string | null }
export interface FeedState {
  /** when each source was last read and made sense */
  okAt: Record<string, number>;
  /** models that are not certain, by engine and id: when first seen and when the owner was first told */
  unsure: Record<string, { since: number; toldAt: number | null }>;
  /** models the public file lacks: when first noticed, and the open incident */
  missing: Record<string, { since: number; incident: Mark | null }>;
  stale: Mark | null;
  /** closed incidents, by what they were about: the next one gets a key of its own, and until then the key stays the same */
  closed: Record<string, number>;
  /** the newest file the site had */
  site: string | null;
}
export const emptyState = (): FeedState => ({ okAt: {}, unsure: {}, missing: {}, stale: null, closed: {}, site: null });

export interface ModelFeedStore {
  load(): Promise<{ additions: Addition[]; state: FeedState }>;
  /** the first write of a model stands: a second run at the same time, or a later one, changes nothing */
  add(additions: readonly Addition[]): Promise<void>;
  save(state: FeedState): Promise<void>;
}
export const additionKey = (item: Pick<Addition, "engine" | "row">) => `${item.engine}:${item.row.id}`;

export async function mongoModelFeedStore(db: Db): Promise<ModelFeedStore> {
  const additions = db.collection<{ _id: string } & Addition>("model_feed_additions");
  const states = db.collection<{ _id: string; json: string }>("model_feed_state");
  return {
    async load() {
      const [rows, state] = await Promise.all([additions.find({}).toArray(), states.findOne({ _id: "state" })]);
      return { additions: rows.map(({ _id, ...row }) => row), state: { ...emptyState(), ...(state ? JSON.parse(state.json) as FeedState : {}) } };
    },
    async add(items) {
      if (items.length) await additions.bulkWrite(items.map(item => ({ updateOne: { filter: { _id: additionKey(item) }, update: { $setOnInsert: { ...item } }, upsert: true } })), { ordered: false });
    },
    // model ids hold dots, which a field name may not
    async save(state) { await states.updateOne({ _id: "state" }, { $set: { json: JSON.stringify(state) } }, { upsert: true }); },
  };
}

export function memoryModelFeedStore(): ModelFeedStore {
  const additions = new Map<string, Addition>();
  let saved = JSON.stringify(emptyState());
  return {
    async load() { return { additions: structuredClone([...additions.values()]), state: JSON.parse(saved) as FeedState }; },
    async add(items) { for (const item of items) if (!additions.has(additionKey(item))) additions.set(additionKey(item), structuredClone(item) as Addition); },
    async save(state) { saved = JSON.stringify(state); },
  };
}
