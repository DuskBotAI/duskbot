import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { cn } from "@/lib/cn";
import { desktopMotion, desktopMotionVars } from "@/lib/desktop-motion";
import { t } from "@/lib/i18n";
import { useStore } from "@/state/store";
import { closeInbox, currentInboxPanel, openInbox } from "@/state/inbox";
import { useRefsOffered } from "@/lib/mention-refs";
import { usePanelWidth } from "@/lib/panel-wide";
import { ArrowUpRight, ChevronLeft, ChevronRight, MoreHorizontal, X } from "../../icons";
import type { ArtifactsPanelBridge, ArtifactsPanelEvent } from "../../../electron/cloud-account.mjs";
import { openArtifactWindow, setSettingsCloser } from "./artifact-data";
import {
  artifactPanelState, clampPanelWidth, closePanel, forgetThreadShown, noteThreadShown, notePageShown, notePanelVersion, panelBridge, panelFits, panelMaxWidth, panelMaxWidthOnceRoomMade, setRoomMaker, rememberPanelWidth, roomReadyIn, storedPanelWidth, useArtifactPanel, type PanelArtifact,
} from "./panel-state";

const KEY_STEP = 24;
/** The inbox column's usual width, for an inbox opened while the panel held its place. */
const INBOX_WIDTH = 380;

const scheme = (): "light" | "dark" => (document.documentElement.dataset.scheme === "dark" ? "dark" : "light");

const FLOATING = '.menu-surface, .popover-surface, [role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"]';

const overlaps = (a: DOMRect, b: DOMRect) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom && a.width > 0 && a.height > 0;

/**
 * Something is up over the app where the panel is (a modal, or a menu or popover reaching into the panel's room): the
 * docked page would draw over it, so it steps aside until it closes.
 */
export function coveredBy(room: Element | null, doc: Document = document): boolean {
  if (doc.querySelector('[aria-modal="true"]')) return true;
  if (!room) return false;
  const area = room.getBoundingClientRect();
  for (const el of Array.from(doc.querySelectorAll(FLOATING))) {
    if (room.contains(el)) continue;
    if (overlaps(el.getBoundingClientRect(), area)) return true;
  }
  return false;
}

function useCovered(room: RefObject<HTMLDivElement | null>): boolean {
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    let frame = 0;
    const check = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => setCovered(coveredBy(room.current))); };
    setCovered(coveredBy(room.current));
    const watch = new MutationObserver(check);
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal", "class", "style", "data-state"] });
    return () => { watch.disconnect(); cancelAnimationFrame(frame); };
  }, [room]);
  return covered;
}

/** Where the focus goes back to: the card the artifact was opened from, else the chat box. */
function returnFocus(id: string | null) {
  const cards = id ? document.querySelectorAll<HTMLElement>(`[data-artifact-card="${CSS.escape(id)}"]`) : null;
  const target = cards?.[cards.length - 1] ?? document.querySelector<HTMLElement>("[data-composer-input], textarea");
  target?.focus({ preventScroll: true });
}

/**
 * What "Ask to fix it" sends: one line in the person's words, then the preview's own report, quoted as what the app
 * said rather than as something the person wrote.
 */
export function fixMessage(report: string, title: string, version?: number): string {
  const errors = report.split("\n").map((line) => line.trim()).filter((line) => line.startsWith("- ")).map((line) => line.slice(2).replace(/\s*\(line \d+\)$/, ""));
  const said = errors.length ? errors : [report.trim()];
  const ask = version ? t("artifacts.panel.fixAskVersion", { title, n: version }) : t("artifacts.panel.fixAsk", { title });
  return `${ask}\n\n${t("artifacts.panel.fixReport")}\n${said.map((line) => `> ${line}`).join("\n")}`;
}

/**
 * What the panel shows until the artifact's page has drawn, and again while the page fades out on close: the page's own
 * bar (close, title, version, its controls) and the shape of its body, laid where the page lays them and on its grounds,
 * so the page comes in over it without anything moving.
 */
function PanelSkeleton({ artifact, onClose }: { artifact: PanelArtifact; onClose: () => void }) {
  const app = artifact.kind === "app";
  return (
    <div data-artifact-panel-skeleton="" className="flex size-full flex-col bg-app">
      <div className="flex h-12 shrink-0 items-center gap-1 px-2">
        <button type="button" aria-label={t("artifacts.panel.close")} onClick={onClose} className="dusk-press inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.06] hover:text-ink">
          <X size={17} aria-hidden="true" />
        </button>
        <span dir="auto" className="min-w-0 truncate px-1.5 text-[14.5px] font-medium text-ink">{artifact.title}</span>
        {artifact.version > 1 && (
          <span aria-hidden="true" className="flex shrink-0 items-center text-ink-secondary">
            <span className="ms-1 me-2 h-4 w-px bg-ink/10" />
            <span className="inline-flex size-7 items-center justify-center"><ChevronLeft size={15} /></span>
            <span className="px-1.5 text-[13px] font-medium tabular-nums text-ink">v{artifact.version}</span>
            <span className="inline-flex size-7 items-center justify-center opacity-40"><ChevronRight size={15} /></span>
          </span>
        )}
        <span aria-hidden="true" className="ms-auto flex shrink-0 items-center gap-1.5 text-ink-secondary">
          <span className="inline-flex size-8 items-center justify-center"><ArrowUpRight size={16} /></span>
          <span className="inline-flex h-8 items-center rounded-full bg-ink px-3.5 text-[13px] font-medium text-app">{t("artifacts.panel.share")}</span>
          <span className="inline-flex size-8 items-center justify-center"><MoreHorizontal size={17} /></span>
        </span>
      </div>
      <div aria-hidden="true" className={cn("min-h-0 flex-1", app && "bg-panel")}>
        <div className="mx-auto w-full max-w-[640px] px-6 pt-12">
          {(app ? [44, 72, 100, 94, 60] : [52, 100, 96, 100, 70, 88]).map((width, index) => (
            <span key={index} className="block rounded-full bg-ink/[0.05]" style={{ width: `${width}%`, height: index === 0 ? 22 : 12, marginBottom: index === 0 ? 14 : index === 1 ? 32 : 12 }} />
          ))}
          {app && <span className="mt-8 block h-24 rounded-[12px] bg-ink/[0.04]" />}
        </div>
      </div>
    </div>
  );
}

/**
 * The artifact beside the chat on the desktop: this column holds its room and a resize edge, and main lays the artifacts
 * page over the room it measures here. It takes the place of the bot's panel and the inbox (`back`: which of them come
 * back once it closes): it grows from their width to its own, and shrinks back to the width of what returns. The chat
 * keeps working beside it.
 */
export function ArtifactPanel({ bridge: given, threadId, back }: { bridge?: ArtifactsPanelBridge | null; threadId?: string; back?: { panel: boolean; inbox: boolean } }) {
  const bridge = given === undefined ? panelBridge() : given;
  const { open, seq, holding, fromInbox } = useArtifactPanel();
  const sideWidth = usePanelWidth();
  const backWidth = (back?.panel ? sideWidth : 0) + (back?.inbox ? fromInbox || INBOX_WIDTH : 0);
  const { state: app, dispatch } = useStore();
  const appNow = useRef(app);
  appNow.current = app;
  const refsOffered = useRefsOffered().refs;
  const [failed, setFailed] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [theme, setTheme] = useState(scheme);
  const [retry, setRetry] = useState(0);
  const slot = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const covered = useCovered(room);
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 520 : storedPanelWidth(panelMaxWidth(), window.innerWidth)));
  const maxWidth = () => panelMaxWidth(slot.current);
  const mounted = Boolean(open) || holding;
  const [settled, setSettled] = useState(false);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const last = useRef<PanelArtifact | null>(open);
  if (open) last.current = open;
  const shownId = open?.id ?? null;

  const place = useCallback(() => {
    if (!bridge) return;
    const el = room.current;
    const on = Boolean(open && el && settled && ready && !covered && !dragging && !failed);
    if (!on || !el) { void bridge.place(null).catch(() => {}); return; }
    const rect = el.getBoundingClientRect();
    void bridge.place({ x: rect.left, y: rect.top, width: rect.width, height: rect.height }).catch(() => {});
  }, [bridge, open, settled, ready, covered, dragging, failed]);

  useEffect(() => { if (bridge && !artifactPanelState().open) void bridge.hide().catch(() => {}); }, [bridge]);

  useEffect(() => {
    if (!open || !bridge) return;
    let live = true;
    bridge.open(open.id, open.version, theme, retry > 0).then((result) => {
      if (!live) return;
      if (result && "panel" in result && result.panel) setReady(true);
      else closePanel(false);
    }).catch(() => { if (!live) return; closePanel(false); void openArtifactWindow(open.id); });
    return () => { live = false; };
    // seq: the same artifact asked for again (a click on its card) still reaches main, which brings it forward; theme:
    // the app's light or dark changed, and the page follows; retry: Try again after a failed load
  }, [bridge, open?.id, open?.version, seq, theme, retry]);

  useEffect(() => { setReady(false); setFailed(false); setLegacy(false); notePageShown(false); }, [shownId, retry]);

  useEffect(() => {
    const root = document.documentElement;
    const watch = new MutationObserver(() => setTheme(scheme()));
    watch.observe(root, { attributes: true, attributeFilter: ["data-scheme"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    setRoomMaker(() => {
      const { settingsOpen, selectedId, botSettingsSection } = appNow.current;
      const inbox = currentInboxPanel();
      dispatch({ type: "toggleSettings", open: false });
      closeInbox();
      if (!settingsOpen && !inbox.open) return;
      // the artifact closing gives back the bot's panel and the inbox it put away, if nothing has opened them since
      return () => {
        const now = appNow.current;
        if (settingsOpen && !now.settingsOpen && now.selectedId === selectedId) dispatch({ type: "toggleSettings", open: true, section: botSettingsSection });
        if (inbox.open && !currentInboxPanel().open) openInbox(inbox.reading ? { reading: inbox.reading } : {});
      };
    });
    setSettingsCloser(() => dispatch({ type: "toggleAppSettings", open: false }));
    return () => { setRoomMaker(null); setSettingsCloser(null); };
  }, [dispatch]);

  useEffect(() => {
    noteThreadShown(threadId);
    return () => forgetThreadShown(threadId);
  }, [threadId]);

  // another conversation: the artifact it showed belongs to the last one
  useEffect(() => {
    const current = artifactPanelState().open;
    if (current?.threadId && threadId && current.threadId !== threadId) closePanel(false);
  }, [threadId]);

  useEffect(() => {
    if (!failed) return;
    const again = () => { setFailed(false); setRetry((n) => n + 1); };
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [failed]);

  // the column grows to its width before the page goes in, so the page never rides a moving edge
  useLayoutEffect(() => {
    const el = slot.current;
    if (!el) return;
    if (!open) { setSettled(false); return; }
    if (el.style.width === `${width}px`) { setSettled(true); return; }
    // the width it keeps once the columns put away for it have closed, so it grows to it in one go
    const target = storedPanelWidth(panelMaxWidthOnceRoomMade(el), window.innerWidth);
    if (target !== width) setWidth(target);
    // it starts at the width of the columns it takes the place of; reopened while shrinking back, from where it is
    if (!el.getBoundingClientRect().width) {
      el.style.transitionProperty = "none";
      el.style.width = `${artifactPanelState().from}px`;
      void el.offsetWidth;
      el.style.transitionProperty = "";
    }
    const frame = requestAnimationFrame(() => { el.style.width = `${target}px`; });
    const done = setTimeout(() => setSettled(true), desktopMotion().panel.ms + 20);
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
    // width changes while open are set directly (resize), not slid
  }, [Boolean(open), mounted]);

  // closing: the page goes at once, and the column shrinks to the width of what comes back in its place
  useEffect(() => {
    if (!open && bridge) void bridge.hide().catch(() => {});
  }, [open, bridge]);
  useLayoutEffect(() => {
    const el = slot.current;
    if (!el || open || !holding) return;
    // the page fades out over the placeholder where it is first, then the column shrinks
    const shrink = () => { el.style.width = `${backWidth}px`; };
    const wait = artifactPanelState().shrinkAfter;
    if (!wait) { shrink(); return; }
    const timer = setTimeout(shrink, wait);
    return () => clearTimeout(timer);
  }, [open, holding, backWidth]);

  // the person opened the bot's panel or the inbox while the artifact held their place: they take it back
  const wantsRight = Boolean(back?.panel || back?.inbox);
  const wanted = useRef(wantsRight);
  useEffect(() => {
    const was = wanted.current;
    wanted.current = wantsRight;
    if (wantsRight && !was && artifactPanelState().open) closePanel(false);
  }, [wantsRight]);

  // the width it was clamped to while room was still being made: once the room is there, it takes the width it keeps
  useEffect(() => {
    if (!open) return;
    const wait = roomReadyIn();
    if (!wait) return;
    const timer = setTimeout(() => setWidth(storedPanelWidth(maxWidth(), window.innerWidth)), wait + 50);
    return () => clearTimeout(timer);
  }, [open?.id, seq]);

  useEffect(() => { place(); }, [place, width]);
  useEffect(() => {
    const el = room.current;
    if (!el) return;
    // the window, the sidebar or a bot's panel changing size: the chat keeps its minimum, or the panel steps aside
    const refit = () => {
      place();
      if (!artifactPanelState().open || !slot.current) return;
      // while the columns put away for it are still closing they are counted as gone; any other squeeze (the person
      // opened the bot's panel) closes it, as the person's latest move wins
      const most = panelMaxWidthOnceRoomMade(slot.current);
      if (!panelFits(most)) { closePanel(false); return; }
      setWidth((current) => (current > most ? clampPanelWidth(current, most) : current));
    };
    const watch = new ResizeObserver(refit);
    watch.observe(el);
    const row = slot.current?.parentElement;
    if (row) { watch.observe(row); for (const child of Array.from(row.children)) watch.observe(child); }
    window.addEventListener("resize", refit);
    return () => { watch.disconnect(); window.removeEventListener("resize", refit); };
  }, [place, mounted]);

  useEffect(() => {
    if (!bridge) return;
    return bridge.onEvent((event: ArtifactsPanelEvent) => {
      const current = artifactPanelState().open;
      if (event.type === "closed") { closePanel(!event.reason); if (!event.reason) returnFocus(event.id ?? current?.id ?? null); return; }
      if (event.type === "window") { closePanel(false); if (current) void openArtifactWindow(current.id); return; }
      if (event.type === "version") { notePanelVersion(event.id, event.v); return; }
      if (event.type === "failed") { setFailed(true); return; }
      if (event.type === "legacy") { setLegacy(true); return; }
      if (event.type === "shown") { if (event.id === artifactPanelState().open?.id) notePageShown(true); return; }
      if (event.type === "fix" && current?.botId && event.text) {
        dispatch({ type: "send", botId: current.botId, threadId: current.threadId, text: fixMessage(event.text, current.title, event.v ?? current.version), ...(refsOffered ? { refs: [{ kind: "artifact" as const, id: current.id }] } : {}) });
      }
    });
  }, [bridge, dispatch, refsOffered]);

  useEffect(() => {
    const el = slot.current;
    if (el && open && settled) el.style.width = `${width}px`;
  }, [width, open, settled]);

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const startX = event.clientX, startWidth = width;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    setDragging(true);
    let next = startWidth;
    const most = maxWidth();
    const move = (moveEvent: PointerEvent) => {
      next = clampPanelWidth(startWidth + (startX - moveEvent.clientX), most);
      setWidth(next);
    };
    const end = () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      setDragging(false);
      rememberPanelWidth(next);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
  };

  const keyResize = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowLeft" ? KEY_STEP : event.key === "ArrowRight" ? -KEY_STEP : 0;
    if (event.key === "Escape") { event.preventDefault(); closePanel(true); returnFocus(last.current?.id ?? null); return; }
    if (!step) return;
    event.preventDefault();
    const next = clampPanelWidth(width + step, maxWidth());
    setWidth(next);
    rememberPanelWidth(next);
  };

  if (!bridge) return null;
  if (!mounted) return <div ref={slot} data-artifact-panel="idle" aria-hidden="true" style={{ width: 0 }} className="shrink-0 max-md:hidden" />;
  const shown = last.current;
  const slide = desktopMotionVars(desktopMotion());
  return (
    <div
      ref={slot}
      data-artifact-panel={open ? "open" : "closing"}
      inert={!open}
      style={{ transitionDuration: slide["--dm-panel-ms"], transitionTimingFunction: slide["--dm-panel-ease"] }}
      className="relative h-full w-0 shrink-0 overflow-hidden transition-[width] motion-reduce:transition-none max-md:hidden"
    >
      <aside
        aria-label={shown ? t("artifacts.panel.label", { title: shown.title }) : undefined}
        className="absolute inset-y-0 left-0 flex bg-app py-2 pe-2"
        style={{ width }}
      >
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t("artifacts.panel.resize")}
          aria-valuenow={width}
          aria-valuemin={400}
          tabIndex={0}
          data-artifact-panel-edge=""
          onPointerDown={startDrag}
          onKeyDown={keyResize}
          className="group relative w-2 shrink-0 cursor-col-resize touch-none outline-none"
        >
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-[30%] start-[3px] w-[2px] rounded-full bg-ink/[0.12] opacity-0 transition-opacity duration-(--dusk-duration-normal) ease-(--dusk-ease-out) group-focus-within:opacity-100 touch:opacity-100 [@media(hover:hover)]:group-hover:opacity-100",
              dragging && "opacity-100",
            )}
          />
        </div>
        <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-[14px] bg-panel">
          {legacy && shown && (
            <div data-artifact-panel-legacy="" className="flex h-11 shrink-0 items-center gap-2 ps-1.5 pe-3">
              <button type="button" aria-label={t("artifacts.panel.close")} onClick={() => { closePanel(true); returnFocus(shown.id); }} className="dusk-press inline-flex size-8 items-center justify-center rounded-full text-ink-secondary transition-[background-color,color] duration-(--dusk-duration-normal) ease-(--dusk-ease-out) hover:bg-ink/[0.06] hover:text-ink">
                <X size={16} aria-hidden="true" />
              </button>
              <span dir="auto" className="min-w-0 truncate text-[13px] font-medium text-ink">{shown.title}</span>
            </div>
          )}
          <div ref={room} data-artifact-panel-room={failed ? "failed" : ready ? "ready" : "loading"} className="relative min-h-0 flex-1">
            {failed && shown ? (
              <div role="alert" className="flex size-full flex-col items-center justify-center gap-1 px-6 pb-[8%] text-center">
                <p className="text-[14px] font-medium leading-5 text-ink">{t("artifacts.panel.failedTitle")}</p>
                <p className="max-w-[320px] text-pretty text-[13px] leading-[18px] text-ink-secondary">{t("artifacts.panel.failedBody")}</p>
                <button type="button" onClick={() => { setFailed(false); setRetry((n) => n + 1); }} className="ui-button ui-button-primary mt-3">{t("artifacts.panel.retry")}</button>
              </div>
            ) : shown ? <PanelSkeleton artifact={shown} onClose={() => { closePanel(true); returnFocus(shown.id); }} /> : null}
          </div>
        </div>
      </aside>
      {dragging && <div aria-hidden="true" className="fixed inset-0 z-50 cursor-col-resize" />}
    </div>
  );
}
