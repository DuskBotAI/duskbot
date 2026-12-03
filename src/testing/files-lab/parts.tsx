// Parts the three directions share: the download button that says what it did, Open in chat, and the bot chips.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MausAvatar } from "../../components/Avatar";
import { Check, Download, MessageSquare } from "../../icons";
import { BOTS, type LabBot, type LabFile } from "../shop-lab-data";
import { follower } from "./spring";

export function BotMark({ bot, size = 20 }: { bot: LabBot; size?: number }) {
  return <MausAvatar color={bot.color} bodyId={bot.body} size={size} animated={false} trackPointer={false} label={bot.name} />;
}

/** Download, then "Downloaded" with a check for 1.6s, then back; the width holds the longer label. */
export function DownloadButton({ file, onDone }: { file: LabFile; onDone?: (text: string) => void }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <button type="button" className="fl-btn fl-btn-ink" data-files-download onClick={() => { setDone(true); onDone?.(`Downloaded ${file.name}`); }}>
      <span className="fl-swap" data-on={done ? "b" : "a"}>
        <span data-face="a"><Download size={14} aria-hidden="true" />Download</span>
        <span data-face="b" aria-hidden={!done}><Check size={14} aria-hidden="true" />Downloaded</span>
      </span>
    </button>
  );
}

export function OpenInChat({ file, onDone }: { file: LabFile; onDone?: (text: string) => void }) {
  return (
    <button type="button" className="fl-btn fl-btn-tone" onClick={() => onDone?.(file.from.kind === "chat" ? `Opening ${file.from.threadName}` : "Opening the chat it was posted in")}>
      <MessageSquare size={14} aria-hidden="true" />Open in chat
    </button>
  );
}

/** All, then one chip per bot; the thumb travels between them on a spring. */
export function BotChips({ value, onChange, counts }: { value: string | null; onChange: (botId: string | null) => void; counts: Record<string, number> }) {
  const row = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const x = useRef(follower((v) => { if (thumb.current) thumb.current.style.transform = `translateX(${v}px)`; }));
  const w = useRef(follower((v) => { if (thumb.current) thumb.current.style.width = `${v}px`; }));
  useLayoutEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>(`[data-chip="${value ?? "all"}"]`);
    if (!chip) return;
    x.current.set(chip.offsetLeft);
    w.current.set(chip.offsetWidth);
  }, [value]);
  useEffect(() => () => { x.current.stop(); w.current.stop(); }, []);
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return (
    <div ref={row} className="fl-chips" role="radiogroup" aria-label="Whose files">
      <span ref={thumb} className="fl-chips-thumb" aria-hidden="true" />
      <button type="button" role="radio" aria-checked={value === null} data-chip="all" className="fl-chip" onClick={() => onChange(null)}>
        All <span className="fl-count">{total}</span>
      </button>
      {BOTS.map((bot) => (
        <button key={bot.id} type="button" role="radio" aria-checked={value === bot.id} data-chip={bot.id} className="fl-chip" onClick={() => onChange(bot.id)}>
          <BotMark bot={bot} size={16} />{bot.name} <span className="fl-count">{counts[bot.id] ?? 0}</span>
        </button>
      ))}
    </div>
  );
}

/** One quiet line that says what just happened, read out to screen readers. */
export function Said({ text }: { text: string }) {
  return <p className="fl-said" role="status" aria-live="polite" data-on={text ? "" : undefined}>{text}</p>;
}

export function useSaid(): [string, (text: string) => void] {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!text) return;
    const timer = setTimeout(() => setText(""), 2600);
    return () => clearTimeout(timer);
  }, [text]);
  return [text, setText];
}
