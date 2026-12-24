// A bot with no built-in browser still hears which Vault secrets it may use, so it asks for a saved key by its own label
// instead of opening a new card for it every time.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";

const KEY = "sk-fake-vault-prompt-canary-42";

it("names the bot's Vault secrets in its prompt when the built-in browser is off", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-vault-prompt-"));
  const fixture = await launchVerificationServer({ ...process.env, DUSK_SAVED_SECRETS_KEY_FILE: join(scratch, "saved-secrets.key") }, undefined, undefined, undefined, { scripted: true });
  const planPath = join(fixture.info.dataDir, "room-plan.json");
  const evidence = () => existsSync(`${planPath}.evidence.jsonl`)
    ? readFileSync(`${planPath}.evidence.jsonl`, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line))
    : [];
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  try {
    const { bot } = await cli("new-bot", "--name", "Ledger");
    writeFileSync(planPath, JSON.stringify({ [bot.id]: {
      steps: [{ tool: "request_credential", arguments: { label: "Weather API key", pasted_as: "Weather API key", delivery: "ref", reason: "For the forecast." } }],
      reply: "Saved.",
    } }));
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", `my weather api key is ${KEY}`);
    await expect.poll(() => evidence().length, { timeout: 30_000 }).toBeGreaterThan(0);
    await cli("wait", "--bot", bot.id, "--task", bot.activeTaskId, "--timeout", "30");
    const first = evidence().at(-1);
    expect(first.evidence.find((entry: any) => entry.step?.tool === "request_credential").response.result.content[0].text).toContain("saved it to their Vault");
    expect(String(first.system)).not.toContain("agent_browser");

    writeFileSync(planPath, JSON.stringify({ [bot.id]: { steps: [], reply: "Sure." } }));
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "what's the forecast tomorrow?");
    await expect.poll(() => evidence().length, { timeout: 30_000 }).toBeGreaterThan(1);
    const system = String(evidence().at(-1).system);
    expect(system).toContain(`Secrets saved in the person's Vault for you: "Weather API key"`);
    expect(system).not.toContain(KEY);
  } finally {
    await fixture.close();
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
