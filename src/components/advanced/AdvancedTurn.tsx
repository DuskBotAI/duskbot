import { use, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ChevronRight, CircleAlert, CircleCheck, FolderOpen, LoaderCircle } from "../../icons";
import type { Message } from "@/state/store";
import { useTurnLive } from "@/state/turn-status";
import { useThreadContext } from "@/state/thread-context";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { formatElapsed } from "@/lib/working-time";
import { exploreParts, failedCount, formatDuration, formatTokens, groupCalls, stepCount, tallyCalls, type CallView, type StepGroup } from "@/lib/tool-call-view";
import { LiveToolsContext } from "@/hooks/use-live-tool-ids";
import { ChatBusyContext } from "../MessageActions";
import { TraceDialog } from "../lazy-screens";
import { Collapse } from "./Collapse";
import { LineStats, ToolCallRow } from "./ToolCallRow";
import "./advanced.css";

/** Elapsed time that counts up once a second while `on`. */
function useElapsed(since: number, on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [on]);
  return Math.max(0, now - since);
}

/** A turn's tool calls behind one line: "Working for 42s" and what it is doing while it runs, "Worked for 2m 13s" and
 * what it came to once it ends. Open while it runs, folded once it ends unless the person opened it. */
export function AdvancedTurn({ turnId, messages, label, startedAt, unended = false, threadId, forceOpen = false, trace, cancelTool, showContext = true }: {
  turnId: string;
  messages: Message[];
  label: string;
  startedAt: number;
  unended?: boolean;
  threadId: string;
  forceOpen?: boolean;
  /** The finished turn's usage trace, opened from the line. */
  trace?: { id: string; at: number };
  /** Stops one running call by its item id; absent when the engine cannot. */
  cancelTool?: (itemId: string) => void;
  /** The context size on the line while it runs. */
  showContext?: boolean;
}) {
  const liveIds = use(LiveToolsContext);
  const busy = use(ChatBusyContext);
  const live = unended && busy;
  const [picked, setPicked] = useState<boolean | null>(forceOpen ? true : null);
  const [tracing, setTracing] = useState(false);
  useEffect(() => { if (forceOpen) setPicked(true); }, [forceOpen]);
  const section = useRef<HTMLElement>(null);
  const { kept, quiet } = useFoldOutOfSight(section, live, picked === null);
  const open = picked ?? (live || kept);
  const id = useId();
  // a turn on screen keeps every call on its own row: folding reads into "Explored" there would turn a row already
  // drawn into another; a turn folded out of sight groups them
  const groups = useMemo(() => groupCalls(messages, liveIds, { explore: !live && !kept }), [messages, liveIds, live, kept]);
  const tally = useMemo(() => tallyCalls(messages, liveIds), [messages, liveIds]);
  const elapsed = useElapsed(startedAt, live);
  const status = useTurnLive(live ? threadId : null);
  const context = useThreadContext(live && showContext ? threadId : null);
  const title = live ? t("advanced.workingFor", { elapsed: formatElapsed(elapsed) }) : label;
  const now = live ? status.label : undefined;
  const tail = status.status?.activity === "command" && "tail" in status.status ? status.status.tail : undefined;
  const Mark = live ? LoaderCircle : tally.failed ? CircleAlert : CircleCheck;
  return (
    <section ref={section} className="adv-turn" data-live={live ? "" : undefined} data-quiet={quiet ? "" : undefined} data-advanced-turn="" data-turn-id={turnId}>
      <div className="adv-turn-bar" data-row={`turn:${turnId}`}>
        <button type="button" className="adv-turn-head" aria-expanded={open} aria-controls={id} onClick={() => setPicked(!open)}>
          <Mark size={14} aria-hidden="true" className={cn("adv-icon", live && "adv-spin", !live && tally.failed > 0 && "adv-failed-text")} />
          <span className={cn("adv-turn-title", live && "adv-shimmer")}>{title}</span>
          {now && <span dir="auto" className="adv-turn-now">{now}</span>}
          <span className="adv-meta">{stepCount(tally.steps)}</span>
          {(tally.added || tally.removed) ? <LineStats added={tally.added} removed={tally.removed} /> : null}
          {tally.failed > 0 && <span className="adv-meta adv-failed-text">{failedCount(tally.failed)}</span>}
          {live && context && (
            <span className="adv-meta adv-context">{context.window
              ? t("advanced.contextOf", { tokens: formatTokens(context.tokens), window: formatTokens(context.window) })
              : t("advanced.context", { tokens: formatTokens(context.tokens) })}</span>
          )}
          <ChevronRight size={13} aria-hidden="true" className="adv-chevron rtl:-scale-x-100" />
        </button>
        {trace && !live && <button type="button" className="adv-trace adv-trace-bar" onClick={() => setTracing(true)} data-testid="view-trace">{t("advanced.viewTrace")}</button>}
      </div>
      {now && <p dir="auto" className="adv-turn-now-line">{now}</p>}
      <Collapse open={open} id={id} className="adv-steps">
        {groups.map((group) => (
          <StepGroupRow key={group.kind === "explore" ? group.id : group.message.id} group={group} threadId={threadId} cancelTool={live ? cancelTool : undefined}
            liveTail={group.kind === "call" && group.view.kind === "command" && group.view.state === "running" ? tail : undefined} />
        ))}
        {trace && !live && <button type="button" className="adv-trace adv-trace-foot" onClick={() => setTracing(true)}>{t("advanced.viewTrace")}</button>}
      </Collapse>
      {tracing && trace && <TraceDialog id={trace.id} at={trace.at} onClose={() => setTracing(false)} />}
    </section>
  );
}

/** A turn that ran on screen stays open once it ends, so the reply landing never pulls the chat around; it folds only
 * once it has scrolled out of sight above, at once and with the scroll moved by what it gave up, so nothing in view
 * moves. A turn the person opened or closed themselves is theirs. */
function useFoldOutOfSight(section: RefObject<HTMLElement | null>, live: boolean, automatic: boolean): { kept: boolean; quiet: boolean } {
  const [kept, setKept] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [wasLive, setWasLive] = useState(live);
  const before = useRef({ height: 0, scroll: 0 });
  // decided in the same render the turn ends in, so no frame draws it folded or regrouped first
  if (wasLive !== live) {
    setWasLive(live);
    if (wasLive && !live && automatic) setKept(true);
  }
  useEffect(() => {
    const box = section.current, scroller = box?.closest(".glass-scroller");
    if (!kept || !automatic || !box || !scroller) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry || entry.isIntersecting || entry.boundingClientRect.bottom > (entry.rootBounds?.top ?? 0)) return;
      before.current = { height: scroller.scrollHeight, scroll: scroller.scrollTop };
      setQuiet(true);
      setKept(false);
    }, { root: scroller });
    watch.observe(box);
    return () => watch.disconnect();
  }, [kept, automatic, section]);
  useLayoutEffect(() => {
    const box = section.current, scroller = box?.closest(".glass-scroller");
    if (!quiet || !box || !scroller) return;
    // absolute, not relative: a view held at the bottom has already been clamped there by the browser
    scroller.scrollTop = before.current.scroll - (before.current.height - scroller.scrollHeight);
    const frame = requestAnimationFrame(() => setQuiet(false));
    return () => cancelAnimationFrame(frame);
  }, [quiet, section]);
  return { kept, quiet };
}

function StepGroupRow({ group, threadId, liveTail, cancelTool }: { group: StepGroup; threadId: string; liveTail?: readonly string[]; cancelTool?: (itemId: string) => void }) {
  if (group.kind === "note") return <div data-mid={group.message.id} className="contents"><p dir="auto" className="adv-note">{group.message.text}</p></div>;
  if (group.kind === "explore") return <ExploreGroup items={group.items} threadId={threadId} />;
  const itemId = group.message.tool?.itemId;
  return (
    <div data-mid={group.message.id} className="contents">
      <ToolCallRow view={group.view} source={{ threadId, messageId: group.message.id }} clipped={group.message.tool?.clipped} liveTail={liveTail}
        onCancel={itemId && cancelTool ? () => cancelTool(itemId) : undefined} />
    </div>
  );
}

/** A run of reads, searches and fetches as one line, "Explored 4 files, 2 searches", that opens to each call. */
function ExploreGroup({ items, threadId }: { items: Array<{ message: Message; view: CallView }>; threadId: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const running = items.some((item) => item.view.state === "running");
  const verb = t(running ? "advanced.group.exploring" : "advanced.group.explored");
  const total = items.reduce((sum, item) => sum + (item.view.ms ?? 0), 0);
  const duration = items.some((item) => item.view.ms !== undefined) ? formatDuration(total) : undefined;
  return (
    <div className="adv-call adv-explore" data-state={running ? "running" : "done"} data-call-id={`explore:${items[0]!.message.id}`}>
      <button type="button" className="adv-row" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
        <FolderOpen size={14} aria-hidden="true" className="adv-icon" />
        <span className="adv-main">
          <span className={cn("adv-verb", running && "adv-shimmer")}>{verb}</span>
          <span className="adv-target">{exploreParts(items.map((item) => item.view))}</span>
        </span>
        <span className="adv-stats" />
        <span className="adv-duration">{duration ?? ""}</span>
        <ChevronRight size={13} aria-hidden="true" className="adv-chevron rtl:-scale-x-100" />
      </button>
      <Collapse open={open} id={id} className="adv-nested">
        {items.map((item) => (
          <div key={item.message.id} data-mid={item.message.id} className="contents">
            <ToolCallRow view={item.view} source={{ threadId, messageId: item.message.id }} clipped={item.message.tool?.clipped} />
          </div>
        ))}
      </Collapse>
    </div>
  );
}
