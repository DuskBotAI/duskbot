import { NotWrittenError, storesChangedByRequest } from "./backend.ts";
import type { StateBackend, StateHandle } from "./backend.ts";
import { STORE_LAYOUTS } from "./layouts.ts";
import type { StoreLayout } from "./layouts.ts";

type Doc = Record<string, unknown>;
/** what a backend holds when it starts: each store's root document and every collection's rows (with `_id` and `_n`) */
export interface LoadedData { roots: Map<string, Doc>; rows: Map<string, Doc[]> }
/** one durable write: all of it lands or none of it does */
export interface WriteBatch {
  collections: Map<string, { upserts: Array<{ _id: string; doc: Doc }>; deletes: string[] }>;
  roots: Array<{ _id: string; doc: Doc }>;
  appends: Array<{ log: string; entry: Doc }>;
}
export interface BatchWriter { write(batch: WriteBatch): Promise<void> }

interface OpenStore {
  name: string; state: Doc; layout: StoreLayout;
  rootJson: string;
  rowJson: Map<string, Map<string, string>>;
  /** the next write diffs every row (anything may have changed), or only the rows named with changedRow */
  full: boolean; hinted: Map<string, Set<Doc>>; fullAt: number;
}

const RETRY_MS = [500, 1000, 2000, 5000, 10_000, 30_000];
const CHANGED_DELAY_MS = 100;
/** a store written only row by row is still diffed whole this often, so a change nobody named is never kept back long */
const FULL_EVERY_MS = 60_000;

/** `seen`: each row's json as written by this op; `patch`: it holds only the rows named, applied over what was written */
type Op = { collection: string; upserts: Array<{ _id: string; doc: Doc }>; deletes: string[]; seen: Map<string, string>; patch: boolean };
type Taken = { store: OpenStore; seq: number; ops: Op[]; rootJson: string; rootChanged: boolean };
interface Part { units: Map<string, number>; taken: Taken[]; appends: WriteBatch["appends"] }
interface Waiter { need: Map<string, number>; changed: Set<string> | undefined; resolve: () => void }

/** what a failed write is, for a log line: no row data, only the error's name, code and collection */
export function describeWriteError(error: unknown) {
  if (!(error instanceof Error)) return "error";
  const { code, codeName, collection } = error as Error & { code?: unknown; codeName?: unknown; collection?: unknown };
  return [error.name, typeof codeName === "string" ? codeName : null, typeof code === "number" || typeof code === "string" ? `code ${code}` : null,
    typeof collection === "string" ? `in ${collection}` : null].filter(Boolean).join(" ");
}

/**
 * Keeps each store's rows as documents and writes only what changed since the last successful write. The diff runs
 * against what was last written, so a failed write is simply retried with everything changed since.
 * `next` hands out insertion numbers, so rows load back in the order they were first written.
 * Every change gets a number; a waiter needs only the changes numbered before it, so steady traffic never holds it.
 * After a failed write each store (and each log) is written on its own until writes land again, so a store that cannot
 * be written (`permanent` says the error will not pass) holds back only itself.
 */
export function createDiffBackend(options: { loaded: LoadedData; writer: BatchWriter; layouts?: Record<string, StoreLayout>; log?: (line: string) => void; nextOrder?: number; permanent?: (error: unknown) => boolean }): StateBackend & { flush(timeoutMs?: number): Promise<void> } {
  const layouts = options.layouts ?? STORE_LAYOUTS, log = options.log ?? (line => console.error(`persistence: ${line}`));
  const permanent = options.permanent ?? (() => false);
  const stores = new Map<string, OpenStore>();
  const dirty = new Set<OpenStore>();
  let appends: WriteBatch["appends"] = [];
  let order = options.nextOrder ?? Math.max(0, ...[...options.loaded.rows.values()].flat().map(row => Number(row._n) || 0)) + 1;
  const orderOf = new Map<string, number>();
  for (const [collection, rows] of options.loaded.rows) for (const row of rows) orderOf.set(`${collection}\u0000${row._id}`, Number(row._n) || 0);
  let timer: ReturnType<typeof setTimeout> | null = null, timerAt = Infinity;
  let running: Promise<void> | null = null;
  // a snapshot stringifies every row of the stores it writes (about 190 ms for 2000 busy workspaces on the contabo box):
  // the next one waits twice as long as the last took, so writing never holds more than a third of the event loop
  let snapshotMs = 0, snapshotAt = 0;
  let failures = 0, lastError: string | null = null, writingSince = 0, isolate = false;
  let seq = 0;
  const changedAt = new Map<string, number>(), writtenAt = new Map<string, number>();
  /** stores whose own write failed with an error that will not pass, and why */
  const broken = new Map<string, string>();
  let waiters: Waiter[] = [];

  const logUnit = (name: string) => `log:${name}`;
  function touch(unit: string) { changedAt.set(unit, ++seq); storesChangedByRequest()?.add(unit); }
  const pending = (unit: string) => (changedAt.get(unit) ?? 0) > (writtenAt.get(unit) ?? 0);
  const met = (waiter: Waiter) => [...waiter.need].every(([unit, at]) => (writtenAt.get(unit) ?? 0) >= at || (broken.has(unit) && !waiter.changed?.has(unit)));
  function wake() { const done = waiters.filter(met); if (!done.length) return; waiters = waiters.filter(waiter => !done.includes(waiter)); for (const waiter of done) waiter.resolve(); }
  function reason(need: Map<string, number>) {
    const units = [...need.keys()].filter(pending), bad = units.filter(unit => broken.has(unit)).map(unit => `${unit}: ${broken.get(unit)}`);
    const state = bad.length ? `cannot write ${bad.join(", ")}` : lastError ? `writes failing (${lastError})` : running ? `a write has run ${Math.round(Date.now() - writingSince)} ms` : "write not started";
    return `${state}; waiting on ${units.join(", ") || "nothing"}`;
  }
  function schedule(delay: number) {
    const at = Math.max(Date.now() + delay, snapshotAt + 3 * snapshotMs);
    if (timer && timerAt <= at) return;
    if (timer) clearTimeout(timer);
    timerAt = at;
    timer = setTimeout(() => { timer = null; timerAt = Infinity; void run(); }, Math.max(0, at - Date.now()));
    timer.unref?.();
  }

  /** what to write for a store: every row diffed, or with `hinted` only the rows named (a busy store of large rows,
   *  2000 workspaces' reports, cost a whole stringify of every row per report otherwise) */
  function snapshot(store: OpenStore, hinted: Map<string, Set<Doc>> | null) {
    const ops: Op[] = [];
    if (hinted) {
      for (const [field, touched] of hinted) {
        const spec = store.layout[field]!, previous = store.rowJson.get(spec.collection)!, seen = new Map<string, string>();
        const rows = (store.state[field] ?? []) as Doc[], many = touched.size > 8 ? new Set(rows) : null;
        const upserts: Array<{ _id: string; doc: Doc }> = [];
        for (const row of touched) {
          const id = spec.key(row);
          // a row removed since it was named goes with the next whole diff, which sees it gone
          if (!(many ? many.has(row) : rows.includes(row)) || typeof id !== "string" || !id) continue;
          const json = JSON.stringify(row);
          seen.set(id, json);
          if (previous.get(id) === json) continue;
          const slot = `${spec.collection}\u0000${id}`;
          if (!orderOf.has(slot)) orderOf.set(slot, order++);
          upserts.push({ _id: id, doc: { ...JSON.parse(json) as Doc, _n: orderOf.get(slot) } });
        }
        ops.push({ collection: spec.collection, upserts, deletes: [], seen, patch: true });
      }
      return { ops, rootJson: store.rootJson, rootChanged: false };
    }
    for (const [field, spec] of Object.entries(store.layout)) {
      const rows = (store.state[field] ?? []) as Doc[];
      const seen = new Map<string, string>(), previous = store.rowJson.get(spec.collection)!;
      const upserts: Array<{ _id: string; doc: Doc }> = [];
      for (const row of rows) {
        const id = spec.key(row);
        if (typeof id !== "string" || !id) { log(`${store.name}.${field}: a row without a key was not written`); continue; }
        if (seen.has(id)) { log(`${store.name}.${field}: two rows share one key; the later one was written`); }
        const json = JSON.stringify(row);
        seen.set(id, json);
        if (previous.get(id) !== json) {
          const slot = `${spec.collection}\u0000${id}`;
          if (!orderOf.has(slot)) orderOf.set(slot, order++);
          upserts.push({ _id: id, doc: { ...JSON.parse(json) as Doc, _n: orderOf.get(slot) } });
        }
      }
      const deletes = [...previous.keys()].filter(id => !seen.has(id));
      ops.push({ collection: spec.collection, upserts: upserts.filter((item, index) => upserts.findLastIndex(other => other._id === item._id) === index), deletes, seen, patch: false });
    }
    const root: Doc = {};
    for (const [field, value] of Object.entries(store.state)) if (!(field in store.layout)) root[field] = value;
    const rootJson = JSON.stringify(root);
    return { ops, rootJson, rootChanged: rootJson !== store.rootJson };
  }

  function batchOf(taken: Taken[], batchAppends: WriteBatch["appends"]): WriteBatch {
    const batch: WriteBatch = { collections: new Map(), roots: [], appends: batchAppends };
    for (const { store, ops, rootJson, rootChanged } of taken) {
      for (const op of ops) if (op.upserts.length || op.deletes.length) batch.collections.set(op.collection, { upserts: op.upserts.map(({ _id, doc }) => ({ _id, doc })), deletes: op.deletes });
      if (rootChanged) batch.roots.push({ _id: store.name, doc: JSON.parse(rootJson) as Doc });
    }
    return batch;
  }
  function landed(part: Part) {
    for (const { store, ops, rootJson } of part.taken) {
      for (const op of ops) {
        if (!op.patch) { store.rowJson.set(op.collection, op.seen); continue; }
        const written = store.rowJson.get(op.collection)!;
        for (const [id, json] of op.seen) written.set(id, json);
      }
      store.rootJson = rootJson;
    }
    for (const [unit, at] of part.units) { if ((writtenAt.get(unit) ?? 0) < at) writtenAt.set(unit, at); broken.delete(unit); }
  }

  async function run(): Promise<void> {
    if (running) return;
    if (!dirty.size && !appends.length) { wake(); return; }
    const batchStores = [...dirty]; dirty.clear();
    const batchAppends = appends; appends = [];
    snapshotAt = Date.now();
    const started = performance.now();
    const taken: Taken[] = batchStores.map(store => {
      const hinted = !store.full && Date.now() - store.fullAt < FULL_EVERY_MS ? store.hinted : null;
      store.full = false; store.hinted = new Map();
      if (!hinted) store.fullAt = Date.now();
      return { store, seq: changedAt.get(store.name) ?? 0, ...snapshot(store, hinted) };
    });
    snapshotMs = performance.now() - started;
    let parts: Part[] = taken.map(item => ({ units: new Map([[item.store.name, item.seq]]), taken: [item], appends: [] }));
    for (const name of new Set(batchAppends.map(item => item.log))) {
      parts.push({ units: new Map([[logUnit(name), changedAt.get(logUnit(name)) ?? 0]]), taken: [], appends: batchAppends.filter(item => item.log === name) });
    }
    if (!isolate && parts.length > 1) parts = [{ units: new Map(parts.flatMap(part => [...part.units])), taken: parts.flatMap(part => part.taken), appends: batchAppends }];
    const failed: Array<{ part: Part; error: unknown }> = [];
    writingSince = Date.now();
    running = (async () => {
      for (const part of parts) {
        const batch = batchOf(part.taken, part.appends);
        if (!batch.collections.size && !batch.roots.length && !batch.appends.length) { landed(part); continue; }
        try { await options.writer.write(batch); landed(part); }
        catch (error) { failed.push({ part, error }); }
      }
    })();
    try { await running; } finally { running = null; }
    if (failed.length) {
      for (const { part, error } of failed) {
        for (const { store } of part.taken) { dirty.add(store); store.full = true; }
        appends = [...part.appends, ...appends];
        if (part.units.size === 1 && permanent(error)) for (const unit of part.units.keys()) broken.set(unit, describeWriteError(error));
      }
      const cause = describeWriteError(failed[0]!.error), message = failed[0]!.error instanceof Error ? failed[0]!.error.message.slice(0, 200) : "";
      if (cause !== lastError) log(`write failed (${cause}${message ? `: ${message}` : ""})${isolate ? ` for ${failed.flatMap(item => [...item.part.units.keys()]).join(", ")}` : ""}, retrying${parts.length === 1 && parts[0]!.units.size > 1 ? " store by store" : ""}`);
      lastError = cause;
      if (parts.length === 1 && parts[0]!.units.size > 1) isolate = true;
      schedule(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]!);
    } else {
      if (failures) log(`writes landed again after ${failures} failed attempt${failures === 1 ? "" : "s"}`);
      failures = 0; lastError = null; isolate = false;
    }
    wake();
    if ((dirty.size || appends.length) && !timer) schedule(0);
  }

  function wait(timeoutMs: number, all: boolean, own = false) {
    const changed = all ? undefined : storesChangedByRequest();
    // outside a request there is no record of what it changed, so it waits for everything as a mutation does
    const onlyOwn = own && changed !== undefined;
    const need = new Map<string, number>();
    for (const [unit, at] of changedAt) {
      if (!pending(unit)) continue;
      if (onlyOwn ? changed.has(unit) : all || !broken.has(unit) || changed?.has(unit)) need.set(unit, at);
    }
    if (!need.size) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = { need, changed: all ? new Set(need.keys()) : changed, resolve: () => { clearTimeout(timeout); resolve(); } };
      const timeout = setTimeout(() => { waiters = waiters.filter(item => item !== waiter); reject(new NotWrittenError(reason(need), [...need.keys()].filter(pending))); }, timeoutMs);
      timeout.unref?.();
      waiters.push(waiter);
      schedule(0);
    });
  }

  return {
    open<T extends object>(name: string, initial: () => T, valid: (value: unknown) => value is T): StateHandle<T> {
      if (stores.has(name)) throw new Error(`The ${name} store is already open.`);
      const layout = layouts[name] ?? {};
      const root = options.loaded.roots.get(name);
      const rowsOf = (collection: string) => (options.loaded.rows.get(collection) ?? []).slice().sort((a, b) => (Number(a._n) || 0) - (Number(b._n) || 0))
        .map(({ _id, _n, ...row }) => row);
      const hasRows = Object.values(layout).some(spec => (options.loaded.rows.get(spec.collection) ?? []).length > 0);
      let state: Doc = initial() as Doc;
      if (root || hasRows) {
        const { _id, ...rest } = root ?? {};
        const assembled: Doc = root ? rest : { ...state };
        for (const [field, spec] of Object.entries(layout)) assembled[field] = rowsOf(spec.collection);
        if (!valid(assembled)) throw new Error(`Invalid state in the ${name} store.`);
        state = assembled;
      }
      const rowJson = new Map<string, Map<string, string>>();
      for (const [field, spec] of Object.entries(layout)) {
        const rows = (root || hasRows) ? (state[field] as Doc[]) : [];
        rowJson.set(spec.collection, new Map(rows.map(row => [spec.key(row), JSON.stringify(row)])));
      }
      const rootDoc: Doc = {};
      if (root) for (const [field, value] of Object.entries(state)) if (!(field in layout)) rootDoc[field] = value;
      const store: OpenStore = { name, state, layout, rowJson, rootJson: root ? JSON.stringify(rootDoc) : "", full: true, hinted: new Map(), fullAt: 0 };
      stores.set(name, store);
      return {
        state: state as T,
        commit() { touch(name); dirty.add(store); store.full = true; schedule(0); },
        changed() { touch(name); dirty.add(store); store.full = true; schedule(CHANGED_DELAY_MS); },
        changedRow(field, row) {
          touch(name);
          if (!(field in store.layout)) store.full = true;
          else if (!store.full) { const set = store.hinted.get(field) ?? new Set<Doc>(); set.add(row as Doc); store.hinted.set(field, set); }
          dirty.add(store); schedule(CHANGED_DELAY_MS);
        },
        close() { touch(name); dirty.add(store); store.full = true; schedule(0); },
      };
    },
    append(name, entry) { touch(logUnit(name)); appends.push({ log: name, entry: JSON.parse(JSON.stringify(entry)) as Doc }); schedule(0); },
    settled(timeoutMs = 10_000, scope) { return wait(timeoutMs, false, scope?.own ?? false); },
    written(name, field, key) {
      const store = stores.get(name), spec = store?.layout[field];
      const json = spec ? store!.rowJson.get(spec.collection)?.get(key) : undefined;
      return json === undefined ? null : JSON.parse(json);
    },
    health: () => ({ ok: failures === 0 && !broken.size, detail: broken.size ? `cannot write ${[...broken].map(([unit, why]) => `${unit} (${why})`).join(", ")}` : lastError ? `last write failed: ${lastError}` : "ok" }),
    flush(timeoutMs = 30_000) { return wait(timeoutMs, true); },
  };
}
