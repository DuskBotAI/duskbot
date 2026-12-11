import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import type { WireBot, WireMessage } from "../shared/wire.ts";
import { SKILL_REVIEW_MARKER } from "./skill-review.ts";

const BRIEF = "---\nname: morning-web-brief\ndescription: Reads the two example pages and writes a three-line brief.\n---\n\n# Morning web brief\n\n## Rules\n- Three lines, one per page.\n";
const SUPPLIER = "---\nname: supplier-price-check\ndescription: Runs the Monday supplier price check.\n---\n\n# Supplier price check\n\n## Rules\n- When a line says promo, skip it: those prices expire the same day.\n- When butter is up, list it only above 12%: it swings with the season.\n";
const review = (skillMd: string) => JSON.stringify({ [SKILL_REVIEW_MARKER]: JSON.stringify({ changes: [{ action: "create", skill_md: skillMd, gist: "new skill" }], note: "one lesson" }) });

it("a routine's runs never feed the skill review, and the review never saves a copy of a routine as a skill", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-skill-routine-"));
  const routes = join(scratch, "routes.json"), dump = join(scratch, "one-shot.json");
  writeFileSync(routes, review(BRIEF));
  const fixture = await launchVerificationServer({
    ...process.env,
    FAKE_CLAUDE_TEXT_ROUTES: routes,
    FAKE_CLAUDE_TEXT_DUMP: dump,
    FAKE_CLAUDE_TOOL_CALLS: JSON.stringify([
      { name: "Read", input: { file_path: "notes/pages.md" }, ok: true, output: "two pages" },
      { name: "Grep", input: { pattern: "example" }, ok: true, output: "2 matches" },
    ]),
  });
  const { url, dataDir, logPath } = fixture.info;
  const api = async <T = any>(path: string, method = "GET", body?: unknown, status = 200): Promise<T> => {
    const response = await fetch(url + path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    expect(response.status, `${method} ${path}`).toBe(status);
    return response.json() as Promise<T>;
  };
  const turn = async (bot: WireBot, text: string) => {
    await runControlDusk(["send", "--bot", bot.id, "--task", bot.threadId, "--text", text, "--url", url]);
    expect(await runControlDusk(["wait", "--bot", bot.id, "--task", bot.threadId, "--timeout", "30", "--url", url])).toMatchObject({ status: "settled" });
  };
  const counters = () => existsSync(join(dataDir, "skill-review.json")) ? JSON.parse(readFileSync(join(dataDir, "skill-review.json"), "utf8")).counters as Array<{ threadId: string; steps: number }> : [];
  const skills = async (bot: WireBot) => (await api<{ skills: Array<{ name: string }> }>(`/api/bots/${bot.id}/skills`)).skills.map((skill) => skill.name);
  const messages = async (bot: WireBot) =>
    ((await api<{ bots: Array<WireBot & { messages: WireMessage[] }> }>("/api/bots")).bots.find((candidate) => candidate.id === bot.id)?.messages ?? []);
  try {
    await api("/api/config", "PATCH", { features: { skillReview: true, skillReviewSteps: 3 } });
    const { bot } = await api<{ bot: WireBot }>("/api/bots", "POST", { name: "Briefer" }, 201);
    const { routine } = await api<{ routine: { id: string } }>("/api/routines", "POST", {
      name: "Morning web brief", botId: bot.id, enabled: false, schedule: { type: "daily", time: "08:00", weekdays: [0, 1, 2, 3, 4, 5, 6] },
      prompt: "Read the two example pages and write a three-line brief.",
    }, 201);

    // Two runs: four tool steps, past the review's threshold, and none of them count.
    for (let run = 0; run < 2; run += 1) {
      const { run: started } = await api<{ run: { id: string } }>(`/api/routines/${routine.id}/run`, "POST", {}, 201);
      await expect.poll(async () => (await api<{ runs: Array<{ id: string; status: string }> }>("/api/routines")).runs.find((one) => one.id === started.id)?.status,
        { timeout: 30_000 }).toBe("completed");
    }
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    expect(counters().filter((counter) => counter.steps > 0)).toEqual([]);
    expect(existsSync(dump)).toBe(false);
    expect(await skills(bot)).toEqual([]);

    // The same work asked in chat is reviewed; two small turns earn no skill, so the draft is only noted.
    await turn(bot, "Do the morning web brief now.");
    await turn(bot, "And again with today's pages.");
    // the log counts what was held back; the skill's name (drawn from the chat) stays out of it
    await expect.poll(() => readFileSync(logPath, "utf8"), { timeout: 20_000 }).toContain("held back 1 skill until the work repeats");
    expect(readFileSync(logPath, "utf8")).not.toContain("morning-web-brief");
    const prompt = (JSON.parse(readFileSync(dump, "utf8")) as { prompt: string }).prompt;
    expect(prompt).toContain("Automations the assistant runs (each one's saved instructions already hold its steps):\n- Morning web brief: Read the two example pages");
    expect(await skills(bot)).toEqual([]);
    expect((await messages(bot)).some((message) => message.card?.skillRequest)).toBe(false);

    // A method of its own the person asks to keep is saved at once, with its Undo card; one that restates the routine never is.
    writeFileSync(routes, review(BRIEF));
    await turn(bot, "Save the morning web brief as a skill.");
    await turn(bot, "Go on.");
    await expect.poll(() => readFileSync(logPath, "utf8"), { timeout: 20_000 }).toContain("could not create a skill: the automation … already does this work");
    expect(readFileSync(logPath, "utf8")).not.toMatch(/morning-web-brief|Morning web brief/);
    expect(await skills(bot)).toEqual([]);
    writeFileSync(routes, review(SUPPLIER));
    await turn(bot, "Every Monday check supplier prices: skip promo lines, butter only above 12%.");
    await turn(bot, "Same every week, keep it as a skill.");
    await expect.poll(async () => (await messages(bot)).find((message) => message.card?.skillRequest)?.card, { timeout: 20_000 })
      .toMatchObject({ answered: "allow", autoApplied: true, title: 'Skill "supplier-price-check" enabled' });
    expect(await skills(bot)).toEqual(["supplier-price-check"]);
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
