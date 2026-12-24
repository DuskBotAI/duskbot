import { existsSync, mkdirSync, mkdtempSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { removeTempDir } from "./testing/cleanup.ts";

const SKILL = (name: string) => `---\nname: ${name}\ndescription: Writes a blog post in the house style.\n---\n\n# ${name}\n\nWrite it plainly.\n`;

it("a SKILL.md put in a bot's skills folder shows in its Skills list, and another bot of the owner's installs and switches skills on for it", async () => {
  const gates = mkdtempSync(join(tmpdir(), "dusk-bot-skills-gates-"));
  const gate = join(gates, "finish");
  const fixture = await launchVerificationServer({ FAKE_CLAUDE_MODE: "slow", FAKE_CLAUDE_SLOW_FINISH_GATE: gate, FAKE_CLAUDE_DUMP_DIR: gates });
  const api = async (method: string, path: string, body?: unknown, expected = 200, token?: string) => {
    const response = await fetch(fixture.info.url + path, { method, headers: { "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : { origin: fixture.info.url }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const result = await response.json() as any;
    expect(response.status, JSON.stringify(result)).toBe(expected);
    return result;
  };
  try {
    const instance = (await api("GET", "/api/instances")).instances.find((item: any) => item.instanceId === "claude");
    const selection = { instanceId: instance.instanceId, model: instance.models.default };
    const chief = (await api("POST", "/api/bots", { name: "Clive", title: "Chief of Staff", modelSelection: selection }, 201)).bot;
    await api("PATCH", `/api/bots/${chief.id}`, { chiefOfStaff: true });
    const writer = (await api("POST", "/api/bots", { name: "Content Writer", modelSelection: selection }, 201)).bot;
    const skills = async () => (await api("GET", `/api/bots/${writer.id}/skills`)).skills.map((skill: any) => ({ name: skill.name, enabled: skill.enabled }));

    // what the tester's chief did: copy a skill folder into the writer's own folder
    const dropped = join(fixture.info.dataDir, "workspaces", writer.id, "skills", "blog-writer");
    mkdirSync(dropped, { recursive: true });
    writeFileSync(join(dropped, "SKILL.md"), SKILL("blog-writer"));
    expect(await skills()).toEqual([{ name: "blog-writer", enabled: false }]);

    if (existsSync(gate)) unlinkSync(gate);
    await runControlDusk(["send", "--bot", chief.id, "--task", chief.threadId, "--text", "Give Content Writer the blog-writer and seo-check skills.", "--url", fixture.info.url]);
    await expect.poll(() => existsSync(fixture.fixtureDumpPath), { timeout: 15_000 }).toBe(true);
    const token = JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")).mcpConfig.mcpServers.agents.env.DUSK_COMMS_TOKEN as string;

    await api("POST", "/api/internal/bot-skills", { action: "enable", forBotId: writer.id, name: "blog-writer" }, 200, token);
    await api("POST", "/api/internal/bot-skills", { action: "install", forBotId: "Content Writer", skillMd: SKILL("seo-check") }, 200, token);
    expect(await skills()).toEqual([{ name: "blog-writer", enabled: true }, { name: "seo-check", enabled: true }]);
    const listed = await api("POST", "/api/internal/bot-skills", { action: "list", forBotId: writer.id }, 200, token);
    expect(listed.text).toContain("seo-check (on)");
    await api("POST", "/api/internal/bot-skills", { action: "list", forBotId: chief.id }, 400, token);
    await api("POST", "/api/internal/bot-skills", { action: "install", forBotId: "nobody-here", skillMd: SKILL("x-skill") }, 404, token);

    writeFileSync(gate, "finish");
    await expect.poll(async () => !(await api("GET", "/api/bots")).bots.find((bot: any) => bot.id === chief.id).busy, { timeout: 20_000 }).toBe(true);
    // a finished turn's capability changes nothing
    const after = await fetch(fixture.info.url + "/api/internal/bot-skills", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: "disable", forBotId: writer.id, name: "seo-check" }) });
    expect(after.status).toBe(401);
    expect(await skills()).toEqual([{ name: "blog-writer", enabled: true }, { name: "seo-check", enabled: true }]);
  } finally {
    await fixture.close();
    await removeTempDir(gates);
  }
}, 120_000);
