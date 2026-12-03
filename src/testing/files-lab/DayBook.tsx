// Day book: every file at the moment it was made, under the line that asked for it, read like the chat.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "../../icons";
import { LabFrame } from "../lab-frame";
import { botOf, formatBytes, type LabFile } from "../shop-lab-data";
import { clock, dayLabel, kindWord, LAB_FILES, matches, sourceLine } from "./data";
import { FilePreview } from "./Preview";
import { BotChips, BotMark, DownloadButton, OpenInChat, Said, useSaid } from "./parts";
import { spring, type SpringHandle } from "./spring";

function Source({ file }: { file: LabFile }) {
  const source = sourceLine(file);
  return (
    <p className="fl-source">
      {source.quote ? <><q>{source.quote}</q><span className="fl-dim"> {source.text}</span></> : <span className="fl-dim">{source.text}</span>}
    </p>
  );
}

function Card({ file, open, onOpen, onClose, say }: { file: LabFile; open: boolean; onOpen: () => void; onClose: () => void; say: (text: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef({ w: 0, h: 0 });
  const motion = useRef<SpringHandle | null>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = box.current!;
    const size = () => ({ w: el.offsetWidth, h: el.offsetHeight });
    if (first.current) { first.current = false; last.current = size(); return; }
    const from = last.current;
    motion.current?.stop();
    el.style.width = "";
    el.style.height = "";
    const to = size();
    last.current = to;
    // one number, 0 to 1, drives both the width and the height so they land together
    motion.current = spring(0, 1, (p) => {
      el.style.width = `${from.w + (to.w - from.w) * p}px`;
      el.style.height = `${from.h + (to.h - from.h) * p}px`;
    }, () => { el.style.width = ""; el.style.height = ""; });
    if (open) el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [open]);
  useEffect(() => () => motion.current?.stop(), []);

  const foot = (
    <span className="fl-card-foot">
      <span className="fl-name">{file.name}</span>
      <span className="fl-dim">{kindWord[file.kind]}, {file.rows ? `${file.rows} rows, ` : ""}{formatBytes(file.bytes)}</span>
    </span>
  );
  return (
    <div ref={box} className="fl-card" data-open={open ? "" : undefined} data-files-card={file.id}>
      {open ? (
        <div className="fl-reader" role="region" aria-label={file.name} onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}>
          <div className="fl-reader-top">
            {foot}
            <button type="button" className="fl-icon" aria-label="Close" onClick={onClose} autoFocus><X size={16} aria-hidden="true" /></button>
          </div>
          <div className="fl-reader-body"><FilePreview file={file} size="large" /></div>
          <div className="fl-actions">
            <DownloadButton file={file} onDone={say} />
            <OpenInChat file={file} onDone={say} />
            {file.version && file.version > 1 && <span className="fl-dim fl-version">Version {file.version}</span>}
          </div>
        </div>
      ) : (
        <button type="button" className="fl-card-button" aria-expanded={false} onClick={onOpen}>
          <FilePreview file={file} />
          {foot}
        </button>
      )}
    </div>
  );
}

export function DayBook() {
  const [botId, setBotId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [said, say] = useSaid();
  const counts = useMemo(() => LAB_FILES.reduce<Record<string, number>>((all, file) => ({ ...all, [file.botId]: (all[file.botId] ?? 0) + 1 }), {}), []);
  const shown = (file: LabFile) => (!botId || file.botId === botId) && matches(file, query);
  const groups = useMemo(() => {
    const out: Array<{ label: string; files: LabFile[] }> = [];
    for (const file of LAB_FILES) {
      const label = dayLabel(file.at);
      const group = out.find((one) => one.label === label);
      if (group) group.files.push(file); else out.push({ label, files: [file] });
    }
    return out;
  }, []);
  const visible = LAB_FILES.filter(shown).length;
  let index = 0;

  return (
    <LabFrame place="files" botId={botId ?? undefined}>
      <div className="fl-root"><div className="fl-scroll">
        <div className="fl-daybook">
          <header className="fl-head fl-arrive" style={{ "--i": 0 } as React.CSSProperties}>
            <h1 className="fl-title">Files</h1>
            <label className="fl-search">
              <Search size={14} aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search files" aria-label="Search files" />
              {query && <button type="button" className="fl-icon fl-icon-small" aria-label="Clear search" onClick={() => setQuery("")}><X size={12} aria-hidden="true" /></button>}
            </label>
          </header>
          <div className="fl-arrive" style={{ "--i": 1 } as React.CSSProperties}>
            <BotChips value={botId} onChange={(next) => { setBotId(next); setOpenId(null); }} counts={counts} />
          </div>
          {groups.map((group) => {
            const any = group.files.some(shown);
            return (
              <section key={group.label} className="fl-collapse" data-hidden={any ? undefined : ""} inert={!any}>
                <div className="fl-collapse-inner">
                  <h2 className="fl-day">{group.label}</h2>
                  {group.files.map((file) => {
                    const bot = botOf(file.botId);
                    const on = shown(file);
                    const at = Math.min(index++, 8);
                    return (
                      <article key={file.id} className="fl-collapse" data-hidden={on ? undefined : ""} inert={!on}>
                        <div className="fl-collapse-inner">
                          <div className="fl-entry fl-arrive" style={{ "--i": 2 + at * 0.5 } as React.CSSProperties}>
                            <BotMark bot={bot} size={24} />
                            <div className="fl-entry-body">
                              <p className="fl-entry-meta"><span className="fl-name">{bot.name}</span><span className="fl-dim">{clock(file.at)}</span></p>
                              <Source file={file} />
                              <Card file={file} open={openId === file.id} onOpen={() => setOpenId(file.id)} onClose={() => setOpenId(null)} say={say} />
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {visible === 0 && (
            <p className="fl-empty">
              {query ? `Nothing matches “${query}”.` : `No files from ${botOf(botId!).name} yet.`}{" "}
              <span className="fl-dim">{botId ? `Files ${botOf(botId).name} makes in chat or in routines show up here.` : "Try a file name, a bot or a word from the chat."}</span>
            </p>
          )}
        </div>
      </div>
      <Said text={said} /></div>
    </LabFrame>
  );
}
