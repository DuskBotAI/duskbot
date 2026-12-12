import { useEffect, useState } from "react";

/**
 * The desktop app's artifact side panel. It loads `/a/<id>#v=<n>&theme=<light|dark>` with this user-agent token, and
 * listens for top-frame navigations to `/__panel/*` on this origin, which it intercepts and never loads.
 */
export const PANEL_UA_TOKEN = " DuskArtifactsPanel/1";
const FIX_TEXT_MAX = 6000;

export function detectPanel(userAgent: string, search: string): boolean {
  return userAgent.includes(PANEL_UA_TOKEN) || new URLSearchParams(search).get("panel") === "1";
}

export const panelMode = typeof navigator !== "undefined" && typeof location !== "undefined" && detectPanel(navigator.userAgent, location.search);

export interface PanelHash { v: number | null; theme: "light" | "dark" | null }

export function readPanelHash(hash: string): PanelHash {
  const query = new URLSearchParams(hash.replace(/^#/, ""));
  const v = Number(query.get("v"));
  const theme = query.get("theme");
  return { v: Number.isInteger(v) && v > 0 ? v : null, theme: theme === "light" || theme === "dark" ? theme : null };
}

export const currentPanelHash = (): PanelHash => readPanelHash(typeof location === "undefined" ? "" : location.hash);

const PANEL_HASH_WRITTEN = "dusk-panel-hash";

/**
 * In the panel, the version on screen is kept in the address, so the app sees which one shows: a card asking for the
 * version that is already in the address would otherwise change nothing while the person looks at another.
 */
export function writePanelVersion(n: number, enabled = panelMode): void {
  if (!enabled || typeof location === "undefined") return;
  const query = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (query.get("v") === String(n)) return;
  query.set("v", String(n));
  history.replaceState(history.state, "", `${location.pathname}${location.search}#${query.toString()}`);
  dispatchEvent(new Event(PANEL_HASH_WRITTEN));
}

export function usePanelHash(): PanelHash {
  const [hash, setHash] = useState(currentPanelHash);
  useEffect(() => {
    const on = () => setHash((prev) => {
      const next = currentPanelHash();
      return next.v === prev.v && next.theme === prev.theme ? prev : next;
    });
    addEventListener("hashchange", on);
    addEventListener(PANEL_HASH_WRITTEN, on);
    return () => { removeEventListener("hashchange", on); removeEventListener(PANEL_HASH_WRITTEN, on); };
  }, []);
  return hash;
}

export function panelFixPath(version: number, text: string): string {
  return `/__panel/fix?v=${version}&text=${encodeURIComponent(text.slice(0, FIX_TEXT_MAX))}`;
}

export const closePanel = () => location.assign("/__panel/close");
export const openPanelWindow = () => location.assign("/__panel/window");
export const askPanelToFix = (version: number, text: string) => location.assign(panelFixPath(version, text));

const EDITABLE = "input, textarea, select, [contenteditable=''], [contenteditable='true'], .cm-editor, .ProseMirror";

/** Escape closes the panel only when nothing on the page wants it first: a field, an editor, a dialog, menu or popover. */
export function escapeClosesPanel(e: Pick<KeyboardEvent, "key" | "defaultPrevented" | "target" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">, doc: Document): boolean {
  if (e.key !== "Escape" || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return false;
  const target = e.target instanceof Element ? e.target : doc.activeElement;
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest(EDITABLE))) return false;
  if (doc.querySelector("dialog[open], [aria-haspopup][aria-expanded='true'], [role=menu], [role=dialog]")) return false;
  return !doc.fullscreenElement;
}

export function usePanelEscape(enabled = panelMode) {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (!escapeClosesPanel(e, document)) return;
      e.preventDefault();
      closePanel();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [enabled]);
}
