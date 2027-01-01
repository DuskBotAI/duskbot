import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { answerWhenWritten, bestEffort, createDropLog, inRequest, NotWrittenError, persisted, useStateBackend } from "./backend.ts";
import { createDiffBackend } from "./diff-backend.ts";
import type { LoadedData, WriteBatch } from "./diff-backend.ts";

type Doc = Record<string, unknown>;
const layouts = { shop: { items: { collection: "items", key: (row: Doc) => row.id as string } } };

/** an in-memory database the backend writes to; `fail` makes the next writes throw */
function memory(initial?: { roots?: Array<[string, Doc]>; items?: Doc[] }) {
  const db = { roots: new Map<string, Doc>(initial?.roots ?? []), items: new Map<string, Doc>((initial?.items ?? []).map(doc => [doc._id as string, doc])), logs: [] as Doc[] };
  const batches: WriteBatch[] = [];
  let fail = 0;
  const writer = { async write(batch: WriteBatch) {
    if (fail > 0) { fail--; throw new Error("down"); }
    batches.push(batch);
    for (const [, ops] of batch.collections) { for (const id of ops.deletes) db.items.delete(id); for (const { _id, doc } of ops.upserts) db.items.set(_id, { _id, ...doc }); }
    for (const { _id, doc } of batch.roots) db.roots.set(_id, { _id, ...doc });
    for (const { entry } of batch.appends) db.logs.push(entry);
  } };
  const loaded = (): LoadedData => ({ roots: new Map(db.roots), rows: new Map([["items", [...db.items.values()]]]) });
  return { db, batches, writer, loaded, failNext: (n: number) => { fail = n; } };
}
const valid = (value: unknown): value is { v: number; items: Doc[]; queue: number[] } => !!value && Array.isArray((value as { items?: unknown }).items);
const initial = () => ({ v: 1, items: [] as Doc[], queue: [] as number[] });

describe("diff backend", () => {
  it("writes only changed rows, deletes removed ones, and loads them back in insertion order", async () => {
    const m = memory();
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    store.state.items.push({ id: "b", n: 1 }, { id: "a", n: 2 });
    store.state.queue.push(7);
    store.commit();
    await backend.settled();
    expect([...m.db.items.keys()].sort()).toEqual(["a", "b"]);
    expect(m.db.roots.get("shop")).toMatchObject({ v: 1, queue: [7] });

    store.state.items[0]!.n = 5;
    store.state.items = store.state.items.filter(row => row.id !== "a");
    store.changed();
    await backend.settled();
    const last = m.batches.at(-1)!.collections.get("items")!;
    expect(last.upserts.map(row => row._id)).toEqual(["b"]);
    expect(last.deletes).toEqual(["a"]);
    expect(m.batches.at(-1)!.roots).toEqual([]);

    store.state.items.push({ id: "c", n: 3 });
    store.commit();
    await backend.settled();
    const again = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} }).open("shop", initial, valid);
    expect(again.state).toEqual({ v: 1, queue: [7], items: [{ id: "b", n: 5 }, { id: "c", n: 3 }] });
  });

  it("diffs only a row named with changedRow, and whole again after any other change or a failed write", async () => {
    const m = memory();
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    store.state.items.push({ id: "a", n: 1 }, { id: "b", n: 1 });
    store.commit();
    await backend.settled();
    const a = store.state.items[0]!, b = store.state.items[1]!;
    const strings = JSON.stringify;
    let stringified = 0;
    JSON.stringify = ((...args: Parameters<typeof strings>) => { stringified++; return strings(...args); }) as typeof JSON.stringify;
    try {
      a.n = 2;
      store.changedRow("items", a);
      await backend.settled();
      expect(stringified).toBe(1);
    } finally { JSON.stringify = strings; }
    expect(m.db.items.get("a")).toMatchObject({ n: 2 });

    // a change nobody named waits for the next whole diff, which changed() asks for
    b.n = 2;
    a.n = 3;
    store.changedRow("items", a);
    await backend.settled();
    expect(m.db.items.get("b")).toMatchObject({ n: 1 });
    store.changed();
    await backend.settled();
    expect(m.db.items.get("b")).toMatchObject({ n: 2 });

    // a named row removed before the write is not brought back; a failed write is retried whole
    store.state.items = store.state.items.filter(row => row.id !== "a");
    store.changedRow("items", a);
    store.changed();
    m.failNext(1);
    await backend.settled();
    expect(m.db.items.has("a")).toBe(false);
    b.n = 4;
    m.failNext(1);
    store.changedRow("items", b);
    await backend.settled();
    expect(m.db.items.get("b")).toMatchObject({ n: 4 });
  });

  it("writes a named row without copying or stringifying the rest of a large store, and keeps what was written", async () => {
    const m = memory(), size = 2_000;
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    for (let i = 0; i < size; i++) store.state.items.push({ id: `r${i}`, n: 0 });
    store.commit();
    await backend.settled();
    const strings = JSON.stringify, Maps = globalThis.Map, Sets = globalThis.Set;
    let stringified = 0, copies = 0;
    JSON.stringify = ((...args: Parameters<typeof strings>) => { stringified++; return strings(...args); }) as typeof JSON.stringify;
    globalThis.Map = class<K, V> extends Maps<K, V> { constructor(entries?: Iterable<readonly [K, V]> | null) { super(entries); if (this.size >= size) copies++; } } as MapConstructor;
    globalThis.Set = class<T> extends Sets<T> { constructor(values?: Iterable<T> | null) { super(values); if (this.size >= size) copies++; } } as SetConstructor;
    try {
      for (let k = 0; k < 20; k++) {
        const row = store.state.items[k * 7]!;
        row.n = k + 1;
        store.changedRow("items", row);
        await backend.settled();
      }
    } finally { JSON.stringify = strings; globalThis.Map = Maps; globalThis.Set = Sets; }
    expect(copies).toBe(0);
    expect(stringified).toBe(20);
    expect(m.db.items.get("r7")).toMatchObject({ n: 2 });
    expect(backend.written("shop", "items", "r133")).toEqual({ id: "r133", n: 20 });
    expect(backend.written("shop", "items", "r1999")).toEqual({ id: "r1999", n: 0 });

    // a whole diff after named writes finds nothing more to write
    const before = m.batches.length;
    store.changed();
    await backend.settled();
    expect(m.batches.slice(before).flatMap(batch => batch.collections.get("items")?.upserts ?? [])).toEqual([]);
  });

  it("retries a failed write with everything changed since, and settles only once it lands", async () => {
    const m = memory();
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    m.failNext(1);
    store.state.items.push({ id: "x" });
    store.commit();
    const settled = backend.settled(5000);
    store.state.items.push({ id: "y" });
    store.changed();
    expect(backend.health().ok).toBe(true);
    await settled;
    expect([...m.db.items.keys()].sort()).toEqual(["x", "y"]);
    expect(backend.health().ok).toBe(true);
  });

  it("rejects settled() when writes keep failing, and reports it in health", async () => {
    const m = memory();
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    m.failNext(100);
    store.state.items.push({ id: "x" });
    store.commit();
    await expect(backend.settled(300)).rejects.toThrow();
    expect(backend.health().ok).toBe(false);
  });

  it("refuses to open state that fails validation, and one store twice", () => {
    const m = memory({ roots: [["shop", { _id: "shop", v: 1, items: "nope" }]] });
    const backend = createDiffBackend({ loaded: { roots: m.loaded().roots, rows: new Map() }, writer: m.writer, layouts: {}, log: () => {} });
    expect(() => backend.open("shop", initial, valid)).toThrow(/Invalid state/);
    const fresh = createDiffBackend({ loaded: memory().loaded(), writer: m.writer, layouts, log: () => {} });
    fresh.open("shop", initial, valid);
    expect(() => fresh.open("shop", initial, valid)).toThrow(/already open/);
  });

  it("writes appended log lines with the next flush", async () => {
    const m = memory();
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    backend.append("audit", { at: 1, action: "x" });
    await backend.settled();
    expect(m.db.logs).toEqual([{ at: 1, action: "x" }]);
  });
});

describe("written", () => {
  it("answers a row as last written, not as changed in memory since", async () => {
    const m = memory();
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    store.state.items.push({ id: "a", hold: false });
    expect(backend.written("shop", "items", "a")).toBeNull();
    store.commit(); await backend.settled();
    store.state.items[0]!.hold = true;
    expect(backend.written("shop", "items", "a")).toEqual({ id: "a", hold: false });
    store.commit(); await backend.settled();
    expect(backend.written("shop", "items", "a")).toEqual({ id: "a", hold: true });
    expect(backend.written("shop", "nothing", "a")).toBeNull();
  });
});

describe("waiting on writes", () => {
  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  it("settles a waiter once what changed before it lands, while changes keep coming in", async () => {
    const m = memory();
    const slow = { async write(batch: WriteBatch) { await sleep(40); await m.writer.write(batch); } };
    const backend = createDiffBackend({ loaded: m.loaded(), writer: slow, layouts, log: () => {} });
    const store = backend.open("shop", initial, valid);
    let n = 0, busy = true;
    const traffic = (async () => { while (busy) { store.state.items.push({ id: `r${n++}` }); store.changed(); await sleep(5); } })();
    await sleep(30);
    const started = Date.now();
    await backend.settled(2000);
    expect(Date.now() - started).toBeLessThan(500);
    busy = false;
    await traffic;
    await backend.flush(2000);
    expect(m.db.items.size).toBe(n);
  });

  it("holds back only the requests that changed a store that cannot be written", async () => {
    const m = memory(), lines: string[] = [];
    const duplicate = Object.assign(new Error("E11000 duplicate key"), { name: "MongoServerError", code: 11000, collection: "items" });
    const writer = { async write(batch: WriteBatch) {
      if (batch.collections.get("items")?.upserts.some(row => row.doc.bad)) throw duplicate;
      await m.writer.write(batch);
    } };
    const backend = createDiffBackend({ loaded: m.loaded(), writer, layouts, log: line => lines.push(line), permanent: error => (error as { code?: number }).code === 11000 });
    const shop = backend.open("shop", initial, valid), cart = backend.open("cart", () => ({ n: 0 }), (value): value is { n: number } => !!value);
    const bad = inRequest(() => { shop.state.items.push({ id: "x", bad: true }); shop.commit(); return backend.settled(1500); });
    const good = inRequest(() => { cart.state.n = 1; cart.commit(); return backend.settled(1500); });
    const read = inRequest(() => backend.settled(1500));
    await expect(good).resolves.toBeUndefined();
    await expect(read).resolves.toBeUndefined();
    expect(m.db.roots.get("cart")).toMatchObject({ n: 1 });
    const error = await bad.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NotWrittenError);
    expect((error as NotWrittenError).reason).toContain("shop: MongoServerError code 11000 in items");
    expect(backend.health()).toMatchObject({ ok: false });
    expect(lines[0]).toMatch(/write failed \(MongoServerError code 11000 in items: E11000 duplicate key\), retrying store by store/);
    // later requests that do not touch the broken store go on
    const later = inRequest(() => { cart.state.n = 2; cart.commit(); return backend.settled(1500); });
    await expect(later).resolves.toBeUndefined();
    await expect(backend.flush(200)).rejects.toBeInstanceOf(NotWrittenError);
  });

  it("retries through a short database outage instead of failing the waiter", async () => {
    const m = memory(), lines: string[] = [];
    const backend = createDiffBackend({ loaded: m.loaded(), writer: m.writer, layouts, log: line => lines.push(line) });
    const store = backend.open("shop", initial, valid);
    m.failNext(2);
    store.state.items.push({ id: "x" });
    store.commit();
    await backend.settled(5000);
    expect(m.db.items.has("x")).toBe(true);
    expect(lines).toEqual(["write failed (Error: down), retrying", "writes landed again after 2 failed attempts"]);
    expect(backend.health().ok).toBe(true);
  });
});

describe("what a response waits for", () => {
  /** a writer that holds every write until `open()` */
  function gated(m: ReturnType<typeof memory>) {
    let release: () => void = () => {}, gate = new Promise<void>(resolve => { release = resolve; });
    const writer = { async write(batch: WriteBatch) { await gate; await m.writer.write(batch); } };
    return { writer, open: () => release(), close: () => { gate = new Promise<void>(resolve => { release = resolve; }); } };
  }
  function setup() {
    const m = memory(), gate = gated(m);
    const backend = createDiffBackend({ loaded: m.loaded(), writer: gate.writer, layouts, log: () => {} });
    useStateBackend(backend);
    const shop = backend.open("shop", initial, valid), seen = backend.open("seen", () => ({ at: 0 }), (value): value is { at: number } => !!value);
    return { m, gate, backend, shop, seen };
  }
  const settledWithin = (promise: Promise<unknown>, ms: number) => Promise.race([promise.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), ms))]);
  afterEach(() => useStateBackend(null));

  it("answers a read at once while another request's write is slow, and its best-effort touch is still written", async () => {
    const { m, gate, backend, shop, seen } = setup();
    const mutation = inRequest(() => { shop.state.items.push({ id: "paid" }); shop.commit(); return persisted(5000); });
    const read = inRequest(() => { bestEffort(() => { seen.state.at = 1; seen.changed(); }); return persisted(5000, { read: true }); });
    expect(await settledWithin(read, 300)).toBe(true);
    expect(await settledWithin(mutation, 50)).toBe(false);
    gate.open();
    await mutation;
    await backend.flush(2000);
    expect(m.db.items.has("paid")).toBe(true);
    expect(m.db.roots.get("seen")).toMatchObject({ at: 1 });
  });

  it("answers a CORS preflight (OPTIONS) like a read, never behind another request's slow write", async () => {
    const { gate, shop } = setup();
    inRequest(() => { shop.state.items.push({ id: "slow" }); shop.commit(); });
    for (const method of ["OPTIONS", "HEAD", "GET"]) {
      let ended = false;
      const res = { end: () => { ended = true; }, destroy: () => {} } as unknown as ServerResponse;
      answerWhenWritten((_req, out) => out.end(), () => {})({ method } as IncomingMessage, res);
      await new Promise(resolve => setTimeout(resolve, 100));
      expect(ended, method).toBe(true);
    }
    gate.open();
  });

  it("holds a read that changed something itself until that change is written", async () => {
    const { m, gate, seen } = setup();
    const read = inRequest(() => { seen.state.at = 2; seen.commit(); return persisted(5000, { read: true }); });
    expect(await settledWithin(read, 200)).toBe(false);
    gate.open();
    await read;
    expect(m.db.roots.get("seen")).toMatchObject({ at: 2 });
  });

  it("holds a mutation until everything changed before it is written, even what another request changed", async () => {
    const { m, gate, shop, seen } = setup();
    inRequest(() => { shop.state.items.push({ id: "other" }); shop.commit(); });
    const mutation = inRequest(() => { seen.state.at = 3; seen.commit(); return persisted(5000); });
    expect(await settledWithin(mutation, 200)).toBe(false);
    gate.open();
    await mutation;
    expect(m.db.items.has("other")).toBe(true);
    expect(m.db.roots.get("seen")).toMatchObject({ at: 3 });
  });

  it("waits for everything outside a request, where what it changed is unknown", async () => {
    const { gate, shop } = setup();
    shop.state.items.push({ id: "x" }); shop.commit();
    const read = persisted(5000, { read: true });
    expect(await settledWithin(read, 200)).toBe(false);
    gate.open();
    await read;
  });
});

describe("the drop log", () => {
  it("writes one line with the cause per burst, then how many more followed", () => {
    vi.useFakeTimers();
    try {
      const lines: string[] = [], drop = createDropLog(line => lines.push(line), 30_000);
      for (let i = 0; i < 120; i++) drop(new NotWrittenError("a write has run 10012 ms; waiting on auth", ["auth"]));
      expect(lines).toEqual(["a response was dropped because its changes were not written (a write has run 10012 ms; waiting on auth)"]);
      vi.advanceTimersByTime(30_000);
      expect(lines[1]).toBe("119 more responses were dropped in the 30 s after (a write has run 10012 ms; waiting on auth)");
      drop(new Error("x"));
      expect(lines).toHaveLength(3);
    } finally { vi.useRealTimers(); }
  });
});
