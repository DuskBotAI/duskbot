import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AppConfig } from "./config.ts";
import { createSettingsSync } from "./settings-sync.ts";

const voiceInput = { engine: "openai", language: "de-DE", models: {}, realtime: true, compatBaseUrl: "", cleanup: { on: false, instanceId: "", model: "" }, at: 1_234 };

describe("dictation choices move between the person's places", () => {
  const dirs: string[] = [];
  afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

  it("lists them and takes another place's, whole", async () => {
    const dir = mkdtempSync(join(tmpdir(), "voice-input-sync-")); dirs.push(dir);
    let cfg = {} as AppConfig;
    const saved: Array<Record<string, unknown>> = [];
    const sync = createSettingsSync({ dataDir: dir, config: () => cfg, place: { id: "here", label: "here" }, now: () => 1_000,
      saveConfig: async (patch) => { saved.push(patch); cfg = { ...cfg, ...patch } as AppConfig; return { ok: true }; } });
    expect(sync.list().settings.voiceInput).toMatchObject({ kind: "plain", set: false });
    expect(await sync.put("voiceInput", voiceInput, 2_000)).toEqual({ ok: true });
    expect(saved).toEqual([{ voiceInput }]);
    expect(sync.values(["voiceInput"], false)).toEqual({ voiceInput });
    expect(sync.list().settings.voiceInput).toMatchObject({ at: 2_000, set: true });
  });
});
