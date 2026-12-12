import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  AlignCenter, AlignLeft, AlignRight, BetweenHorizontalEnd, BetweenVerticalEnd, Bold, Check, ChevronDown, Code, Columns3, Highlighter,
  Italic, Link, MoreHorizontal, Redo2, Rows3, Strikethrough, Trash2, Underline, Undo2, Unlink, type LucideIcon,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { isSafeLink } from "../../../../../shared/artifacts-doc-schema.ts";
import { DOC_BLOCKS } from "./DocEditorSlash.tsx";

const mod = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl+";

function Btn({ icon: Icon, label, keys, on, disabled, onClick, children, tier }: { icon?: LucideIcon; label: string; keys?: string; on?: boolean; disabled?: boolean; onClick: () => void; children?: ReactNode; tier?: Tier }) {
  return (
    <button
      type="button"
      className={tier !== undefined ? `de-btn de-t${tier}` : "de-btn"}
      aria-label={label}
      title={keys ? `${label} (${keys})` : label}
      aria-pressed={on === undefined ? undefined : on}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {Icon ? <Icon aria-hidden /> : null}
      {children}
    </button>
  );
}

const MENU_MIN = 200;
const MENU_INSET = 8;

/** Where a dock menu opens: under its button, and inside the window even when the button sits past its edge. */
export function menuPlace(box: Pick<DOMRect, "left" | "right" | "bottom">, view: number, align: "start" | "end"): CSSProperties {
  return align === "start"
    ? { top: box.bottom + 6, left: Math.max(MENU_INSET, Math.min(box.left, view - MENU_MIN - MENU_INSET)), ["--de-origin" as string]: "top left" }
    : { top: box.bottom + 6, right: Math.max(MENU_INSET, view - box.right), ["--de-origin" as string]: "top right" };
}

/** The dock scrolls sideways, which would clip a menu inside it, so its menus open in the page under its button. */
function DockMenu({ anchor, align, label, closing, children }: { anchor: RefObject<HTMLElement | null>; align: "start" | "end"; label?: string; closing: boolean; children: ReactNode }) {
  const el = anchor.current;
  const host = el?.closest<HTMLElement>(".de-root");
  if (!el || !host) return null;
  const place = menuPlace(el.getBoundingClientRect(), document.documentElement.clientWidth, align);
  return createPortal(
    <div className="de-menu" role="menu" aria-label={label} data-closing={closing || undefined} style={{ position: "fixed", minWidth: MENU_MIN, maxWidth: `calc(100vw - ${2 * MENU_INSET}px)`, ...place }}>
      {children}
    </div>,
    host,
  );
}

const TEXT_BLOCKS = DOC_BLOCKS.filter((b) => ["text", "h1", "h2", "h3"].includes(b.id));

function useMarks(editor: Editor) {
  return useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      link: e.isActive("link"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
      block: TEXT_BLOCKS.find((b) => b.active?.(e))?.label ?? (e.isActive("codeBlock") ? "Code" : "Text"),
      blocks: Object.fromEntries(DOC_BLOCKS.map((b) => [b.id, b.active?.(e) ?? false])) as Record<string, boolean>,
      align: (["center", "right"] as const).find((a) => e.isActive({ textAlign: a })) ?? "left",
      inTable: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
}

function BlockPicker({ editor, current }: { editor: Editor; current: string }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const close = () => {
    setClosing(true);
    setTimeout(() => (setOpen(false), setClosing(false)), 150);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && !(e.target as Element).closest?.(".de-menu") && close();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={wrap} style={{ position: "relative" }}>
      <button type="button" className="de-btn de-btn-wide" aria-haspopup="menu" aria-expanded={open} onMouseDown={(e) => e.preventDefault()} onClick={() => (open ? close() : setOpen(true))}>
        {current}
        <ChevronDown aria-hidden />
      </button>
      {open ? (
        <DockMenu anchor={wrap} align="start" closing={closing}>
          {DOC_BLOCKS.filter((b) => b.id !== "image" && b.id !== "table" && b.id !== "divider").map((b) => (
            <button
              key={b.id}
              type="button"
              role="menuitemradio"
              aria-checked={b.label === current}
              className="de-item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                b.run(editor, () => {});
                close();
              }}
            >
              <b.icon aria-hidden />
              {b.label}
              {b.active?.(editor) ? <Check aria-hidden style={{ marginLeft: "auto" }} /> : null}
            </button>
          ))}
        </DockMenu>
      ) : null}
    </div>
  );
}

/** Narrow docks move a tool into the More menu: tier 2 below 860px of width, tier 1 below 560px, tier 0 below 480px. */
type Tier = 0 | 1 | 2;

interface Tool { key: string; icon: LucideIcon; label: string; keys?: string; on?: boolean; run: () => void; tier?: Tier }

function MoreTools({ tools }: { tools: Tool[] }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const close = () => {
    setClosing(true);
    setTimeout(() => (setOpen(false), setClosing(false)), 150);
  };
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && !(e.target as Element).closest?.(".de-menu") && close();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={wrap} className="de-more" style={{ position: "relative" }}>
      <button type="button" className="de-btn" aria-label="More formatting" title="More formatting" aria-haspopup="menu" aria-expanded={open} onMouseDown={(e) => e.preventDefault()} onClick={() => (open ? close() : setOpen(true))}>
        <MoreHorizontal aria-hidden />
      </button>
      {open ? (
        <DockMenu anchor={wrap} align="end" label="More formatting" closing={closing}>
          {tools.map((t) => (
            <button
              key={t.key}
              type="button"
              role={t.on === undefined ? "menuitem" : "menuitemcheckbox"}
              aria-checked={t.on}
              className={`de-item de-m${t.tier}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                t.run();
                close();
              }}
            >
              <t.icon aria-hidden />
              {t.label}
              {t.on ? <Check aria-hidden style={{ marginLeft: "auto" }} /> : null}
            </button>
          ))}
        </DockMenu>
      ) : null}
    </div>
  );
}

/** The editing dock that stays at the top of the page. */
export function DocEditorToolbar({ editor, pickImage }: { editor: Editor; pickImage: () => void }) {
  const s = useMarks(editor);
  const c = () => editor.chain().focus();
  const marks: Tool[] = [
    { key: "inline-code", icon: Code, label: "Inline code", keys: `${mod}E`, on: s.code, run: () => c().toggleCode().run(), tier: 1 },
    { key: "highlight", icon: Highlighter, label: "Highlight", on: s.highlight, run: () => c().toggleHighlight().run(), tier: 1 },
  ];
  const blocks: Tool[] = DOC_BLOCKS.filter((b) => ["bullet", "number", "task", "quote", "callout", "code"].includes(b.id))
    .map((b) => ({ key: b.id, icon: b.icon, label: b.label, on: s.blocks[b.id], run: () => b.run(editor, pickImage), tier: 2 }));
  const inserts: Tool[] = DOC_BLOCKS.filter((b) => ["table", "image", "divider"].includes(b.id))
    .map((b) => ({ key: `insert-${b.id}`, icon: b.icon, label: `Insert ${b.label.toLowerCase()}`, run: () => b.run(editor, pickImage), tier: 2 }));
  const aligns: Tool[] = [
    { key: "left", icon: AlignLeft, label: "Align left", on: s.align === "left", run: () => c().setTextAlign("left").run(), tier: 2 },
    { key: "center", icon: AlignCenter, label: "Align center", on: s.align === "center", run: () => c().setTextAlign("center").run(), tier: 2 },
    { key: "right", icon: AlignRight, label: "Align right", on: s.align === "right", run: () => c().setTextAlign("right").run(), tier: 2 },
  ];
  const table: Tool[] = s.inTable ? [
    { key: "row", icon: BetweenHorizontalEnd, label: "Add row below", run: () => c().addRowAfter().run(), tier: 2 },
    { key: "column", icon: BetweenVerticalEnd, label: "Add column right", run: () => c().addColumnAfter().run(), tier: 2 },
    { key: "delete-row", icon: Rows3, label: "Delete row", run: () => c().deleteRow().run(), tier: 2 },
    { key: "delete-column", icon: Columns3, label: "Delete column", run: () => c().deleteColumn().run(), tier: 2 },
    { key: "delete-table", icon: Trash2, label: "Delete table", run: () => c().deleteTable().run(), tier: 2 },
  ] : [];
  const groups = [marks, blocks, inserts, aligns, table].filter((g) => g.length);
  const narrowMarks: Tool[] = [
    { key: "underline", icon: Underline, label: "Underline", keys: `${mod}U`, on: s.underline, run: () => c().toggleUnderline().run(), tier: 0 },
    { key: "strike", icon: Strikethrough, label: "Strikethrough", on: s.strike, run: () => c().toggleStrike().run(), tier: 0 },
  ];
  const tool = (t: Tool) => <Btn key={t.key} icon={t.icon} label={t.label} keys={t.keys} on={t.on} onClick={t.run} tier={t.tier} />;
  return (
    <div className="de-dock" role="toolbar" aria-label="Formatting">
      <Btn icon={Undo2} label="Undo" keys={`${mod}Z`} disabled={!s.canUndo} onClick={() => c().undo().run()} />
      <Btn icon={Redo2} label="Redo" keys={`${mod}⇧Z`} disabled={!s.canRedo} onClick={() => c().redo().run()} />
      <span className="de-gap" />
      <BlockPicker editor={editor} current={s.block} />
      <span className="de-gap" />
      <Btn icon={Bold} label="Bold" keys={`${mod}B`} on={s.bold} onClick={() => c().toggleBold().run()} />
      <Btn icon={Italic} label="Italic" keys={`${mod}I`} on={s.italic} onClick={() => c().toggleItalic().run()} />
      {narrowMarks.map(tool)}
      {groups.map((g, i) => (
        <Fragment key={g[0]!.key}>
          {i > 0 ? <span className={`de-gap de-t${g[0]!.tier}`} /> : null}
          {g.map(tool)}
        </Fragment>
      ))}
      <span className="de-gap de-more" />
      <MoreTools tools={[...narrowMarks, ...groups.flat()]} />
    </div>
  );
}

function normalizeLink(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : v.includes("@") && !v.includes("/") ? `mailto:${v}` : `https://${v}`;
  return isSafeLink(withScheme) ? withScheme : null;
}

/** Formatting for the selected text, beside the selection. */
export function DocEditorBubble({ editor }: { editor: Editor }) {
  const s = useMarks(editor);
  const [linking, setLinking] = useState(false);
  const [draft, setDraft] = useState("");
  const [bad, setBad] = useState(false);
  const c = () => editor.chain().focus();

  const startLink = () => {
    setDraft(s.href);
    setBad(false);
    setLinking(true);
  };
  const saveLink = () => {
    if (!draft.trim()) {
      c().extendMarkRange("link").unsetLink().run();
      setLinking(false);
      return;
    }
    const href = normalizeLink(draft);
    if (!href) return setBad(true);
    c().extendMarkRange("link").setLink({ href }).run();
    setLinking(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && editor.isFocused && !editor.state.selection.empty) {
        e.preventDefault();
        startLink();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top", offset: 8, onHide: () => setLinking(false) }}
      shouldShow={({ editor: e, state }) => e.isEditable && !state.selection.empty && !e.isActive("codeBlock") && !e.isActive("image") && state.doc.textBetween(state.selection.from, state.selection.to).trim().length > 0}
    >
      <div className="de-bubble" role="toolbar" aria-label="Text formatting">
        {linking ? (
          <>
            <input
              autoFocus
              className="de-link-input"
              placeholder="Paste or type a link"
              aria-label="Link address"
              aria-invalid={bad}
              value={draft}
              onChange={(e) => (setDraft(e.target.value), setBad(false))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  saveLink();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setLinking(false);
                  editor.commands.focus();
                }
              }}
              style={bad ? { boxShadow: "0 0 0 1px #e5484d" } : undefined}
            />
            <Btn icon={Check} label="Save link" onClick={saveLink} />
            {s.link ? <Btn icon={Unlink} label="Remove link" onClick={() => (c().extendMarkRange("link").unsetLink().run(), setLinking(false))} /> : null}
          </>
        ) : (
          <>
            <Btn icon={Bold} label="Bold" keys={`${mod}B`} on={s.bold} onClick={() => c().toggleBold().run()} />
            <Btn icon={Italic} label="Italic" keys={`${mod}I`} on={s.italic} onClick={() => c().toggleItalic().run()} />
            <Btn icon={Strikethrough} label="Strikethrough" on={s.strike} onClick={() => c().toggleStrike().run()} />
            <Btn icon={Code} label="Inline code" on={s.code} onClick={() => c().toggleCode().run()} />
            <Btn icon={Highlighter} label="Highlight" on={s.highlight} onClick={() => c().toggleHighlight().run()} />
            <Btn icon={Link} label="Link" keys={`${mod}K`} on={s.link} onClick={startLink} />
            <span className="de-gap" style={{ width: 4 }} />
            {DOC_BLOCKS.filter((b) => ["h1", "h2", "h3"].includes(b.id)).map((b) => (
              <Btn key={b.id} icon={b.icon} label={b.label} on={s.blocks[b.id]} onClick={() => (s.blocks[b.id] ? c().setParagraph().run() : b.run(editor, () => {}))} />
            ))}
          </>
        )}
      </div>
    </BubbleMenu>
  );
}
