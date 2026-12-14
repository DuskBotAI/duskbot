import { useSyncExternalStore } from "react";

import type { ArtifactsPanelBridge } from "../../../electron/cloud-account.mjs";
import { PAGE_FADE_OUT_MS } from "../../../electron/artifacts-panel-reveal.mjs";
import { desktopMotion } from "@/lib/desktop-motion";
import { reducedMotion } from "@/lib/onboarding";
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
  /** The sidebar shows as its icon rail while the panel is open, to leave the chat its minimum. */
  rail: boolean;
  /**
   * The panel holds the right of the window, in place of the bot's panel and the inbox: from the moment it opens until
   * it has shrunk back after closing. Those columns are never drawn beside it.
   */
  holding: boolean;
  /** The width of the columns it took the place of when it opened, which it grows from. */
  from: number;
  /** The inbox's share of `from`, which it shrinks back to when the inbox returns. */
  fromInbox: number;
  /** Closing: how long the page takes to fade out over the placeholder before the column shrinks. */
  shrinkAfter: number;
}

const WIDTH_KEY = "dusk-artifact-panel-width";
export const PANEL_MIN = 400;
/** The chat keeps at least this much, so its composer stays usable beside the panel. */
export const CHAT_MIN = 440;
/** The sidebar's icon rail, the narrowest it gets while the panel is open. */
const SIDEBAR_RAIL = 80;
const SIDEBAR = "[data-sidebar-root]";
const PANEL_MAX = 1100;
const SLOT = "[data-artifact-panel]";
/** Columns that can be put away to make room for the panel: a bot's or room's panel, the inbox. */
const COLLAPSIBLE = "[data-panel-slot], [data-inbox-column]";
/** How long the columns put away for the panel take to close, during which the room is counted without them. */
const MAKING_ROOM_MS = 900;
const RIGHT = '[data-panel-slot="open"]';
const INBOX = '[data-inbox-column="open"]';

const IDLE: PanelState = { open: null, seq: 0, rail: false, holding: false, from: 0, fromInbox: 0, shrinkAfter: 0 };
let state: PanelState = IDLE;
let release: ReturnType<typeof setTimeout> | null = null;
let pageOnScreen = false;

/** Whether the artifact's page is drawn over the panel's placeholder now. */
export function notePageShown(on: boolean): void {
  pageOnScreen = on;
}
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

/** What is counted as put away: nothing, the bot's panel and the inbox, or those and the sidebar down to its rail. */
export type PutAway = "nothing" | "panels" | "sidebar";

/**
 * The widest the panel may be in its row: the row's width, less every column that keeps its own width (the sidebar, a
 * bot's panel), less the chat's minimum. The chat is the column that grows; the panel's own slot is left out.
 */
export function panelMaxWidth(slot: Element | null = typeof document === "undefined" ? null : document.querySelector(SLOT), putAway: PutAway = "nothing"): number {
  let row = slot?.parentElement ?? null;
  while (row && getComputedStyle(row).display === "contents") row = row.parentElement;
  if (!slot || !row) return typeof window === "undefined" ? 0 : window.innerWidth - CHAT_MIN;
  // columns can sit in wrappers that lay out as if they were not there (display: contents)
  const items = (parent: Element): Element[] => Array.from(parent.children).flatMap((child) => (getComputedStyle(child).display === "contents" ? items(child) : [child]));
  let fixed = 0;
  for (const child of items(row)) {
    if (child === slot) continue;
    if (putAway !== "nothing" && child.matches(COLLAPSIBLE)) continue;
    const style = getComputedStyle(child);
    if (style.display === "none" || style.position === "absolute" || style.position === "fixed") continue;
    if (Number(style.flexGrow) > 0) continue;
    const width = child.getBoundingClientRect().width;
    fixed += putAway === "sidebar" && child.matches(SIDEBAR) ? Math.min(width, SIDEBAR_RAIL) : width;
  }
  return row.getBoundingClientRect().width - fixed - CHAT_MIN;
}

/** Whether this window can show an artifact beside the chat right now. */
export function panelFits(maxWidth = panelMaxWidth()): boolean {
  return maxWidth >= PANEL_MIN;
}

export type Room = "fits" | "collapse" | "rail" | "none";

/**
 * Whether the panel fits now ("fits"), once the bot's panel or the inbox is put away ("collapse"), once the sidebar is
 * also down to its rail ("rail"), or not even then ("none": the artifact opens in its own window).
 */
export function roomBeside(slot?: Element | null): Room {
  // the bot's panel or the inbox, when open, always gives its place to the artifact: never both on the right
  if (panelFits(panelMaxWidth(slot)) && !rightWidth()) return "fits";
  if (panelFits(panelMaxWidth(slot, "panels"))) return "collapse";
  return panelFits(panelMaxWidth(slot, "sidebar")) ? "rail" : "none";
}

/** Puts the collapsible columns away, and returns what gives back the ones that were open. */
export type RoomMaker = () => (() => void) | void;

let putAway: RoomMaker | null = null;
let giveBack: (() => void) | null = null;
let makingRoomUntil = 0;

/** What puts the collapsible columns away (the app's panel registers it). */
export function setRoomMaker(fn: RoomMaker | null): void {
  putAway = fn;
}

export function makeRoom(room: Room): void {
  if (room !== "collapse" && room !== "rail") return;
  makingRoomUntil = Date.now() + MAKING_ROOM_MS;
  const back = putAway?.();
  if (back && !giveBack) giveBack = back;
  if (room === "rail" && !state.rail) { state = { ...state, rail: true }; emit(); }
}

/** The columns put away for the panel are still closing. */
export const makingRoom = (): boolean => Date.now() < makingRoomUntil;

/** How long until the columns put away for the panel have closed. */
export const roomReadyIn = (): number => Math.max(0, makingRoomUntil - Date.now());

/** The widest the panel may be once the columns being put away for it have closed, so it opens at its width in one go. */
export const panelMaxWidthOnceRoomMade = (slot: Element | null): number => panelMaxWidth(slot, makingRoom() ? (state.rail ? "sidebar" : "panels") : "nothing");

const shownSince = new Map<string, number>();

/** The conversation the person is looking at changed: what lands in it from now on is new to them. */
export function noteThreadShown(threadId: string | undefined, at = Date.now()): void {
  if (threadId && !shownSince.has(threadId)) shownSince.set(threadId, at);
}

export function forgetThreadShown(threadId: string | undefined): void {
  if (threadId) shownSince.delete(threadId);
}

/**
 * A card that just landed opens its artifact by itself: on a desktop with the panel and room for it, in the conversation
 * on screen since before the card landed, unless the person closed the panel there. An update to the artifact already
 * open always moves the panel to it.
 */
export function mayAutoOpen(threadId: string | undefined, at: number, artifactId?: string): boolean {
  if (!panelBridge()) return false;
  // an update to the artifact the panel already shows moves it to the new version
  if (artifactId && state.open?.id === artifactId) return true;
  // a window too narrow even with the side columns put away: a click opens its own window, nothing opens by itself
  if (!mayOpenByItself(threadId) || roomBeside() === "none") return false;
  const since = threadId ? shownSince.get(threadId) : undefined;
  return since !== undefined && at >= since;
}

const widthOf = (selector: string): number => {
  if (typeof document === "undefined") return 0;
  return Array.from(document.querySelectorAll(selector)).reduce((sum, el) => sum + Math.round(el.getBoundingClientRect().width), 0);
};

/** How wide the bot's panel and the inbox are on screen now. */
export const rightWidth = (): number => widthOf(RIGHT) + widthOf(INBOX);

export function showInPanel(artifact: PanelArtifact): void {
  if (artifact.threadId) closedIn.delete(artifact.threadId);
  if (release) { clearTimeout(release); release = null; }
  // measured before the columns it replaces go: it opens at their width, so the right of the window never jumps
  const took = state.holding ? { from: state.from, fromInbox: state.fromInbox } : { from: rightWidth(), fromInbox: widthOf(INBOX) };
  state = { ...state, ...took, open: artifact, seq: state.seq + 1, holding: true };
  emit();
}

/** The person moved to another version inside the panel: the cards in the chat show which one is on screen. */
export function notePanelVersion(id: string, version: number): void {
  if (!state.open || state.open.id !== id || state.open.version === version) return;
  state = { ...state, open: { ...state.open, version } };
  emit();
}

/** `byPerson`: the person closed it, so new artifacts in that conversation wait for a click. */
export function closePanel(byPerson = true): void {
  if (!state.open) return;
  if (byPerson && state.open.threadId) closedIn.add(state.open.threadId);
  const shrinkAfter = pageOnScreen && !reducedMotion() ? PAGE_FADE_OUT_MS : 0;
  pageOnScreen = false;
  state = { ...state, open: null, rail: false, shrinkAfter };
  const back = giveBack;
  giveBack = null;
  emit();
  back?.();
  // it shrinks to the width of what comes back, which takes its place once it is there
  if (release) clearTimeout(release);
  release = setTimeout(releaseRight, reducedMotion() ? 0 : shrinkAfter + desktopMotion().panel.ms + 20);
}

/** The panel has shrunk back: the bot's panel and the inbox take the right of the window again. */
export function releaseRight(): void {
  if (release) { clearTimeout(release); release = null; }
  if (state.open || !state.holding) return;
  state = { ...state, holding: false, from: 0, fromInbox: 0, shrinkAfter: 0 };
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
  state = IDLE;
  pageOnScreen = false;
  if (release) { clearTimeout(release); release = null; }
  closedIn.clear();
  shownSince.clear();
  makingRoomUntil = 0;
  giveBack = null;
}
