// Artifacts are on by default: a fixture without DUSK_ARTIFACTS reports them on, answers /api/artifacts, gives a bot the
// artifact tools and the artifact line; DUSK_ARTIFACTS=0 turns every piece off.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { launchVerificationServer, runControlDusk } from "../scripts/control-dusk.ts";
import { agentsToolList } from "./drivers/agents-mcp.ts";

const ARTIFACT_TOOLS = ["create_artifact", "update_artifact", "list_artifacts", "share_artifact"];

async function observe(artifacts: "0" | undefined) {
  const { DUSK_ARTIFACTS: _inherited, ...env } = process.env;
  const fixture = await launchVerificationServer({ ...env, ...(artifacts ? { DUSK_ARTIFACTS: artifacts } : {}) });
  const cli = (...args: string[]) => runControlDusk([...args, "--url", fixture.info.url]) as Promise<any>;
  const get = (path: string) => fetch(`${fixture.info.url}${path}`, { headers: { origin: fixture.info.url } });
  try {
    const config = await (await get("/api/config")).json() as { features?: { artifacts?: boolean } };
    const list = await get("/api/artifacts");
    const { bot } = await cli("new-bot", "--name", "Sage");
    await cli("send", "--bot", bot.id, "--task", bot.activeTaskId, "--text", "Write me a one-page launch plan.");
    await expect.poll(() => existsSync(fixture.fixtureDumpPath), { timeout: 30_000 }).toBe(true);
    const dump = JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")) as { systemPrompt?: string; mcpConfig?: { mcpServers?: Record<string, { env?: Record<string, string> }> } };
    const agentsEnv = dump.mcpConfig?.mcpServers?.agents?.env ?? {};
    return {
      feature: config.features?.artifacts,
      listStatus: list.status,
      agentsSwitch: agentsEnv.DUSK_ARTIFACTS,
      tools: agentsToolList(agentsEnv).available.map((tool) => tool.name).filter((name) => ARTIFACT_TOOLS.includes(name)),
      promptLine: String(dump.systemPrompt ?? "").includes("goes in an artifact (create_artifact) unasked"),
      prompted: String(dump.systemPrompt ?? "").length > 0,
    };
  } finally {
    await fixture.close();
  }
}

describe("the Artifacts switch", () => {
  it("is on by default: the feature, the route, the tools and the prompt line", async () => {
    const on = await observe(undefined);
    expect(on).toMatchObject({ feature: true, agentsSwitch: "1", tools: ARTIFACT_TOOLS, promptLine: true, prompted: true });
    expect(on.listStatus).not.toBe(404);
  }, 120_000);

  it("with DUSK_ARTIFACTS=0 turns every piece off", async () => {
    const off = await observe("0");
    expect(off).toMatchObject({ feature: false, agentsSwitch: "0", tools: [], promptLine: false, prompted: true });
    expect(off.listStatus).toBe(404);
  }, 120_000);
});
