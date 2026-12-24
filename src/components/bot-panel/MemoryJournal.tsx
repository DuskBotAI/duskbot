import { capacityStatus, journalSource, journalSummary, relativeTime, type MemoryCapacity, type MemoryJournalRow } from "@/lib/memory";
import { t } from "@/lib/i18n";
import { upperFirst } from "@/lib/lower-first";
import { buttonCls, Card, NoteRow, rowCls } from "./rows";
import type { MemoryJournalState } from "./use-memory-journal";

/** How full MEMORY.md is, for a notes card's footnote; null when there is nothing in it yet. */
export function memoryCapacityNote(capacity: MemoryCapacity | null) {
  if (!capacity || capacity.lines === 0) return null;
  const { level, lineShare, byteShare } = capacityStatus(capacity);
  if (level === "over") return null;
  const percent = Math.max(1, Math.round(Math.max(lineShare, byteShare) * 100));
  const text = capacity.truncated ? t("botPanel.memory.capacityPartial", { percent }) : t("botPanel.memory.capacity", { percent });
  return <span data-memory-capacity={level} className={level === "near" ? "text-warning" : undefined}>{text}</span>;
}

export function MemoryCapacityWarning({ capacity }: { capacity: MemoryCapacity | null }) {
  if (!capacity || capacityStatus(capacity).level !== "over") return null;
  return <NoteRow tone="warn" data-sheet-row="memory-over">{t("botPanel.memory.capacityOver")}</NoteRow>;
}

export function MemoryJournalCard({ botName, journal, editable, onReverted }: {
  botName: string;
  journal: MemoryJournalState;
  editable: boolean;
  onReverted: () => void;
}) {
  const { entries, error, reverting, revert } = journal;
  if (!entries?.length) return null;
  const undo = async (row: MemoryJournalRow) => {
    if (await revert(row.id)) onReverted();
  };

  return (
    <Card label={t("botPanel.memory.journal")} data-sheet-group="memory-journal">
      {entries.map((row) => {
        const detail = [relativeTime(row.at), journalSource(row)].filter(Boolean).join(" · ");
        return (
          <div key={row.id} data-memory-journal-row={row.id} className={rowCls}>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] leading-[18px] tracking-[0.015em] text-ink">{upperFirst(journalSummary(row, botName))}</div>
              <div className="text-[12px] leading-4 text-ink-secondary">{upperFirst(detail)}</div>
            </div>
            {editable && row.canRevert && (
              <button
                type="button"
                data-memory-journal-undo={row.id}
                aria-label={t("botPanel.memory.undoChange", { change: upperFirst(journalSummary(row, botName)) })}
                disabled={reverting !== null}
                onClick={() => void undo(row)}
                className={buttonCls}
              >
                {t("common.undo")}
              </button>
            )}
          </div>
        );
      })}
      {error && <NoteRow tone="warn">{error}</NoteRow>}
    </Card>
  );
}
