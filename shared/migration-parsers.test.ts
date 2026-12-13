// @vitest-environment happy-dom
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  extractZipEntries,
  parseChatGptExport,
  parseClaudeExport,
  parseManualPaste,
} from "./migration-parsers";
import { parsePackageDocument } from "./package-format";
import { applyMigration, listMigrationJournal, undoMigration } from "../src/lib/migration-journal";

/** Builds a minimal stored (uncompressed) PKZIP archive in memory for testing ZIP parsing. */
function buildStoredZip(files: Record<string, string>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(content);
    const lh = new Uint8Array(30 + nameBytes.length + dataBytes.length);
    const lhv = new DataView(lh.buffer);
    lhv.setUint32(0, 0x04034b50, true);
    lhv.setUint16(4, 20, true);
    lhv.setUint16(8, 0, true);
    lhv.setUint32(18, dataBytes.length, true);
    lhv.setUint32(22, dataBytes.length, true);
    lhv.setUint16(26, nameBytes.length, true);
    lh.set(nameBytes, 30);
    lh.set(dataBytes, 30 + nameBytes.length);
    localParts.push(lh);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(cd.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint32(20, dataBytes.length, true);
    cdv.setUint32(24, dataBytes.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);
    cdParts.push(cd);

    offset += lh.length;
  }

  const cdSize = cdParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, cdParts.length, true);
  ev.setUint16(10, cdParts.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const total = offset + cdSize + eocd.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const part of [...localParts, ...cdParts, eocd]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

beforeEach(() => {
  localStorage.clear();
});

describe("migration parsers", () => {
  it("parses a ChatGPT ZIP export into memory notes, allowlisted presets, and detected apps while redacting secrets", async () => {
    const zip = buildStoredZip({
      "conversations.json": JSON.stringify([
        {
          id: "c1",
          title: "Weekly Gmail & GitHub triage",
          update_time: 1735689600,
          mapping: {
            n1: {
              message: {
                author: { role: "user" },
                create_time: 1735689500,
                content: { parts: ["Check my Gmail and GitHub PRs. Never use sk-proj-secret1234567890abcdef"] },
              },
            },
            n2: {
              message: {
                author: { role: "assistant" },
                create_time: 1735689600,
                content: { parts: ["I can summarize your inbox and open pull requests."] },
              },
            },
          },
        },
      ]),
      "custom_instructions.json": JSON.stringify({
        about_user_message: "Software engineer in Sydney using Slack and Linear.",
        about_model_message: "Be concise and direct.",
      }),
      "gpts.json": JSON.stringify([
        {
          name: "Code Reviewer",
          description: "Strict PR reviewer",
          instructions: "Review TypeScript diffs for edge cases and missing tests.",
        },
      ]),
    });

    const entries = await extractZipEntries(zip);
    expect(entries.has("conversations.json")).toBe(true);

    const preview = await parseChatGptExport(zip);
    expect(preview.source).toBe("chatgpt");
    expect(preview.memoryNotes).toHaveLength(1);
    expect(preview.memoryNotes[0]!.path).toBe("memory/import-chatgpt-weekly-gmail-github-triage.md");
    expect(preview.memoryNotes[0]!.content).toContain("[REDACTED]");
    expect(preview.memoryNotes[0]!.content).not.toContain("sk-proj-secret");
    expect(preview.redactedSecrets).toBeGreaterThanOrEqual(1);

    expect(preview.presets).toHaveLength(2);
    expect(preview.packageDocument).not.toBeNull();
    // Re-validate through the strict preset allowlist parser
    expect(() => parsePackageDocument(preview.packageDocument, { trust: "file" })).not.toThrow();

    const appIds = preview.detectedApps.map((a) => a.id);
    expect(appIds).toContain("gmail");
    expect(appIds).toContain("github");
    expect(appIds).toContain("slack");
    expect(appIds).toContain("linear");
  });

  it("parses a Claude export with conversations and projects into notes and allowlisted presets", async () => {
    const preview = await parseClaudeExport({
      conversations: [
        {
          uuid: "cl-1",
          name: "Notion launch plan",
          updated_at: "2026-01-15T10:00:00Z",
          chat_messages: [
            { sender: "human", text: "Draft a launch checklist for Notion." },
            { sender: "assistant", text: "Here is your structured checklist." },
          ],
        },
      ],
      projects: [
        {
          uuid: "pr-1",
          name: "Writing Editor",
          description: "Tightens prose",
          prompt_template: "Cut fluff and keep active voice.",
        },
      ],
    });

    expect(preview.source).toBe("claude");
    expect(preview.memoryNotes).toHaveLength(1);
    expect(preview.memoryNotes[0]!.title).toBe("Notion launch plan");
    expect(preview.presets).toHaveLength(1);
    expect(preview.presets[0]!.name).toBe("Writing Editor");
    expect(preview.detectedApps.map((a) => a.id)).toContain("notion");
  });

  it("auto-detects pasted JSON or plain-text notes", async () => {
    const plain = await parseManualPaste("# My Preferences\nAlways respond concisely and summarize Google Calendar events.");
    expect(plain.memoryNotes).toHaveLength(1);
    expect(plain.presets).toHaveLength(1);
    expect(plain.detectedApps.map((a) => a.id)).toContain("google-calendar");
  });

  it("journals every write on apply and cleanly reverts notes + presets on undo", async () => {
    const preview = await parseClaudeExport({
      conversations: [
        {
          name: "Morning brief",
          chat_messages: [{ sender: "human", text: "Summarize my day" }],
        },
      ],
      projects: [
        { name: "Briefing Bot", prompt_template: "Keep briefings under 5 bullets." },
      ],
    });

    const callApi = vi.fn(async (path: string, init?: RequestInit) => {
      if (path.includes("/memory/file") && init?.method === "PUT") return { ok: true, entry: { id: "entry-1" } };
      if (path.startsWith("/api/teams/import")) return { presets: [{ id: "preset-1", name: "Briefing Bot" }] };
      return { ok: true };
    });

    const entry = await applyMigration(preview, {
      botId: "bot-1",
      includeNotes: true,
      includePresets: true,
      callApi,
    });

    expect(entry.memoryWrites).toEqual([{ botId: "bot-1", path: "memory/import-claude-morning-brief.md", entryId: "entry-1" }]);
    expect(entry.presetWrites).toEqual([{ id: "preset-1", name: "Briefing Bot" }]);
    expect(listMigrationJournal()).toHaveLength(1);

    const undone = await undoMigration(entry.id, callApi);
    expect(undone).toEqual({ ok: true, revertedNotes: 1, removedPresets: 1 });
    expect(callApi).toHaveBeenCalledWith("/api/bots/bot-1/memory/journal/entry-1/revert", { method: "POST" });
    expect(callApi).toHaveBeenCalledWith("/api/bot-presets/preset-1", { method: "DELETE" });
    expect(listMigrationJournal()[0]!.undoneAt).toBeTypeOf("number");
  });

  it("does not journal or delete pre-existing presets on repeat migration undo", async () => {
    const preview = await parseClaudeExport({
      projects: [{ name: "Briefing Bot", prompt_template: "Keep briefings short." }],
    });
    const callApi = vi.fn(async (path: string) => {
      if (path === "/api/bot-presets") return { presets: [{ id: "preset-existing" }] };
      if (path.startsWith("/api/teams/import")) return { presets: [{ id: "preset-existing", name: "Briefing Bot" }] };
      return { ok: true };
    });

    const entry = await applyMigration(preview, { botId: null, includeNotes: false, includePresets: true, callApi });
    expect(entry.presetWrites).toEqual([]);
    const undone = await undoMigration(entry.id, callApi);
    expect(undone).toEqual({ ok: true, revertedNotes: 0, removedPresets: 0 });
    expect(callApi).not.toHaveBeenCalledWith("/api/bot-presets/preset-existing", { method: "DELETE" });
  });

  it("deduplicates colliding GPT or project preset keys without failing preview", async () => {
    const preview = await parseChatGptExport({
      gpts: [
        { name: "Code Reviewer", instructions: "First prompt" },
        { name: "Code Reviewer!", instructions: "Second prompt" },
      ],
    });
    expect(preview.presets.map((p) => p.key)).toEqual(["gpt-code-reviewer", "gpt-code-reviewer-2"]);
    expect(() => parsePackageDocument(preview.packageDocument, { trust: "file" })).not.toThrow();
  });
});
