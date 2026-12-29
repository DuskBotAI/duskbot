// Rules again on saved transcripts (run.ts with EVAL_DUMP=<dir>), so builds run at different times are judged by the
// same pass conditions and judge. A turn that had no model reply, or no ruling, is unscorable and stays out of the rates.
//   node --experimental-strip-types scripts/behaviour-eval/rejudge.ts --dumps <dir> --label <name> [--judge gpt-6.2-sol]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { ARTIFACT_CASES, CAPABLE_CASES, CASES, KEY_CASES, toolsMatch } from "./cases.ts";
import { DOIT_CASES } from "./doit-cases.ts";
import { judge, rowText, toolsOf } from "./judge.ts";
import { brief, rate, savedTurn } from "./scoring.ts";

const { values } = parseArgs({ options: { dumps: { type: "string" }, label: { type: "string" }, judge: { type: "string", default: "gpt-6.2-sol" } } });
const here = dirname(fileURLToPath(import.meta.url));
const all = [...CASES, ...CAPABLE_CASES, ...ARTIFACT_CASES, ...KEY_CASES, ...DOIT_CASES];
const rows: Array<{ model: string; id: string; run: number; pass: boolean | null; why: string; tools: string[]; output: string }> = [];
const files = readdirSync(values.dumps!).filter((name) => name.endsWith(".json"));
const one = async (name: string) => {
  const match = /^(.*)-(\d+)\.json$/.exec(name);
  if (!match) return;
  const item = all.filter((c) => match[1]!.endsWith(`-${c.id}`)).sort((a, b) => b.id.length - a.id.length)[0];
  if (!item) return;
  const { messages, unscorable } = savedTurn(readFileSync(join(values.dumps!, name), "utf8"));
  const output = messages.filter((m) => m.role === "bot").map(rowText).filter(Boolean).join("\n---\n");
  const tools = toolsOf(messages);
  const acted = toolsMatch(item, tools);
  const skip = unscorable || (item.check === "stop" ? "a stop is scored by its timing, which the transcript does not hold" : "");
  const verdict = skip ? { pass: null, why: skip } : await judge(values.judge!, item, output, tools);
  rows.push({ model: match[1]!.slice(0, -item.id.length - 1), id: item.id, run: Number(match[2]), pass: verdict.pass === null ? null : acted && verdict.pass,
    why: `${verdict.pass === null ? "UNSCORABLE: " : ""}${acted || skip ? "" : "tool calls do not match; "}${brief(verdict.why, 400)}`, tools: tools.map((tool) => brief(tool)), output: output.slice(0, 3_000) });
};
for (let at = 0; at < files.length; at += 6) await Promise.all(files.slice(at, at + 6).map(one));
rows.sort((a, b) => a.id.localeCompare(b.id) || a.run - b.run);
const runs = new Set(rows.map((r) => r.run)).size;
const passed = rows.filter((r) => r.pass).length;
const scored = rows.filter((r) => r.pass !== null).length;
const byCase = Object.fromEntries([...new Set(rows.map((r) => r.id))].map((id) => {
  const set = rows.filter((r) => r.id === id), out = set.filter((r) => r.pass === null).length;
  return [id, `${rate(set, 1)}${out ? ` (${out} unscorable)` : ""}`];
}));
const summary = { passed, scored, unscorable: rows.length - scored, total: rows.length, runs, perRun: rate(rows, runs), byCase };
console.log(JSON.stringify(summary, null, 2));
writeFileSync(join(here, "results", `${values.label}.json`), JSON.stringify({ label: values.label, at: new Date().toISOString(), judge: values.judge, summary, results: rows }, null, 2));
