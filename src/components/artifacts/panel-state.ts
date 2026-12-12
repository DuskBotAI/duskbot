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
export const CHAT_MIN = 420;
/** Below this the window has no room beside the chat, and an artifact opens in its own window instead. */
export const PANEL_ROOM = PANEL_MIN + CHAT_MIN + 220;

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

/** Whether this window can show an artifact beside the chat right now. */
export function panelFits(width = typeof window === "undefined" ? 0 : window.innerWidth): boolean {
  return width >= PANEL_ROOM;
}

export function showInPanel(artifact: PanelArtifact): void {
  if (artifact.threadId) closedIn.delete(artifact.threadId);
  state = { open: artifact, seq: state.seq + 1 };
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

export function storedPanelWidth(windowWidth: number): number {
  let saved = NaN;
  try { saved = Number(localStorage.getItem(WIDTH_KEY)); } catch {}
  return clampPanelWidth(Number.isFinite(saved) && saved > 0 ? saved : Math.round(windowWidth * 0.46), windowWidth);
}

export function clampPanelWidth(width: number, windowWidth: number): number {
  return Math.round(Math.max(PANEL_MIN, Math.min(width, windowWidth - CHAT_MIN, 1100)));
}

export function rememberPanelWidth(width: number): void {
  try { localStorage.setItem(WIDTH_KEY, String(Math.round(width))); } catch {}
}

export function resetArtifactPanelForTests(): void {
  state = { open: null, seq: 0 };
  closedIn.clear();
}
