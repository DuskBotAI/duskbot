import { useRef, useState } from "react";
import { Check, CircleAlert, KeyRound, RotateCcw, Upload } from "../icons";
import { cn } from "@/lib/cn";
import { myDefaultBot, useViewerEmail } from "@/lib/default-bot";
import { applyMigration, listMigrationJournal, undoMigration, type MigrationJournalEntry } from "@/lib/migration-journal";
import { useStore } from "@/state/store";
import {
  parseChatGptExport,
  parseClaudeExport,
  parseManualPaste,
  type MigrationPreview,
  type MigrationSource,
} from "../../shared/migration-parsers";

type WizardStep = "source" | "preview" | "done";

export function MigrationWizard({ onOpenConnections }: { onOpenConnections?: () => void }) {
  const { state } = useStore();
  const defaultBot = myDefaultBot(state.bots, useViewerEmail());
  const fileRef = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<MigrationSource>("chatgpt");
  const [step, setStep] = useState<WizardStep>("source");
  const [pasteText, setPasteText] = useState("");
  const [preview, setPreview] = useState<MigrationPreview | null>(null);
  const [includeNotes, setIncludeNotes] = useState(true);
  const [includePresets, setIncludePresets] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [journal, setJournal] = useState<MigrationJournalEntry[]>(() => listMigrationJournal());
  const [lastEntry, setLastEntry] = useState<MigrationJournalEntry | null>(null);
  const [undoMsg, setUndoMsg] = useState<string | null>(null);

  const parseFile = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = source === "claude" ? await parseClaudeExport(bytes) : await parseChatGptExport(bytes);
      if (result.memoryNotes.length === 0 && result.presets.length === 0) {
        setError(`No conversations or custom instructions found in ${file.name}.`);
        return;
      }
      setPreview(result);
      setIncludeNotes(result.memoryNotes.length > 0);
      setIncludePresets(result.presets.length > 0);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that export file.");
    } finally {
      setBusy(false);
    }
  };

  const parsePaste = async () => {
    if (!pasteText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await parseManualPaste(pasteText);
      if (result.memoryNotes.length === 0 && result.presets.length === 0) {
        setError("Paste a ChatGPT/Claude JSON export or plain-text notes to preview.");
        return;
      }
      setPreview(result);
      setIncludeNotes(result.memoryNotes.length > 0);
      setIncludePresets(result.presets.length > 0);
      setStep("preview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse pasted content.");
    } finally {
      setBusy(false);
    }
  };

  const handleApply = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    setUndoMsg(null);
    try {
      const entry = await applyMigration(preview, {
        botId: defaultBot?.id ?? state.bots[0]?.id ?? null,
        includeNotes,
        includePresets,
      });
      setLastEntry(entry);
      setJournal(listMigrationJournal());
      setStep("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Migration failed. Nothing partial was committed.");
    } finally {
      setBusy(false);
    }
  };

  const handleUndo = async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      const result = await undoMigration(id);
      setJournal(listMigrationJournal());
      if (result.ok) {
        setUndoMsg(`Undone: reverted ${result.revertedNotes} note(s) and removed ${result.removedPresets} preset(s).`);
        if (lastEntry?.id === id) setLastEntry(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not undo migration.");
    } finally {
      setBusy(false);
    }
  };

  const activeJournal = journal.filter((entry) => !entry.undoneAt);

  return (
    <div data-migration-wizard={step} className="flex flex-col gap-3 rounded-[20px] bg-ink/[0.035] p-5 text-start">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h3 className="m-0 text-[15px] font-medium leading-5 text-ink">Move to Silas</h3>
          <p className="m-0 text-[12.5px] leading-[18px] text-ink-secondary">
            Import ChatGPT or Claude exports (ZIP or JSON) or paste notes. Preview before applying; every write is journaled and undoable.
          </p>
        </div>
        {step !== "source" && (
          <button
            type="button"
            onClick={() => { setStep("source"); setPreview(null); setError(null); }}
            className="rounded-full px-2.5 py-1 text-[12px] text-ink-secondary hover:bg-ink/[0.06] hover:text-ink"
          >
            Start over
          </button>
        )}
      </div>

      {step === "source" && (
        <div className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="Migration source" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {([
              { id: "chatgpt", title: "ChatGPT export", sub: "ZIP or conversations.json" },
              { id: "claude", title: "Claude export", sub: "ZIP, conversations & projects" },
              { id: "paste", title: "Other apps / paste", sub: "Paste JSON, prompts, or notes" },
            ] as const).map((item) => {
              const selected = source === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-migration-source={item.id}
                  aria-pressed={selected}
                  onClick={() => { setSource(item.id); setError(null); }}
                  className={cn(
                    "flex flex-col gap-0.5 rounded-[14px] px-3.5 py-3 text-start transition-colors motion-reduce:transition-none",
                    selected
                      ? "bg-app ring-2 ring-ink/35"
                      : "bg-ink/[0.03] hover:bg-ink/[0.06]",
                  )}
                >
                  <span className="text-[13.5px] font-medium leading-[18px] text-ink">{item.title}</span>
                  <span className="text-[12px] leading-4 text-ink-secondary">{item.sub}</span>
                </button>
              );
            })}
          </div>

          {source === "paste" ? (
            <div className="flex flex-col gap-2">
              <textarea
                data-migration-paste=""
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste ChatGPT/Claude JSON, custom instructions, or Markdown notes…"
                className="w-full rounded-[14px] border border-ink/12 bg-app px-3 py-2 text-[13px] leading-[18px] text-ink placeholder:text-ink-tertiary focus:border-ink/40 focus:outline-none"
              />
              <button
                type="button"
                data-migration-preview-btn=""
                disabled={busy || !pasteText.trim()}
                onClick={() => void parsePaste()}
                className="ui-button ui-button-pill ui-button-primary h-9 self-start px-4 text-[13px] disabled:opacity-50"
              >
                {busy ? "Parsing…" : "Preview import"}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileRef}
                type="file"
                data-migration-file=""
                accept=".zip,.json,application/zip,application/json"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void parseFile(file);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                data-migration-pick-file=""
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="ui-button ui-button-pill ui-button-primary inline-flex h-9 items-center gap-1.5 px-4 text-[13px] disabled:opacity-50"
              >
                <Upload size={14} aria-hidden="true" />
                {busy ? "Reading export…" : `Choose ${source === "claude" ? "Claude" : "ChatGPT"} ZIP or JSON`}
              </button>
              <span className="text-[12px] text-ink-tertiary">
                Parsed locally on your device. Credentials from other apps are never read.
              </span>
            </div>
          )}
        </div>
      )}

      {step === "preview" && preview && (
        <div data-migration-preview="" className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 rounded-[14px] bg-app p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-[13px] text-ink">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeNotes}
                  disabled={preview.memoryNotes.length === 0}
                  onChange={(e) => setIncludeNotes(e.target.checked)}
                />
                <span className="font-medium">Memory notes & chat history</span>
              </span>
              <span className="text-[12px] tabular-nums text-ink-secondary">{preview.memoryNotes.length} file(s)</span>
            </label>
            {preview.memoryNotes.length > 0 && (
              <ul className="m-0 flex max-h-28 list-none flex-col gap-1 overflow-y-auto pl-6 text-[12px] text-ink-secondary">
                {preview.memoryNotes.slice(0, 6).map((note) => (
                  <li key={note.path} className="truncate">
                    {note.title} ({note.messageCount} messages)
                  </li>
                ))}
                {preview.memoryNotes.length > 6 && (
                  <li className="text-ink-tertiary">+{preview.memoryNotes.length - 6} more</li>
                )}
              </ul>
            )}

            <label className="mt-1 flex cursor-pointer items-center justify-between gap-2 text-[13px] text-ink">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includePresets}
                  disabled={preview.presets.length === 0}
                  onChange={(e) => setIncludePresets(e.target.checked)}
                />
                <span className="font-medium">Presets (custom instructions / GPTs / projects)</span>
              </span>
              <span className="text-[12px] tabular-nums text-ink-secondary">{preview.presets.length} preset(s)</span>
            </label>
            {preview.presets.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-1 pl-6 text-[12px] text-ink-secondary">
                {preview.presets.map((preset) => (
                  <li key={preset.key} className="truncate">{preset.name}</li>
                ))}
              </ul>
            )}

            {preview.redactedSecrets > 0 && (
              <p className="m-0 mt-1 text-[12px] text-ink-secondary">
                Redacted {preview.redactedSecrets} token-like string(s) before import.
              </p>
            )}
          </div>

          {preview.detectedApps.length > 0 && (
            <div data-migration-detected-apps="" className="flex flex-col gap-1.5 rounded-[14px] bg-ink/[0.04] p-3">
              <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
                <KeyRound size={13} aria-hidden="true" />
                Connected apps mentioned ({preview.detectedApps.length})
              </span>
              <p className="m-0 text-[12px] leading-4 text-ink-secondary">
                Silas never reads other apps&apos; credential vaults. After applying, reconnect these directly into Silas&apos;s OS-encrypted store:
                {" "}
                {preview.detectedApps.map((a) => a.label).join(", ")}.
              </p>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-migration-apply=""
              disabled={busy || (!includeNotes && !includePresets)}
              onClick={() => void handleApply()}
              className="ui-button ui-button-pill ui-button-primary h-9 px-4 text-[13px] disabled:opacity-50"
            >
              {busy ? "Applying…" : "Apply migration"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => { setStep("source"); setPreview(null); }}
              className="ui-button ui-button-pill h-9 px-3.5 text-[13px]"
            >
              Back
            </button>
          </div>
        </div>
      )}

      {step === "done" && lastEntry && (
        <div data-migration-done="" className="flex flex-col gap-3">
          <p role="status" className="m-0 flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <Check size={15} aria-hidden="true" className="text-emerald-600 dark:text-emerald-400" />
            Imported {lastEntry.memoryWrites.length} note(s) and {lastEntry.presetWrites.length} preset(s) from {lastEntry.sourceLabel}.
          </p>

          {preview && preview.detectedApps.length > 0 && (
            <div data-migration-reconnect="" className="flex flex-col gap-2 rounded-[14px] bg-app p-3.5">
              <span className="text-[13px] font-medium text-ink">Reconnect your apps securely</span>
              <p className="m-0 text-[12px] leading-4 text-ink-secondary">
                Re-authenticate each app into Silas&apos;s OS-encrypted credential store:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {preview.detectedApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    data-migration-reconnect-app={app.id}
                    onClick={() => onOpenConnections?.()}
                    className="ui-button ui-button-pill h-8 gap-1 px-3 text-[12px]"
                  >
                    <KeyRound size={12} aria-hidden="true" />
                    Reconnect {app.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-migration-undo={lastEntry.id}
              disabled={busy}
              onClick={() => void handleUndo(lastEntry.id)}
              className="ui-button ui-button-pill inline-flex h-8 items-center gap-1.5 px-3 text-[12.5px]"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Undo this migration
            </button>
          </div>
        </div>
      )}

      {undoMsg && (
        <p role="status" className="m-0 flex items-center gap-1.5 text-[12.5px] text-ink-secondary">
          <Check size={14} aria-hidden="true" />
          {undoMsg}
        </p>
      )}

      {error && (
        <p role="alert" className="m-0 flex items-center gap-1.5 text-[12.5px] text-red-600 dark:text-red-400">
          <CircleAlert size={14} aria-hidden="true" />
          {error}
        </p>
      )}

      {step === "source" && activeJournal.length > 0 && (
        <div className="mt-1 flex flex-col gap-1.5 border-t border-ink/8 pt-3">
          <span className="text-[12px] font-medium text-ink-secondary">Recent migrations (undoable)</span>
          {activeJournal.slice(0, 3).map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-2 text-[12px] text-ink-secondary">
              <span className="truncate">
                {entry.sourceLabel}: {entry.memoryWrites.length} note(s), {entry.presetWrites.length} preset(s)
              </span>
              <button
                type="button"
                data-migration-undo={entry.id}
                disabled={busy}
                onClick={() => void handleUndo(entry.id)}
                className="shrink-0 rounded-full px-2.5 py-0.5 text-[12px] text-ink hover:bg-ink/[0.06]"
              >
                Undo
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
