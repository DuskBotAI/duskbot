import { api } from "@/state/store";
import type { MigrationPreview } from "../../shared/migration-parsers";

const JOURNAL_KEY = "silas.migration.journal.v1";
const MAX_ENTRIES = 20;

export interface MigrationJournalMemoryWrite {
  botId: string;
  path: string;
  entryId: string | null;
}

export interface MigrationJournalPresetWrite {
  id: string;
  name: string;
}

export interface MigrationJournalEntry {
  id: string;
  source: MigrationPreview["source"];
  sourceLabel: string;
  createdAt: number;
  undoneAt?: number;
  memoryWrites: MigrationJournalMemoryWrite[];
  presetWrites: MigrationJournalPresetWrite[];
}

export type MigrationApi = (path: string, init?: RequestInit) => Promise<unknown>;

export function listMigrationJournal(): MigrationJournalEntry[] {
  try {
    const raw = localStorage.getItem(JOURNAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MigrationJournalEntry[]) : [];
  } catch {
    return [];
  }
}

function saveMigrationJournal(entries: MigrationJournalEntry[]): void {
  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // ignore storage quota errors
  }
}

export async function applyMigration(
  preview: MigrationPreview,
  options: {
    botId: string | null;
    includeNotes: boolean;
    includePresets: boolean;
    callApi?: MigrationApi;
  },
): Promise<MigrationJournalEntry> {
  const call = options.callApi ?? api;
  const memoryWrites: MigrationJournalMemoryWrite[] = [];
  const presetWrites: MigrationJournalPresetWrite[] = [];

  if (options.includeNotes && options.botId) {
    for (const note of preview.memoryNotes) {
      const response = (await call(`/api/bots/${encodeURIComponent(options.botId)}/memory/file`, {
        method: "PUT",
        body: JSON.stringify({ path: note.path, text: note.content }),
      })) as { entry?: { id?: string } | null } | null;
      memoryWrites.push({
        botId: options.botId,
        path: note.path,
        entryId: typeof response?.entry?.id === "string" ? response.entry.id : null,
      });
    }
  }

  if (options.includePresets && preview.packageDocument) {
    let existingIds = new Set<string>();
    try {
      const before = (await call("/api/bot-presets", { method: "GET" })) as { presets?: Array<{ id?: string }> } | null;
      existingIds = new Set((before?.presets ?? []).map((p) => p?.id).filter((id): id is string => typeof id === "string"));
    } catch {
      // if listing fails, fall back to journaling returned presets
    }
    const response = (await call("/api/teams/import?mode=add", {
      method: "POST",
      body: JSON.stringify(preview.packageDocument),
    })) as { presets?: Array<{ id?: string; name?: string }> } | null;
    for (const preset of response?.presets ?? []) {
      if (typeof preset?.id === "string" && !existingIds.has(preset.id)) {
        presetWrites.push({ id: preset.id, name: preset.name ?? preset.id });
      }
    }
  }

  const record: MigrationJournalEntry = {
    id: `mig-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    source: preview.source,
    sourceLabel: preview.sourceLabel,
    createdAt: Date.now(),
    memoryWrites,
    presetWrites,
  };
  saveMigrationJournal([record, ...listMigrationJournal()]);
  return record;
}

export async function undoMigration(
  journalId: string,
  callApi: MigrationApi = api,
): Promise<{ ok: boolean; revertedNotes: number; removedPresets: number }> {
  const entries = listMigrationJournal();
  const target = entries.find((entry) => entry.id === journalId);
  if (!target || target.undoneAt) return { ok: false, revertedNotes: 0, removedPresets: 0 };

  let revertedNotes = 0;
  for (const write of [...target.memoryWrites].reverse()) {
    try {
      if (write.entryId) {
        await callApi(
          `/api/bots/${encodeURIComponent(write.botId)}/memory/journal/${encodeURIComponent(write.entryId)}/revert`,
          { method: "POST" },
        );
      } else {
        await callApi(
          `/api/bots/${encodeURIComponent(write.botId)}/memory/file?path=${encodeURIComponent(write.path)}`,
          { method: "DELETE" },
        );
      }
      revertedNotes += 1;
    } catch {
      // continue reverting remaining writes
    }
  }

  let removedPresets = 0;
  for (const preset of target.presetWrites) {
    try {
      await callApi(`/api/bot-presets/${encodeURIComponent(preset.id)}`, { method: "DELETE" });
      removedPresets += 1;
    } catch {
      // continue removing remaining presets
    }
  }

  target.undoneAt = Date.now();
  saveMigrationJournal(entries);
  return { ok: true, revertedNotes, removedPresets };
}
