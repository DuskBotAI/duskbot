// A person corrects a routine with a link that carries a key. The routine's instructions show on its card and in every
// run's prompt, so the bot's update that copies the key is refused, the key goes to the Vault from the person's own
// message, and the instructions end up naming only its label.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

const KEY = "k3yS3cretValue99";
const LINK = `https://nitter.example.test/smm/rss?key=${KEY}`;

it("keeps a key-bearing link out of a routine's instructions: refused with the key, saved to the Vault, named by its label", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-secret-link-"));
  const fixture = await launchVerificationServer({ ...process.env, DUSK_SAVED_SECRETS_KEY_FILE: join(scratch, "saved-secrets.key") }, undefined, undefined, undefined, { scripted: true });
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
  try {
    const { bot } = await cli("new-bot", "--name", "Smm");
    const { routine } = await api("POST", "/api/routines", { name: "X promo follow-through", botId: bot.id, enabled: true,
      prompt: "Read the latest posts and draft a follow-up promo.", schedule: { type: "daily", time: "18:00", weekdays: [0, 1, 2, 3, 4, 5, 6] } });
    const labelled = "Open the feed link saved as 'Nitter feed link' (request_credential by that label), read the latest posts and draft a follow-up promo.";
    writeFileSync(planPath, JSON.stringify({ [bot.id]: {
      steps: [
        { tool: "trigger", arguments: { action: "update", trigger_id: routine.id, instructions: `Read ${LINK} and draft a follow-up promo.` }, expectError: true },
        { tool: "request_credential", arguments: { label: "Nitter feed link", pasted_as: "Nitter feed link", delivery: "file", reason: "The promo routine reads this feed." } },
        { tool: "trigger", arguments: { action: "update", trigger_id: routine.id, instructions: labelled } },
      ],
      reply: "Saved the feed link to your Vault; the next run reads it.",
    } }));
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", `the promo routine should read my nitter feed instead: ${LINK}`);
    await expect.poll(() => evidence().length, { timeout: 30_000 }).toBeGreaterThan(0);
    await cli("wait", "--bot", bot.id, "--task", bot.activeTaskId, "--timeout", "30");
    const responses = evidence().at(-1).evidence.filter((entry: any) => entry.step?.tool).map((entry: any) => entry.response);
    expect(responses[0].result.isError).toBe(true);
    expect(responses[0].result.content?.[0]?.text ?? JSON.stringify(responses[0].result)).toContain("hold a secret");
    expect(responses[1].result.content[0].text).toContain("saved it to their Vault");
    expect(Boolean(responses[2].result.isError)).toBe(false);

    const saved = (await api("GET", "/api/routines")).routines.find((one: any) => one.id === routine.id);
    expect(saved.prompt).toBe(labelled);
    expect(JSON.stringify(saved)).not.toContain(KEY);
    const vault = JSON.stringify(await api("GET", "/api/saved-secrets"));
    expect(vault).toContain("Nitter feed link");
    expect(vault).not.toContain(KEY);
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
