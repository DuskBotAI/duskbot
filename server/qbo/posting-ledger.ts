// Idempotent QBO posting ledger: records posted txn ids keyed by accountingIdempotencyKey.
// Uses MongoDB when MONGODB_URI is set (docs/mongodb.md); otherwise a sealed local JSON file
// for desktop / mocked CI. Never a substitute for QBO's own duplicate scan.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { MongoClient, type Collection, type Db } from "mongodb";
import { z } from "zod";

import { writeFileAtomic } from "../atomic.ts";

export const QBO_POSTING_LEDGER_COLLECTION = "qbo_postings";
export const QBO_POSTING_LEDGER_FILE = "qbo-posting-ledger.json";

export interface QboPostingRecord {
  key: string;
  realmId: string;
  qboTxnId: string;
  kind: "purchase_check" | "deposit";
  check_number?: string | null;
  amount: number;
  date: string;
  payee: string;
  postedAt: number;
}

const fileSchema = z.object({
  version: z.literal(1),
  rows: z.array(
    z.object({
      key: z.string().min(1).max(200),
      realmId: z.string().min(1).max(40),
      qboTxnId: z.string().min(1).max(64),
      kind: z.enum(["purchase_check", "deposit"]),
      check_number: z.string().max(40).nullable().optional(),
      amount: z.number(),
      date: z.string().max(32),
      payee: z.string().max(200),
      postedAt: z.number(),
    }),
  ),
});

export interface QboPostingLedger {
  get(key: string): Promise<QboPostingRecord | null>;
  /** Insert-if-absent. Returns existing when the key was already posted (idempotent). */
  putIfAbsent(row: QboPostingRecord): Promise<{ record: QboPostingRecord; inserted: boolean }>;
  listForRealm(realmId: string): Promise<QboPostingRecord[]>;
  close?(): Promise<void>;
}

class MemoryLedger implements QboPostingLedger {
  private rows = new Map<string, QboPostingRecord>();
  async get(key: string) {
    return this.rows.get(key) ?? null;
  }
  async putIfAbsent(row: QboPostingRecord) {
    const existing = this.rows.get(row.key);
    if (existing) return { record: existing, inserted: false };
    this.rows.set(row.key, row);
    return { record: row, inserted: true };
  }
  async listForRealm(realmId: string) {
    return [...this.rows.values()].filter((row) => row.realmId === realmId);
  }
}

class FileLedger implements QboPostingLedger {
  private cache: Map<string, QboPostingRecord> | null = null;
  private readonly file: string;
  constructor(file: string) { this.file = file; }
  private load(): Map<string, QboPostingRecord> {
    if (this.cache) return this.cache;
    const map = new Map<string, QboPostingRecord>();
    if (existsSync(this.file)) {
      try {
        const parsed = fileSchema.parse(JSON.parse(readFileSync(this.file, "utf8")));
        for (const row of parsed.rows) map.set(row.key, row);
      } catch {
        console.warn("QBO posting ledger: local file could not be read; starting empty");
      }
    }
    this.cache = map;
    return map;
  }
  private flush(map: Map<string, QboPostingRecord>) {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileAtomic(this.file, `${JSON.stringify({ version: 1, rows: [...map.values()] }, null, 2)}\n`);
  }
  async get(key: string) {
    return this.load().get(key) ?? null;
  }
  async putIfAbsent(row: QboPostingRecord) {
    const map = this.load();
    const existing = map.get(row.key);
    if (existing) return { record: existing, inserted: false };
    map.set(row.key, row);
    this.flush(map);
    return { record: row, inserted: true };
  }
  async listForRealm(realmId: string) {
    return [...this.load().values()].filter((row) => row.realmId === realmId);
  }
}

class MongoLedger implements QboPostingLedger {
  private readonly col: Collection<QboPostingRecord>;
  constructor(col: Collection<QboPostingRecord>) { this.col = col; }
  async get(key: string) {
    return (await this.col.findOne({ key })) ?? null;
  }
  async putIfAbsent(row: QboPostingRecord) {
    try {
      await this.col.insertOne({ ...row });
      return { record: row, inserted: true };
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code === 11000) {
        const existing = await this.get(row.key);
        if (existing) return { record: existing, inserted: false };
      }
      throw error;
    }
  }
  async listForRealm(realmId: string) {
    return this.col.find({ realmId }).toArray();
  }
}

export function createMemoryPostingLedger(): QboPostingLedger {
  return new MemoryLedger();
}

export function createFilePostingLedger(dataDir: string): QboPostingLedger {
  return new FileLedger(join(dataDir, QBO_POSTING_LEDGER_FILE));
}

/** Open Mongo ledger when URI is set; ensures unique index on `key`. */
export async function openMongoPostingLedger(options: {
  uri: string;
  db?: string;
}): Promise<QboPostingLedger & { close(): Promise<void> }> {
  const client = new MongoClient(options.uri, {
    appName: "dusk-qbo-postings",
    serverSelectionTimeoutMS: 8_000,
    ignoreUndefined: true,
  });
  await client.connect();
  const db: Db = client.db(options.db || process.env.MONGODB_DB || "dusk");
  const col = db.collection<QboPostingRecord>(QBO_POSTING_LEDGER_COLLECTION);
  await col.createIndex({ key: 1 }, { unique: true });
  await col.createIndex({ realmId: 1, postedAt: -1 });
  const inner = new MongoLedger(col);
  return {
    get: (key) => inner.get(key),
    putIfAbsent: (row) => inner.putIfAbsent(row),
    listForRealm: (realmId) => inner.listForRealm(realmId),
    async close() {
      await client.close();
    },
  };
}

/** Prefer Mongo when MONGODB_URI is set; else local file under dataDir; tests pass memory explicitly. */
export async function openQboPostingLedger(dataDir: string): Promise<QboPostingLedger> {
  const uri = process.env.MONGODB_URI?.trim();
  if (uri) {
    try {
      return await openMongoPostingLedger({ uri, db: process.env.MONGODB_DB || "dusk" });
    } catch (error) {
      console.warn(
        `QBO posting ledger: Mongo unavailable (${error instanceof Error ? error.message : error}); using local file`,
      );
    }
  }
  return createFilePostingLedger(dataDir);
}
