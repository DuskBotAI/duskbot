// Piles: each bot's output is a pile on a desk. A pile fans out into that bot's files laid flat; the rest step aside
// into a row of bots at the top.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { X } from "../../icons";
import { LabFrame } from "../lab-frame";
import { BOTS, botOf, formatBytes, whenText, type LabFile } from "../shop-lab-data";
import { CATEGORIES, categoryOf, kindWord, LAB_FILES, sourceLine, type Category } from "./data";
import { FilePreview } from "./Preview";
import { BotChips, BotMark, DownloadButton, OpenInChat, Said, useSaid } from "./parts";
import { reducedMotion, spring, type SpringHandle } from "./spring";
import "./piles.css";

const TILT = [-1, 2, -3];
const NUDGE = [[0, 0], [5, 5], [-6, 10]];

interface Origin { rect: DOMRect; tilt: number }

function Sheet({ file, layer }: { file: LabFile; layer: number }) {
  return (
    <div className="fl-sheet" data-sheet={file.id} data-layer={layer} style={{ "--tilt": `${TILT[layer]}deg`, "--dx": `${NUDGE[layer]![0]}px`, "--dy": `${NUDGE[layer]![1]}px`, zIndex: 3 - layer } as React.CSSProperties}>
      <FilePreview file={file} />
      <span className="fl-sheet-name">{file.name}</span>
    </div>
  );
}

function Desk({ onOpen }: { onOpen: (botId: string, origins: Record<string, Origin>, fallback: DOMRect) => void }) {
  return (
    <div className="fl-desk">
      {BOTS.map((bot, index) => {
        const files = LAB_FILES.filter((file) => file.botId === bot.id);
        const top = files.slice(0, 3);
        return (
          <button
            key={bot.id}
            type="button"
            className="fl-pile fl-arrive"
            data-files-pile={bot.id}
            style={{ "--i": 1 + index * 0.5 } as React.CSSProperties}
            aria-label={`${bot.name}, ${files.length} files`}
            onClick={(event) => {
              const origins: Record<string, Origin> = {};
              event.currentTarget.querySelectorAll<HTMLElement>("[data-sheet]").forEach((sheet) => {
                origins[sheet.dataset.sheet!] = { rect: sheet.getBoundingClientRect(), tilt: TILT[Number(sheet.dataset.layer)]! };
              });
              onOpen(bot.id, origins, event.currentTarget.querySelector("[data-layer='0']")!.getBoundingClientRect());
            }}
          >
            <span className="fl-stack">{top.map((file, layer) => <Sheet key={file.id} file={file} layer={layer} />).reverse()}</span>
            <span className="fl-pile-label">
              <BotMark bot={bot} size={20} />
              <span className="fl-name">{bot.name}</span>
              <span className="fl-dim">{files.length === 1 ? "1 file" : `${files.length} files`}</span>
              <span className="fl-dim fl-pile-when">{whenText(files[0]!.at)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Reader({ file, onClose, say }: { file: LabFile; onClose: () => void; say: (text: string) => void }) {
  const [leaving, setLeaving] = useState(false);
  const close = () => { setLeaving(true); setTimeout(onClose, reducedMotion() ? 0 : 150); };
  const source = sourceLine(file);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  return (
    <div className="fl-scrim" data-leaving={leaving ? "" : undefined} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="fl-modal" role="dialog" aria-modal="true" aria-label={file.name} data-files-reader>
        <div className="fl-reader-top">
          <span className="fl-card-foot"><span className="fl-name">{file.name}</span><span className="fl-dim">{kindWord[file.kind]}, {formatBytes(file.bytes)}</span></span>
          <button type="button" className="fl-icon" aria-label="Close" onClick={close} autoFocus><X size={16} aria-hidden="true" /></button>
        </div>
        <p className="fl-modal-source">{source.quote ? <q>{source.quote}</q> : null} <span className="fl-dim">{source.text}</span></p>
        <FilePreview file={file} size="large" />
        <div className="fl-actions"><DownloadButton file={file} onDone={say} /><OpenInChat file={file} onDone={say} /></div>
      </div>
    </div>
  );
}

function Spread({ botId, origins, fallback, onBot, onBack, say }: {
  botId: string;
  origins: Record<string, Origin>;
  fallback: DOMRect | null;
  onBot: (botId: string, from: DOMRect | null) => void;
  onBack: () => void;
  say: (text: string) => void;
}) {
  const bot = botOf(botId);
  const files = LAB_FILES.filter((file) => file.botId === botId);
  const [kind, setKind] = useState<Category | null>(null);
  const [reading, setReading] = useState<LabFile | null>(null);
  const [gathering, setGathering] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const springs = useRef<SpringHandle[]>([]);
  const counts = useMemo(() => LAB_FILES.reduce<Record<string, number>>((all, file) => ({ ...all, [file.botId]: (all[file.botId] ?? 0) + 1 }), {}), []);
  const shown = files.filter((file) => !kind || categoryOf(file) === kind);
  const kinds = CATEGORIES.filter((one) => files.some((file) => categoryOf(file) === one.id));

  // each tile flies from where its sheet lay on the pile to its place, 30ms apart, on the spring
  useLayoutEffect(() => {
    springs.current.forEach((one) => one.stop());
    const tiles = [...grid.current!.querySelectorAll<HTMLElement>("[data-tile]")];
    springs.current = tiles.map((tile, index) => {
      const end = tile.getBoundingClientRect();
      const origin = origins[tile.dataset.tile!];
      const start = origin?.rect ?? fallback;
      if (!start) { tile.style.opacity = "1"; return { stop: () => undefined }; }
      const dx = start.left - end.left;
      const dy = start.top - end.top;
      const sx = start.width / end.width;
      const sy = Math.min(1.4, start.height / end.height);
      const tilt = origin?.tilt ?? -1;
      const fades = !origin;
      return spring(0, 1, (p) => {
        const q = 1 - p;
        tile.style.transform = `translate(${dx * q}px, ${dy * q}px) rotate(${tilt * q}deg) scale(${sx + (1 - sx) * p}, ${sy + (1 - sy) * p})`;
        tile.style.opacity = fades ? String(Math.min(1, p * 1.6)) : "1";
      }, () => { tile.style.transform = ""; tile.style.opacity = ""; }, index * 30);
    });
    return () => springs.current.forEach((one) => one.stop());
  }, [botId, origins, fallback]);

  const gather = () => { setGathering(true); setTimeout(onBack, reducedMotion() ? 0 : 140); };

  return (
    <div className="fl-spread" data-gathering={gathering ? "" : undefined}>
      <div className="fl-spread-top fl-arrive" style={{ "--i": 0 } as React.CSSProperties}>
        <BotChips value={botId} counts={counts} onChange={(next) => {
          if (!next) { gather(); return; }
          if (next === botId) return;
          setKind(null);
          onBot(next, document.querySelector(`[data-chip="${next}"]`)?.getBoundingClientRect() ?? null);
        }} />
      </div>
      <div className="fl-spread-head">
        <div className="fl-spread-who">
          <BotMark bot={bot} size={28} />
          <div><h1 className="fl-title">{bot.name}</h1><p className="fl-label">{bot.title}, {files.length === 1 ? "1 file" : `${files.length} files`}</p></div>
        </div>
        {kinds.length > 1 && (
          <div className="fl-kinds" role="radiogroup" aria-label="Kind">
            <button type="button" role="radio" aria-checked={kind === null} className="fl-kind" onClick={() => setKind(null)}>All <span className="fl-count">{files.length}</span></button>
            {kinds.map((one) => (
              <button key={one.id} type="button" role="radio" aria-checked={kind === one.id} className="fl-kind" onClick={() => setKind(one.id)}>
                {one.label} <span className="fl-count">{files.filter((file) => categoryOf(file) === one.id).length}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={grid} className="fl-tiles" key={kind ?? "all"} data-filtered={kind ? "" : undefined}>
        {shown.map((file) => {
          const source = sourceLine(file);
          return (
            <button key={file.id} type="button" className="fl-tile" data-tile={file.id} onClick={() => setReading(file)}>
              <FilePreview file={file} />
              <span className="fl-tile-text">
                <span className="fl-name">{file.name}</span>
                <span className="fl-tile-source">{source.quote ? `“${source.quote}”` : source.text}</span>
                <span className="fl-dim">{whenText(file.at)}, {formatBytes(file.bytes)}</span>
              </span>
            </button>
          );
        })}
      </div>
      {reading && <Reader file={reading} onClose={() => setReading(null)} say={say} />}
    </div>
  );
}

export function Piles() {
  const [open, setOpen] = useState<{ botId: string; origins: Record<string, Origin>; fallback: DOMRect | null } | null>(null);
  const [said, say] = useSaid();
  const [back, setBack] = useState(false);
  return (
    <LabFrame place="files" botId={open?.botId}>
      <div className="fl-root">
        <div className="fl-scroll">
          {open ? (
            <Spread
              key={open.botId}
              botId={open.botId}
              origins={open.origins}
              fallback={open.fallback}
              onBot={(botId, from) => setOpen({ botId, origins: {}, fallback: from })}
              onBack={() => { setBack(true); setOpen(null); }}
              say={say}
            />
          ) : (
            <div className="fl-desk-wrap" data-return={back ? "" : undefined}>
              <header className="fl-desk-head fl-arrive" style={{ "--i": 0 } as React.CSSProperties}>
                <h1 className="fl-title">Files</h1>
                <p className="fl-label">{LAB_FILES.length} files from {BOTS.length} bots. Open a pile to see everything one bot made.</p>
              </header>
              <Desk onOpen={(botId, origins, fallback) => { setBack(false); setOpen({ botId, origins, fallback }); }} />
            </div>
          )}
        </div>
        <Said text={said} />
      </div>
    </LabFrame>
  );
}
