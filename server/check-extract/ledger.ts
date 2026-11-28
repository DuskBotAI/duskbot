import { access, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { writeFileAtomic } from "../atomic.ts";
import {
  checkLedgerCsvHeader,
  checkLedgerCsvLine,
  checkLedgerRow,
  parseCheckLedgerCsv,
  splitCsvLine,
  type CheckFieldConfidence,
  type CheckFields,
  type CheckFlag,
  type CheckLedgerEntry,
} from "../../shared/check-extract.ts";

const locks = new Map<string, Promise<unknown>>();

async function withLedgerLock<T>(path: string, work: () => Promise<T>): Promise<T> {
  const prior = locks.get(path) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const chained = prior.then(() => gate);
  locks.set(path, chained);
  await prior.catch(() => undefined);
  try {
    return await work();
  } finally {
    release();
    if (locks.get(path) === chained) locks.delete(path);
  }
}

export async function readCheckLedgerEntries(path: string): Promise<CheckLedgerEntry[]> {
  try {
    await access(path);
  } catch {
    return [];
  }
  const text = await readFile(path, "utf8");
  return parseCheckLedgerCsv(text);
}

export async function readCheckNumbersFromCsv(path: string): Promise<Set<string>> {
  const entries = await readCheckLedgerEntries(path);
  const out = new Set<string>();
  for (const entry of entries) {
    if (entry.check_number) out.add(entry.check_number);
  }
  return out;
}

export async function appendCheckLedgerCsv(
  path: string,
  fields: CheckFields,
  meta: { source_image: string; confidence?: CheckFieldConfidence; flags?: readonly CheckFlag[] },
): Promise<{ path: string; created: boolean }> {
  return withLedgerLock(path, async () => {
    let existing = "";
    let created = false;
    try {
      existing = await readFile(path, "utf8");
    } catch {
      created = true;
      await mkdir(dirname(path), { recursive: true });
      existing = `${checkLedgerCsvHeader()}\n`;
    }
    if (!created) {
      const first = existing.split(/\r?\n/u)[0] ?? "";
      const headerCols = splitCsvLine(first);
      if (!headerCols.includes("check_number")) {
        throw new Error("ledger CSV is missing a check_number column.");
      }
      if (!existing.endsWith("\n") && existing.length > 0) existing += "\n";
    }
    const row = checkLedgerRow(fields, meta);
    const next = `${existing}${checkLedgerCsvLine(row)}\n`;
    writeFileAtomic(path, next, { mode: 0o600, durable: true });
    return { path, created };
  });
}
