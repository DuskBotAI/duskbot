// Append approved check rows to a local CSV ledger. Account numbers are masked; images stay as path references.
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import {
  checkLedgerCsvHeader,
  checkLedgerCsvLine,
  checkLedgerRow,
  type CheckFieldConfidence,
  type CheckFields,
  type CheckFlag,
} from "../../shared/check-extract.ts";

export async function readCheckNumbersFromCsv(path: string): Promise<Set<string>> {
  try {
    await access(path);
  } catch {
    return new Set();
  }
  const text = await readFile(path, "utf8");
  const lines = text.split(/\r?\n/u).filter(Boolean);
  if (lines.length < 2) return new Set();
  const header = lines[0]!.split(",");
  const idx = header.indexOf("check_number");
  if (idx < 0) return new Set();
  const out = new Set<string>();
  for (const line of lines.slice(1)) {
    const cols = splitCsvLine(line);
    const value = cols[idx]?.trim();
    if (value) out.add(value);
  }
  return out;
}

function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; continue; }
      if (ch === '"') { inQuotes = false; continue; }
      cur += ch;
      continue;
    }
    if (ch === '"') { inQuotes = true; continue; }
    if (ch === ",") { cols.push(cur); cur = ""; continue; }
    cur += ch;
  }
  cols.push(cur);
  return cols;
}

export async function appendCheckLedgerCsv(
  path: string,
  fields: CheckFields,
  meta: { source_image: string; confidence?: CheckFieldConfidence; flags?: readonly CheckFlag[] },
): Promise<{ path: string; created: boolean }> {
  let created = false;
  try {
    await access(path);
  } catch {
    created = true;
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, `${checkLedgerCsvHeader()}\n`, "utf8");
  }
  const row = checkLedgerRow(fields, meta);
  await writeFile(path, `${checkLedgerCsvLine(row)}\n`, { encoding: "utf8", flag: "a" });
  return { path, created };
}
