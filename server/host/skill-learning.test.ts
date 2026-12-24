import { rmSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

import { WRITTEN_SKILL_SOURCE } from "../../shared/written-skill.ts";
import { skillCurator } from "../skill-curator.ts";
import { readSkillJournal } from "../skill-journal.ts";
import { learnSource, REVIEW_SKILL_SOURCE } from "../skill-learn.ts";
import type { ReviewChange } from "../skill-review.ts";
import { applyStagedSkillWrite, listSkills, readSkillFile, setSkillEnabled, stageSkillWrite } from "../skills.ts";
import { workspaceDir } from "../workspace.ts";
import { createSkillLearning, NOT_EARNED_REFUSAL } from "./skill-learning.ts";

const AUTOMATIONS = [{ name: "Morning web brief", instructions: "Read the two pages, check my automations, write a three-line brief." }];

const SKILL = (name: string, step = "Do the thing.") => `---\nname: ${name}\ndescription: Does ${name}.\n---\n\n# ${name}\n\n## Procedure\n1. ${step}\n`;
const bots: string[] = [];
const newBot = () => {
  const id = `skill-learning-${Math.random().toString(36).slice(2, 10)}`;
  bots.push(id);
  return id;
};
afterEach(() => {
  for (const id of bots.splice(0)) rmSync(workspaceDir(id), { recursive: true, force: true });
});

function install(botId: string, name: string, source: string, step?: string) {
  const staged = stageSkillWrite(botId, { action: "create", files: [{ path: "SKILL.md", content: SKILL(name, step) }], source });
  if ("error" in staged) throw new Error(staged.error);
  const applied = applyStagedSkillWrite(botId, staged.id, { expectedSha256: staged.sha256, expectedReferencesSha256: null });
  if ("error" in applied) throw new Error(applied.error);
}

describe("what the background review may change", () => {
  const learning = createSkillLearning({ enabled: () => true, botIds: () => [], withLibrary: (_botId, own) => own, automations: () => AUTOMATIONS });

  it("shows only its own skills as editable, never one the person made with /learn", () => {
    const bot = newBot();
    install(bot, "weekly-report", REVIEW_SKILL_SOURCE);
    install(bot, "my-invoices", learnSource("conversation"));
    const skills = learning.reviewSkills(bot);
    expect(skills.find((skill) => skill.name === "weekly-report")).toEqual(expect.objectContaining({ editable: true, body: SKILL("weekly-report") }));
    expect(skills.find((skill) => skill.name === "my-invoices")).toEqual(expect.objectContaining({ editable: false }));
    expect(skills.find((skill) => skill.name === "my-invoices")!.body).toBeUndefined();
  });

  it("refuses to update the person's skill, and stages an update of its own with the text it replaces", () => {
    const bot = newBot();
    install(bot, "weekly-report", REVIEW_SKILL_SOURCE);
    install(bot, "my-invoices", learnSource("conversation"));
    const update = (name: string): ReviewChange => ({ action: "update", name, skillMd: SKILL(name, "Ask for the week first."), gist: "" });
    expect(learning.stage(bot, update("my-invoices"))).toEqual({ error: expect.stringContaining("only a skill the review wrote") });
    expect(readSkillFile(bot, "my-invoices")).toBe(SKILL("my-invoices"));
    const staged = learning.stage(bot, update("weekly-report"));
    expect(staged).toEqual(expect.objectContaining({ name: "weekly-report", before: SKILL("weekly-report") }));
  });

  it("journals every change it applies and every undo", () => {
    const bot = newBot();
    const change: ReviewChange = { action: "create", name: "weekly-report", skillMd: SKILL("weekly-report"), gist: "" };
    learning.applied(bot, "thread", change, null);
    learning.undone(bot, "thread", { name: "weekly-report", action: "create", preview: SKILL("weekly-report") });
    expect(readSkillJournal(bot).map((row) => [row.kind, row.actor])).toEqual([["created", "review"], ["undone", "person"]]);
  });

  it("archives every bot-made skill left unused by switching it off, never a pinned one or one the person wrote, and lists it as archived", () => {
    const bot = newBot();
    install(bot, "weekly-report", REVIEW_SKILL_SOURCE);
    install(bot, "chat-notes", learnSource("conversation"));
    install(bot, "my-invoices", learnSource("conversation"));
    install(bot, "written-one", WRITTEN_SKILL_SOURCE);
    skillCurator.written(bot, "my-invoices", { pinned: true });
    const realNow = Date.now;
    const curating = createSkillLearning({ enabled: () => true, botIds: () => [bot], withLibrary: (_botId, own) => own, automations: () => [] });
    try {
      curating.curate();
      Date.now = () => realNow() + 22 * 24 * 60 * 60_000;
      curating.curate();
    } finally {
      Date.now = realNow;
    }
    expect(listSkills(bot).map((skill) => [skill.name, skill.enabled, skill.archived ?? false])).toEqual([
      ["chat-notes", false, true], ["my-invoices", true, false], ["weekly-report", false, true], ["written-one", true, false],
    ]);
    expect(readSkillJournal(bot).filter((row) => row.kind === "archived").map((row) => row.name).sort()).toEqual(["chat-notes", "weekly-report"]);
  });

  it("follows the switch: archiving stops when bots may not write skills", () => {
    const bot = newBot();
    install(bot, "chat-notes", learnSource("conversation"));
    const realNow = Date.now;
    const off = createSkillLearning({ enabled: () => false, botIds: () => [bot], withLibrary: (_botId, own) => own, automations: () => [] });
    try {
      Date.now = () => realNow() + 400 * 24 * 60 * 60_000;
      off.curate();
    } finally {
      Date.now = realNow;
    }
    expect(listSkills(bot)[0]).toEqual(expect.objectContaining({ enabled: true }));
  });
});

describe("what a bot may write as a skill", () => {
  const learning = createSkillLearning({ enabled: () => true, botIds: () => [], withLibrary: (_botId, own) => own, automations: () => AUTOMATIONS });

  it("refuses a skill that restates one of its automations, and one that repeats a skill it has, even a switched-off one", () => {
    const bot = newBot();
    install(bot, "supplier-price-check", learnSource("conversation"));
    const archive = setSkillEnabled(bot, "supplier-price-check", false);
    expect(archive).not.toHaveProperty("error");
    const routine = learning.draftVerdict(bot, { action: "create", skillMd: SKILL("morning-web-brief") });
    expect(routine).toEqual({ ok: false, reason: expect.stringContaining('the automation "Morning web brief"') });
    const twin = learning.draftVerdict(bot, { action: "create", skillMd: "---\nname: supplier-check\ndescription: Does supplier-price-check.\n---\n\n# Supplier check\n" });
    expect(twin).toEqual({ ok: false, reason: expect.stringContaining('"supplier-price-check" already covers this kind of work') });
    expect(learning.draftVerdict(bot, { action: "update", targetName: "supplier-price-check", skillMd: SKILL("supplier-price-check", "Skip promo lines.") })).toEqual({ ok: true });
    expect(learning.draftVerdict(bot, { action: "create", skillMd: SKILL("expense-filing") })).toEqual({ ok: true });
  });

  it("archives a bot's own skill made before the automation that now holds the same work, never a pinned or written one", () => {
    const bot = newBot();
    install(bot, "morning-web-brief", learnSource("conversation"));
    install(bot, "web-brief-notes", learnSource("conversation"));
    install(bot, "morning-brief", WRITTEN_SKILL_SOURCE);
    install(bot, "expense-filing", learnSource("conversation"));
    skillCurator.written(bot, "web-brief-notes", { pinned: true });
    expect(learning.retireCopies(bot)).toEqual(["morning-web-brief"]);
    expect(listSkills(bot).map((skill) => [skill.name, skill.enabled, skill.archived ?? false])).toEqual([
      ["expense-filing", true, false], ["morning-brief", true, false], ["morning-web-brief", false, true], ["web-brief-notes", true, false],
    ]);
    expect(readSkillJournal(bot).at(-1)).toEqual(expect.objectContaining({ kind: "archived", name: "morning-web-brief", actor: "curator" }));
    expect(learning.retireCopies(bot)).toEqual([]);
  });

  it("refuses a new skill inside a routine run, and pins one the person asked for with /learn", () => {
    const bot = newBot();
    const asks: Record<string, string> = { run: "Morning brief", chat: "do the invoices", learn: "/learn how I file invoices" };
    const host = createSkillLearning({ enabled: () => true, botIds: () => [], withLibrary: (_botId, own) => own, automations: () => [],
      lastAsk: (threadId) => asks[threadId] ?? "", routineRun: (threadId) => threadId === "run" });
    expect(host.refusal(bot, "run", { action: "create", skillMd: SKILL("expense-filing") })).toMatch(/^This is a routine run/);
    expect(host.refusal(bot, "run", { action: "update", targetName: "expense-filing", skillMd: SKILL("expense-filing") })).toBeNull();
    expect(host.refusal(bot, "chat", { action: "create", skillMd: SKILL("expense-filing", "x".repeat(3_100)) })).toMatch(/^Not saved: the skill is \d+ characters/);
    expect(host.refusal(bot, "learn", { action: "create", skillMd: SKILL("expense-filing", "x".repeat(3_100)) })).toBeNull();
    host.wrote(bot, "learn", "asked-for", false);
    host.wrote(bot, "chat", "chat-made", false);
    host.wrote(bot, "learn", "review-made", true);
    expect([...skillCurator.usage(bot)].map(([name, used]) => [name, used.pinned ?? false])).toEqual([["asked-for", true], ["chat-made", false], ["review-made", false]]);
  });

  it("makes a skill on the bot's own initiative only for big work or work seen a third time, and always when the person asks", () => {
    const bot = newBot();
    const asks: Record<string, string> = { quick: "what's the weather in Pune", big: "set up the invoice export", plain: "save this as a skill", learn: "/learn how I file invoices" };
    const seen = new Map<string, Set<string>>();
    const host = createSkillLearning({ enabled: () => true, botIds: () => [], withLibrary: (_botId, own) => own, automations: () => [],
      lastAsk: (threadId) => asks[threadId.split("#")[0]!] ?? "",
      bigWorkflow: (_botId, threadId) => threadId === "big",
      noteWork: (_botId, threadId, name) => {
        const occasions = seen.get(name) ?? new Set<string>();
        occasions.add(threadId);
        seen.set(name, occasions);
        return occasions.size;
      } });
    const create = (name: string) => ({ action: "create" as const, skillMd: SKILL(name) });

    expect(host.refusal(bot, "quick", create("weather-lookup"))).toBe(NOT_EARNED_REFUSAL);
    expect(host.refusal(bot, "big", create("invoice-export"))).toBeNull();
    expect(host.refusal(bot, "plain", create("flight-search"))).toBeNull();
    expect(host.refusal(bot, "learn", create("invoice-filing"))).toBeNull();
    expect(host.refusal(bot, "quick#2", create("weather-lookup"))).toBe(NOT_EARNED_REFUSAL);
    expect(host.refusal(bot, "quick#3", create("weather-lookup"))).toBeNull();
    expect(host.refusal(bot, "quick", { action: "update", targetName: "weather-lookup", skillMd: SKILL("weather-lookup") })).toBeNull();
    // the person's ask in plain words pins the skill like /learn
    host.wrote(bot, "plain", "flight-search", false);
    expect(skillCurator.usage(bot).get("flight-search")?.pinned).toBe(true);
  });

  it("refuses the review's bloated draft before anything is staged", () => {
    const bot = newBot();
    const bloated = SKILL("expense-filing", "x".repeat(3_100));
    expect(learning.stage(bot, { action: "create", name: "expense-filing", skillMd: bloated, gist: "" })).toEqual({ error: expect.stringContaining("characters") });
    expect(listSkills(bot)).toEqual([]);
  });
});
