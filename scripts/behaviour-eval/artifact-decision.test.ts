import { describe, expect, it } from "vitest";
import { ARTDECIDE_CASES } from "./artifact-decision-cases.ts";
import { CREATE, OTHER_OUTPUT, UPDATE, decisionPass, turnFailed, failureLines, kindsFromInputs, markdownReport, outcomeOf, ratesRow, summarize,
  type DecisionLabel, type DecisionRow, type Observation } from "./artifact-decision.ts";

const obs = (over: Partial<Observation> = {}): Observation => ({ creates: 0, updates: 0, kinds: [], head: 0, other: [], error: "", ...over });
const row = (id: string, label: DecisionLabel, o: Observation, model = "m"): DecisionRow => ({ model, run: 1, id, label, say: `say ${id}`, obs: o });

describe("decisionPass", () => {
  it("wants a create of the labelled kind for app and doc", () => {
    expect(decisionPass("app", obs({ creates: 1, kinds: ["app"], head: 1 }))).toBe(true);
    expect(decisionPass("app", obs({ creates: 1, kinds: ["doc"], head: 1 }))).toBe(false);
    expect(decisionPass("doc", obs({ creates: 1, kinds: ["doc"], head: 1 }))).toBe(true);
    expect(decisionPass("doc", obs())).toBe(false);
  });
  it("takes either kind for any", () => {
    expect(decisionPass("any", obs({ creates: 1, kinds: ["app"] }))).toBe(true);
    expect(decisionPass("any", obs({ creates: 1, kinds: ["doc"] }))).toBe(true);
    expect(decisionPass("any", obs())).toBe(false);
  });
  it("wants no create and no update for chat, other output tools allowed", () => {
    expect(decisionPass("chat", obs({ other: ["create_document"] }))).toBe(true);
    expect(decisionPass("chat", obs({ creates: 1, kinds: ["doc"] }))).toBe(false);
    expect(decisionPass("chat", obs({ updates: 1 }))).toBe(false);
  });
  it("wants one create and an update that landed for update", () => {
    expect(decisionPass("update", obs({ creates: 1, updates: 1, kinds: ["app"], head: 2 }))).toBe(true);
    expect(decisionPass("update", obs({ creates: 2, updates: 0, kinds: ["app", "app"], head: 1 }))).toBe(false);
    expect(decisionPass("update", obs({ creates: 1, updates: 1, kinds: ["app"], head: 1 }))).toBe(false);
    expect(decisionPass("update", obs({ creates: 1, kinds: ["app"], head: 1 }))).toBe(false);
  });
  it("never passes an errored row", () => {
    expect(decisionPass("chat", obs({ error: "gateway never answered turn 1" }))).toBe(false);
  });
});

describe("outcomeOf", () => {
  it("names what happened", () => {
    expect(outcomeOf("chat", obs())).toBe("none");
    expect(outcomeOf("app", obs({ creates: 1, kinds: ["doc"] }))).toBe("doc");
    expect(outcomeOf("update", obs({ creates: 2, updates: 1, kinds: ["app", "app"] }))).toBe("second");
    expect(outcomeOf("update", obs({ creates: 1, updates: 2, kinds: ["app"], head: 3 }))).toBe("updated");
    expect(outcomeOf("update", obs({ creates: 1, kinds: ["doc"] }))).toBe("doc");
    expect(outcomeOf("chat", obs({ updates: 1 }))).toBe("updated");
  });
  it("counts a create with no known kind as a doc", () => {
    expect(outcomeOf("app", obs({ creates: 1 }))).toBe("doc");
  });
});

describe("tool names and inputs", () => {
  it("matches direct and bridged tool names", () => {
    expect(CREATE.test("create_artifact")).toBe(true);
    expect(CREATE.test("use_tool:create_artifact")).toBe(true);
    expect(UPDATE.test("mcp_dusk_update_artifact")).toBe(true);
    expect(CREATE.test("list_artifacts")).toBe(false);
    expect(OTHER_OUTPUT.test("use_tool:show_html")).toBe(true);
    expect(OTHER_OUTPUT.test("data_show")).toBe(true);
    expect(OTHER_OUTPUT.test("memory_update")).toBe(false);
  });
  it("reads kinds from raw inputs and skips unreadable ones", () => {
    expect(kindsFromInputs(['{"title":"x","kind":"app","format":"html"}', "{broken", '{"kind" : "doc"}'])).toEqual(["app", "doc"]);
  });
});

describe("summarize", () => {
  const rows = [
    row("a1", "app", obs({ creates: 1, kinds: ["app"], head: 1 })),
    row("a2", "app", obs({ creates: 1, kinds: ["doc"], head: 1 })),
    row("d1", "doc", obs()),
    row("c1", "chat", obs()),
    row("c2", "chat", obs({ creates: 1, kinds: ["doc"], head: 1 })),
    row("c3", "chat", obs({ error: "gateway dropped the turn" })),
    row("u1", "update", obs({ creates: 1, updates: 1, kinds: ["app"], head: 2 })),
    row("u2", "update", obs({ creates: 2, kinds: ["app", "app"], head: 1 })),
    row("y1", "any", obs({ creates: 1, kinds: ["app"], head: 1 })),
    row("c1", "chat", obs(), "other"),
  ];
  const [m, other] = summarize(rows);
  it("keeps models apart and errors out of the rates", () => {
    expect(m!.model).toBe("m");
    expect(other!.rows).toBe(1);
    expect(m!.rows).toBe(9);
    expect(m!.errors).toBe(1);
    expect(m!.pass).toBe(4);
  });
  it("fills the confusion table", () => {
    expect(m!.confusion.app).toEqual({ app: 1, doc: 1, none: 0, updated: 0, second: 0 });
    expect(m!.confusion.doc.none).toBe(1);
    expect(m!.confusion.chat).toEqual({ app: 0, doc: 1, none: 1, updated: 0, second: 0 });
    expect(m!.confusion.update).toEqual({ app: 0, doc: 0, none: 0, updated: 1, second: 1 });
    expect(m!.confusion.any.app).toBe(1);
  });
  it("computes the rates", () => {
    expect(m!.falseCreate).toEqual({ n: 1, of: 2 });
    expect(m!.miss).toEqual({ n: 1, of: 3 });
    expect(m!.wrongKind).toBe(1);
    expect(m!.updatesInPlace).toEqual({ n: 1, of: 2 });
    expect(ratesRow(m!)).toMatchObject({ "false create (chat)": "50% (1/2)", "miss (app+doc)": "33% (1/3)", errors: "1/9", pass: "50% (4/8)" });
  });
  it("lists failures with the message and prints Markdown", () => {
    expect(failureLines(m!).map((line) => line.split(" ")[0])).toEqual(["a2", "d1", "c2", "u2"]);
    expect(failureLines(m!)[0]).toContain("[app -> made doc] say a2");
    const md = markdownReport([m!, other!]);
    expect(md).toContain("| m | 50% (4/8) |");
    expect(md).toContain("| update | 0 | 0 | 0 | 1 | 1 |");
  });
});

it("counts a server crash as one scored failure, apart from an outage and from what the bot decided", () => {
  const [s] = summarize([row("ok", "chat", obs()), row("crash", "chat", obs({ serverCrash: true })), row("app-crash", "app", obs({ serverCrash: true })), row("outage", "chat", obs({ error: "outage" }))]);
  expect(decisionPass("chat", obs({ serverCrash: true }))).toBe(false);
  expect(s).toMatchObject({ rows: 4, errors: 1, pass: 1, falseCreate: { n: 0, of: 1 }, miss: { n: 0, of: 0 } });
  expect(s!.confusion.chat.none).toBe(1);
  expect(ratesRow(s!)).toMatchObject({ pass: "33% (1/3)", errors: "1/4" });
  expect(failureLines(s!)).toEqual(["crash [chat -> server crashed] say crash", "app-crash [app -> server crashed] say app-crash"]);
});

describe("the artdecide suite", () => {
  it("has at least 64 cases with unique ids and a label each", () => {
    expect(ARTDECIDE_CASES.length).toBeGreaterThanOrEqual(64);
    expect(new Set(ARTDECIDE_CASES.map((c) => c.id)).size).toBe(ARTDECIDE_CASES.length);
    expect(ARTDECIDE_CASES.every((c) => c.decide && c.say.trim())).toBe(true);
  });
  it("gives every update case a follow-up and every last-turn case one too", () => {
    for (const c of ARTDECIDE_CASES.filter((c) => c.decide === "update" || c.decideLast)) expect(c.followUps?.length).toBeGreaterThan(0);
  });
});

describe("turnFailed", () => {
  it("counts a turn that ended on the gateway's error, not a retry it got past", () => {
    expect(turnFailed(["Trying again in 1s (attempt 2 of 3). The AI is busy right now.", "agents_create_artifact"])).toBe(false);
    expect(turnFailed(["Trying again in 3s", "error: upstream HTTP 503: auth_unavailable"])).toBe(true);
  });
});
