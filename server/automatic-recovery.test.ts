import { describe, expect, it } from "vitest";
import { automaticBackups, goneModelBackup, recoveryCapabilityError, startupBackups } from "./automatic-recovery.ts";
import type { SelectableInstance } from "./default-model-selection.ts";

describe("automatic recovery capabilities", () => {
  const engine = { driverKind: "qwenAgent", capabilities: {
    sessionModelSwitch: "unsupported" as const, agentsMcp: true, browserMcp: true,
    customMcp: true, dataMcp: true, emailMcp: true, images: true,
  } };
  it("keeps a compatible local workspace and rejects losing a tool or attachment", () => {
    expect(recoveryCapabilityError(engine, { ...engine, driverKind: "claudeAgent" })).toBeUndefined();
    for (const key of ["agentsMcp", "browserMcp", "customMcp", "dataMcp", "emailMcp", "images"] as const) {
      expect(recoveryCapabilityError(engine, { ...engine, capabilities: { ...engine.capabilities, [key]: false } })).toMatch(/tools and attachments/);
    }
  });
  it("lets a limited Claude bot carry on with an engine that has every tool but a USB phone", () => {
    const claude = { driverKind: "claudeAgent", capabilities: { sessionModelSwitch: "in-session" as const, agentsMcp: true, customMcp: true,
      computerMcp: true, composioMcp: true, phoneMcp: true, browserMcp: true, dataMcp: true, emailMcp: true, deviceMcp: true, images: true } };
    const { phoneMcp: _phone, ...rest } = claude.capabilities;
    const opencode = { driverKind: "opencodeAgent", capabilities: { ...rest, sessionModelSwitch: "unsupported" as const, localComputerMcp: true } };
    expect(recoveryCapabilityError(claude, opencode)).toBeUndefined();
    expect(recoveryCapabilityError(claude, { ...opencode, capabilities: { ...opencode.capabilities, browserMcp: false } })).toMatch(/tools and attachments/);
  });
  it("does not silently move work to a file-less engine, but lets one with files carry a chat-only engine on", () => {
    expect(recoveryCapabilityError(engine, { ...engine, driverKind: "openai-compat" })).toMatch(/same workspace/);
    expect(recoveryCapabilityError({ ...engine, driverKind: "openai-compat" }, engine)).toBeUndefined();
  });
});

describe("startup backups", () => {
  const own = [{ instanceId: "codex", model: "gpt-5.5" }, { instanceId: "gemini", model: "gemini-3-pro" }];
  const app = { instanceId: "qwen", model: "qwen3-coder" };
  it("tries a bot's own backups in order whether or not Automatic recovery is on", () => {
    expect(startupBackups({ fallback: own }, { enabled: false })).toEqual(own);
    expect(startupBackups({ fallback: own }, { enabled: false, backup: app })).toEqual(own);
    expect(startupBackups({ fallback: own }, { enabled: true, backup: app })).toEqual(own);
    expect(startupBackups({ fallback: own })).toEqual(own);
  });
  it("uses the installation's backup only while Automatic recovery is on, for a bot with none of its own", () => {
    expect(startupBackups({ fallback: [] }, { enabled: true, backup: app })).toEqual([app]);
    expect(startupBackups({}, { enabled: true, backup: app })).toEqual([app]);
    expect(startupBackups({}, { enabled: false, backup: app })).toEqual([]);
    expect(startupBackups({}, { enabled: false })).toEqual([]);
    expect(startupBackups({})).toEqual([]);
  });
});

describe("automatic backups", () => {
  const ai = (instanceId: string, driverKind: string, snapshot: Partial<SelectableInstance["snapshot"]> = {}, extra: Partial<SelectableInstance> = {}): SelectableInstance => ({
    instanceId, driverKind, snapshot: { state: "available", authenticated: true, ...snapshot } as SelectableInstance["snapshot"],
    models: { default: `${instanceId}-default`, options: [] }, ...extra,
  });
  const engines = [
    ai("free", "opencodeGo", { freeFallback: true }), ai("grok", "grokAgent"), ai("codex", "codex"), ai("claude", "claudeAgent"),
    ai("claude-work", "claudeAgent"), ai("gemini", "geminiAgent", { authenticated: false }), ai("found", "cursorAgent", {}, { found: true }),
  ];
  it("takes the same kind of AI first, then the best of the rest, the free backup last, never one signed out or not chosen", () => {
    expect(automaticBackups({}, engines, { instanceId: "claude" }).map((pick) => pick.instanceId)).toEqual(["claude-work", "codex", "grok", "free"]);
  });
  it("leaves a bot that chose its own backups, or No backup, alone", () => {
    expect(automaticBackups({ fallback: [] }, engines, { instanceId: "claude" })).toEqual([]);
    expect(automaticBackups({ fallback: [{ instanceId: "codex", model: "x" }] }, engines, { instanceId: "claude" })).toEqual([]);
  });
});

describe("a bot whose AI is gone", () => {
  const ai = (instanceId: string, driverKind: string, snapshot: Partial<SelectableInstance["snapshot"]> = {}, extra: Partial<SelectableInstance> = {}): SelectableInstance => ({
    instanceId, driverKind, snapshot: { state: "available", authenticated: true, ...snapshot } as SelectableInstance["snapshot"],
    models: { default: `${instanceId}-default`, options: [{ id: `${instanceId}-other`, label: "other" }] }, ...extra,
  });
  const engines = [ai("free", "opencodeGo", { freeFallback: true }), ai("codex", "codex"), ai("claude", "claudeAgent"),
    ai("work", "claudeAgent"), ai("found", "cursorAgent", {}, { found: true }), ai("out", "geminiAgent", { authenticated: false })];
  const gone = { instanceId: "gw" };
  it("moves to the first of its own backups that is still here and ready", () => {
    expect(goneModelBackup({ fallback: [{ instanceId: "gw", model: "x" }, { instanceId: "out", model: "out-default" }, { instanceId: "codex", model: "codex-other" }] }, engines, gone))
      .toEqual({ instanceId: "codex", model: "codex-other" });
  });
  it("uses the installation's backup only while Automatic recovery is on", () => {
    const backup = { instanceId: "claude", model: "claude-default" };
    expect(goneModelBackup({ fallback: [] }, engines, gone, { recovery: { enabled: true, backup } })).toEqual(backup);
    expect(goneModelBackup({ fallback: [] }, engines, gone, { recovery: { enabled: false, backup } })).toBeNull();
  });
  it("with no backup chosen, takes the AIs the person already has working, never a found or Company one", () => {
    const company = (id: string) => id === "claude" || id === "work";
    expect(goneModelBackup({}, engines, gone, { context: { company } })).toEqual({ instanceId: "codex", model: "codex-default" });
    expect(goneModelBackup({}, [ai("found", "cursorAgent", {}, { found: true }), ai("claude", "claudeAgent")], gone, { context: { company } })).toBeNull();
  });
  it("keeps the card for a bot set to No backup, a backup that is gone too, a refused, held or ask-first one", () => {
    expect(goneModelBackup({ fallback: [] }, engines, gone)).toBeNull();
    expect(goneModelBackup({ fallback: [{ instanceId: "other-gone", model: "m" }] }, engines, gone)).toBeNull();
    expect(goneModelBackup({ fallback: [{ instanceId: "codex", model: "not-offered" }] }, engines, gone)).toBeNull();
    const own = { fallback: [{ instanceId: "codex", model: "codex-default" }] };
    expect(goneModelBackup(own, engines, gone, { context: { refusal: (engine) => engine.instanceId === "codex" ? "company rule" : undefined } })).toBeNull();
    expect(goneModelBackup(own, engines, gone, { held: (id) => id === "codex" })).toBeNull();
    expect(goneModelBackup(own, engines, gone, { needsAsk: (to) => to.driverKind === "codex" })).toBeNull();
  });
});
