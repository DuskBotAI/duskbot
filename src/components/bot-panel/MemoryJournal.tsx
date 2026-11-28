import { capacityStatus, journalSource, journalSummary, relativeTime, type MemoryCapacity, type MemoryJournalRow } from "@/lib/memory";
import { t } from "@/lib/i18n";
import { buttonCls, Card, NoteRow, rowCls } from "./rows";
import type { useMemoryJournal } from "./use-memory-journal";

export function MemoryCapacityLine({ capacity }: { capacity: MemoryCapacity | null }) {
  if (!capacity) return null;
  const status = capacityStatus(capacity);
  return (
    <>
      <NoteRow data-memory-capacity={status.level}>{status.sentence}</NoteRow>
      {status.warning && <NoteRow tone="warn" data-memory-capacity-warn="">{status.warning}</NoteRow>}
    </>
  );
}

export function MemoryJournalCard({ botName, journal, onReverted }: {
  botName: string;
  journal: ReturnType<typeof useMemoryJournal>;
  onReverted: (overviewIndex: MemoryCapacity) => void;
}) {
  const { entries, error, reverting, revert } = journal;
  const undo = async (row: MemoryJournalRow) => {
    const overview = await revert(row.id);
    if (overview?.index) onReverted(overview.index);
  };

  return (
    <Card data-memory-journal="">
      <div className="px-2 pt-2.5 pb-0.5 text-[12px] font-medium leading-4 text-ink-secondary">{t("botPanel.memory.journal")}</div>
      {entries === null && !error ? (
        <NoteRow>{t("botPanel.ui.commonChecking")}</NoteRow>
      ) : entries !== null && entries.length === 0 ? (
        <NoteRow>{t("botPanel.memory.journalEmpty")}</NoteRow>
      ) : (
        entries?.map((row) => {
          const source = journalSource(row);
          const detail = [relativeTime(row.at), source].filter(Boolean).join(" · ");
          return (
            <div key={row.id} data-memory-journal-row={row.id} className={rowCls}>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] leading-[1.45] text-ink">{journalSummary(row, botName)}</div>
                <div className="text-[12px] leading-4 text-ink-secondary">
                  {detail}
                  {!row.canRevert && row.revertUnavailableReason ? ` · ${row.revertUnavailableReason}` : ""}
                </div>
              </div>
              {row.canRevert && (
                <button
                  type="button"
                  data-memory-journal-undo={row.id}
                  disabled={reverting !== null}
                  onClick={() => void undo(row)}
                  className={buttonCls}
                >
                  {t("common.undo")}
                </button>
              )}
            </div>
          );
        })
      )}
      {error && <NoteRow tone="warn">{error}</NoteRow>}
    </Card>
  );
}
