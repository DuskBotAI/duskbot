import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { cn } from "@/lib/cn";
import { desktopMotion, desktopMotionVars } from "@/lib/desktop-motion";
import { t } from "@/lib/i18n";
import { useStore } from "@/state/store";
import type { ArtifactsPanelBridge, ArtifactsPanelEvent } from "../../../electron/cloud-account.mjs";
import { openArtifactWindow } from "./artifact-data";
import {
  artifactPanelState, clampPanelWidth, closePanel, panelBridge, panelFits, rememberPanelWidth, storedPanelWidth, useArtifactPanel, type PanelArtifact,
} from "./panel-state";

const KEY_STEP = 24;

const scheme = (): "light" | "dark" => (document.documentElement.dataset.scheme === "dark" ? "dark" : "light");

/** Something modal is up over the app: the docked page would draw over it, so it steps aside until it closes. */
function useCovered(): boolean {
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const check = () => setCovered(Boolean(document.querySelector('[aria-modal="true"]')));
    check();
    const watch = new MutationObserver(check);
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal"] });
    return () => watch.disconnect();
  }, []);
  return covered;
}

/** Where the focus goes back to: the card the artifact was opened from, else the chat box. */
function returnFocus(id: string | null) {
  const cards = id ? document.querySelectorAll<HTMLElement>(`[data-artifact-card="${CSS.escape(id)}"]`) : null;
  const target = cards?.[cards.length - 1] ?? document.querySelector<HTMLElement>("[data-composer-input], textarea");
  target?.focus({ preventScroll: true });
}

/** The fix request the person's "Ask to fix it" sends, in the conversation the artifact came from. */
export function fixMessage(errors: string): string {
  return t("artifacts.panel.fixMessage", { errors: errors.trim() });
}

function PanelSkeleton({ app }: { app: boolean }) {
  return (
    <div aria-hidden="true" data-artifact-panel-skeleton="" className="flex size-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 px-2">
        <span className="size-8 rounded-full bg-ink/[0.05]" />
        <span className="h-3 w-36 rounded-full bg-ink/[0.07]" />
        <span className="h-3 w-14 rounded-full bg-ink/[0.045]" />
        <span className="ms-auto h-7 w-28 rounded-full bg-ink/[0.05]" />
        <span className="size-8 rounded-full bg-ink/[0.05]" />
      </div>
      <div className="min-h-0 flex-1 px-6 pt-8">
        {(app ? [38, 64, 100, 92, 56] : [52, 100, 96, 100, 70, 88]).map((width, index) => (
          <span key={index} className="mb-3 block rounded-full bg-ink/[0.05]" style={{ width: `${width}%`, height: index === 0 ? 18 : 11 }} />
        ))}
        {app && <span className="mt-6 block h-28 rounded-[12px] bg-ink/[0.04]" />}
      </div>
    </div>
  );
}

/**
 * The artifact beside the chat on the desktop: this column holds its room and a resize edge, and main lays the artifacts
 * page over the room it measures here. Opening grows the column from the right; the chat keeps working beside it.
 */
export function ArtifactPanel({ bridge: given }: { bridge?: ArtifactsPanelBridge | null }) {
  const bridge = given === undefined ? panelBridge() : given;
  const { open, seq } = useArtifactPanel();
  const { dispatch } = useStore();
  const covered = useCovered();
  const slot = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 520 : storedPanelWidth(window.innerWidth)));
  const [mounted, setMounted] = useState(Boolean(open));
  const [settled, setSettled] = useState(false);
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const last = useRef<PanelArtifact | null>(open);
  if (open) last.current = open;
  if (open && !mounted) setMounted(true);
  const shownId = open?.id ?? null;

  const place = useCallback(() => {
    if (!bridge) return;
    const el = room.current;
    const on = Boolean(open && el && settled && ready && !covered && !dragging);
    if (!on || !el) { void bridge.place(null).catch(() => {}); return; }
    const rect = el.getBoundingClientRect();
    void bridge.place({ x: rect.left, y: rect.top, width: rect.width, height: rect.height }).catch(() => {});
  }, [bridge, open, settled, ready, covered, dragging]);

  useEffect(() => { if (bridge && !artifactPanelState().open) void bridge.hide().catch(() => {}); }, [bridge]);

  useEffect(() => {
    if (!open || !bridge) return;
    let live = true;
    bridge.open(open.id, open.version, scheme()).then((result) => {
      if (!live) return;
      if (result && "panel" in result && result.panel) setReady(true);
      else closePanel(false);
    }).catch(() => { if (!live) return; closePanel(false); void openArtifactWindow(open.id); });
    return () => { live = false; };
    // seq: the same artifact asked for again (a click on its card) still reaches main, which brings it forward
  }, [bridge, open?.id, open?.version, seq]);

  useEffect(() => { setReady(false); }, [shownId]);

  // the column grows from the right before the page goes in, so the page never rides a moving edge
  useLayoutEffect(() => {
    const el = slot.current;
    if (!el) return;
    if (!open) { setSettled(false); el.style.width = "0px"; return; }
    if (el.style.width === `${width}px`) { setSettled(true); return; }
    el.style.width = "0px";
    void el.offsetWidth;
    const frame = requestAnimationFrame(() => { el.style.width = `${width}px`; });
    const done = setTimeout(() => setSettled(true), desktopMotion().panel.ms + 20);
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
    // width changes while open are set directly (resize), not slid
  }, [Boolean(open), mounted]);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setMounted(false), desktopMotion().panel.ms + 50);
    if (bridge) void bridge.hide().catch(() => {});
    return () => clearTimeout(timer);
  }, [open, bridge]);

  useEffect(() => { place(); }, [place, width]);
  useEffect(() => {
    const el = room.current;
    if (!el) return;
    const watch = new ResizeObserver(() => place());
    watch.observe(el);
    const onResize = () => {
      if (!artifactPanelState().open) return;
      if (!panelFits()) { closePanel(false); return; }
      setWidth((current) => clampPanelWidth(current, window.innerWidth));
    };
    window.addEventListener("resize", onResize);
    return () => { watch.disconnect(); window.removeEventListener("resize", onResize); };
  }, [place, mounted]);

  useEffect(() => {
    if (!bridge) return;
    return bridge.onEvent((event: ArtifactsPanelEvent) => {
      const current = artifactPanelState().open;
      if (event.type === "closed") { closePanel(!event.reason); if (!event.reason) returnFocus(event.id ?? current?.id ?? null); return; }
      if (event.type === "window") { closePanel(false); if (current) void openArtifactWindow(current.id); return; }
      if (event.type === "fix" && current?.botId && event.text) {
        dispatch({ type: "send", botId: current.botId, threadId: current.threadId, text: fixMessage(event.text) });
      }
    });
  }, [bridge, dispatch]);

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
    const move = (moveEvent: PointerEvent) => {
      next = clampPanelWidth(startWidth + (startX - moveEvent.clientX), window.innerWidth);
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
    const next = clampPanelWidth(width + step, window.innerWidth);
    setWidth(next);
    rememberPanelWidth(next);
  };

  if (!bridge || !mounted) return null;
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
        <div ref={room} data-artifact-panel-room={ready ? "ready" : "loading"} className="relative min-w-0 flex-1 overflow-hidden rounded-[14px] bg-panel">
          {(!ready || covered || dragging) && shown && <PanelSkeleton app={shown.kind === "app"} />}
        </div>
      </aside>
      {dragging && <div aria-hidden="true" className="fixed inset-0 z-50 cursor-col-resize" />}
    </div>
  );
}
