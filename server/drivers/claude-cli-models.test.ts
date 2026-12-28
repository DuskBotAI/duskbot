import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import type { ProviderInstance } from "../contracts.ts";
import { startupModelCachePath } from "../startup-model-catalog.ts";
import { claudeFallbackModel, claudeModelsFrom, readClaudeCliModels, withClaudeModels, withoutModelWarnings } from "./claude-cli-models.ts";
import { ClaudeDriver, STATIC_CLAUDE_MODELS } from "./claude.ts";

const dirs: string[] = [];
const instances: ProviderInstance[] = [];
afterEach(async () => {
  for (const instance of instances.splice(0)) {
    await instance.dispose();
    rmSync(startupModelCachePath(instance.instanceId)!, { force: true });
  }
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Answers `initialize` as Claude Code 2.1.358 does, with the models state.json names. */
function fakeClaude(state: { version: string; models: string[] | null }) {
  const dir = mkdtempSync(join(tmpdir(), "dusk-claude-list-"));
  dirs.push(dir);
  const set = (next: typeof state) => writeFileSync(join(dir, "state.json"), JSON.stringify(next));
  set(state);
  const script = join(dir, "claude.mjs");
  writeFileSync(script, `
import { readFileSync } from "node:fs";
const state = JSON.parse(readFileSync(${JSON.stringify(join(dir, "state.json"))}, "utf8"));
const args = process.argv.slice(2);
if (args.at(-1) === "--version") console.log(state.version + " (Claude Code)");
else if (args[0] === "auth") console.log(JSON.stringify({ loggedIn: false }));
else if (args[0] === "--help") console.log("  --autocompact <tokens>\\n  --fallback-model <model>");
else if (state.models === null) process.exit(1);
else process.stdin.once("data", (line) => {
  const { request_id } = JSON.parse(String(line));
  console.log(JSON.stringify({ type: "system", subtype: "status" }));
  console.log(JSON.stringify({ type: "control_response", response: { subtype: "success", request_id, response: {
    models: state.models.map((id) => ({ value: id.split("-")[1], resolvedModel: id, displayName: id.split("-")[1] })) } } }));
});
`);
  return { cli: `${JSON.stringify(process.execPath)} ${JSON.stringify(script)}`, home: dir, set };
}

async function open(cli: string, home: string, instanceId: string): Promise<ProviderInstance> {
  const instance = await ClaudeDriver.create({ instanceId, displayName: "Claude", environment: { HOME: home, USERPROFILE: home }, enabled: true, config: ClaudeDriver.decodeConfig({ cli }) });
  instances.push(instance);
  await instance.startupModelRefresh;
  return instance;
}
const idsOf = (instance: ProviderInstance) => instance.models.options.map((option) => option.id);

describe("claudeModelsFrom", () => {
  it("reads the model each alias runs now, once, and only Anthropic's own ids", () => {
    expect(claudeModelsFrom({ models: [
      { value: "default", resolvedModel: "claude-opus-5-6" },
      { value: "opus", resolvedModel: "claude-opus-5-6[1m]" },
      { value: "claude-sonnet-5-6" },
      { value: "haiku", resolvedModel: "global.anthropic.claude-haiku-5-5" },
      { value: "team-prod" }, null, 7,
    ] })).toEqual(["claude-opus-5-6", "claude-sonnet-5-6"]);
    expect(claudeModelsFrom({ models: "none" })).toEqual([]);
    expect(claudeModelsFrom(null)).toEqual([]);
  });
});

describe("withClaudeModels", () => {
  it("puts a new model above the older ones of its line, keeps the rest, and names it", () => {
    const out = withClaudeModels(STATIC_CLAUDE_MODELS, ["claude-opus-6-1", "claude-haiku-5-5"]);
    const ids = out.options.map((option) => option.id);
    expect(ids.indexOf("claude-opus-6-1")).toBe(ids.indexOf("claude-opus-5-6") - 1);
    expect(out.options.find((option) => option.id === "claude-opus-6-1")).toEqual({ id: "claude-opus-6-1", label: "Claude Opus 6.1", contextWindow: 1_000_000 });
    expect(ids.filter((id) => id !== "claude-opus-6-1")).toEqual(STATIC_CLAUDE_MODELS.options.map((option) => option.id));
    expect(out.default).toBe(STATIC_CLAUDE_MODELS.default);
  });

  it("returns the same list when the CLI names nothing new", () => {
    expect(withClaudeModels(STATIC_CLAUDE_MODELS, ["claude-opus-5-6"])).toBe(STATIC_CLAUDE_MODELS);
  });
});

describe("claudeFallbackModel", () => {
  it("is the next older model of the same line this account may use", () => {
    expect(claudeFallbackModel("claude-opus-5-6", STATIC_CLAUDE_MODELS)).toBe("claude-opus-5-5");
    const blocked = { ...STATIC_CLAUDE_MODELS, options: STATIC_CLAUDE_MODELS.options.map((option) => option.id === "claude-opus-5-5" ? { ...option, orgBlocked: true as const } : option) };
    expect(claudeFallbackModel("claude-opus-5-6", blocked)).toBe("claude-opus-5");
    expect(claudeFallbackModel("claude-haiku-4-5", STATIC_CLAUDE_MODELS)).toBeUndefined();
    expect(claudeFallbackModel("omlx::claude-opus-5-6", STATIC_CLAUDE_MODELS)).toBeUndefined();
    expect(claudeFallbackModel(null, STATIC_CLAUDE_MODELS)).toBeUndefined();
  });
});

describe("the installed Claude's own list", () => {
  it("shows a model dusk bot has never heard of, with no change to dusk bot", async () => {
    const fake = fakeClaude({ version: "2.1.400", models: ["claude-opus-6-1", "claude-sonnet-5-6"] });
    const instance = await open(fake.cli, fake.home, "claude-list-new");
    expect(idsOf(instance)).toContain("claude-opus-6-1");
    expect(idsOf(instance)).toEqual(expect.arrayContaining(STATIC_CLAUDE_MODELS.options.map((option) => option.id)));
  });

  it("is read again when Claude was updated outside dusk bot, without a restart", async () => {
    const fake = fakeClaude({ version: "2.1.358", models: ["claude-opus-5-6"] });
    const instance = await open(fake.cli, fake.home, "claude-list-updated");
    await instance.snapshot();
    expect(idsOf(instance)).not.toContain("claude-opus-6-1");
    fake.set({ version: "2.1.400", models: ["claude-opus-6-1"] });
    await instance.snapshot();
    expect(idsOf(instance)).toContain("claude-opus-6-1");
  });

  it("falls back to dusk bot's list when the CLI cannot say", async () => {
    const fake = fakeClaude({ version: "2.0.1", models: null });
    await expect(readClaudeCliModels(fake.cli, { ...process.env, HOME: fake.home, USERPROFILE: fake.home })).rejects.toThrow("before listing its models");
    const instance = await open(fake.cli, fake.home, "claude-list-none");
    expect(idsOf(instance)).toEqual(STATIC_CLAUDE_MODELS.options.map((option) => option.id));
  });
});

it("drops the CLI's note about a model newer than itself and keeps a real error", () => {
  expect(withoutModelWarnings("[claude-code:unrecognized_model] claude-opus-5-6\n")).toBe("");
  expect(withoutModelWarnings("[claude-code:unrecognized_model] x\nout of memory\n")).toBe("out of memory\n");
});
