import { useId, useState } from "react";
import { ChevronRight, Layers } from "../../icons";
import type { Message } from "@/state/store";
import { t } from "@/lib/i18n";
import { formatTokens } from "@/lib/tool-call-view";
import { Collapse } from "./Collapse";
import "./advanced.css";

/** Advanced mode's context summary row, automatic ones too: who started it, how much context it folded, and the summary
 * the bot carries on from. */
export function AdvancedCompaction({ message }: { message: Message }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const compaction = message.compaction;
  if (!compaction) return null;
  const why = compaction.fresh ? t("advanced.compaction.fresh")
    : compaction.by === "person" ? t("advanced.compaction.person")
    : compaction.awayHours ? t("advanced.compaction.away", { hours: Math.round(compaction.awayHours) })
    : t("advanced.compaction.auto");
  const summary = compaction.summary.trim();
  return (
    <div className="adv-call adv-compaction" data-compaction-note={compaction.by}>
      <button type="button" className="adv-row" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)} disabled={!summary}>
        <Layers size={14} aria-hidden="true" className="adv-icon" />
        <span className="adv-main">
          <span className="adv-verb">{t("advanced.compaction.title")}</span>
          <span className="adv-target">{why}</span>
        </span>
        <span className="adv-stats">{compaction.tokensBefore > 0 && <span className="adv-meta">{t("advanced.compaction.tokens", { tokens: formatTokens(compaction.tokensBefore) })}</span>}</span>
        <span className="adv-duration" />
        {summary ? <ChevronRight size={13} aria-hidden="true" className="adv-chevron rtl:-scale-x-100" /> : <span />}
      </button>
      <Collapse open={open} id={id}>
        <div className="adv-body">
          <div className="adv-block">
            <div className="adv-block-head"><span className="adv-label">{t("advanced.compaction.carried")}</span></div>
            <p dir="auto" className="adv-summary">{summary}</p>
          </div>
        </div>
      </Collapse>
    </div>
  );
}
