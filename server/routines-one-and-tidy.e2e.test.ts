// A bot's automations through the real trigger tools on a scripted engine: a trickle of posts ends as one routine, a
// change request changes the routine it has, a cleanup deletes at once with no card, and a reply that says it will tidy
// without the call is carried on until the call is made.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

const HOUR = 3_600_000;
const rfc = (at: number) => new Date(at).toISOString().replace(/\.\d{3}Z$/, "+00:00");
const EVERY_DAY = { type: "daily", time: "08:00", weekdays: [0, 1, 2, 3, 4, 5, 6] };

it("keeps one job to one automation and tidies without asking, through the real trigger tools", async () => {
  const fixture = await launchVerificationServer(process.env, undefined, undefined, undefined, { scripted: true });
  const planPath = join(fixture.info.dataDir, "room-plan.json");
  const evidence = () => existsSync(`${planPath}.evidence.jsonl`)
    ? readFileSync(`${planPath}.evidence.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${fixture.info.url}${path}`, { method, headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    expect(response.ok, `${method} ${path}`).toBe(true);
    return response.json() as Promise<any>;
  };
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const routinesOf = async (botId: string) => ((await api("GET", "/api/routines")).routines as any[]).filter((one) => one.botId === botId);
  const plans: Record<string, unknown> = {};
  const plan = (botId: string, script: unknown[]) => { plans[botId] = { script }; writeFileSync(planPath, JSON.stringify(plans)); };
  const turnsOf = (botId: string) => evidence().filter((turn) => turn.botId === botId);
  const say = async (bot: { id: string; activeTaskId: string }, text: string, turns = 1) => {
    const before = turnsOf(bot.id).length;
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", text);
    await expect.poll(() => turnsOf(bot.id).length, { timeout: 30_000 }).toBeGreaterThanOrEqual(before + turns);
    await cli("wait", "--bot", bot.id, "--task", bot.activeTaskId, "--timeout", "30");
    return turnsOf(bot.id).slice(before);
  };
  const stepText = (turn: any, tool: string, nth = 0) => turn.evidence.filter((entry: any) => entry.step?.tool === tool)[nth]?.response?.result?.content?.[0]?.text as string;
  try {
    // a trickle of four posts: the second one-time routine is refused as one job, and the first becomes one interval
    const trickle = (await cli("new-bot", "--name", "Trickle")).bot;
    const post = (n: number) => ({ tool: "trigger", arguments: { action: "create", when: "schedule", name: `Cooked video tweet, trickle run ${n}`,
      instructions: `Post tweet ${n} of the cooked video trickle on X.`, schedule: { type: "once", at: rfc(Date.now() + n * 2 * HOUR) } } });
    plan(trickle.id, [{ key: "trickle", streamTools: true, match: ["spread over today"], steps: [
      { ...post(1), capture: { first: "trigger id ([\\w-]+)" } },
      { ...post(2), expectError: true },
      { tool: "trigger", arguments: { action: "update", trigger_id: "{{first}}", name: "Cooked video tweets",
        instructions: "Post the next of the four cooked video tweets on X, in order; the notes say which went out.",
        schedule: { type: "interval", every_minutes: 120, starts_at: rfc(Date.now() + 2 * HOUR), ends_at: rfc(Date.now() + 9 * HOUR) } } },
    ], reply: "Set up one routine that posts the four tweets two hours apart, starting in two hours." }]);
    const [made] = await say(trickle, "post these 4 tweets spread over today");
    expect(stepText(made, "trigger", 1)).toContain("one job is one automation");
    const trickled = await routinesOf(trickle.id);
    expect(trickled).toHaveLength(1);
    expect(trickled[0]).toMatchObject({ name: "Cooked video tweets", schedule: { type: "interval", everyMinutes: 120 } });

    // a change request changes the routine in place, no second routine
    const brief = (await cli("new-bot", "--name", "Brief")).bot;
    const { routine: morning } = await api("POST", "/api/routines", { name: "Morning brief", botId: brief.id, enabled: true,
      prompt: "Read https://example.com and send me a three-line brief.", schedule: { ...EVERY_DAY, time: "09:00" } });
    plan(brief.id, [{ key: "move", streamTools: true, match: ["change my morning brief to 10am"], steps: [
      { tool: "trigger_info", arguments: { action: "list" } },
      { tool: "trigger", arguments: { action: "update", trigger_id: morning.id, schedule: { type: "daily", time: "10:00", weekdays: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"], exact: true } } },
    ], reply: "Moved your morning brief to 10 AM." }]);
    await say(brief, "change my morning brief to 10am");
    const moved = await routinesOf(brief.id);
    expect(moved).toHaveLength(1);
    expect(moved[0]).toMatchObject({ id: morning.id, schedule: { type: "daily", time: "10:00" } });

    // a cleanup: the listing names the duplicates, delete_trigger removes them at once, with no card to answer
    const hn = (await cli("new-bot", "--name", "Hacker")).bot;
    const seeded = [];
    for (const [name, prompt, time] of [["Hacker News top story", "Read https://news.ycombinator.com and send me the top story.", "08:00"],
      ["HN top story", "Every morning send me the top story from https://news.ycombinator.com.", "08:05"],
      ["Top HN story post", "Check https://news.ycombinator.com and send me the top story.", "08:15"]] as const) {
      seeded.push((await api("POST", "/api/routines", { name, prompt, botId: hn.id, enabled: true, schedule: { ...EVERY_DAY, time } })).routine);
    }
    plan(hn.id, [{ key: "clean", streamTools: true, match: ["clean up"], steps: [
      { tool: "trigger_info", arguments: { action: "list" } },
      { tool: "delete_trigger", arguments: { trigger_id: seeded[1].id } },
      { tool: "delete_trigger", arguments: { trigger_id: seeded[2].id } },
    ], reply: "Deleted the two duplicates; the 8:00 one stays." }]);
    const [cleaned] = await say(hn, "you have 3 routines doing the same thing, clean up");
    expect(stepText(cleaned, "trigger_info")).toContain("Needs tidying:");
    expect(stepText(cleaned, "trigger_info")).toContain(`looks like the same job as "Hacker News top story" (trigger_id ${seeded[0].id})`);
    expect(stepText(cleaned, "delete_trigger")).toContain("It applied at once");
    expect((await routinesOf(hn.id)).map((one) => one.id)).toEqual([seeded[0].id]);
    const pending = ((await api("GET", `/api/threads/${hn.activeTaskId}/messages?limit=100`)).messages as any[]).filter((message) => message.card && !message.card.answered);
    expect(pending).toEqual([]);

    // says it will tidy, with no call: the finish guard carries the turn on, and the carry-on makes the call
    const lazy = (await cli("new-bot", "--name", "Lazy")).bot;
    const { routine: stale } = await api("POST", "/api/routines", { name: "Old metric read", botId: lazy.id, enabled: true,
      prompt: "Read the views on the cooked video post.", schedule: EVERY_DAY });
    plan(lazy.id, [
      { key: "promise", streamTools: true, match: ["tidy my routines"], steps: [], reply: "Your old metric read is stale. I'll delete the old routine now." },
      { key: "carry", streamTools: true, match: ["Your automations are yours to manage without asking"], steps: [{ tool: "delete_trigger", arguments: { trigger_id: stale.id } }],
        reply: "Deleted the old metric read." },
    ]);
    const lazyTurns = await say(lazy, "tidy my routines", 2);
    expect(lazyTurns.map((turn) => turn.planKey)).toEqual(["promise", "carry"]);
    expect(await routinesOf(lazy.id)).toEqual([]);
  } finally {
    await fixture.close();
  }
}, 180_000);
