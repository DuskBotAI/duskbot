import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ProviderInstance } from "../contracts.ts";
import { ProviderRegistry } from "../harness/registry.ts";
import { DuskModelCatalog } from "../model-catalog/dusk-models.ts";
import { startupModelCachePath } from "../startup-model-catalog.ts";
import { ASK_AGAIN_MS, ASK_FAILED_AGAIN_MS, claudeCliModels, claudeFallbackModel, claudeModelsFrom, readClaudeCliModels, withClaudeModels, withoutModelWarnings } from "./claude-cli-models.ts";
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
function fakeClaude(state: { version: string; models: string[] | null; listDelayMs?: number }) {
  const dir = mkdtempSync(join(tmpdir(), "dusk-claude-list-"));
  dirs.push(dir);
  const set = (next: typeof state) => writeFileSync(join(dir, "state.json"), JSON.stringify(next));
  set(state);
  const script = join(dir, "claude.mjs");
  writeFileSync(script, `
import { appendFileSync, readFileSync } from "node:fs";
const state = JSON.parse(readFileSync(${JSON.stringify(join(dir, "state.json"))}, "utf8"));
const args = process.argv.slice(2);
if (args.at(-1) === "--version") console.log(state.version + " (Claude Code)");
else if (args[0] === "auth") console.log(JSON.stringify({ loggedIn: false }));
else if (args[0] === "--help") console.log("  --autocompact <tokens>\\n  --fallback-model <model>");
else if (state.models === null) process.exit(1);
else process.stdin.once("data", (line) => {
  appendFileSync(${JSON.stringify(join(dir, "lists"))}, state.version + "\\n");
  const { request_id } = JSON.parse(String(line));
  console.log(JSON.stringify({ type: "system", subtype: "status" }));
  setTimeout(() => console.log(JSON.stringify({ type: "control_response", response: { subtype: "success", request_id, response: {
    models: state.models.map((id) => ({ value: id.split("-")[1], resolvedModel: id, displayName: id.split("-")[1] })) } } })), state.listDelayMs ?? 0);
});
`);
  return { cli: `${JSON.stringify(process.execPath)} ${JSON.stringify(script)}`, home: dir, set, lists: () => existsSync(join(dir, "lists")) ? readFileSync(join(dir, "lists"), "utf8").trim().split("\n") : [] };
}

async function open(cli: string, home: string, instanceId: string, config: Record<string, unknown> = {}): Promise<ProviderInstance> {
  const instance = await ClaudeDriver.create({ instanceId, displayName: "Claude", environment: { HOME: home, USERPROFILE: home }, enabled: true, config: ClaudeDriver.decodeConfig({ cli, ...config }) });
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
  it("is the next older model of the same line this account may use, never a dearer one", () => {
    expect(claudeFallbackModel("claude-opus-5-6", STATIC_CLAUDE_MODELS)).toBe("claude-opus-5-5");
    const blocked = { ...STATIC_CLAUDE_MODELS, options: STATIC_CLAUDE_MODELS.options.map((option) => option.id === "claude-opus-5-5" ? { ...option, orgBlocked: true as const } : option) };
    // Opus 5 and Fable 5.1 cost more, and Sonnet 5 reads its cache for twice the price
    expect(claudeFallbackModel("claude-opus-5-6", blocked)).toBeUndefined();
    for (const dearer of ["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2"]) expect(claudeFallbackModel(dearer, STATIC_CLAUDE_MODELS)).toBeUndefined();
    expect(claudeFallbackModel("claude-sonnet-5-6", STATIC_CLAUDE_MODELS)).toBe("claude-sonnet-5-5");
    expect(claudeFallbackModel("claude-opus-9", withClaudeModels(STATIC_CLAUDE_MODELS, ["claude-opus-9"]))).toBeUndefined();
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

  describe("when Claude was updated behind an unchanged launcher while dusk bot was closed", () => {
    const older = { version: "2.1.358", models: ["claude-opus-5-6"] }, newer = { version: "2.1.400", models: ["claude-opus-6-1"] };

    it("is read again once, for every account that runs it", async () => {
      const fake = fakeClaude(older);
      const before = await open(fake.cli, fake.home, "claude-list-closed");
      await before.snapshot();
      await before.dispose();
      fake.set(newer);
      const after = await open(fake.cli, fake.home, "claude-list-closed");
      const other = await open(fake.cli, fake.home, "claude-list-closed-other");
      expect(idsOf(after)).not.toContain("claude-opus-6-1");
      await after.snapshot();
      expect(idsOf(after)).toContain("claude-opus-6-1");
      await other.snapshot();
      expect(idsOf(other)).toContain("claude-opus-6-1");
      expect(fake.lists()).toEqual(["2.1.358", "2.1.400"]);
    });

    it("is read again when the first version arrived while the list was still being read", async () => {
      const fake = fakeClaude({ ...older, listDelayMs: 1_000 });
      const before = await ClaudeDriver.create({ instanceId: "claude-list-racing", displayName: "Claude", environment: { HOME: fake.home, USERPROFILE: fake.home }, enabled: true, config: ClaudeDriver.decodeConfig({ cli: fake.cli }) });
      await Promise.all([before.snapshot(), before.startupModelRefresh]);
      await before.dispose();
      fake.set(newer);
      const after = await open(fake.cli, fake.home, "claude-list-racing");
      await after.snapshot();
      expect(idsOf(after)).toContain("claude-opus-6-1");
      expect(fake.lists()).toEqual(["2.1.358", "2.1.400"]);
    });

    it("is not read again when the version is the same", async () => {
      const fake = fakeClaude(older);
      for (let start = 0; start < 3; start++) {
        const instance = await open(fake.cli, fake.home, "claude-list-same");
        await instance.snapshot();
        await instance.dispose();
      }
      expect(fake.lists()).toEqual(["2.1.358"]);
    });

    it.each([["managed", { managed: true }], ["fixed", { managed: true, managedModels: ["claude-opus-5-6"] }]])("adds nothing to a %s list", async (kind, config) => {
      const fake = fakeClaude(older);
      await claudeCliModels(fake.cli, { ...process.env, HOME: fake.home, USERPROFILE: fake.home }, older.version);
      fake.set(newer);
      const instance = await open(fake.cli, fake.home, `claude-list-${kind}`, config);
      const ids = idsOf(instance);
      await instance.snapshot();
      expect(idsOf(instance)).toEqual(ids);
      expect(fake.lists()).toEqual(["2.1.358"]);
    });
  });

  it("falls back to dusk bot's list when the CLI cannot say", async () => {
    const fake = fakeClaude({ version: "2.0.1", models: null });
    await expect(readClaudeCliModels(fake.cli, { ...process.env, HOME: fake.home, USERPROFILE: fake.home })).rejects.toThrow("before listing its models");
    const instance = await open(fake.cli, fake.home, "claude-list-none");
    expect(idsOf(instance)).toEqual(STATIC_CLAUDE_MODELS.options.map((option) => option.id));
  });
});

it("says only which release a model needs, with the command that updates this copy", async () => {
  const fake = fakeClaude({ version: "2.1.314", models: ["claude-opus-5-5"] });
  const registry = new ProviderRegistry([ClaudeDriver], { modelCatalog: new DuskModelCatalog({ dataDir: fake.home, env: { DUSK_DISABLE_MODEL_CATALOG_FETCH: "1" } }) });
  try {
    await registry.load({ claude: { driver: "claudeAgent", environment: { HOME: fake.home, USERPROFILE: fake.home }, config: { cli: fake.cli } } });
    const [claude] = await registry.describe();
    expect(claude!.snapshot).toMatchObject({ update: { title: "Update Claude Code", message: "Opus 5.6 and Sonnet 5.6 need Claude Code 2.1.354 or newer." } });
  } finally {
    await registry.disposeAll();
    rmSync(startupModelCachePath("claude")!, { force: true });
  }
});

it("asks a copy that could not say again after an hour, not a day", async () => {
  const fake = fakeClaude({ version: "2.1.358", models: null }), env = { ...process.env, HOME: fake.home, USERPROFILE: fake.home }, at = Date.now();
  const ask = async (now: number) => (await claudeCliModels(fake.cli, env, "2.1.358", { now })).ids;
  expect(await ask(at)).toEqual([]);
  fake.set({ version: "2.1.358", models: ["claude-opus-6-1"] });
  expect(await ask(at + ASK_FAILED_AGAIN_MS - 1)).toEqual([]);
  expect(await ask(at + ASK_FAILED_AGAIN_MS)).toEqual(["claude-opus-6-1"]);
});

it("does not ask for an answer that is only missing or old when just a changed version counts", async () => {
  const fake = fakeClaude({ version: "2.1.358", models: ["claude-opus-6-1"] }), env = { ...process.env, HOME: fake.home, USERPROFILE: fake.home }, at = Date.now();
  const ask = async (version: string, now: number) => (await claudeCliModels(fake.cli, env, version, { now, onlyChanged: true })).ids;
  expect(await ask("2.1.358", at)).toEqual([]);
  await claudeCliModels(fake.cli, env, "2.1.358", { now: at });
  expect(await ask("2.1.358", at + ASK_AGAIN_MS)).toEqual(["claude-opus-6-1"]);
  expect(fake.lists()).toHaveLength(1);
  await ask("2.1.400", at + 1);
  expect(fake.lists()).toHaveLength(2);
});

describe("asking a copy for its models", () => {
  /** Notes each start: its environment, and how it ended. */
  function noting() {
    const dir = mkdtempSync(join(tmpdir(), "dusk-claude-ask-"));
    dirs.push(dir);
    const script = join(dir, "claude"), log = join(dir, "log"), starts = join(dir, "starts");
    writeFileSync(script, `#!${process.execPath}
const { appendFileSync, existsSync, readdirSync } = require("node:fs");
const note = (line) => appendFileSync(${JSON.stringify(log)}, line + "\\n");
appendFileSync(${JSON.stringify(starts)}, JSON.stringify({ env: process.env, home: readdirSync(process.env.HOME), config: existsSync(process.env.CLAUDE_CONFIG_DIR) }) + "\\n");
process.on("SIGTERM", () => { note("killed"); process.exit(0); });
process.stdin.once("data", (line) => {
  const { request_id } = JSON.parse(String(line));
  console.log(JSON.stringify({ type: "control_response", response: { subtype: "success", request_id, response: { models: [{ value: "claude-opus-6-1" }] } } }));
});
process.stdin.on("end", () => setTimeout(() => { note("left"); process.exit(0); }, 300));
`, { mode: 0o755 });
    return { script, dir, ends: () => existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [], starts: () => existsSync(starts) ? readFileSync(starts, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : [] };
  }
  const person = { PATH: process.env.PATH, HOME: "/home/person", CLAUDE_CONFIG_DIR: "/home/person/.claude", ANTHROPIC_API_KEY: "key", CLAUDE_CODE_OAUTH_TOKEN: "token", CLAUDE_CODE_USE_BEDROCK: "1" };

  it.skipIf(process.platform === "win32")("uses an empty home without a sign-in, and lets the CLI leave by itself", async () => {
    const claude = noting();
    expect(await readClaudeCliModels(claude.script, person)).toEqual(["claude-opus-6-1"]);
    await vi.waitFor(() => expect(claude.ends()).toEqual(["left"]), { timeout: 5_000 });
    const [{ env, home, config }] = claude.starts();
    expect([home, config]).toEqual([[], false]);
    expect(env.HOME).not.toBe("/home/person");
    expect(env.CLAUDE_CONFIG_DIR.startsWith(env.HOME)).toBe(true);
    expect(Object.keys(env).filter((name) => /^(?:ANTHROPIC|CLAUDE)/.test(name))).toEqual(["CLAUDE_CONFIG_DIR"]);
    await vi.waitFor(() => expect(existsSync(env.HOME)).toBe(false));
  });

  it.skipIf(process.platform === "win32")("asks once a day, or when the copy or its version changed, for every account that runs it", async () => {
    const claude = noting(), link = join(claude.dir, "other-name"), at = Date.now();
    symlinkSync(claude.script, link);
    const ask = (cli: string, version: string | null, now: number) => claudeCliModels(cli, person, version, { now });
    await Promise.all([ask(claude.script, null, at), ask(link, null, at)]);
    await ask(claude.script, "2.1.358", at + 60_000);
    await ask(link, "2.1.358", at + ASK_AGAIN_MS - 1);
    expect(claude.starts()).toHaveLength(1);
    await ask(claude.script, "2.1.400", at + 61_000);
    expect(claude.starts()).toHaveLength(2);
    utimesSync(claude.script, new Date(), new Date(at + 5_000));
    await ask(claude.script, "2.1.400", at + 62_000);
    expect(claude.starts()).toHaveLength(3);
    await ask(claude.script, "2.1.400", at + 62_000 + ASK_AGAIN_MS);
    expect(claude.starts()).toHaveLength(4);
  });
});

it("drops the CLI's note about a model newer than itself and keeps a real error", () => {
  expect(withoutModelWarnings("[claude-code:unrecognized_model] claude-opus-5-6\n")).toBe("");
  expect(withoutModelWarnings("[claude-code:unrecognized_model] x\nout of memory\n")).toBe("out of memory\n");
});
