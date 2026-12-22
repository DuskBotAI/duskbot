// The pure half of the artifact quality eval: facts read from an artifact's source and from its rendered page, the
// judge's answer, and the pass rule. artifact-quality.ts gathers the inputs; artifact-quality-score.test.ts pins these.
import type { QualityCase } from "./artifact-quality-cases.ts";

/** what the renderer reads from the artifact's own document at one width */
export interface Measure {
  width: number;
  rendered: boolean;
  scrollWidth: number;
  clientWidth: number;
  height: number;
  textChars: number;
  elements: number;
  canvases: number;
  controls: number;
  visibleText: string;
  bodyFont: string;
  headingFont: string;
  errors: string[];
  /** forms submitted by the probe, and how many of those submits the sandbox blocked (kept out of `errors`) */
  forms?: number;
  formBlocked?: number;
}

export interface Interaction { tried: string[]; changed: boolean }

export interface SourceFlags {
  lorem: boolean;
  gradients: number;
  purpleBlueGradient: boolean;
  glow: boolean;
  glass: boolean;
  hexColours: number;
  fontFamilies: string[];
}

export interface DocFacts {
  title: boolean;
  headings: number;
  tables: number;
  paragraphs: number;
  longestParagraphWords: number;
  meanParagraphWords: number;
  words: number;
  lorem: boolean;
}

export const APP_RUBRIC = ["subject", "type", "colour", "content", "finish", "motion"] as const;
export const DOC_RUBRIC = ["subject", "title", "structure", "paragraphs", "tables", "content"] as const;
export type Scores = Record<string, number>;
export interface Verdict { scores: Scores; score: number; pass: boolean; why: string; misses: string[] }

const LOREM = /\blorem ipsum\b|\bdolor sit amet\b/i;

export const overflows = (m: Pick<Measure, "scrollWidth" | "clientWidth">): boolean => m.scrollWidth > m.clientWidth + 1;

/** hue in degrees of a #rgb or #rrggbb colour, null for a grey */
export function hexHue(hex: string): number | null {
  let h = hex.replace("#", "");
  if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}/i.test(h)) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.08) return null;
  const hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (hue * 60 + 360) % 360;
}

const NAMED: Record<string, number> = { blue: 240, royalblue: 225, dodgerblue: 210, indigo: 275, purple: 300, violet: 300, blueviolet: 271, mediumpurple: 260, slateblue: 248, navy: 240, magenta: 300, fuchsia: 300 };

/** colours of one gradient as hues; hsl() and oklch() give their own hue (oklch's is close enough for this split) */
export function gradientHues(gradient: string): number[] {
  const hues: number[] = [];
  for (const m of gradient.matchAll(/#[0-9a-f]{3,8}\b|hsla?\(\s*([\d.]+)|oklch\(\s*[\d.%]+\s+[\d.]+\s+([\d.]+)|rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)|\b([a-z]+)\b/gi)) {
    if (m[0].startsWith("#")) { const hue = hexHue(m[0]); if (hue !== null) hues.push(hue); }
    else if (m[1] !== undefined) hues.push(Number(m[1]) % 360);
    else if (m[2] !== undefined) hues.push(Number(m[2]) % 360);
    else if (m[3] !== undefined) {
      const hex = `#${[m[3], m[4], m[5]].map((v) => Number(v).toString(16).padStart(2, "0")).join("")}`;
      const hue = hexHue(hex);
      if (hue !== null) hues.push(hue);
    } else if (m[6] && NAMED[m[6].toLowerCase()] !== undefined) hues.push(NAMED[m[6].toLowerCase()]!);
  }
  return hues;
}

const isBlue = (hue: number) => hue >= 190 && hue < 250;
const isPurple = (hue: number) => hue >= 250 && hue <= 320;

export function sourceFlags(source: string): SourceFlags {
  const gradients = [...source.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(((?:[^()]|\([^()]*\))*)\)/gi)].map((m) => m[1]!);
  const purpleBlueGradient = gradients.some((g) => { const hues = gradientHues(g); return hues.some(isBlue) && hues.some(isPurple); });
  const glow = /(?:box|text)-shadow\s*:[^;}]*\b0(?:px)?\s+0(?:px)?\s+(?:[1-9]\d|\d{3,})px[^;}]*(?:#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(source)
    || /drop-shadow\(\s*0(?:px)?\s+0(?:px)?\s+(?:[1-9]\d)px/i.test(source)
    || /shadow-\[0_0_\d{2}px/i.test(source);
  const glass = /backdrop-filter\s*:\s*blur|backdrop-blur|backdropFilter\s*:\s*["'`]blur/i.test(source);
  const hexColours = new Set([...source.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)].map((m) => m[0].toLowerCase())).size;
  const fontFamilies = [...new Set([...source.matchAll(/font-family\s*:\s*["']?([^;}"'\n,]+)|fontFamily\s*:\s*["'`]([^"'`]+)/gi)]
    .map((m) => (m[1] ?? m[2] ?? "").split(",")[0]!.replace(/["']/g, "").trim()).filter((name) => name && !name.startsWith("var(") && name !== "inherit"))];
  return { lorem: LOREM.test(source), gradients: gradients.length, purpleBlueGradient, glow, glass, hexColours, fontFamilies };
}

/** pictographs in what the page shows: the emoji range and the dingbat and symbol blocks, not © ® ™ or arrows */
export function emojiIn(text: string): string[] {
  return [...text.matchAll(/\p{Extended_Pictographic}/gu)].map((m) => m[0]).filter((c) => { const cp = c.codePointAt(0)!; return cp >= 0x1f000 || (cp >= 0x2600 && cp <= 0x27bf); });
}

export function docFacts(markdown: string): DocFacts {
  const lines = markdown.replace(/\r/g, "").split("\n");
  const firstText = lines.find((line) => line.trim());
  const headings = lines.filter((line) => /^#{1,6}\s+\S/.test(line)).length;
  const tables = lines.filter((line, i) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line) && /\|/.test(lines[i - 1] ?? "")).length;
  const blocks = markdown.replace(/\r/g, "").split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const prose = blocks.filter((block) => !/^(#|\||[-*+]\s|\d+[.)]\s|>|```|---|\*\*\*)/.test(block));
  const counts = prose.map((block) => block.split(/\s+/).length);
  return {
    title: Boolean(firstText && /^#\s+\S/.test(firstText)),
    headings,
    tables,
    paragraphs: prose.length,
    longestParagraphWords: Math.max(0, ...counts),
    meanParagraphWords: counts.length ? Math.round(counts.reduce((a, b) => a + b, 0) / counts.length) : 0,
    words: markdown.split(/\s+/).filter(Boolean).length,
    lorem: LOREM.test(markdown),
  };
}

/** blank or near-blank pages fail; a game must also answer clicks and keys */
export function nonTrivial(item: Pick<QualityCase, "play">, m: Measure, interaction?: Interaction): { ok: boolean; why: string } {
  if (!m.rendered) return { ok: false, why: "never reported that it rendered" };
  if (m.height < 120) return { ok: false, why: `page is ${m.height}px tall` };
  if (item.play) {
    if (!m.canvases && m.controls < 4) return { ok: false, why: "no canvas and fewer than 4 controls" };
    if (interaction && !interaction.changed) return { ok: false, why: `nothing changed after ${interaction.tried.join(", ")}` };
    return { ok: true, why: "" };
  }
  if (m.textChars < 200) return { ok: false, why: `${m.textChars} chars of visible text` };
  if (m.elements < 25) return { ok: false, why: `${m.elements} elements` };
  return { ok: true, why: "" };
}

/** what the judge answered, or null when it is not the JSON asked for */
export function parseVerdict(text: string, rubric: readonly string[]): Verdict | null {
  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) return null;
  let parsed: Record<string, unknown>;
  try { parsed = JSON.parse(match[0]); } catch { return null; }
  const raw = (parsed.scores ?? {}) as Record<string, unknown>;
  const scores: Scores = {};
  for (const key of rubric) {
    const value = Number(raw[key]);
    if (!Number.isFinite(value) || value < 1 || value > 5) return null;
    scores[key] = Math.round(value);
  }
  if (typeof parsed.pass !== "boolean") return null;
  const score = Math.round((Object.values(scores).reduce((a, b) => a + b, 0) / rubric.length) * 100) / 100;
  const misses = Array.isArray(parsed.misses) ? parsed.misses.map(String).slice(0, 8) : [];
  return { scores, score, pass: parsed.pass, why: String(parsed.why ?? ""), misses };
}

/** console text worth counting: Chromium's own noise about a missing favicon or DevTools is not the artifact's */
export function artifactErrors(lines: string[]): string[] {
  const seen = new Set<string>();
  for (const line of lines) {
    const text = line.trim().replace(/\s+/g, " ").slice(0, 400);
    if (!text || /favicon\.ico|DevTools|Unrecognized Content-Security-Policy directive 'webrtc'/i.test(text)) continue;
    seen.add(text);
  }
  return [...seen];
}

export interface TaskRow {
  id: string;
  expect: "app" | "doc";
  made: boolean;
  error: boolean;
  kind?: string;
  format?: string;
  bytes: number;
  widths: Record<string, Measure>;
  interaction?: Interaction;
  nonTrivial?: { ok: boolean; why: string };
  verdict?: Verdict | null;
  /** made, but the judge never answered: kept out of the judged rates and the pass rate */
  judgeError?: boolean;
  pass: boolean;
}

/** an app passes with no errors, no sideways scroll at either width, real content and the judge's pass; a doc with the
 * judge's pass */
export function taskPass(row: Omit<TaskRow, "pass">): boolean {
  if (!row.made || row.error || !row.verdict) return false;
  if (row.expect === "doc") return row.verdict.pass;
  const widths = Object.values(row.widths);
  if (widths.length < 2) return false;
  return widths.every((m) => m.errors.length === 0 && !overflows(m)) && Boolean(row.nonTrivial?.ok) && row.verdict.pass;
}

export function aggregate(rows: TaskRow[]): Record<string, string | number> {
  const clean = rows.filter((row) => !row.error);
  const decided = clean.filter((row) => !row.judgeError);
  const apps = clean.filter((row) => row.expect === "app" && row.made);
  const judged = clean.filter((row) => row.verdict);
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}% (${n}/${d})` : "-");
  const mean = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100 : 0);
  return {
    tasks: rows.length,
    "gateway errors": rows.length - clean.length,
    "judge unavailable": clean.length - decided.length,
    made: pct(clean.filter((row) => row.made).length, clean.length),
    "apps with no console errors": pct(apps.filter((row) => Object.values(row.widths).every((m) => m.errors.length === 0)).length, apps.length),
    "apps with no overflow at 390": pct(apps.filter((row) => row.widths["390"] && !overflows(row.widths["390"])).length, apps.length),
    "apps with no overflow at 1440": pct(apps.filter((row) => row.widths["1440"] && !overflows(row.widths["1440"])).length, apps.length),
    "apps with a form submit blocked": pct(apps.filter((row) => Object.values(row.widths).some((m) => (m.formBlocked ?? 0) > 0)).length, apps.length),
    "apps non-trivial": pct(apps.filter((row) => row.nonTrivial?.ok).length, apps.length),
    "judge mean score (1-5)": mean(judged.map((row) => row.verdict!.score)),
    "judge pass": pct(judged.filter((row) => row.verdict!.pass).length, judged.length),
    pass: pct(decided.filter((row) => row.pass).length, decided.length),
  };
}
