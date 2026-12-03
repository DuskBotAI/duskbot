// Finder: the operator's view. Kinds and bots on the left, every file in one sortable list, the selected file open
// beside it with what made it.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { FileKindIcon } from "../../components/bot-panel/FileKindIcon";
import { ChevronDown, ChevronUp, Pencil, Trash2, X } from "../../icons";
import { LabFrame } from "../lab-frame";
import { BOTS, botOf, formatBytes, whenText, type LabFile } from "../shop-lab-data";
import { CATEGORIES, categoryOf, kindWord, LAB_FILES, madeBy, sourceLine, type Category } from "./data";
import { FilePreview } from "./Preview";
import { BotMark, DownloadButton, OpenInChat, Said, useSaid } from "./parts";
import { reducedMotion } from "./spring";
import "./finder.css";

type SortKey = "name" | "bot" | "made" | "size" | "when";
const COLUMNS: Array<{ key: SortKey; label: string }> = [
  { key: "name", label: "Name" }, { key: "bot", label: "Bot" }, { key: "made", label: "Made by" }, { key: "size", label: "Size" }, { key: "when", label: "When" },
];
const EXTENSION: Record<LabFile["kind"], string> = { document: ".md", sheet: ".csv", export: ".csv", page: ".html", app: ".html", image: ".png", pdf: ".pdf" };
const iconName = (file: LabFile) => (/\.[a-z]{2,4}$/i.test(file.name) ? file.name : `${file.name}${EXTENSION[file.kind]}`);

function compare(key: SortKey) {
  return (a: LabFile, b: LabFile) => {
    if (key === "name") return a.name.localeCompare(b.name);
    if (key === "bot") return botOf(a.botId).name.localeCompare(botOf(b.botId).name) || b.at - a.at;
    if (key === "made") return madeBy(a).localeCompare(madeBy(b));
    if (key === "size") return a.bytes - b.bytes;
    return a.at - b.at;
  };
}

function Pane({ file, onRename, onDelete, say }: { file: LabFile; onRename: (name: string) => void; onDelete: () => void; say: (text: string) => void }) {
  const [mode, setMode] = useState<"idle" | "rename" | "delete">("idle");
  const [name, setName] = useState(file.name);
  const bot = botOf(file.botId);
  const source = sourceLine(file);
  const save = () => { const next = name.trim(); if (next && next !== file.name) onRename(next); setMode("idle"); };
  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") save();
    if (event.key === "Escape") { event.stopPropagation(); setName(file.name); setMode("idle"); }
  };
  return (
    <div className="fl-pane-inner" data-files-pane={file.id}>
      <div className="fl-pane-head">
        <FileKindIcon name={iconName(file)} />
        {mode === "rename"
          ? <input className="fl-rename" autoFocus value={name} maxLength={120} aria-label="File name" onChange={(event) => setName(event.target.value)} onKeyDown={onKey} onBlur={save} />
          : <p className="fl-pane-name">{file.name}</p>}
      </div>
      <dl className="fl-facts">
        <dt>Bot</dt><dd><BotMark bot={bot} size={16} />{bot.name}</dd>
        <dt>Made by</dt><dd>{source.quote ? <span>{madeBy(file)}: <q>{source.quote}</q></span> : source.text}</dd>
        <dt>Kind</dt><dd>{kindWord[file.kind]}{file.rows ? `, ${file.rows} rows` : ""}{file.version ? `, version ${file.version}` : ""}</dd>
        <dt>Size</dt><dd className="fl-num">{formatBytes(file.bytes)}</dd>
        <dt>Made</dt><dd>{whenText(file.at)}</dd>
      </dl>
      <FilePreview file={file} size="large" />
      {mode === "delete" ? (
        <div className="fl-actions fl-ask" role="group" aria-label={`Delete ${file.name}?`}>
          <span className="fl-ask-text">Delete {file.name}?</span>
          <button type="button" className="fl-btn fl-btn-quiet" onClick={() => setMode("idle")} autoFocus>Cancel</button>
          <button type="button" className="fl-btn fl-btn-danger" onClick={onDelete} data-files-confirm-delete>Delete</button>
        </div>
      ) : (
        <div className="fl-actions">
          <DownloadButton file={file} onDone={say} />
          <OpenInChat file={file} onDone={say} />
          <span className="fl-actions-end">
            <button type="button" className="fl-icon" aria-label="Rename" onClick={() => { setName(file.name); setMode("rename"); }}><Pencil size={15} aria-hidden="true" /></button>
            <button type="button" className="fl-icon" aria-label="Delete" data-files-delete onClick={() => setMode("delete")}><Trash2 size={15} aria-hidden="true" /></button>
          </span>
        </div>
      )}
    </div>
  );
}

export function Finder() {
  const [files, setFiles] = useState(LAB_FILES);
  const [kind, setKind] = useState<Category | null>(null);
  const [botId, setBotId] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; up: boolean }>({ key: "when", up: false });
  const [selected, setSelected] = useState<string | null>(LAB_FILES[0]!.id);
  const [shown, setShown] = useState<string | null>(LAB_FILES[0]!.id);
  const [out, setOut] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [undo, setUndo] = useState<{ file: LabFile; index: number } | null>(null);
  const [said, say] = useSaid();
  const list = useRef<HTMLDivElement>(null);

  const inBot = files.filter((file) => !botId || file.botId === botId);
  const rows = useMemo(() => {
    const sorted = inBot.filter((file) => !kind || categoryOf(file) === kind).sort(compare(sort.key));
    return sort.up ? sorted : sorted.reverse();
  }, [inBot, kind, sort]);

  // keep the selection inside what is listed
  useEffect(() => {
    if (!rows.some((file) => file.id === selected)) setSelected(rows[0]?.id ?? null);
  }, [rows, selected]);

  // the open file swaps by a short fade and blur, never a one-frame jump
  useEffect(() => {
    if (selected === shown) return;
    if (reducedMotion() || shown === null) { setShown(selected); return; }
    setOut(true);
    const timer = setTimeout(() => { setShown(selected); setOut(false); }, 90);
    return () => clearTimeout(timer);
  }, [selected, shown]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    list.current?.querySelector(`[data-row="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = rows.findIndex((file) => file.id === selected);
    const to = event.key === "ArrowDown" ? at + 1 : event.key === "ArrowUp" ? at - 1 : event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : null;
    if (to === null) { if (event.key === "Enter" && selected) setSheet(true); return; }
    event.preventDefault();
    const next = rows[Math.max(0, Math.min(rows.length - 1, to))];
    if (next) setSelected(next.id);
  };

  const file = files.find((one) => one.id === shown) ?? (undo?.file.id === shown ? undo.file : null);
  const remove = (gone: LabFile) => {
    const index = files.findIndex((one) => one.id === gone.id);
    const at = rows.findIndex((one) => one.id === gone.id);
    setFiles((all) => all.filter((one) => one.id !== gone.id));
    setSelected(rows[at + 1]?.id ?? rows[at - 1]?.id ?? null);
    setUndo({ file: gone, index });
  };
  const bot = botId ? botOf(botId) : null;
  const kindInfo = CATEGORIES.find((one) => one.id === kind);

  const side = (
    <>
      <button type="button" className="fl-side-item" aria-pressed={kind === null} onClick={() => setKind(null)}>All files<span className="fl-count">{inBot.length}</span></button>
      {CATEGORIES.map((one) => (
        <button key={one.id} type="button" className="fl-side-item" aria-pressed={kind === one.id} onClick={() => setKind(one.id)}>
          {one.label}<span className="fl-count">{inBot.filter((f) => categoryOf(f) === one.id).length}</span>
        </button>
      ))}
    </>
  );
  const bots = (
    <>
      <button type="button" className="fl-side-item" aria-pressed={botId === null} onClick={() => setBotId(null)}>Every bot<span className="fl-count">{files.length}</span></button>
      {BOTS.map((one) => (
        <button key={one.id} type="button" className="fl-side-item" aria-pressed={botId === one.id} data-files-bot={one.id} onClick={() => setBotId(one.id)}>
          <BotMark bot={one} size={16} />{one.name}<span className="fl-count">{files.filter((f) => f.botId === one.id).length}</span>
        </button>
      ))}
    </>
  );

  return (
    <LabFrame place="files" botId={botId ?? undefined}>
      <div className="fl-root">
        <div className="fl-finder">
          <aside className="fl-side fl-arrive" style={{ "--i": 0 } as React.CSSProperties} aria-label="Filters">
            <h1 className="fl-title fl-side-title">Files</h1>
            <nav className="fl-side-group" aria-label="Kinds">{side}</nav>
            <p className="fl-label fl-side-label">Bots</p>
            <nav className="fl-side-group" aria-label="Bots">{bots}</nav>
          </aside>
          <section className="fl-listcol fl-arrive" style={{ "--i": 1 } as React.CSSProperties} aria-label="Files">
            <div className="fl-phone-filters">
              <div className="fl-scrollrow">{side}</div>
              <div className="fl-scrollrow">{bots}</div>
            </div>
            <div className="fl-listhead" role="row">
              {COLUMNS.map((column) => (
                <button key={column.key} type="button" className="fl-sort" data-col={column.key} aria-sort={sort.key === column.key ? (sort.up ? "ascending" : "descending") : "none"}
                  onClick={() => setSort((now) => ({ key: column.key, up: now.key === column.key ? !now.up : column.key === "name" || column.key === "bot" || column.key === "made" }))}>
                  {column.label}
                  {sort.key === column.key && (sort.up ? <ChevronUp size={12} aria-hidden="true" /> : <ChevronDown size={12} aria-hidden="true" />)}
                </button>
              ))}
            </div>
            {undo && (
              <p className="fl-undo" role="status">Deleted {undo.file.name}.
                <button type="button" className="fl-btn fl-btn-quiet" onClick={() => { setFiles((all) => { const next = [...all]; next.splice(undo.index, 0, undo.file); return next; }); setSelected(undo.file.id); setUndo(null); }}>Undo</button>
              </p>
            )}
            {rows.length ? (
              <div ref={list} className="fl-list" role="listbox" tabIndex={0} aria-label="Files" aria-activedescendant={selected ? `row-${selected}` : undefined} onKeyDown={move}>
                {rows.map((row) => {
                  const rowBot = botOf(row.botId);
                  return (
                    <div key={row.id} id={`row-${row.id}`} role="option" aria-selected={row.id === selected} className="fl-row" data-row={row.id}
                      onClick={() => { setSelected(row.id); list.current?.focus({ preventScroll: true }); if (matchMedia("(max-width: 720px)").matches) setSheet(true); }}>
                      <span className="fl-cell-name"><FileKindIcon name={iconName(row)} /><span className="fl-row-name">{row.name}</span></span>
                      <span className="fl-cell-bot"><BotMark bot={rowBot} size={16} /><span>{rowBot.name}</span></span>
                      <span className="fl-cell-made">{madeBy(row)}</span>
                      <span className="fl-cell-size fl-num">{formatBytes(row.bytes)}</span>
                      <span className="fl-cell-when">{whenText(row.at)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="fl-list-empty">
                {bot ? `No ${kindInfo?.one ?? "files"} from ${bot.name} yet.` : `No ${kindInfo?.one ?? "files"} yet.`}{" "}
                <span className="fl-dim">{bot ? `Files ${bot.name} makes in chat or in routines show up here.` : "Files your bots make in chat or in routines show up here."}</span>
              </p>
            )}
          </section>
          <aside className="fl-pane" data-sheet={sheet ? "" : undefined} aria-label="Preview">
            <button type="button" className="fl-icon fl-sheet-close" aria-label="Close preview" onClick={() => setSheet(false)}><X size={16} aria-hidden="true" /></button>
            <div className="fl-pane-swap" data-out={out ? "" : undefined}>
              {file && (rows.some((row) => row.id === file.id) || out)
                ? <Pane key={file.id} file={file} say={say}
                    onRename={(next) => { setFiles((all) => all.map((one) => (one.id === file.id ? { ...one, name: next } : one))); say(`Renamed to ${next}`); }}
                    onDelete={() => { remove(file); setSheet(false); }} />
                : <p className="fl-pane-empty fl-dim">Pick a file to see it here.</p>}
            </div>
          </aside>
        </div>
        <Said text={said} />
      </div>
    </LabFrame>
  );
}
