import type { Editor } from "@tiptap/core";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Typography from "@tiptap/extension-typography";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GUEST_NAME_MAX, LIVE_PEER_COLORS, type Role } from "../../../../../shared/artifacts.ts";
import { wordCount } from "../../../../../shared/artifacts-doc-markdown.ts";
import { DOC_FRAGMENT, DOC_IMAGE_MAX_BYTES, docExtensions, isSafeImageSrc } from "../../../../../shared/artifacts-doc-schema.ts";
import { api } from "../lib/client.ts";
import { guestIdentity, takeUnsavedNotice, useLiveSession, useLiveState, usePresence, type LiveSession, type LiveSnapshot } from "../lib/live.ts";
import { ChangeBars, CodeHighlight, renderCaret, renderSelection, SlashCommands } from "./DocEditorExtensions.tsx";
import { DocEditorSlash } from "./DocEditorSlash.tsx";
import { printTitleCss, useDocEditorStyles } from "./DocEditorStyles.tsx";
import { DocEditorBubble, DocEditorToolbar } from "./DocEditorToolbar.tsx";

export interface DocEditorProps {
  id: string;
  role: Role;
  /** Printed as the running title on every page of a PDF. */
  title?: string;
}

/** How long a live document may take to sync before the page says it isn't connecting. */
const CONNECT_WAIT_MS = 10_000;
const SHAPE = [56, 100, 94, 72, null, 38, 100, 88];

const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const IMAGE_NOTICE = "Images can be PNG, JPEG, GIF or WebP up to 1 MB";
const UNSAVED_NOTICE = "Your last changes weren't saved. This is the saved document.";

function readImage(file: File): Promise<string | null> {
  if (!IMAGE_TYPES.has(file.type) || file.size > DOC_IMAGE_MAX_BYTES) return Promise.resolve(null);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" && isSafeImageSrc(reader.result) ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

/** Saves the document as a PDF through the system print dialog, with the print stylesheet. */
export function printDocument(): void {
  window.print();
}

export function DocEditor({ id, role, title }: DocEditorProps) {
  useDocEditorStyles();
  const session = useLiveSession(id);
  const live = useLiveState(id);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notify = useCallback((msg: string, ms = 3500) => {
    setNotice(msg);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), ms);
  }, []);

  useEffect(() => {
    if (takeUnsavedNotice(id)) notify(UNSAVED_NOTICE, 10_000);
  }, [id, notify]);

  const insertFiles = useRef<(files: File[], at?: number) => boolean>(() => false);
  const editor = useEditor(
    {
      extensions: [
        ...docExtensions(),
        Typography,
        Placeholder.configure({
          placeholder: ({ node }) => (node.type.name === "heading" ? "Heading" : "Write, or press / for blocks"),
          showOnlyCurrent: true,
        }),
        Collaboration.configure({ document: session.doc, field: DOC_FRAGMENT }),
        CollaborationCaret.configure({ provider: session.provider, user: { name: "", color: "#737373" }, render: renderCaret, selectionRender: renderSelection }),
        SlashCommands,
        ChangeBars.configure({ awareness: session.provider.awareness }),
        CodeHighlight,
      ],
      editable: false,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: { class: "de-doc", spellcheck: "true", "aria-label": title ? `${title}, document` : "Document" },
        handlePaste: (_view, event) => insertFiles.current([...(event.clipboardData?.files ?? [])]),
        handleDrop: (view, event) => {
          const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
          return insertFiles.current([...(event.dataTransfer?.files ?? [])], at);
        },
      },
    },
    [session],
  );

  insertFiles.current = (files, at) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length || !editor?.isEditable) return false;
    void Promise.all(images.map(readImage)).then((srcs) => {
      if (srcs.some((s) => !s)) notify(IMAGE_NOTICE);
      const nodes = srcs.filter((s): s is string => !!s).map((src) => ({ type: "image", attrs: { src } }));
      if (nodes.length) editor.chain().focus().insertContentAt(at ?? editor.state.selection.from, nodes).run();
    });
    return true;
  };

  const fileInput = useRef<HTMLInputElement>(null);
  const pickImage = useCallback(() => fileInput.current?.click(), []);

  // the server decides who writes (members, and anyone with a link that edits); this page follows what it said
  const canEdit = live.writable && !live.full && !live.slow && live.status !== "denied";
  useEffect(() => {
    if (editor && editor.isEditable !== (canEdit && live.synced)) editor.setEditable(canEdit && live.synced, false);
  }, [editor, canEdit, live.synced]);

  useEffect(() => {
    if (editor && live.me) editor.commands.updateUser(live.me as unknown as Record<string, unknown>);
  }, [editor, live.me]);

  useEffect(() => {
    if (!editor || !live.synced) return;
    const t = setTimeout(() => {
      editor.storage.deChangeBars.armed = true;
    }, 800);
    return () => clearTimeout(t);
  }, [editor, live.synced]);

  const [late, setLate] = useState(false);
  useEffect(() => {
    if (live.synced) { setLate(false); return; }
    const t = setTimeout(() => setLate(true), CONNECT_WAIT_MS);
    return () => clearTimeout(t);
  }, [live.synced]);

  if (live.status === "denied" && live.denial === "slow") {
    return (
      <div className="de-root">
        <div className="de-notice" role="alert">
          <h2>You're typing too fast for a shared link</h2>
          <p>Wait a moment, then try again.</p>
          <button type="button" className="de-primary" onClick={() => session.retry()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (live.status === "denied" && live.denial === "busy") {
    return (
      <div className="de-root">
        <div className="de-notice" role="alert">
          <h2>Too many people have this open right now</h2>
          <p>Try again in a minute.</p>
          <button type="button" className="de-primary" onClick={() => session.retry()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (live.status === "denied") {
    return (
      <div className="de-root">
        <div className="de-notice" role="alert">
          <h2>Can't open this document</h2>
          <p>Your access may have changed. Reload to try again.</p>
          <button type="button" className="de-primary" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="de-root" data-editable={canEdit || undefined}>
      {title ? <style>{printTitleCss(title)}</style> : null}
      <div className="de-layout">
        <div className="de-column">
          {editor && canEdit ? <DocEditorToolbar editor={editor} pickImage={pickImage} /> : null}
          <div className="de-page" data-ready={live.synced}>
            <EditorContent editor={editor} />
          </div>
          {late && !live.synced ? (
            <div className="de-notice de-shape-notice" role="alert">
              <h2>This document isn't connecting</h2>
              <p>Check your connection, then try again.</p>
              <button type="button" className="de-primary" onClick={() => location.reload()}>
                Try again
              </button>
            </div>
          ) : (
            <div className="de-shape" data-gone={live.synced || undefined} aria-hidden={live.synced || undefined} aria-busy={!live.synced || undefined}>
              {SHAPE.map((w, i) => (w === null ? <i key={i} /> : <span key={i} style={{ width: `${w}%` }} />))}
            </div>
          )}
          {editor && live.synced ? <DocEditorStatus editor={editor} live={live} canEdit={canEdit} notice={notice} extra={
            role === "owner" ? <LinkEditLine id={id} live={live} /> : live.me?.guest && canEdit ? <GuestName session={session} live={live} /> : null
          } /> : null}
        </div>
        <aside className="de-rail" aria-label="Outline">
          {editor ? <DocEditorOutline editor={editor} /> : null}
        </aside>
      </div>
      {editor && canEdit ? (
        <>
          <DocEditorBubble editor={editor} />
          <DocEditorSlash editor={editor} pickImage={pickImage} />
        </>
      ) : null}
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          insertFiles.current(files);
        }}
      />
    </div>
  );
}

function DocEditorOutline({ editor }: { editor: Editor }) {
  const headings = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const out: { pos: number; level: number; text: string }[] = [];
      e.state.doc.forEach((node, pos) => {
        if (node.type.name === "heading" && node.textContent.trim()) out.push({ pos, level: node.attrs.level as number, text: node.textContent.trim() });
      });
      return out;
    },
  });
  const [current, setCurrent] = useState(-1);

  useEffect(() => {
    const onScroll = () => {
      let at = -1;
      for (const h of headings) {
        const dom = editor.view.nodeDOM(h.pos) as HTMLElement | null;
        if (dom && dom.getBoundingClientRect().top < 140) at = h.pos;
      }
      setCurrent(at);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => window.removeEventListener("scroll", onScroll, { capture: true });
  }, [editor, headings]);

  if (headings.length < 2) return null;
  return (
    <nav className="de-outline">
      <p className="de-outline-title">On this page</p>
      {headings.map((h) => (
        <button
          key={h.pos}
          type="button"
          data-level={h.level}
          aria-current={h.pos === current}
          title={h.text}
          onClick={() => {
            const dom = editor.view.nodeDOM(h.pos) as HTMLElement | null;
            dom?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
          }}
        >
          {h.text}
        </button>
      ))}
    </nav>
  );
}

const SLOW_LINE = "You're typing too fast for a shared link. Wait a moment.";

function statusLine(live: LiveSnapshot, canEdit: boolean): { text: string; tone?: "good" | "warn" } {
  if (live.full) return { text: "This document is at its size limit", tone: "warn" };
  if (live.slow) return { text: SLOW_LINE, tone: "warn" };
  if (live.status === "offline") return { text: canEdit ? "Offline · will sync" : "Offline", tone: "warn" };
  if (live.status === "connecting") return { text: live.synced ? "Reconnecting…" : "Connecting…" };
  if (!canEdit) return { text: "View only" };
  if (live.status === "saving") return { text: "Saving…" };
  return { text: "Saved", tone: "good" };
}

/** The owner's view of an editable link: how many guests are in now, and one click to stop them editing. */
function LinkEditLine({ id, live }: { id: string; live: LiveSnapshot }) {
  const guests = usePresence(id).filter((p) => p.guest && !p.self).length;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!live.linkEdit) return null;
  const stop = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await api.share(id, { level: "link", linkRole: "view", pinnedVersion: null });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="de-status-extra" data-link-edit>
      <span>{failed ? "Couldn't turn off link editing" : guests ? `${guests} ${guests === 1 ? "guest" : "guests"} can edit now` : "Anyone with the link can edit"}</span>
      <button type="button" className="de-link" disabled={busy} aria-busy={busy || undefined} onClick={() => void stop()}>
        {failed ? "Try again" : "Turn off"}
      </button>
    </span>
  );
}

const COLOR_NAMES = ["Red", "Orange", "Yellow", "Green", "Teal", "Blue", "Purple", "Pink"];

/** Who a guest is to everyone else in the document, and the way to change it. */
function GuestName({ session, live }: { session: LiveSession; live: LiveSnapshot }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [color, setColor] = useState(live.me?.color ?? guestIdentity().color);
  const me = live.me;
  if (!me) return null;
  const save = () => {
    const done = session.renameGuest({ name: draft, color });
    if (done) setEditing(false);
  };
  if (!editing) {
    return (
      <span className="de-status-extra" data-guest-name>
        <i className="de-dot" style={{ background: me.color }} aria-hidden />
        <span>Editing as {me.name} (guest)</span>
        <button type="button" className="de-link" onClick={() => { setDraft(me.name); setColor(me.color); setEditing(true); }}>Change</button>
      </span>
    );
  }
  return (
    <form className="de-status-extra" data-guest-name-form onSubmit={(e) => { e.preventDefault(); save(); }}>
      <label className="sr-only" htmlFor="de-guest-name">Your name in this document</label>
      <input
        id="de-guest-name"
        className="de-guest-input"
        autoFocus
        value={draft}
        maxLength={GUEST_NAME_MAX}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }}
      />
      <span role="radiogroup" aria-label="Your colour" className="de-swatches">
        {LIVE_PEER_COLORS.map((c, i) => (
          <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={COLOR_NAMES[i]} className="de-swatch" style={{ background: c }} onClick={() => setColor(c)} />
        ))}
      </span>
      <button type="submit" className="de-link" disabled={!draft.trim()}>Save</button>
    </form>
  );
}

function DocEditorStatus({ editor, live, canEdit, notice, extra }: { editor: Editor; live: LiveSnapshot; canEdit: boolean; notice: string | null; extra?: ReactNode }) {
  const [words, setWords] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const count = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setWords(wordCount(editor.state.doc.textBetween(0, editor.state.doc.content.size, " ", " "))), 250);
    };
    count();
    editor.on("update", count);
    return () => {
      clearTimeout(timer);
      editor.off("update", count);
    };
  }, [editor]);
  const line = useMemo(() => (notice ? { text: notice, tone: "warn" as const } : statusLine(live, canEdit)), [notice, live, canEdit]);
  return (
    <div className="de-status">
      <span className="de-status-state" role="status" aria-live="polite">
        <span key={line.text}>
          {line.tone ? <i className="de-dot" data-tone={line.tone} aria-hidden /> : null}
          {line.text}
        </span>
      </span>
      {extra}
      <span>{words.toLocaleString()} {words === 1 ? "word" : "words"}</span>
    </div>
  );
}

export default DocEditor;
