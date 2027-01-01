import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type DependencyList,
  type PointerEvent,
  type TouchEvent,
  type WheelEvent,
} from "react";
import { BOTTOM_FOLLOW_THRESHOLD, shouldResumeBottomFollow, useBottomFollowResize } from "@/lib/bottom-follow";
import { useFocusMessage } from "@/lib/focus-message";
import {
  PAGE_SHARE,
  PHONE_TRANSCRIPT_WINDOW_SIZE,
  TRANSCRIPT_WINDOW_SIZE,
  boundedWindow,
  expandWindowStart,
  focusWindowRange,
  followWindowStart,
  laterWindow,
  olderPageWindow,
  resolveTranscriptWindow,
  tailWindowStart,
} from "@/lib/transcript-window";
import type { TranscriptPieces } from "@/lib/transcript-pieces";
import { reducedMotion } from "@/lib/onboarding";
import { pacedMs, pacedOut } from "@/lib/motion-speed";
import { PHONE_SEND_FLOW, sendRowsEase, useArrivalFlow } from "@/hooks/use-arrival-flow";
import { useStore } from "@/state/store";
import { phoneApp } from "@/lib/store-app";
import { isOptimisticId, optimisticMessageId, sentHereLately } from "@/state/optimistic-id";

export const AUTO_EXPAND_TOP_THRESHOLD = 250;
const UNREAD_LINE_GAP = 12;

/** A row's drawn box: a `display: contents` row has none of its own, so its last drawn child stands for it, the
 * message itself rather than a day line or stamp above it, which a page landing above can take away. */
function rowBox(row: Element, depth = 0): DOMRect | null {
  const box = row.getBoundingClientRect();
  if (box.height > 0 || box.width > 0) return box;
  if (depth >= 3) return null;
  for (let child = row.lastElementChild; child; child = child.previousElementSibling) {
    const inner = rowBox(child, depth + 1);
    if (inner) return inner;
  }
  return null;
}

/** A chat's rows: its messages, and the lines that stand for several folded steps. */
const ROWS = "[data-mid], [data-row]";
const rowId = (row: HTMLElement) => row.dataset.mid ?? row.dataset.row;
const rowSelector = (id: string) => `[${/^(turn|run):/.test(id) ? "data-row" : "data-mid"}=${JSON.stringify(id)}]`;

/** `at` is the row's top in the scroller's content, so neither scrolling nor the column drawn `lift` px above its place
 * moves it: only rows above it mounting, going or changing height do. */
type ScrollAnchor = { key: string; height: number; scroll: number; id?: string; at?: number; edge: "top" | "bottom" };

const contentOrigin = (el: HTMLElement, lift: number) => el.getBoundingClientRect().top - el.scrollTop - lift;

/** The first (or last, when paging forward) row on screen and where it sits, so a page of rows mounted or let go above
 * or below keeps it in place. */
function scrollAnchor(el: HTMLElement, key: string, edge: "top" | "bottom" = "top", lift = 0): ScrollAnchor {
  const anchor: ScrollAnchor = { key, height: el.scrollHeight, scroll: el.scrollTop, edge };
  if (typeof el.querySelectorAll !== "function") return anchor;
  const rect = el.getBoundingClientRect();
  const origin = contentOrigin(el, lift);
  const rows = el.querySelectorAll<HTMLElement>(ROWS);
  if (edge === "bottom") {
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i]!;
      const box = rowBox(row);
      if (!box || box.top >= rect.bottom) continue;
      return { ...anchor, id: rowId(row), at: box.top - origin };
    }
    return anchor;
  }
  for (const row of rows) {
    const box = rowBox(row);
    if (!box || box.bottom <= rect.top) continue;
    return { ...anchor, id: rowId(row), at: box.top - origin };
  }
  return anchor;
}

/** How far the anchor's row moved down the content, or null once it is no longer mounted. */
function rowShift(el: HTMLElement, anchor: ScrollAnchor, lift: number): number | null {
  const row = anchor.id && anchor.at !== undefined ? el.querySelector(rowSelector(anchor.id)) : null;
  const box = row && rowBox(row);
  return box ? box.top - contentOrigin(el, lift) - anchor.at! : null;
}

function anchorShift(el: HTMLElement, anchor: ScrollAnchor, lift: number): number {
  // If a forward page dropped the only visible anchor row, stay put rather than slamming scrollTop to 0.
  return rowShift(el, anchor, lift) ?? (anchor.edge === "bottom" ? 0 : el.scrollHeight - anchor.height);
}

/** WebKit on iOS drops a scrollTop written while a finger or a fling is moving the list (the fling carries on from where
 * it was), so there the content is drawn shifted until the list comes to rest. */
const scrollWritesLostMidFling = () =>
  globalThis.document?.documentElement?.dataset?.mobileApp === "ios" || /iP(hone|ad|od)/.test(globalThis.navigator?.userAgent ?? "");
const FLING_REST_MS = 120;

/** Jump to latest glides like a position change: --duration-fast and --ease-smooth-out, paced like every other move. */
const JUMP_MS = 250;
const JUMP_EASE = [0.22, 1, 0.36, 1] as const;
/** From further up than this many screens the glide starts this far above the end, so it never streams past everything. */
const JUMP_SCREENS = 3;

/** y of the cubic-bezier `curve` at progress `t`, x solved by bisection. */
export function easeAt(curve: readonly [number, number, number, number], t: number): number {
  const [x1, y1, x2, y2] = curve;
  const at = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let low = 0, high = 1, s = t;
  for (let i = 0; i < 24; i++) {
    s = (low + high) / 2;
    if (at(x1, x2, s) < t) low = s;
    else high = s;
  }
  return at(y1, y2, s);
}

const SCROLL_KEYS = new Set(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", " "]);
const WIDGETS_WITH_OWN_ARROW_KEYS = '[role="menu"], [role="menubar"], [role="listbox"], [role="tree"], [role="grid"], [role="tablist"], [role="radiogroup"], [role="slider"], select, [contenteditable="true"]';

export function useTranscriptViewport<T extends { id: string; role?: string; sendId?: string }>({
  ownerId,
  threadId,
  messages,
  pinOn,
  transcriptShown = true,
  hasMore = false,
  latestVisibleIndex,
  pieces = null,
}: {
  ownerId: string;
  threadId: string;
  messages: readonly T[];
  pinOn: DependencyList;
  transcriptShown?: boolean;
  hasMore?: boolean;
  latestVisibleIndex?: number;
  /** When set, the window counts and pages by what the transcript draws, and never cuts a piece in two. */
  pieces?: TranscriptPieces<T> | null;
}) {
  const { state, dispatch } = useStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  // wraps the transcript column: it clips the column while arrivals move it, so the scroll range never includes them
  const clipRef = useRef<HTMLDivElement>(null);
  const topSentinelRef = useRef<HTMLDivElement>(null);

  // Follow breaks only on an upward user gesture: content growth flickers "at bottom" false for a frame.
  const [follow, setFollow] = useState(true);
  const followRef = useRef(true);
  const previousScrollTop = useRef(0);
  const touchY = useRef(0);
  const touchX = useRef(0);

  const viewportMessages = pieces?.leads ?? messages;
  const pieceOf = (id: string | undefined) => {
    if (id === undefined) return undefined;
    const at = pieces ? pieces.index.get(id) ?? -1 : messages.findIndex((message) => message.id === id);
    return at < 0 ? undefined : at;
  };

  const transcriptKey = `${ownerId}:${threadId}`;
  const windowSize = phoneApp() ? PHONE_TRANSCRIPT_WINDOW_SIZE : TRANSCRIPT_WINDOW_SIZE;
  const mountedRows = windowSize;
  const pageRows = windowSize * PAGE_SHARE;
  const tailStart = Math.min(
    tailWindowStart(viewportMessages.length, windowSize),
    latestVisibleIndex !== undefined && !pieces ? latestVisibleIndex : Infinity,
  );
  const [transcriptWindow, setTranscriptWindow] = useState<{
    key: string;
    start: number;
    end: number | null;
  }>(() => ({
    key: transcriptKey,
    start: tailStart,
    end: null,
  }));
  const switched = transcriptWindow.key !== transcriptKey;
  /** The pieces on screen and half a screen either side of it stay, however little the ones a page step brings in draw. */
  const keepShown = (range: { start: number; end: number | null }) => {
    const el = scrollRef.current;
    if (!el || typeof el.querySelectorAll !== "function") return range;
    const rect = el.getBoundingClientRect();
    const room = el.clientHeight / 2;
    let { start, end } = range;
    for (const row of el.querySelectorAll<HTMLElement>(ROWS)) {
      const piece = pieceOf(rowId(row));
      const box = piece === undefined ? null : rowBox(row);
      if (!box || box.bottom <= rect.top - room) continue;
      if (box.top >= rect.bottom + room) break;
      start = Math.min(start, piece!);
      if (end !== null) end = Math.max(end, piece! + 1);
    }
    return { start, end: end !== null && end >= viewportMessages.length ? null : end };
  };
  const olderFrom = useRef<string | null>(null);
  const landed = olderFrom.current !== null && messages[0]?.id !== olderFrom.current ? pieceOf(olderFrom.current) ?? -1 : -1;
  if (landed >= 0) olderFrom.current = null;
  const next = switched
    ? { start: tailStart, end: null }
    : follow && transcriptWindow.end === null
      ? { start: Math.min(tailStart, followWindowStart(viewportMessages, transcriptWindow.start, windowSize)), end: null }
      : landed > 0 ? keepShown(olderPageWindow(transcriptWindow, landed, viewportMessages.length, pageRows, mountedRows)) : transcriptWindow;
  if (switched || next.start !== transcriptWindow.start || next.end !== transcriptWindow.end) {
    setTranscriptWindow({ key: transcriptKey, ...next });
  }
  const {
    visible: visibleWindow,
    hiddenCount,
    laterCount,
    startIndex,
    endIndex,
  } = useMemo(
    () => resolveTranscriptWindow(viewportMessages, transcriptWindow.start, windowSize, transcriptWindow.end),
    [viewportMessages, transcriptWindow.start, transcriptWindow.end, windowSize],
  );
  const windowedMessages = useMemo(() => {
    if (!pieces) return visibleWindow;
    if (startIndex === 0 && endIndex >= pieces.leads.length) return messages as T[];
    return messages.filter((message) => {
      const piece = pieces.index.get(message.id)!;
      return piece >= startIndex && piece < endIndex;
    });
  }, [messages, pieces, visibleWindow, startIndex, endIndex]);
  // an observer's or a stale handler's page step reads the window as it is now, not as it was when it was made
  const shownWindow = useRef({ start: startIndex, end: endIndex, total: viewportMessages.length });
  shownWindow.current = { start: startIndex, end: endIndex, total: viewportMessages.length };

  // held from a page step until the reader is back at the latest, so rows above it that settle late (a picture, a
  // diagram, maths) never move it either
  const anchorRef = useRef<ScrollAnchor | null>(null);
  const stepPending = useRef(false);
  const lift = useRef(0);
  const fling = useRef<{ touching: boolean; timer: ReturnType<typeof setTimeout> | null }>({ touching: false, timer: null });
  // the frame Jump to latest's glide runs next, while it runs
  const glide = useRef<number | undefined>(undefined);
  const stopGlide = () => {
    if (glide.current !== undefined) globalThis.cancelAnimationFrame?.(glide.current);
    glide.current = undefined;
  };
  /** Rows that grew under a reader at the latest are scrolled to on the page's own clock, aimed at the end again each
   * frame: on iOS a scroll written beside a transform lands a frame apart from it, and the rows were seen to step back. */
  const glideToEnd = (from: number) => {
    const el = scrollRef.current;
    if (!el || reducedMotion()) return;
    stopGlide();
    el.scrollTop = from;
    previousScrollTop.current = from;
    const ms = pacedMs(JUMP_MS);
    const curve = pacedOut(JUMP_EASE);
    glide.current = requestAnimationFrame(function step(began: number, now = began) {
      const t = Math.min(1, Math.max(0, (now - began) / ms));
      const end = el.scrollHeight - el.clientHeight;
      el.scrollTop = t < 1 ? from + (end - from) * easeAt(curve, t) : end;
      previousScrollTop.current = el.scrollTop;
      glide.current = t < 1 ? requestAnimationFrame((next) => step(began, next)) : undefined;
    });
  };

  const settleLift = () => {
    const el = scrollRef.current;
    if (fling.current.timer) clearTimeout(fling.current.timer);
    fling.current.timer = null;
    if (!lift.current) return;
    if (clipRef.current) clipRef.current.style.transform = "";
    if (el) {
      el.scrollTop += lift.current;
      previousScrollTop.current = el.scrollTop;
    }
    lift.current = 0;
  };
  const restLater = () => {
    if (!scrollWritesLostMidFling()) return;
    if (fling.current.timer) clearTimeout(fling.current.timer);
    fling.current.timer = setTimeout(() => {
      fling.current.timer = null;
      if (!fling.current.touching) settleLift();
    }, FLING_REST_MS);
  };
  const scrollBy = (el: HTMLElement, shift: number, from: ScrollAnchor) => {
    // rows let go above the reader can leave the list shorter than where it was scrolled, and the browser pulls the
    // scroll back to the new end before this runs
    const clamped = el.scrollTop < from.scroll && el.scrollTop >= el.scrollHeight - el.clientHeight - 1;
    if (clamped) {
      el.scrollTop = from.scroll + shift;
      previousScrollTop.current = el.scrollTop;
      return;
    }
    if (Math.abs(shift) < 0.5) return;
    const clip = clipRef.current;
    if (clip && scrollWritesLostMidFling() && (fling.current.touching || fling.current.timer)) {
      lift.current += shift;
      clip.style.transform = `translateY(${-lift.current}px)`;
      previousScrollTop.current += shift;
      return;
    }
    el.scrollTop += shift;
    previousScrollTop.current = el.scrollTop + lift.current;
  };
  const releaseAnchor = () => {
    anchorRef.current = null;
    stepPending.current = false;
    settleLift();
  };
  const releaseRef = useRef(releaseAnchor);
  releaseRef.current = releaseAnchor;
  // with no scroll anchoring in WebKit, a reader off the latest keeps the row on screen held, so rows above it that
  // change height (a picture, a card, an older page) never move what they are reading
  const holdRowOnScreen = () => {
    const el = scrollRef.current;
    if (el && !anchorRef.current) anchorRef.current = scrollAnchor(el, transcriptKey, "top", lift.current);
  };
  const holdRef = useRef(holdRowOnScreen);
  holdRef.current = holdRowOnScreen;
  useEffect(() => () => { releaseRef.current(); stopGlide(); }, []);

  const setBottomFollow = useCallback((next: boolean) => {
    followRef.current = next;
    setFollow(next);
    if (next) releaseRef.current();
    else holdRef.current();
  }, []);
  const holdAtReply = useCallback(() => setBottomFollow(false), [setBottomFollow]);
  const holdAnchorRow = () => {
    const el = scrollRef.current;
    const held = anchorRef.current;
    if (!el || !held || held.key !== transcriptKey) return;
    const shift = rowShift(el, held, lift.current);
    if (shift === null) return;
    scrollBy(el, shift, held);
    anchorRef.current = scrollAnchor(el, transcriptKey, held.edge, lift.current);
  };
  useBottomFollowResize(scrollRef, transcriptRef, followRef, transcriptShown ? transcriptKey : null, holdAtReply, holdAnchorRow, glide,
    phoneApp() ? (from) => glideToEnd(from) : undefined);

  const openedAtUnread = useRef<{ key: string; at: string } | null>(null);
  useEffect(() => {
    const held = openedAtUnread.current;
    if (held?.key === transcriptKey) openedAtUnread.current = { ...held, key: "" };
    else setBottomFollow(true);
  }, [transcriptKey, setBottomFollow]);

  const appliedFocus = useRef<number | null>(null);
  useEffect(() => {
    const focus = state.focusMessage;
    if (!focus || focus.consumed || focus.threadId !== threadId || appliedFocus.current === focus.nonce) return;
    const targetIndex = pieceOf(focus.messageId);
    if (targetIndex === undefined) return;
    appliedFocus.current = focus.nonce;
    const range = focusWindowRange(viewportMessages.length, targetIndex, windowSize);
    setBottomFollow(false);
    setTranscriptWindow({ key: transcriptKey, start: range.start, end: range.end });
  }, [threadId, messages, pieces, viewportMessages, setBottomFollow, state.focusMessage, transcriptKey, windowSize]);
  useFocusMessage(threadId, messages.length > 0);

  // Shift scrollTop by the growth after commit (scroll anchoring is off here); a switch drops the capture.
  const expandingRef = useRef(false);
  // After paging forward, hold off automatic earlier-paging until the reader actually scrolls up again.
  const suppressEarlierRef = useRef(false);
  const settleSeqRef = useRef(0);

  const holdRowForPrepend = (edge: "top" | "bottom" = "top") => {
    anchorRef.current = scrollRef.current ? scrollAnchor(scrollRef.current, transcriptKey, edge, lift.current) : null;
    stepPending.current = true;
    setBottomFollow(false);
  };
  const oldestId = messages[0]?.id;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const captured = stepPending.current ? anchorRef.current : null;
    if (!captured || !el) {
      expandingRef.current = false;
      return;
    }
    stepPending.current = false;
    if (captured.key !== transcriptKey) {
      anchorRef.current = null;
      expandingRef.current = false;
      suppressEarlierRef.current = false;
      return;
    }
    scrollBy(el, anchorShift(el, captured, lift.current), captured);
    previousScrollTop.current = el.scrollTop + lift.current;
    anchorRef.current = scrollAnchor(el, transcriptKey, "top", lift.current);
    expandingRef.current = false;
    if (captured.edge === "bottom") {
      suppressEarlierRef.current = true;
      const seq = ++settleSeqRef.current;
      requestAnimationFrame(() => {
        if (settleSeqRef.current === seq) settleSeqRef.current = 0;
      });
    }
  }, [transcriptWindow.start, transcriptWindow.end, oldestId, transcriptKey]);

  // `follow` is omitted on purpose: re-arming only arms future content and never scrolls. Before paint, so an opened
  // chat's first frame is already at its newest row; a switch re-arms following here rather than a frame later.
  useLayoutEffect(() => {
    // the newest row seen is recorded after paint, so here it still names the thread that was open before
    if (seenNewest.current.key !== transcriptKey) {
      releaseAnchor();
      setBottomFollow(true);
      suppressEarlierRef.current = false;
    }
    const el = scrollRef.current;
    // a search jump into this thread places the transcript itself
    const focus = state.focusMessage;
    if (!el || !followRef.current || glide.current !== undefined || (focus && !focus.consumed && focus.threadId === threadId && appliedFocus.current !== focus.nonce)) return;
    el.scrollTo({ top: el.scrollHeight });
    previousScrollTop.current = el.scrollTop;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pinOn is the caller's dependency list
  }, [transcriptKey, messages.length, ...pinOn]);

  // a chat opened with more unread than fits starts at its New line, so the first unread message is the first one read
  const divider = state.unreadDivider;
  const unreadId = divider && divider.threadId === threadId ? divider.messageId : null;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !unreadId || openedAtUnread.current?.at === unreadId || !followRef.current) return;
    const line = el.querySelector<HTMLElement>("[data-unread-divider]");
    if (!line) return;
    openedAtUnread.current = { key: "", at: unreadId };
    // the glass top bar draws over the list; its height is the scroller's scroll-padding-top
    const bar = Number.parseFloat(getComputedStyle(el).scrollPaddingTop) || 0;
    const top = line.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - bar - UNREAD_LINE_GAP;
    if (top >= el.scrollHeight - el.clientHeight - BOTTOM_FOLLOW_THRESHOLD) return;
    openedAtUnread.current = { key: transcriptKey, at: unreadId };
    setBottomFollow(false);
    el.scrollTop = Math.max(0, top);
    previousScrollTop.current = el.scrollTop;
  }, [transcriptKey, unreadId, messages.length, setBottomFollow]);

  const pageTo = (next: { start: number; end: number | null }, edge: "top" | "bottom" = "top") => {
    const { start, end, total } = shownWindow.current;
    if (next.start === start && (next.end ?? total) === end) {
      expandingRef.current = false;
      return;
    }
    if (edge === "bottom") suppressEarlierRef.current = true;
    holdRowForPrepend(edge);
    setTranscriptWindow((w) => ({ ...w, ...next }));
  };
  const pageEarlier = () => {
    const { start, end, total } = shownWindow.current;
    pageTo(keepShown(boundedWindow({ start: expandWindowStart(start, pageRows), end: end >= total ? null : end }, total, mountedRows)), "top");
  };
  const pageLater = () => {
    const { start, end, total } = shownWindow.current;
    pageTo(keepShown(laterWindow({ start, end }, total, pageRows, mountedRows)), "bottom");
  };
  const showEarlier = pageEarlier;
  const showLater = pageLater;
  const olderPending = Boolean(state.loadingOlder[threadId]);
  const loadOlder = () => {
    holdRowForPrepend("top");
    olderFrom.current = messages[0]?.id ?? null;
    dispatch({ type: "loadOlderMessages", threadId });
  };

  useEffect(() => {
    if (!olderPending) expandingRef.current = false;
  }, [olderPending]);

  const triggerAutoEarlier = useCallback(() => {
    if (expandingRef.current) return;
    if (hiddenCount > 0) {
      expandingRef.current = true;
      pageEarlier();
    } else if (hasMore && !olderPending) {
      expandingRef.current = true;
      loadOlder();
    }
  }, [hiddenCount, startIndex, hasMore, olderPending, threadId, dispatch, transcriptKey, viewportMessages, pageRows, mountedRows]);

  const triggerAutoLater = () => {
    if (expandingRef.current || laterCount === 0) return;
    expandingRef.current = true;
    pageLater();
  };
  const nearWindowEnd = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight <= AUTO_EXPAND_TOP_THRESHOLD;

  useEffect(() => {
    const sentinel = topSentinelRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !followRef.current && !suppressEarlierRef.current) {
          triggerAutoEarlier();
        }
      },
      { root, rootMargin: "250px 0px 0px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [triggerAutoEarlier]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      const ownKeys = typeof (e.target as Element | null)?.closest === "function" &&
        Boolean((e.target as Element).closest(WIDGETS_WITH_OWN_ARROW_KEYS));
      if (ownKeys || !canScroll()) return;
      if (SCROLL_KEYS.has(e.key) && !(typing && e.key !== "PageUp" && e.key !== "PageDown")) stopGlide();
      if (e.key === "PageUp" || ((e.key === "Home" || e.key === "ArrowUp") && !typing)) {
        suppressEarlierRef.current = false;
        setBottomFollow(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setBottomFollow]);

  const canScroll = () => {
    const el = scrollRef.current;
    return Boolean(el && el.scrollHeight - el.clientHeight >= 1);
  };
  // Rows that draw nothing (hidden tool steps) can leave a window too short to scroll while earlier ones exist.
  const canScrollUp = () => canScroll() || hiddenCount > 0 || Boolean(hasMore);
  const atEnd = () => {
    const el = scrollRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_FOLLOW_THRESHOLD;
  };
  /** Back to the newest row in one quick glide, aimed at the end again every frame, so a reply still growing is followed
   * to its true bottom. */
  /** Back to the latest on `clock`: the arrow's own glide, or a send's, which the person's words fly on too. */
  const toLatest = (clock: "jump" | "send") => {
    // the window moving to the latest lets rows above the reader go, which would pull what they read up in one frame:
    // the row on screen is held where it is drawn, so the glide starts from what they see
    const phone = phoneApp();
    let held = phone && scrollRef.current ? scrollAnchor(scrollRef.current, transcriptKey, "top", lift.current) : null;
    suppressEarlierRef.current = false;
    setBottomFollow(true);
    const fromHistory = transcriptWindow.end !== null;
    setTranscriptWindow({ key: transcriptKey, start: tailStart, end: null });
    stopGlide();
    glide.current = requestAnimationFrame((began) => {
      const el = scrollRef.current;
      if (!el) {
        glide.current = undefined;
        return;
      }
      const end = () => el.scrollHeight - el.clientHeight;
      if (reducedMotion()) {
        el.scrollTop = end();
        previousScrollTop.current = el.scrollTop;
        glide.current = undefined;
        return;
      }
      const keepHeld = () => {
        const shift = held ? rowShift(el, held, lift.current) : null;
        if (!shift || Math.abs(shift) < 0.5) return 0;
        el.scrollTop += shift;
        held = scrollAnchor(el, transcriptKey, "top", lift.current);
        return shift;
      };
      keepHeld();
      const far = el.clientHeight * (fromHistory ? 1 : JUMP_SCREENS);
      if (end() - el.scrollTop > far) el.scrollTop = end() - far;
      let from = el.scrollTop;
      const sendClock = phone && clock === "send";
      const ms = sendClock ? PHONE_SEND_FLOW.duration : pacedMs(JUMP_MS);
      const curve = pacedOut(JUMP_EASE);
      const ease = (t: number) => (sendClock ? sendRowsEase(t) : easeAt(curve, t));
      const step = (now: number) => {
        // the window may let its rows go a frame after the glide began
        from += keepHeld();
        const t = Math.min(1, Math.max(0, (now - began) / ms));
        el.scrollTop = t < 1 ? from + (end() - from) * ease(t) : end();
        previousScrollTop.current = el.scrollTop;
        glide.current = t < 1 ? requestAnimationFrame(step) : undefined;
      };
      step(began);
    });
  };
  const jumpToLatest = () => toLatest("jump");

  // the person's own new message brings the transcript back to the latest, however far up or windowed it was; on the
  // phone only a send from this device does, and one made on another device lands below a reader who scrolled up
  const newest = messages.at(-1);
  const seenNewest = useRef({ key: transcriptKey, id: newest?.id });
  const latestJump = useRef(toLatest);
  latestJump.current = toLatest;
  const windowed = transcriptWindow.end !== null;
  const newestSendId = newest?.role === "user" ? newest.sendId : undefined;
  useEffect(() => {
    const seen = seenNewest.current;
    seenNewest.current = { key: transcriptKey, id: newest?.id };
    if (seen.key !== transcriptKey || !newest?.id || seen.id === newest.id || newest.role !== "user") return;
    const sentHere = !phoneApp() || isOptimisticId(newest.id) || (newestSendId !== undefined && seen.id === optimisticMessageId(newestSendId)) || sentHereLately(threadId);
    if (sentHere && (!followRef.current || windowed)) latestJump.current("send");
  }, [transcriptKey, threadId, newest?.id, newest?.role, newestSendId, windowed]);

  const scrollHandlers = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      stopGlide();
      // Grabbing the scrollbar is a scroll gesture: its lane lies past clientWidth.
      const el = scrollRef.current;
      if (el && e.target === el && e.nativeEvent.offsetX >= el.clientWidth) setBottomFollow(false);
    },
    onWheel: (e: WheelEvent<HTMLDivElement>) => {
      if (e.deltaY !== 0) stopGlide();
      if (e.deltaY < 0 && canScrollUp()) {
        suppressEarlierRef.current = false;
        setBottomFollow(false);
        const el = scrollRef.current;
        if (el && el.scrollTop + lift.current <= AUTO_EXPAND_TOP_THRESHOLD) {
          triggerAutoEarlier();
        }
      } else if (laterCount > 0) {
        const el = scrollRef.current;
        if (e.deltaY > 0 && el && nearWindowEnd(el)) triggerAutoLater();
      } else if (atEnd()) {
        setBottomFollow(true);
      }
    },
    onTouchStart: (e: TouchEvent<HTMLDivElement>) => {
      stopGlide();
      touchY.current = e.touches[0]?.clientY ?? 0;
      touchX.current = e.touches[0]?.clientX ?? 0;
      fling.current.touching = true;
    },
    onTouchEnd: () => {
      fling.current.touching = false;
      restLater();
    },
    onTouchCancel: () => {
      fling.current.touching = false;
      restLater();
    },
    onTouchMove: (e: TouchEvent<HTMLDivElement>) => {
      // a page swipe back or a swipe to reply owns the finger: its drift is not the reader leaving the latest
      const y = e.touches[0]?.clientY ?? 0;
      if (phoneApp() && (e.defaultPrevented || Math.abs((e.touches[0]?.clientX ?? 0) - touchX.current) > Math.abs(y - touchY.current))) return;
      if (y > touchY.current + 4 && canScrollUp()) {
        suppressEarlierRef.current = false;
        setBottomFollow(false);
        const el = scrollRef.current;
        if (el && el.scrollTop + lift.current <= AUTO_EXPAND_TOP_THRESHOLD) {
          triggerAutoEarlier();
        }
      } else if (laterCount > 0 && y < touchY.current - 4) {
        const el = scrollRef.current;
        if (el && nearWindowEnd(el)) triggerAutoLater();
      } else if (laterCount === 0 && atEnd()) {
        setBottomFollow(true);
      }
    },
    onScroll: () => {
      const el = scrollRef.current;
      if (!el) return;
      // where the reader is: the content is drawn `lift` px further on than the scroll says
      const scrollTop = el.scrollTop + lift.current;
      const previousTop = previousScrollTop.current;
      restLater();
      const held = anchorRef.current;
      if (!followRef.current) anchorRef.current = scrollAnchor(el, transcriptKey, held && stepPending.current ? held.edge : "top", lift.current);
      const resume = laterCount === 0 && shouldResumeBottomFollow({
        following: followRef.current,
        previousScrollTop: previousScrollTop.current,
        scrollTop,
        distanceFromBottom: el.scrollHeight - scrollTop - el.clientHeight,
      });
      previousScrollTop.current = scrollTop;
      if (scrollTop > AUTO_EXPAND_TOP_THRESHOLD && settleSeqRef.current === 0) suppressEarlierRef.current = false;
      // a jump up by more than a screen with no finger or wheel on the list: iOS's tap on the status bar, VoiceOver
      if (glide.current === undefined && followRef.current && scrollTop < previousTop && el.scrollHeight - scrollTop - el.clientHeight > el.clientHeight) setBottomFollow(false);
      if (resume) {
        setBottomFollow(true);
      } else if (!followRef.current && settleSeqRef.current === 0 && scrollTop < previousTop && scrollTop <= AUTO_EXPAND_TOP_THRESHOLD) {
        suppressEarlierRef.current = false;
        triggerAutoEarlier();
      } else if (laterCount > 0 && scrollTop > previousTop && nearWindowEnd(el)) {
        triggerAutoLater();
      }
    },
  };

  useArrivalFlow({ scrollRef, clipRef, columnRef: transcriptRef, transcriptKey, following: follow, onHold: holdAtReply });

  return {
    scrollRef,
    clipRef,
    transcriptRef,
    topSentinelRef,
    transcriptKey,
    following: follow,
    windowedMessages,
    hiddenCount,
    laterCount,
    olderPending,
    hasEarlier: hiddenCount > 0 || Boolean(hasMore),
    showEarlier,
    showLater,
    loadOlder,
    jumpToLatest,
    scrollHandlers,
  };
}
