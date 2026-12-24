import { describe, expect, it } from "vitest";

import { automationFor, checkSkillDraft, DRAFT_BODY_MAX_CHARS, sameWorkAs, type DraftCheckInput } from "./skill-draft-check.ts";

const md = (name: string, description: string, body: string) => `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`;
const SHORT = md("supplier-price-check", "Runs the Monday supplier price check.", [
  "# Supplier price check",
  "",
  "## Rules",
  "- When a line says promo, skip it: those prices expire the same day.",
  "- When comparing flour, use the 25 kg sack, never per kg.",
  "- When butter is up, list it only above 12%: it swings with the season.",
].join("\n"));
const check = (over: Partial<DraftCheckInput>) => checkSkillDraft({ action: "create", skillMd: SHORT, skills: [], automations: [], ...over });

describe("a skill draft", () => {
  it("passes when it is short and holds only this person's rules", () => {
    expect(check({})).toEqual({ ok: true });
  });

  it("is refused when it restates an automation, by name or by its instructions", () => {
    const automations = [{ name: "Supplier price check", instructions: "Every Monday read the supplier sheet and flag rises." }];
    expect(check({ automations })).toEqual({ ok: false, reason: expect.stringContaining('the automation "Supplier price check"') });
    const brief = md("morning-web-brief", "Reads the two example pages and writes a brief.", "# Brief\n\n## Rules\n- Three lines.");
    const byInstructions = [{ name: "Daily 8am", instructions: "Read the two example pages with your page reader and write a three-line brief." }];
    expect(checkSkillDraft({ action: "create", skillMd: brief, skills: [], automations: byInstructions }).ok).toBe(false);
    expect(check({ automations: [{ name: "Water the plants reminder", instructions: "Remind me to water the plants." }] })).toEqual({ ok: true });
  });

  it("is refused when another skill already covers the work, so the bot updates that one", () => {
    const twin = check({ skills: [{ name: "bakery-supplier-price-check", description: "Checks supplier prices for the bakery.", archived: true }] });
    expect(twin).toEqual({ ok: false, reason: expect.stringContaining('"bakery-supplier-price-check" (archived) already covers this kind of work: update it') });
    expect(check({ skills: [{ name: "supplier-price-check", description: "Anything." }] }).ok).toBe(false);
    expect(check({ skills: [{ name: "weekly-report", description: "Writes the weekly status report." }] })).toEqual({ ok: true });
  });

  it("may update a skill whose name another one shares words with", () => {
    expect(check({ action: "update", skills: [{ name: "supplier-price-check-old", description: "Runs the supplier price check." }] })).toEqual({ ok: true });
  });

  it("is refused for general background, tutorial prose and example code", () => {
    expect(check({ skillMd: md("x-thing", "Does x.", "# X\n\n## Overview\nX is a thing.") })).toEqual({ ok: false, reason: expect.stringContaining("general background") });
    expect(check({ skillMd: md("x-thing", "Does x.", "# X\n\n## Best practices\n- Be careful.") }).ok).toBe(false);
    expect(check({ skillMd: md("x-thing", "Does x.", "# X\n\nIn this guide you will set up React.") })).toEqual({ ok: false, reason: expect.stringContaining("tutorial") });
    expect(check({ skillMd: md("x-thing", "Does x.", "# X\n\nReact is a popular JavaScript library for UIs.") }).ok).toBe(false);
    const code = "```js\n" + Array.from({ length: 30 }, (_, i) => `line(${i});`).join("\n") + "\n```";
    expect(check({ skillMd: md("x-thing", "Does x.", `# X\n\n${code}`) })).toEqual({ ok: false, reason: expect.stringContaining("code samples") });
    expect(check({ skillMd: md("x-thing", "Does x.", "# X\n\n## Steps\n1. Run:\n```\npnpm release --tag beta\n```") })).toEqual({ ok: true });
  });

  it("is refused past the length caps, with more room when the person asked for it and for a skill already that long", () => {
    const long = md("x-thing", "Does x.", `# X\n\n${"- When a, do b.\n".repeat(60)}`);
    expect(check({ skillMd: long })).toEqual({ ok: false, reason: expect.stringContaining("at most") });
    expect(check({ skillMd: long, asked: true })).toEqual({ ok: true });
    const wide = md("x-thing", "Does x.", `# X\n\n${"word ".repeat(DRAFT_BODY_MAX_CHARS / 4)}`);
    expect(check({ skillMd: wide }).ok).toBe(false);
    expect(check({ action: "update", skillMd: long, previous: long })).toEqual({ ok: true });
    expect(check({ skillMd: md("x-thing", `${"Does x. ".repeat(30)}`, "# X") })).toEqual({ ok: false, reason: expect.stringContaining("description") });
  });

  it("leaves a draft it cannot read to the store, which says what is wrong", () => {
    expect(check({ skillMd: "no frontmatter" })).toEqual({ ok: true });
  });
});

describe("matching work", () => {
  it("matches by meaning words, not by filler", () => {
    expect(sameWorkAs("weekly-report", "Writes the weekly report.", [{ name: "weekly-status-report", description: "Writes the weekly status report." }])?.name).toBe("weekly-status-report");
    expect(sameWorkAs("expense-filing", "Files an expense in the portal.", [{ name: "weekly-report", description: "Writes the weekly report." }])).toBeNull();
    expect(automationFor("x", "Does x.", [{ name: "x", instructions: "x" }])).toBeNull();
  });
});
