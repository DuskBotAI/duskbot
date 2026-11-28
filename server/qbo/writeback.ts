// Write QBO transaction ids back into a local CSV ledger row.
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { duplicateKey, QBO_LEDGER_TXN_COLUMN } from "../../shared/qbo.ts";

function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
        continue;
      }
      if (ch === '"') {
        inQuotes = false;
        continue;
      }
      cur += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ",") {
      cols.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  cols.push(cur);
  return cols;
}

function csvEscape(value: string): string {
  return /[",\n\r]/u.test(value) ? `"${value.replace(/"/gu, '""')}"` : value;
}

export async function writeQboTxnIdToCsv(
  path: string,
  match: { check_number?: string | null; amount: number; date: string },
  qboTxnId: string,
): Promise<{ path: string; updated: boolean }> {
  try {
    await access(path);
  } catch {
    await mkdir(dirname(path), { recursive: true });
    const header = ["date", "check_number", "payee", "amount_numeric", QBO_LEDGER_TXN_COLUMN].join(",");
    const row = [
      match.date,
      match.check_number ?? "",
      "",
      String(match.amount),
      qboTxnId,
    ]
      .map((cell) => csvEscape(String(cell)))
      .join(",");
    await writeFile(path, `${header}\n${row}\n`, "utf8");
    return { path, updated: true };
  }

  const text = await readFile(path, "utf8");
  const lines = text.split(/\r?\n/u);
  if (!lines.length || !lines[0]?.trim()) {
    return { path, updated: false };
  }
  let header = splitCsvLine(lines[0]!);
  let txnIdx = header.indexOf(QBO_LEDGER_TXN_COLUMN);
  if (txnIdx < 0) {
    header = [...header, QBO_LEDGER_TXN_COLUMN];
    txnIdx = header.length - 1;
    lines[0] = header.map(csvEscape).join(",");
  }
  const checkIdx = header.indexOf("check_number");
  const amountIdx = header.indexOf("amount_numeric");
  const dateIdx = header.indexOf("date");
  const want = duplicateKey(match);
  let updated = false;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line?.trim()) continue;
    const cols = splitCsvLine(line);
    while (cols.length < header.length) cols.push("");
    const key = duplicateKey({
      check_number: checkIdx >= 0 ? cols[checkIdx] : match.check_number,
      amount: amountIdx >= 0 ? Number(cols[amountIdx]) : match.amount,
      date: dateIdx >= 0 ? (cols[dateIdx] ?? "") : match.date,
    });
    if (key !== want) continue;
    cols[txnIdx] = qboTxnId;
    lines[i] = cols.map(csvEscape).join(",");
    updated = true;
    break;
  }
  if (!updated) {
    const cols = header.map((name) => {
      if (name === "date") return match.date;
      if (name === "check_number") return match.check_number ?? "";
      if (name === "amount_numeric") return String(match.amount);
      if (name === QBO_LEDGER_TXN_COLUMN) return qboTxnId;
      return "";
    });
    lines.push(cols.map(csvEscape).join(","));
    updated = true;
  }
  await writeFile(path, `${lines.filter((line, idx) => idx === 0 || line.length).join("\n")}\n`, "utf8");
  return { path, updated };
}
