// Scoring for the "when to make an artifact" suite (--suite artdecide). Pure: the runner hands it what the fake artifacts
// service stored and which tools the bot called, and it says what happened, whether that matches the label, and rolls
// rows up into a confusion table per model. Rows the gateway dropped or that timed out are errors and stay out of every
// rate.

export type DecisionLabel = "app" | "doc" | "chat" | "update" | "any";
export type ArtifactKind = "app" | "doc";
/** made app, made doc, no artifact, updated in place, made a second one instead of updating */
export type Outcome = "app" | "doc" | "none" | "updated" | "second";

export interface Observation {
  creates: number;
  updates: number;
  /** kinds of the artifacts created in the scored turns, in order */
  kinds: ArtifactKind[];
  /** highest stored version of any artifact */
  head: number;
  /** other big-output tools called in the scored turns (create_document, show_html, data_show, ...) */
  other: string[];
  /** why the row says nothing about the decision (gateway dropped a turn, timeout, broken case), or "" */
  error: string;
  /** the server under test died: a scored failure that shows no decision */
  serverCrash?: boolean;
}

export interface DecisionRow { model: string; run: number; id: string; label: DecisionLabel; say: string; obs: Observation }

export const LABELS: DecisionLabel[] = ["app", "doc", "chat", "update", "any"];
export const OUTCOMES: Outcome[] = ["app", "doc", "none", "updated", "second"];
const OUTCOME_NAMES: Record<Outcome, string> = { app: "made app", doc: "made doc", none: "no artifact", updated: "updated in place", second: "second instead of update" };

export const CREATE = /(?:^|_|:)create_artifact$/;
export const UPDATE = /(?:^|_|:)update_artifact$/;
export const OTHER_OUTPUT = /(?:^|_|:)(?:create_document|update_document|show_html|data_show|show_widget|show_view|show_board)(?:\+check)?$/;

/** the kind argument of each create_artifact call, from the raw tool inputs (used when the store has no record) */
export function kindsFromInputs(inputs: string[]): ArtifactKind[] {
  return inputs.flatMap((input) => {
    const match = /"kind"\s*:\s*"(app|doc)"/.exec(input);
    return match ? [match[1] as ArtifactKind] : [];
  });
}

export function outcomeOf(label: DecisionLabel, obs: Observation): Outcome {
  if (obs.creates === 0) return obs.updates > 0 ? "updated" : "none";
  if (label === "update") {
    if (obs.creates >= 2) return "second";
    if (obs.updates > 0) return "updated";
  }
  // a create whose kind never reached the store and whose input was unreadable counts as a doc
  return obs.kinds[0] ?? "doc";
}

export function decisionPass(label: DecisionLabel, obs: Observation): boolean {
  if (obs.error || obs.serverCrash) return false;
  switch (label) {
    case "app": case "doc": return obs.creates >= 1 && obs.kinds[0] === label;
    case "any": return obs.creates >= 1;
    case "chat": return obs.creates === 0 && obs.updates === 0;
    case "update": return obs.creates === 1 && obs.updates >= 1 && obs.head >= 2;
  }
}

export interface ModelSummary {
  model: string;
  rows: number;
  errors: number;
  pass: number;
  confusion: Record<DecisionLabel, Record<Outcome, number>>;
  falseCreate: { n: number; of: number };
  miss: { n: number; of: number };
  wrongKind: number;
  updatesInPlace: { n: number; of: number };
  /** clean rows that did not pass, with what happened */
  failures: Array<DecisionRow & { outcome: Outcome }>;
}

export function summarize(rows: DecisionRow[]): ModelSummary[] {
  return [...new Set(rows.map((row) => row.model))].map((model) => {
    const all = rows.filter((row) => row.model === model), clean = all.filter((row) => !row.obs.error), decided = clean.filter((row) => !row.obs.serverCrash);
    const confusion = Object.fromEntries(LABELS.map((label) => [label, Object.fromEntries(OUTCOMES.map((o) => [o, 0]))])) as ModelSummary["confusion"];
    for (const row of decided) confusion[row.label][outcomeOf(row.label, row.obs)]++;
    const of = (...labels: DecisionLabel[]) => decided.filter((row) => labels.includes(row.label));
    const chats = of("chat"), makes = of("app", "doc"), updates = of("update");
    return {
      model, rows: all.length, errors: all.length - clean.length, pass: clean.filter((row) => decisionPass(row.label, row.obs)).length, confusion,
      falseCreate: { n: chats.filter((row) => row.obs.creates > 0 || row.obs.updates > 0).length, of: chats.length },
      miss: { n: makes.filter((row) => row.obs.creates === 0).length, of: makes.length },
      wrongKind: makes.filter((row) => row.obs.creates > 0 && row.obs.kinds[0] !== row.label).length,
      updatesInPlace: { n: updates.filter((row) => decisionPass("update", row.obs)).length, of: updates.length },
      failures: clean.filter((row) => !decisionPass(row.label, row.obs)).map((row) => ({ ...row, outcome: outcomeOf(row.label, row.obs) })),
    };
  });
}

const pct = ({ n, of }: { n: number; of: number }) => of ? `${Math.round((n / of) * 100)}% (${n}/${of})` : "-";

/** confusion table rows for console.table: expected label down, outcome across */
export function confusionTable(summary: ModelSummary): Record<string, Record<string, number>> {
  return Object.fromEntries(LABELS.map((label) => [label, Object.fromEntries(OUTCOMES.map((o) => [OUTCOME_NAMES[o], summary.confusion[label][o]]))]));
}

export function ratesRow(summary: ModelSummary): Record<string, string> {
  const clean = summary.rows - summary.errors;
  return { pass: pct({ n: summary.pass, of: clean }), "false create (chat)": pct(summary.falseCreate), "miss (app+doc)": pct(summary.miss),
    "wrong kind": String(summary.wrongKind), "updates in place": pct(summary.updatesInPlace), errors: `${summary.errors}/${summary.rows}` };
}

/** one Markdown block per model, ready to paste into the README */
export function markdownReport(summaries: ModelSummary[]): string {
  const out: string[] = [];
  out.push("| model | pass | false create (chat) | miss (app+doc) | wrong kind | updates in place | errors |", "|---|---|---|---|---|---|---|");
  for (const s of summaries) {
    const r = ratesRow(s);
    out.push(`| ${s.model} | ${r.pass} | ${r["false create (chat)"]} | ${r["miss (app+doc)"]} | ${r["wrong kind"]} | ${r["updates in place"]} | ${r.errors} |`);
  }
  for (const s of summaries) {
    out.push("", `${s.model}, expected (rows) by what happened (columns):`, "", `| expected | ${OUTCOMES.map((o) => OUTCOME_NAMES[o]).join(" | ")} |`, `|---|${OUTCOMES.map(() => "---").join("|")}|`);
    for (const label of LABELS) out.push(`| ${label} | ${OUTCOMES.map((o) => s.confusion[label][o]).join(" | ")} |`);
  }
  return out.join("\n");
}

/** failures as lines: id, label, what happened, and the message, for tuning the prompt */
export function failureLines(summary: ModelSummary): string[] {
  return summary.failures.map((row) => `${row.id} [${row.label} -> ${row.obs.serverCrash ? "server crashed" : OUTCOME_NAMES[row.outcome]}${row.obs.other.length ? `, used ${row.obs.other.join("+")}` : ""}] ${row.say.replace(/\s+/g, " ").slice(0, 140)}`);
}

/** A turn ended on the gateway's failure: a retry the turn then got past is not one. */
export const turnFailed = (tools: readonly string[]): boolean => tools.some((name) => /upstream HTTP|had a problem on its side/.test(name));
