import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { failedTurnCause } from "../shared/failed-turn.ts";
import { removeTempDir } from "./testing/cleanup.ts";

it("ends a reply stopped while its setup waits on an MCP server quietly, never as a failed reply", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "dusk-setup-stop-"));
  const gate = join(scratch, "release");
  const server = join(scratch, "slow-start.mjs");
  // never answers initialize, so the turn's MCP start check waits until the test lets the process exit
  writeFileSync(server, `import { existsSync } from "node:fs";\nsetInterval(() => { if (existsSync(${JSON.stringify(gate)})) process.exit(1); }, 25);\n`);
  const fixture = await launchVerificationServer();
  const api = async (method: string, path: string, body?: unknown, expected = 200) => {
    const response = await fetch(fixture.info.url + path, {
      method, headers: { "content-type": "application/json", origin: fixture.info.url },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json() as any;
    expect(response.status, JSON.stringify(result).slice(0, 400)).toBe(expected);
    return result;
  };
  const messages = async (threadId: string) => (await api("GET", `/api/threads/${threadId}/messages?limit=100`)).messages as any[];
  try {
    const bot = (await api("POST", "/api/bots", { name: "Halter" }, 201)).bot;
    await api("POST", "/api/mcp/servers", { name: "slowstart", command: process.execPath, args: [server] }, 201);
    await api("PATCH", "/api/mcp/servers/slowstart", { enabled: true });
    await api("POST", `/api/bots/${bot.id}/messages`, { threadId: bot.threadId, text: "Hello there", sendId: "setup-stop-e2e-send-0001" }, 202);
    await expect.poll(async () => (await api("GET", "/api/bots")).bots.find((b: any) => b.id === bot.id)?.busy, { timeout: 5_000 }).toBe(true);

    await runControlDusk(["interrupt", "--bot", bot.id, "--task", bot.threadId, "--url", fixture.info.url]);
    writeFileSync(gate, "");
    // the start check gives up once the process exits; the setup then reaches its next integration
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    await runControlDusk(["wait", "--bot", bot.id, "--task", bot.threadId, "--timeout", "15", "--url", fixture.info.url]);

    const rows = await messages(bot.threadId);
    expect(rows.filter((row) => row.kind === "activity" && row.tool && failedTurnCause(row.tool.name) !== null).map((row) => row.tool.name)).toEqual([]);
    expect((await api("GET", "/api/bots")).bots.find((b: any) => b.id === bot.id)?.busy).toBe(false);
  } finally {
    writeFileSync(gate, "");
    await fixture.close();
    await removeTempDir(scratch);
  }
}, 90_000);
