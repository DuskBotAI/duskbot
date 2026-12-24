import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

it("a bot that splits one job into several one-time routines ends up with one automation for it", async () => {
  const fixture = await launchVerificationServer(process.env, undefined, undefined, undefined, { scripted: true });
  const planPath = join(fixture.info.dataDir, "room-plan.json");
  const evidence = () => existsSync(`${planPath}.evidence.jsonl`)
    ? readFileSync(`${planPath}.evidence.jsonl`, "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line)) : [];
  const api = async (method: string, path: string) => {
    const response = await fetch(`${fixture.info.url}${path}`, { method, headers: { origin: fixture.info.url } });
    const value = await response.json() as any;
    expect(response.ok, JSON.stringify(value)).toBe(true);
    return value;
  };
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  try {
    const { bot } = await cli("new-bot", "--name", "smm");
    const chat = bot.activeTaskId as string;
    const turn = async (text: string, plan: unknown) => {
      const before = evidence().length;
      writeFileSync(planPath, JSON.stringify({ [bot.id]: plan }));
      await cli("send", "--bot", bot.id, "--task", chat, "--text", text);
      await expect.poll(() => evidence().length, { timeout: 20_000 }).toBe(before + 1);
      await cli("wait", "--bot", bot.id, "--task", chat, "--timeout", "20");
      return evidence().at(-1);
    };
    const hour = 60 * 60_000, start = Date.now() + hour;
    const run = (n: number) => ({ tool: "trigger", ...(n === 1 ? { capture: { id: "trigger id ([\\w-]+)" } } : { expectError: true }),
      arguments: { action: "create", when: "schedule", name: `Cooked video tweet, trickle run ${n}`, instructions: `Like 2 replies on the cooked video tweet. This is run ${n} of 4.`,
        schedule: { type: "once", at: new Date(start + (n - 1) * 3 * hour).toISOString() } } });
    const merge = { tool: "trigger", arguments: { action: "update", trigger_id: "{{id}}", name: "Cooked video tweet, trickle likes",
      instructions: "Like 2 replies on the cooked video tweet each run.",
      schedule: { type: "interval", every_minutes: 180, starts_at: new Date(start).toISOString(), ends_at: new Date(start + 10 * hour).toISOString() } } };
    const settled = await turn("trickle 8 likes on the cooked video tweet over the next 10 hours in a few runs", {
      steps: [run(1), run(2), run(3), run(4), merge], reply: "One automation likes 2 replies every 3 hours until the 10 hours are up.",
    });
    const results = settled.evidence.filter((entry: any) => entry.step?.tool === "trigger").map((entry: any) => entry.response.result.content[0].text as string);
    expect(results).toHaveLength(5);
    expect(results[0]).toContain("Created the schedule trigger");
    for (const refused of results.slice(1, 4)) expect(refused).toContain("Nothing new was set up");
    const { routines } = await api("GET", "/api/routines");
    expect(routines).toHaveLength(1);
    expect(routines[0]).toMatchObject({ botId: bot.id, name: "Cooked video tweet, trickle likes", sourceThreadId: chat, enabled: true, schedule: { type: "interval", everyMinutes: 180 } });
    expect(routines[0].schedule.endsAt).toBeGreaterThan(start);
  } finally { await fixture.close(); }
}, 90_000);
