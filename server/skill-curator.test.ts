import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  createSkillCurator, IDLE_ARCHIVE_MS, NEVER_USED_ARCHIVE_MS, RARELY_USED_ARCHIVE_MS, RARELY_USED_UNDER, skillsReadInTurn, STALE_AFTER_MS,
} from "./skill-curator.ts";
import { appendSkillJournal, readSkillJournal } from "./skill-journal.ts";
import { REVIEW_SKILL_SOURCE } from "./skill-learn.ts";

const DAY = 24 * 60 * 60_000;

describe("the skill curator", () => {
  let dir: string;
  let clock: number;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "dusk-skill-curator-"));
    clock = 1_000 * DAY;
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));
  const curator = () => createSkillCurator({ statePath: join(dir, "curator.json"), now: () => clock });
  const learned = (name: string, enabled = true) => ({ name, enabled, source: REVIEW_SKILL_SOURCE });
  const chatMade = (name: string, enabled = true) => ({ name, enabled, source: "learn:conversation" });
  const imported = (name: string) => ({ name, enabled: true, source: "https://github.com/acme/skills" });
  const written = (name: string) => ({ name, enabled: true, source: "written:bot settings" });

  it("archives a bot-made skill never used in 21 days, never one the person wrote or imported, and marks it stale at 14", () => {
    const first = curator();
    const all = [learned("weekly-report"), chatMade("notes"), imported("vendor"), written("mine")];
    expect(first.curate("bot", all)).toEqual({ archive: [], restored: [] });
    clock += STALE_AFTER_MS;
    expect([...first.stale("bot")].sort()).toEqual(["mine", "notes", "vendor", "weekly-report"]);
    clock += NEVER_USED_ARCHIVE_MS - STALE_AFTER_MS - 1;
    expect(first.curate("bot", all).archive).toEqual([]);
    clock += 1;
    const later = curator();
    expect(later.curate("bot", all)).toEqual({ archive: ["weekly-report", "notes"], restored: [] });
    expect(later.stale("bot")).toEqual(new Set(["vendor", "mine"]));
    clock += 400 * DAY;
    expect(later.curate("bot", [imported("vendor"), written("mine")]).archive).toEqual([]);
  });

  it("keeps a skill read now and then for 45 idle days, one read often for 90", () => {
    const c = curator();
    const all = [chatMade("rare"), chatMade("often")];
    c.curate("bot", all);
    c.used("bot", ["rare", "often"]);
    for (let use = 1; use < RARELY_USED_UNDER; use += 1) c.used("bot", ["often"]);
    expect(c.usage("bot").get("rare")).toEqual({ uses: 1, usedAt: clock });
    expect(c.usage("bot").get("often")?.uses).toBe(RARELY_USED_UNDER);
    clock += NEVER_USED_ARCHIVE_MS;
    expect(c.curate("bot", all).archive).toEqual([]);
    clock += RARELY_USED_ARCHIVE_MS - NEVER_USED_ARCHIVE_MS;
    expect(c.curate("bot", all).archive).toEqual(["rare"]);
    clock += IDLE_ARCHIVE_MS - RARELY_USED_ARCHIVE_MS - 1;
    expect(c.curate("bot", [chatMade("rare", false), chatMade("often")]).archive).toEqual([]);
    clock += 1;
    expect(c.curate("bot", [chatMade("rare", false), chatMade("often")]).archive).toEqual(["often"]);
  });

  it("never archives a pinned skill, and a rewrite keeps the pin and the count", () => {
    const c = curator();
    c.written("bot", "asked-for", { pinned: true });
    c.used("bot", ["asked-for"]);
    c.written("bot", "asked-for");
    expect(c.usage("bot").get("asked-for")).toEqual({ uses: 1, usedAt: clock, pinned: true });
    clock += 1_000 * DAY;
    expect(c.curate("bot", [chatMade("asked-for")]).archive).toEqual([]);
    expect(c.stale("bot").size).toBe(0);
  });

  it("starts the clock afresh when a skill is used or rewritten", () => {
    const c = curator();
    c.curate("bot", [learned("a"), learned("b")]);
    clock += 20 * DAY;
    c.used("bot", ["a"]);
    c.written("bot", "b");
    clock += 20 * DAY;
    expect(c.curate("bot", [learned("a"), learned("b")]).archive).toEqual([]);
    expect(c.stale("bot")).toEqual(new Set(["a", "b"]));
  });

  it("brings an archived skill back: the person switching it on pins it, a bot rewriting it only restarts its clock", () => {
    const c = curator();
    c.curate("bot", [learned("a"), learned("b"), learned("off", false)]);
    clock += NEVER_USED_ARCHIVE_MS;
    expect(c.curate("bot", [learned("a"), learned("b"), learned("off", false)]).archive).toEqual(["a", "b"]);
    expect(c.usage("bot").get("a")?.archivedAt).toBe(clock);
    c.used("bot", ["a"]);
    expect(c.usage("bot").get("a")?.uses).toBe(0);
    expect(c.curate("bot", [learned("a", false), learned("b", false), learned("off", false)])).toEqual({ archive: [], restored: [] });
    c.restore("bot", "a");
    c.written("bot", "b");
    expect(c.usage("bot").get("a")).toEqual({ uses: 0, pinned: true });
    expect(c.usage("bot").get("b")).toEqual({ uses: 0 });
    clock += 400 * DAY;
    expect(c.curate("bot", [learned("a"), learned("b"), learned("off", false)]).archive).toEqual(["b"]);
  });

  it("brings back one switched on outside the app, and keeps its clocks across a restart", () => {
    const c = curator();
    c.curate("bot", [learned("a")]);
    clock += NEVER_USED_ARCHIVE_MS;
    c.curate("bot", [learned("a")]);
    expect(curator().curate("bot", [learned("a", true)])).toEqual({ archive: [], restored: ["a"] });
    expect(curator().usage("bot").get("a")).toEqual({ uses: 0 });
  });

  it("reads clocks an older version wrote, where a use left no count", () => {
    writeFileSync(join(dir, "curator.json"), JSON.stringify({ version: 1, bots: { bot: { old: { seenAt: clock, usedAt: clock } } } }));
    const c = curator();
    expect(c.usage("bot").get("old")).toEqual({ uses: 1, usedAt: clock });
    clock += NEVER_USED_ARCHIVE_MS;
    expect(c.curate("bot", [learned("old")]).archive).toEqual([]);
    clock += RARELY_USED_ARCHIVE_MS - NEVER_USED_ARCHIVE_MS;
    expect(c.curate("bot", [learned("old")]).archive).toEqual(["old"]);
  });

  it("counts a skill as used when a tool read its SKILL.md or the person called it", () => {
    const messages = [
      { role: "user", kind: "text", text: "do the /weekly-report please" },
      { role: "bot", kind: "activity", turnId: "t1", tool: { name: "Read", input: "/data/bot/skills/invoice-export/SKILL.md" } },
      { role: "bot", kind: "text", turnId: "t1", text: "Done" },
    ];
    expect(skillsReadInTurn(messages, "t1", ["weekly-report", "invoice-export", "weekly"])).toEqual(["weekly-report", "invoice-export"]);
    expect(skillsReadInTurn(messages, "t2", ["invoice-export"])).toEqual([]);
    const viaTool = [{ role: "bot", kind: "activity", turnId: "t3", tool: { name: "agents_read_skill", input: '{ "name": "weekly-report" }' } }];
    expect(skillsReadInTurn(viaTool, "t3", ["weekly-report", "weekly"])).toEqual(["weekly-report"]);
  });
});

describe("the skill journal", () => {
  it("keeps every version, newest last, and never throws", () => {
    const dir = mkdtempSync(join(tmpdir(), "dusk-skill-journal-"));
    try {
      appendSkillJournal({ botId: "bot", name: "a", kind: "created", actor: "review", before: null, after: "v1" }, dir);
      appendSkillJournal({ botId: "bot", name: "a", kind: "updated", actor: "review", before: "v1", after: "v2" }, dir);
      appendSkillJournal({ botId: "bot", name: "a", kind: "undone", actor: "person", before: "v2", after: "v1" }, dir);
      expect(readSkillJournal("bot", dir).map((row) => [row.kind, row.after])).toEqual([["created", "v1"], ["updated", "v2"], ["undone", "v1"]]);
      expect(() => appendSkillJournal({ botId: "bot", name: "a", kind: "created", actor: "review", before: null, after: "x" }, join(dir, "bot.ndjson", "nope"))).not.toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
