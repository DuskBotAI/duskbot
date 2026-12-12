import { useSyncExternalStore } from "react";

import type { ArtifactsPanelBridge } from "../../../electron/cloud-account.mjs";
import type { ChatArtifactCard } from "./artifact-data";

/** The artifact docked beside the chat, and the conversation it was opened from (where "Ask to fix it" goes). */
export interface PanelArtifact {
  id: string;
  title: string;
  kind: ChatArtifactCard["kind"];
  version: number;
  botId?: string;
  threadId?: string;
}

interface PanelState {
  open: PanelArtifact | null;
  /** Bumped on every open, so asking for the same artifact again still reaches the panel. */
  seq: number;
}

const WIDTH_KEY = "dusk-artifact-panel-width";
export const PANEL_MIN = 400;
/** The chat keeps at least this much, so its composer stays usable beside the panel. */
export const CHAT_MIN = 480;
const PANEL_MAX = 1100;
const SLOT = "[data-artifact-panel]";

let state: PanelState = { open: null, seq: 0 };
const listeners = new Set<() => void>();
/** Conversations whose panel the person closed: a new artifact there no longer opens it by itself. */
const closedIn = new Set<string>();

const emit = () => { for (const listener of listeners) listener(); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => listeners.delete(listener); };

export function useArtifactPanel(): PanelState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export const artifactPanelState = (): PanelState => state;

export function panelBridge(desktop: Window["duskDesktop"] = typeof window === "undefined" ? undefined : window.duskDesktop): ArtifactsPanelBridge | null {
  if (!desktop || desktop.remoteClient?.active) return null;
  return desktop.cloudAccount?.artifactsPanel ?? null;
}

/**
 * The widest the panel may be in its row: the row's width, less every column that keeps its own width (the sidebar, a
 * bot's panel), less the chat's minimum. The chat is the column that grows; the panel's own slot is left out.
 */
export function panelMaxWidth(slot: Element | null = typeof document === "undefined" ? null : document.querySelector(SLOT)): number {
  let row = slot?.parentElement ?? null;
  while (row && getComputedStyle(row).display === "contents") row = row.parentElement;
  if (!slot || !row) return typeof window === "undefined" ? 0 : window.innerWidth - CHAT_MIN;
  // columns can sit in wrappers that lay out as if they were not there (display: contents)
  const items = (parent: Element): Element[] => Array.from(parent.children).flatMap((child) => (getComputedStyle(child).display === "contents" ? items(child) : [child]));
  let fixed = 0;
  for (const child of items(row)) {
    if (child === slot) continue;
    const style = getComputedStyle(child);
    if (style.display === "none" || style.position === "absolute" || style.position === "fixed") continue;
    if (Number(style.flexGrow) > 0) continue;
    fixed += child.getBoundingClientRect().width;
  }
  return row.getBoundingClientRect().width - fixed - CHAT_MIN;
}

/** Whether this window can show an artifact beside the chat right now. */
export function panelFits(maxWidth = panelMaxWidth()): boolean {
  return maxWidth >= PANEL_MIN;
}

export function showInPanel(artifact: PanelArtifact): void {
  if (artifact.threadId) closedIn.delete(artifact.threadId);
  state = { open: artifact, seq: state.seq + 1 };
  emit();
}

/** The person moved to another version inside the panel: the cards in the chat show which one is on screen. */
export function notePanelVersion(id: string, version: number): void {
  if (!state.open || state.open.id !== id || state.open.version === version) return;
  state = { open: { ...state.open, version }, seq: state.seq };
  emit();
}

/** `byPerson`: the person closed it, so new artifacts in that conversation wait for a click. */
export function closePanel(byPerson = true): void {
  if (!state.open) return;
  if (byPerson && state.open.threadId) closedIn.add(state.open.threadId);
  state = { open: null, seq: state.seq };
  emit();
}

export function mayOpenByItself(threadId: string | undefined): boolean {
  return !threadId || !closedIn.has(threadId);
}

export function storedPanelWidth(maxWidth: number, windowWidth: number): number {
  let saved = NaN;
  try { saved = Number(localStorage.getItem(WIDTH_KEY)); } catch {}
  return clampPanelWidth(Number.isFinite(saved) && saved > 0 ? saved : Math.round(windowWidth * 0.46), maxWidth);
}

/** `maxWidth` from panelMaxWidth: the chat never gets less than its minimum. */
export function clampPanelWidth(width: number, maxWidth: number): number {
  return Math.round(Math.max(PANEL_MIN, Math.min(width, maxWidth, PANEL_MAX)));
}

export function rememberPanelWidth(width: number): void {
  try { localStorage.setItem(WIDTH_KEY, String(Math.round(width))); } catch {}
}

export function resetArtifactPanelForTests(): void {
  state = { open: null, seq: 0 };
  closedIn.clear();
}
