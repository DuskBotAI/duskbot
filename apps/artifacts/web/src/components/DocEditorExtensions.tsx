import { Extension } from "@tiptap/core";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { relativePositionToAbsolutePosition, ySyncPluginKey } from "@tiptap/y-tiptap";
import type { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";

declare module "@tiptap/core" {
  interface Storage {
    deSlash: { onKey: ((event: KeyboardEvent) => boolean) | null };
    deChangeBars: { armed: boolean };
  }
}

const HEX = /^#[0-9a-f]{6}$/i;
export const safeColor = (c: unknown, fallback = "#737373"): string => (typeof c === "string" && HEX.test(c) ? c : fallback);

export function renderCaret(user: Record<string, unknown>): HTMLElement {
  const caret = document.createElement("span");
  caret.className = "de-caret";
  caret.style.setProperty("--de-c", safeColor(user.color));
  const flag = document.createElement("span");
  flag.className = "de-caret-flag";
  flag.textContent = typeof user.name === "string" ? `${user.name}${user.guest === true ? " (guest)" : ""}` : "";
  caret.append(flag);
  return caret;
}

export function renderSelection(user: Record<string, unknown>): { style: string } {
  return { style: `background-color: ${safeColor(user.color)}2e` };
}

export interface SlashState {
  active: boolean;
  from: number;
  to: number;
  query: string;
  dismissed: number;
}

export const slashKey = new PluginKey<SlashState>("de-slash");
const SLASH = /(?:^|\s)\/([\p{L}\p{N}-]{0,24})$/u;

function detectSlash(state: EditorState, dismissed: number): SlashState {
  const closed = { active: false, from: 0, to: 0, query: "", dismissed };
  const { selection } = state;
  if (!selection.empty) return closed;
  const $from = selection.$from;
  if (!$from.parent.isTextblock || $from.parent.type.spec.code) return closed;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "￼");
  const m = SLASH.exec(before);
  if (!m) return closed;
  const from = $from.pos - m[1].length - 1;
  if (from === dismissed) return closed;
  return { active: true, from, to: $from.pos, query: m[1], dismissed: -1 };
}

/** The `/` block menu's state; the menu itself is DocEditorSlash. */
export const SlashCommands = Extension.create<object, { onKey: ((event: KeyboardEvent) => boolean) | null }>({
  name: "deSlash",
  addStorage() {
    return { onKey: null };
  },
  addProseMirrorPlugins() {
    const storage = this.storage;
    return [
      new Plugin<SlashState>({
        key: slashKey,
        state: {
          init: () => ({ active: false, from: 0, to: 0, query: "", dismissed: -1 }),
          apply(tr, prev, _old, next) {
            if (tr.getMeta(slashKey) === "close") return { ...prev, active: false, dismissed: prev.from };
            if (!tr.docChanged && !tr.selectionSet) return prev;
            return detectSlash(next, tr.docChanged ? -1 : prev.dismissed);
          },
        },
        props: {
          handleKeyDown(view, event) {
            return Boolean(slashKey.getState(view.state)?.active && view.editable && storage.onKey?.(event));
          },
        },
      }),
    ];
  },
});

interface Bar {
  pos: number;
  color: string;
  until: number;
}
const changeKey = new PluginKey<Bar[]>("de-change-bars");
export const CHANGE_BAR_MS = 2700;

function changedBlocks(tr: Transaction): number[] {
  const ranges: [number, number][] = [];
  tr.steps.forEach((step, i) => {
    const rest = tr.mapping.slice(i + 1);
    step.getMap().forEach((_os, _oe, ns, ne) => ranges.push([rest.map(ns, -1), rest.map(ne, 1)]));
  });
  const starts: number[] = [];
  tr.doc.forEach((node, offset) => {
    const end = offset + node.nodeSize;
    if (ranges.some(([a, b]) => a < end && b > offset)) starts.push(offset);
  });
  return starts;
}

function editorColorAt(state: EditorState, awareness: Awareness | null, from: number, to: number): string | null {
  const ystate = ySyncPluginKey.getState(state) as { doc: Y.Doc; type: Y.XmlFragment; binding?: { mapping: Map<unknown, unknown> } } | undefined;
  if (!awareness || !ystate?.binding) return null;
  for (const [clientId, peer] of awareness.getStates()) {
    if (clientId === awareness.clientID || !peer.cursor?.head) continue;
    try {
      const head = relativePositionToAbsolutePosition(ystate.doc, ystate.type, Y.createRelativePositionFromJSON(peer.cursor.head), ystate.binding.mapping as never);
      if (head !== null && head >= from && head <= to) return safeColor(peer.user?.color, "");
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Marks the blocks someone else just changed with a short bar in the page margin, in that person's caret colour
 * (the accent when a bot or a restore wrote it), so an edit landing out of view is still seen.
 */
export const ChangeBars = Extension.create<{ awareness: Awareness | null }, { armed: boolean }>({
  name: "deChangeBars",
  addOptions() {
    return { awareness: null };
  },
  addStorage() {
    return { armed: false };
  },
  addProseMirrorPlugins() {
    const { awareness } = this.options;
    const storage = this.storage;
    let timer: ReturnType<typeof setTimeout> | undefined;
    return [
      new Plugin<Bar[]>({
        key: changeKey,
        state: {
          init: () => [],
          apply(tr, bars, _old, next) {
            const now = Date.now();
            let out = bars.filter((b) => b.until > now);
            if (tr.docChanged) {
              out = out.flatMap((b) => {
                const r = tr.mapping.mapResult(b.pos, 1);
                return r.deleted ? [] : [{ ...b, pos: r.pos }];
              });
              const remote = (tr.getMeta(ySyncPluginKey) as { isChangeOrigin?: boolean } | undefined)?.isChangeOrigin;
              if (remote && storage.armed) {
                for (const pos of changedBlocks(tr)) {
                  const node = next.doc.nodeAt(pos);
                  if (!node) continue;
                  const color = editorColorAt(next, awareness, pos, pos + node.nodeSize) || "var(--de-accent)";
                  out = [...out.filter((b) => b.pos !== pos), { pos, color, until: now + CHANGE_BAR_MS }];
                }
              }
            }
            return out;
          },
        },
        props: {
          decorations(state) {
            const bars = changeKey.getState(state) ?? [];
            if (!bars.length) return null;
            return DecorationSet.create(
              state.doc,
              bars.flatMap((b) => {
                const node = state.doc.nodeAt(b.pos);
                return node ? [Decoration.node(b.pos, b.pos + node.nodeSize, { "data-changed": "", style: `--de-bar: ${b.color}` })] : [];
              }),
            );
          },
        },
        view: () => ({
          update(view: EditorView) {
            const bars = changeKey.getState(view.state) ?? [];
            if (!bars.length || timer) return;
            const next = Math.min(...bars.map((b) => b.until)) - Date.now();
            timer = setTimeout(() => {
              timer = undefined;
              if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(changeKey, "tick"));
            }, Math.max(0, next) + 30);
          },
          destroy() {
            clearTimeout(timer);
          },
        }),
      }),
    ];
  },
});

interface Span {
  from: number;
  to: number;
  style: string;
}
interface ShikiReply {
  id: number;
  ok: boolean;
  html?: string;
}

const highlightKey = new PluginKey<DecorationSet>("de-code-highlight");
const MAX_CODE_CHARS = 20_000;
let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, (html: string | null) => void>();
const spanCache = new Map<string, Span[] | null>();

function highlightHtml(code: string, lang: string): Promise<string | null> {
  if (!worker) {
    worker = new Worker(new URL("../../../../../src/components/shiki-worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", (event: MessageEvent<ShikiReply>) => {
      pending.get(event.data.id)?.(event.data.ok ? (event.data.html ?? null) : null);
      pending.delete(event.data.id);
    });
  }
  const id = ++nextId;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    worker!.postMessage({ id, code, lang });
  });
}

function spansOf(html: string): Span[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const spans: Span[] = [];
  let offset = 0;
  doc.querySelectorAll("code > .line").forEach((line, i) => {
    if (i > 0) offset += 1;
    for (const token of line.querySelectorAll<HTMLElement>("span[style]")) {
      const len = token.textContent?.length ?? 0;
      const style = token.getAttribute("style") ?? "";
      if (len && /^[\w\s:;#(),.%-]*$/.test(style)) spans.push({ from: offset, to: offset + len, style });
      offset += len;
    }
  });
  return spans;
}

/** Colours code blocks that name a language, off the main thread, with the chat's code theme. */
export const CodeHighlight = Extension.create({
  name: "deCodeHighlight",
  addProseMirrorPlugins() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = (view: EditorView) => {
      const blocks: { pos: number; key: string; code: string; lang: string }[] = [];
      view.state.doc.descendants((node, pos) => {
        if (node.type.name !== "codeBlock") return true;
        const lang = String(node.attrs.language ?? "").trim().toLowerCase();
        if (lang && node.textContent.length <= MAX_CODE_CHARS) blocks.push({ pos, key: `${lang}\0${node.textContent}`, code: node.textContent, lang });
        return false;
      });
      void Promise.all(
        blocks.map(async (b) => {
          if (!spanCache.has(b.key)) {
            const html = await highlightHtml(b.code, b.lang);
            spanCache.set(b.key, html ? spansOf(html) : null);
            if (spanCache.size > 200) spanCache.delete(spanCache.keys().next().value!);
          }
        }),
      ).then(() => {
        if (view.isDestroyed) return;
        const decorations: Decoration[] = [];
        view.state.doc.descendants((node, pos) => {
          if (node.type.name !== "codeBlock") return true;
          const lang = String(node.attrs.language ?? "").trim().toLowerCase();
          for (const s of spanCache.get(`${lang}\0${node.textContent}`) ?? []) decorations.push(Decoration.inline(pos + 1 + s.from, pos + 1 + s.to, { style: s.style }));
          return false;
        });
        view.dispatch(view.state.tr.setMeta(highlightKey, DecorationSet.create(view.state.doc, decorations)));
      });
    };
    return [
      new Plugin<DecorationSet>({
        key: highlightKey,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, set) => (tr.getMeta(highlightKey) as DecorationSet | undefined) ?? set.map(tr.mapping, tr.doc),
        },
        props: { decorations: (state) => highlightKey.getState(state) },
        view(view) {
          const schedule = () => {
            clearTimeout(timer);
            timer = setTimeout(() => run(view), 150);
          };
          schedule();
          return {
            update(v, prev) {
              if (!v.state.doc.eq(prev.doc)) schedule();
            },
            destroy: () => clearTimeout(timer),
          };
        },
      }),
    ];
  },
});
