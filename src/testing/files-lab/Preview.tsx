// A file drawn as itself: a sheet's real rows, a document's first lines, a picture of the mug in its two tones,
// a PDF's page, an app or web page in a small window.
import { botOf, type LabFile } from "../shop-lab-data";

type Size = "card" | "large";

function Grid({ grid, size }: { grid: string[][]; size: Size }) {
  const rows = size === "large" ? grid : grid.slice(0, 5);
  const columns = size === "large" ? grid[0]!.length : Math.min(4, grid[0]!.length);
  return (
    <table className="fl-grid" data-size={size}>
      <thead><tr>{rows[0]!.slice(0, columns).map((cell, index) => <th key={index} scope="col">{cell}</th>)}</tr></thead>
      <tbody>
        {rows.slice(1).map((row, at) => (
          <tr key={at}>{row.slice(0, columns).map((cell, index) => <td key={index} data-number={/^\$?[\d,.]+$/.test(cell) ? "" : undefined}>{cell}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

/** The mug the picture is of, in the picture's own two tones. */
export function StillLife({ swatch, square }: { swatch: [string, string]; square?: boolean }) {
  const [object, ground] = swatch;
  return (
    <svg className="fl-still" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`light-${object.slice(1)}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={object} />
          <stop offset="0.55" stopColor={`color-mix(in srgb, ${object} 78%, white)`} />
          <stop offset="1" stopColor={`color-mix(in srgb, ${object} 82%, black)`} />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={ground} />
      <rect y="132" width="320" height="68" fill={`color-mix(in srgb, ${ground} 88%, ${object})`} />
      <ellipse cx={square ? 160 : 176} cy="160" rx="62" ry="9" fill={`color-mix(in srgb, ${ground} 70%, black)`} opacity="0.35" />
      <g transform={square ? "translate(-16 0)" : undefined}>
        <path d="M218 92 c22 0 26 34 0 38" fill="none" stroke={object} strokeWidth="9" strokeLinecap="round" />
        <path d="M134 74 h84 v70 q0 18 -18 18 h-48 q-18 0 -18 -18 z" fill={`url(#light-${object.slice(1)})`} />
        <ellipse cx="176" cy="74" rx="42" ry="7" fill={`color-mix(in srgb, ${object} 60%, black)`} />
        <ellipse cx="176" cy="73" rx="42" ry="6" fill="none" stroke={`color-mix(in srgb, ${object} 55%, white)`} strokeWidth="1.5" />
      </g>
    </svg>
  );
}

function Lines({ lines, size, page }: { lines: string[]; size: Size; page?: boolean }) {
  const shown = size === "large" ? lines : lines.slice(0, 3);
  return (
    <div className="fl-lines" data-page={page ? "" : undefined}>
      {shown.map((line, index) => <p key={index} data-first={index === 0 ? "" : undefined}>{line}</p>)}
    </div>
  );
}

function Window({ file, size }: { file: LabFile; size: Size }) {
  const bot = botOf(file.botId);
  const lines = file.lines ?? [file.name];
  return (
    <div className="fl-window">
      <div className="fl-window-bar" aria-hidden="true"><i /><i /><i /></div>
      <div className="fl-window-body">
        <p className="fl-window-head">{lines[0]}</p>
        {file.kind === "app" ? (
          <svg className="fl-window-chart" viewBox="0 0 240 70" preserveAspectRatio="none" aria-hidden="true">
            {[14, 35, 56].map((y) => <line key={y} x1="0" x2="240" y1={y} y2={y} className="fl-rule" />)}
            <polyline className="fl-them" points="0,40 30,38 60,42 90,36 120,37 150,30 180,33 210,26 240,28" />
            <polyline style={{ stroke: `var(--identity-${bot.color})` }} className="fl-ours" points="0,30 30,31 60,29 90,30 120,26 150,27 180,24 210,25 240,22" />
          </svg>
        ) : (
          <Lines lines={lines.slice(1)} size={size} />
        )}
      </div>
    </div>
  );
}

export function FilePreview({ file, size = "card" }: { file: LabFile; size?: Size }) {
  return (
    <div className="fl-preview" data-kind={file.kind} data-size={size}>
      {file.grid ? <Grid grid={file.grid} size={size} />
        : file.kind === "image" && file.swatch ? <StillLife swatch={file.swatch} square={file.name.includes("square")} />
        : file.kind === "app" || file.kind === "page" ? <Window file={file} size={size} />
        : <Lines lines={file.lines ?? [file.name]} size={size} page={file.kind === "pdf"} />}
    </div>
  );
}
