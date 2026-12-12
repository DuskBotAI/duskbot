// The artdecide tables over one or more result files (a round plus a rerun of its errored cases): one row per model,
// case and run, a clean row winning over an errored one.
//   node --experimental-strip-types scripts/behaviour-eval/artifact-decision-report.ts results/a.json results/a-retry.json
import { readFileSync } from "node:fs";
import { confusionTable, failureLines, markdownReport, ratesRow, summarize, turnFailed, type DecisionRow } from "./artifact-decision.ts";

type Saved = { model: string; run: number; id: string; tools: string[]; decision?: { label: DecisionRow["label"]; say: string; obs: DecisionRow["obs"] } };
const rows = new Map<string, DecisionRow>();
for (const file of process.argv.slice(2)) {
  for (const r of (JSON.parse(readFileSync(file, "utf8")) as { results: Saved[] }).results) {
    if (!r.decision) continue;
    // older rounds counted a retry the turn got past as a dropped turn; every file is read by the same rule
    if (r.decision.obs.error === "gateway dropped the turn" && !turnFailed(r.tools ?? [])) r.decision.obs.error = "";
    // older rounds missed a create run through use_tool whose input was cut short; the store still recorded it
    if (r.tools?.some((name) => name.endsWith("use_tool"))) {
      r.decision.obs.creates = Math.max(r.decision.obs.creates, r.decision.obs.kinds.length);
      r.decision.obs.updates = Math.max(r.decision.obs.updates, r.decision.obs.head - 1);
    }
    const key = `${r.model}\n${r.id}\n${r.run}`, held = rows.get(key);
    if (!held || (held.obs.error && !r.decision.obs.error)) rows.set(key, { model: r.model, run: r.run, id: r.id, label: r.decision.label, say: r.decision.say, obs: r.decision.obs });
  }
}
const summaries = summarize([...rows.values()]);
for (const s of summaries) {
  console.log(`\n${s.model}: expected (rows) by what happened (columns)`);
  console.table(confusionTable(s));
}
console.table(Object.fromEntries(summaries.map((s) => [s.model, ratesRow(s)])));
console.log(`\n${markdownReport(summaries)}\n`);
for (const s of summaries) console.log(`${s.model} misses and false creates:\n${failureLines(s).map((line) => `  ${line}`).join("\n") || "  none"}`);
const errored = [...rows.values()].filter((row) => row.obs.error);
if (errored.length) console.log(`\nerrored (rerun with --only): ${[...new Set(errored.map((row) => row.id))].join(",")}`);
