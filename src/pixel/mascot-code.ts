import { DUSK_BODY_IDS } from "../../shared/body-migration.ts";
import { stillFrame } from "./core.ts";

/** A body's still frame as the iPhone's Live Activity draws it: `<G>:` then G by G digits, row by row, 0 empty, 1 body,
 * 2 eye. */
export function mascotCode(body: string): string {
  const frame = stillFrame(body);
  let digits = "";
  for (let y = 0; y < frame.G; y++) {
    for (let x = 0; x < frame.G; x++) {
      const value = frame.paint[(y + frame.pt) * frame.W + x + frame.px] ?? 0;
      digits += value === 1 || value === 2 ? String(value) : "0";
    }
  }
  return `${frame.G}:${digits}`;
}

/** The widget's table of every body, as its Swift source. */
export function mascotSwiftSource(): string {
  const rows = DUSK_BODY_IDS.map((id) => `        "${id}": "${mascotCode(id)}",`).join("\n");
  return `// Generated from src/pixel/mascot-code.ts (mascotSwiftSource); src/pixel/mascot-code.test.ts fails when it is stale.\n\nenum MascotBodies {\n    static let codes: [String: String] = [\n${rows}\n    ]\n}\n`;
}

/** Monochrome `#`/`.` grid for a body's still frame: body pixels filled (`#`), background and eyes cut out (`.`). */
export function mascotSilhouetteGrid(body: string): string[] {
  const frame = stillFrame(body);
  const rows: string[] = [];
  for (let y = 0; y < frame.G; y++) {
    let row = "";
    for (let x = 0; x < frame.G; x++) {
      const value = frame.paint[(y + frame.pt) * frame.W + x + frame.px] ?? 0;
      row += value === 1 ? "#" : ".";
    }
    rows.push(row);
  }
  return rows;
}

/** Closed seam-free contour path for a `#`/`.` grid (outer loops clockwise, holes counter-clockwise). */
export function silhouetteContourPath(glyph: readonly string[], offset = 1): string {
  const filled = (cx: number, cy: number) => cy >= 0 && cy < glyph.length && cx >= 0 && cx < glyph[cy]!.length && glyph[cy]![cx] === "#";
  const next = new Map<string, Array<[number, number]>>();
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const key = `${x1},${y1}`;
    const list = next.get(key);
    if (list) list.push([x2, y2]);
    else next.set(key, [[x2, y2]]);
  };
  for (let cy = 0; cy < glyph.length; cy++) {
    for (let cx = 0; cx < glyph[cy]!.length; cx++) {
      if (!filled(cx, cy)) continue;
      if (!filled(cx, cy - 1)) add(cx, cy, cx + 1, cy);
      if (!filled(cx + 1, cy)) add(cx + 1, cy, cx + 1, cy + 1);
      if (!filled(cx, cy + 1)) add(cx + 1, cy + 1, cx, cy + 1);
      if (!filled(cx - 1, cy)) add(cx, cy + 1, cx, cy);
    }
  }
  const loops: string[] = [];
  for (const [startKey, edges] of next) {
    while (edges.length) {
      const [sx, sy] = startKey.split(",").map(Number) as [number, number];
      const pts: Array<[number, number]> = [[sx, sy]];
      let [cx, cy] = edges.pop()!;
      let dx = cx - sx, dy = cy - sy;
      while (cx !== sx || cy !== sy) {
        pts.push([cx, cy]);
        const list = next.get(`${cx},${cy}`)!;
        const pick = list.length === 1 ? 0 : list.findIndex(([nx, ny]) => (nx - cx) === -dy && (ny - cy) === dx);
        const [nx, ny] = list.splice(pick >= 0 ? pick : 0, 1)[0]!;
        dx = nx - cx;
        dy = ny - cy;
        cx = nx;
        cy = ny;
      }
      const corners = pts.filter((p, i) => {
        const a = pts[(i - 1 + pts.length) % pts.length]!;
        const b = pts[(i + 1) % pts.length]!;
        return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
      });
      let d = `M${offset + corners[0]![0]},${offset + corners[0]![1]}`;
      for (let i = 1; i < corners.length; i++) {
        const [, py] = corners[i - 1]!, [qx, qy] = corners[i]!;
        d += qy === py ? `H${offset + qx}` : `V${offset + qy}`;
      }
      loops.push(`${d}Z`);
    }
  }
  return loops.join(" ");
}

/** Android 24dp monochrome status bar VectorDrawable XML for a bot mascot body (cutout eyes, 1-cell margin). */
export function androidStatusIconXml(body: string): string {
  const grid = mascotSilhouetteGrid(body);
  const vp = grid.length + 2;
  const pathData = silhouetteContourPath(grid, 1);
  return `<vector xmlns:android="http://schemas.android.com/apk/res/android"\n`
    + `    android:width="24dp"\n`
    + `    android:height="24dp"\n`
    + `    android:viewportWidth="${vp}"\n`
    + `    android:viewportHeight="${vp}">\n`
    + `    <path\n`
    + `        android:fillColor="#FFFFFFFF"\n`
    + `        android:fillType="evenOdd"\n`
    + `        android:pathData="${pathData}" />\n`
    + `</vector>\n`;
}
