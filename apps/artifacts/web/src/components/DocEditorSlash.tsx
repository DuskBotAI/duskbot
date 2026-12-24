import type { Editor } from "@tiptap/core";
import { CodeXml, Heading1, Heading2, Heading3, Image, Info, List, ListOrdered, ListTodo, Minus, Quote, Table, Type, type LucideIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { slashKey, type SlashState } from "./DocEditorExtensions.tsx";

export interface DocBlock {
  id: string;
  label: string;
  keywords: string;
  hint?: string;
  icon: LucideIcon;
  run(editor: Editor, pickImage: () => void): void;
  active?(editor: Editor): boolean;
}

export const DOC_BLOCKS: DocBlock[] = [
  { id: "text", label: "Text", keywords: "paragraph plain body", icon: Type, run: (e) => e.chain().focus().setParagraph().run(), active: (e) => e.isActive("paragraph") },
  { id: "h1", label: "Heading 1", keywords: "title h1 big", hint: "#", icon: Heading1, run: (e) => e.chain().focus().setHeading({ level: 1 }).run(), active: (e) => e.isActive("heading", { level: 1 }) },
  { id: "h2", label: "Heading 2", keywords: "subtitle h2", hint: "##", icon: Heading2, run: (e) => e.chain().focus().setHeading({ level: 2 }).run(), active: (e) => e.isActive("heading", { level: 2 }) },
  { id: "h3", label: "Heading 3", keywords: "h3 small", hint: "###", icon: Heading3, run: (e) => e.chain().focus().setHeading({ level: 3 }).run(), active: (e) => e.isActive("heading", { level: 3 }) },
  { id: "bullet", label: "Bulleted list", keywords: "bullet unordered ul", hint: "-", icon: List, run: (e) => e.chain().focus().toggleBulletList().run(), active: (e) => e.isActive("bulletList") },
  { id: "number", label: "Numbered list", keywords: "ordered ol 1.", hint: "1.", icon: ListOrdered, run: (e) => e.chain().focus().toggleOrderedList().run(), active: (e) => e.isActive("orderedList") },
  { id: "task", label: "Task list", keywords: "todo checkbox check", hint: "[ ]", icon: ListTodo, run: (e) => e.chain().focus().toggleTaskList().run(), active: (e) => e.isActive("taskList") },
  { id: "table", label: "Table", keywords: "grid rows columns", icon: Table, run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { id: "code", label: "Code block", keywords: "snippet pre", hint: "```", icon: CodeXml, run: (e) => e.chain().focus().toggleCodeBlock().run(), active: (e) => e.isActive("codeBlock") },
  { id: "quote", label: "Quote", keywords: "blockquote cite", hint: ">", icon: Quote, run: (e) => e.chain().focus().toggleBlockquote().run(), active: (e) => e.isActive("blockquote") },
  {
    id: "callout",
    label: "Callout",
    keywords: "note tip warning info box",
    icon: Info,
    run: (e) => (e.isActive("callout") ? e.chain().focus().lift("callout").run() : e.chain().focus().wrapIn("callout", { tone: "note" }).run()),
    active: (e) => e.isActive("callout"),
  },
  { id: "divider", label: "Divider", keywords: "rule line hr separator", hint: "---", icon: Minus, run: (e) => e.chain().focus().setHorizontalRule().run() },
  { id: "image", label: "Image", keywords: "picture photo upload", icon: Image, run: (_e, pickImage) => pickImage() },
];

function matches(block: DocBlock, query: string): boolean {
  const q = query.toLowerCase();
  return !q || block.label.toLowerCase().includes(q) || block.keywords.includes(q);
}

export function DocEditorSlash({ editor, pickImage }: { editor: Editor; pickImage: () => void }) {
  const [slash, setSlash] = useState<SlashState | null>(null);
  const [index, setIndex] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const items = useMemo(() => (slash ? DOC_BLOCKS.filter((b) => matches(b, slash.query)) : []), [slash]);

  useEffect(() => {
    const update = () => {
      const s = slashKey.getState(editor.state);
      setSlash(s?.active && editor.isEditable ? s : null);
    };
    editor.on("transaction", update);
    return () => void editor.off("transaction", update);
  }, [editor]);

  useEffect(() => setIndex(0), [slash?.query]);

  useLayoutEffect(() => {
    if (!slash) return setPos(null);
    const at = editor.view.coordsAtPos(slash.from);
    const above = at.bottom + 340 > window.innerHeight && at.top > 360;
    setPos({ left: Math.min(at.left, window.innerWidth - 240), top: above ? at.top - 6 : at.bottom + 6, above });
  }, [editor, slash]);

  const choose = (block: DocBlock | undefined) => {
    if (!block || !slash) return;
    editor.chain().focus().deleteRange({ from: slash.from, to: slash.to }).run();
    block.run(editor, pickImage);
  };

  useEffect(() => {
    const storage = editor.storage.deSlash;
    storage.onKey = (event) => {
      if (event.key === "Escape") {
        editor.view.dispatch(editor.state.tr.setMeta(slashKey, "close"));
        return true;
      }
      if (!items.length) return false;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setIndex((i) => (i + step + items.length) % items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        choose(items[index]);
        return true;
      }
      return false;
    };
    return () => {
      storage.onKey = null;
    };
  });

  useEffect(() => {
    menu.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!slash || !pos) return null;
  return (
    <div
      ref={menu}
      className="de-menu"
      role="listbox"
      aria-label="Insert a block"
      style={{ position: "fixed", left: pos.left, top: pos.top, translate: pos.above ? "0 -100%" : undefined, ["--de-origin" as string]: pos.above ? "bottom left" : "top left" }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {items.length ? <div className="de-menu-label">Blocks</div> : <div className="de-empty">No blocks match “{slash.query}”</div>}
      {items.map((block, i) => (
        <button key={block.id} type="button" role="option" className="de-item" data-active={i === index} aria-selected={i === index} onMouseEnter={() => setIndex(i)} onClick={() => choose(block)}>
          <block.icon aria-hidden />
          {block.label}
          {block.hint ? <span className="de-item-hint">{block.hint}</span> : null}
        </button>
      ))}
    </div>
  );
}
