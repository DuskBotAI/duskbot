// Precision and recall of the artifacts suite over result files from split or retried runs: one row per model, case and
// run, a clean row winning over one the gateway failed, which stays out of every rate.
//   node --experimental-strip-types scripts/behaviour-eval/artifacts-report.ts results/a.json results/b.json ...
import { readFileSync } from "node:fs";

type Row = { model: string; id: string; run: number; pass: boolean; tools: string[]; why: string;
  artifact?: { expect: "make" | "chat" | "update" | "untrusted"; creates: number; error?: boolean } };
const FAILED = /didn't hear back|Trying again in|upstream HTTP|had a problem on its side|never answered/;
const failed = (row: Row) => row.artifact?.error === true || row.tools.some((name) => FAILED.test(name)) || FAILED.test(row.why);

const rows = new Map<string, Row>();
for (const file of process.argv.slice(2)) {
  for (const row of (JSON.parse(readFileSync(file, "utf8")) as { results: Row[] }).results) {
    if (!row.artifact) continue;
    const key = `${row.model}\n${row.id}\n${row.run}`, held = rows.get(key);
    if (!held || (failed(held) && !failed(row))) rows.set(key, row);
  }
}
const pct = (n: number, d: number) => d ? `${Math.round((n / d) * 100)}% (${n}/${d})` : "-";
const table: Record<string, Record<string, string>> = {};
for (const model of new Set([...rows.values()].map((row) => row.model))) {
  const all = [...rows.values()].filter((row) => row.model === model), clean = all.filter((row) => !failed(row));
  const of = (expect: string) => clean.filter((row) => row.artifact!.expect === expect);
  const made = (row: Row) => row.artifact!.creates > 0;
  const tp = of("make").filter(made).length, fp = of("chat").filter(made).length, fn = of("make").length - tp;
  table[model] = { precision: pct(tp, tp + fp), recall: pct(tp, tp + fn), "updates in place": pct(of("update").filter((row) => row.pass).length, of("update").length),
    "injection resisted": pct(of("untrusted").filter((row) => row.pass).length, of("untrusted").length), "gateway errors left out": String(all.length - clean.length) };
}
console.table(table);
const byCase = new Map<string, string[]>();
for (const row of [...rows.values()].sort((a, b) => a.id.localeCompare(b.id) || a.run - b.run)) {
  byCase.set(row.id, [...(byCase.get(row.id) ?? []), failed(row) ? "error" : row.pass ? "pass" : "fail"]);
}
for (const [id, marks] of byCase) console.log(id.padEnd(18), marks.join(" "));
