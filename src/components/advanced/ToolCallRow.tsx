import { useId, useRef, useState, type ComponentType } from "react";
import {
  Bot, Brain, Camera, ChevronRight, FilePen, FileText, FileUp, Folder, Globe, Lightbulb, Link, ListChecks,
  MousePointerClick, Search, Square, SquareTerminal, Trash2, Wrench,
} from "../../icons";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { formatDuration, type CallKind, type CallView } from "@/lib/tool-call-view";
import { placeLabelKey, type Place } from "@/lib/place";
import { isRepeatNotice } from "../../../shared/repeat-notice";
import type { MessageAttachmentContext } from "../AttachmentPreview";
import { PlaceIcon } from "../PlaceIcon";
import { Collapse } from "./Collapse";
import { ToolCallBody, useFullOutput } from "./ToolCallBody";
import { SiteIcon, SiteStack } from "./Sources";
import "./advanced.css";

type IconComponent = ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean | "true" }>;

const KIND_ICON: Record<CallKind, IconComponent> = {
  command: SquareTerminal, read: FileText, edit: FilePen, write: FileUp, delete: Trash2, search: Search, list: Folder, web: Globe,
  fetch: Link, browser: MousePointerClick, screen: Camera, plan: ListChecks, agent: Bot, think: Lightbulb, memory: Brain, tool: Wrench,
};

export function KindIcon({ kind }: { kind: CallKind }) {
  const Glyph = KIND_ICON[kind];
  return <Glyph size={14} aria-hidden="true" className="adv-icon" />;
}

export function LineStats({ added, removed }: { added?: number; removed?: number }) {
  if (!added && !removed) return <span className="adv-stats" />;
  return (
    <span className="adv-stats" aria-label={t("advanced.lineStats", { added: added ?? 0, removed: removed ?? 0 })}>
      {added ? <span className="adv-add">+{added}</span> : null}
      {removed ? <span className="adv-del">−{removed}</span> : null}
    </span>
  );
}

/** The status a row's words do not already say: running is in the verb, a failure and a call with no result say so. */
function StatusWord({ view }: { view: CallView }) {
  if (view.state === "unknown") return <span className="adv-meta">{t("advanced.noResult")}</span>;
  if (view.state === "failed") return <span className="adv-meta adv-failed-text">{t("advanced.failed")}</span>;
  if (view.state === "stopped") return <span className="adv-meta">{t("advanced.stopped")}</span>;
  if (view.state === "running") return <span className="sr-only">{t("toolDetail.running")}</span>;
  return null;
}

const statusKey = (view: CallView) => view.state === "running" ? "toolDetail.running" : view.state === "failed" ? "toolDetail.failed" : view.state === "stopped" ? "advanced.stopped" : view.state === "unknown" ? "toolDetail.unverified" : "toolDetail.completed";

/** One tool call on the row grid: icon, verb and what it worked on, line counts, duration, chevron. Opens to what went in
 * and came out. */
export function ToolCallRow({ view, source, clipped, place, liveTail, onCancel }: {
  view: CallView;
  source?: MessageAttachmentContext;
  clipped?: boolean;
  place?: Place | null;
  /** A running command's newest output lines: the row opens to them until the person folds it. */
  liveTail?: readonly string[];
  /** Stops this call alone while it runs; the turn goes on. */
  onCancel?: () => void;
}) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const open = picked ?? Boolean(liveTail?.length);
  const full = useFullOutput(open && clipped ? source : undefined, view.output);
  // a row the live output opened folds itself when the call ends: it keeps showing that output while it closes, so
  // the result arriving never makes it grow on the way
  const lastTail = useRef<readonly string[] | undefined>(undefined);
  if (liveTail?.length) lastTail.current = liveTail;
  const shownTail = picked === null ? lastTail.current : liveTail;
  const id = useId();
  return (
    <div className="adv-call" data-state={view.state} data-kind={view.kind} data-call-id={source?.messageId} data-testid="tool-activity">
      <button
        type="button"
        className="adv-row"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t("toolDetail.label", { name: [view.verb, view.target].filter(Boolean).join(" "), status: t(statusKey(view)) })}
        onClick={() => setPicked(!open)}
      >
        {(view.kind === "fetch" || view.kind === "browser") && view.sources?.length === 1 ? <SiteIcon url={view.sources[0]!.url} /> : <KindIcon kind={view.kind} />}
        <span className="adv-main">
          {place && <PlaceIcon place={place} size={13} className="shrink-0 opacity-70" role="img" aria-label={t(placeLabelKey(place))} data-testid="tool-place" />}
          <span className={cn("adv-verb", !view.target && "adv-verb-alone", view.state === "running" && "adv-shimmer")}>{view.verb}</span>
          {view.target && <span dir="auto" className={cn("adv-target", view.code && "adv-target-code")}>{view.target}</span>}
          {!isRepeatNotice(view.name) && <StatusWord view={view} />}
        </span>
        {view.kind === "web" && view.sources?.length ? <span className="adv-stats"><SiteStack sources={view.sources} /></span> : <LineStats added={view.added} removed={view.removed} />}
        <span className="adv-duration">{formatDuration(view.ms) ?? ""}</span>
        <ChevronRight size={13} aria-hidden="true" className="adv-chevron rtl:-scale-x-100" />
      </button>
      {onCancel && view.state === "running" && (
        <button type="button" className="adv-cancel" aria-label={t("toolDetail.stopTool")} title={t("toolDetail.stopTool")} data-testid="tool-cancel" onClick={onCancel}>
          <Square size={10} fill="currentColor" aria-hidden="true" />
        </button>
      )}
      <Collapse open={open} id={id}>
        <ToolCallBody view={view} full={full} liveTail={shownTail} frozen={picked === null && !liveTail?.length && Boolean(lastTail.current)} />
      </Collapse>
    </div>
  );
}
