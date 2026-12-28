// the served file: the site's own copy with the models found since, or nothing at all when that would not be sound
import { curateModelCatalog, parseDuskModels, type CuratedModel, type DuskModelsDocument } from "../../../../server/model-catalog/dusk-models.ts";
import { placeOf } from "./judge.ts";

/** the apps refuse a file over 256 KB */
export const FILE_BYTES = 256 * 1024;
/** a model the job added, or for one the site's file has, the engine release it needs */
export interface Addition { engine: string; row: CuratedModel; released: string; addedAt: number }

type RawEngine = { models: Array<Record<string, unknown>> };

/** "feed": {"skip": ["claude:claude-opus-9"]} in the site's file: the owner's no to a model the job added or would add */
export function skipped(siteText: string): Set<string> {
  try {
    const skip = (JSON.parse(siteText) as { feed?: { skip?: unknown } }).feed?.skip;
    return new Set(Array.isArray(skip) ? skip.filter((key): key is string => typeof key === "string") : []);
  } catch { return new Set(); }
}

const asBefore = (row: CuratedModel) => ({ ...row, minVersion: undefined });
const inOrder = (additions: readonly Addition[]) => [...additions].sort((a, b) => a.released.localeCompare(b.released) || a.addedAt - b.addedAt || a.row.id.localeCompare(b.row.id));

/** what an app whose engine knows only the file's plain rows shows in its picker */
export function pickerOf(doc: DuskModelsDocument, engine: string, without?: string): string[] {
  const curated = doc.engines[engine];
  if (!curated) return [];
  const options = curated.models.filter(row => !row.add && row.id !== without).map(({ id, label }) => ({ id, label }));
  return curateModelCatalog({ default: options[0]?.id ?? "", options }, curated).options.map(option => option.id);
}

/** the file's text with the additions, or null when they change nothing or the result would not hold up in an app */
export function overlay(siteText: string, additions: readonly Addition[]): string | null {
  let raw: { updatedAt?: unknown; engines?: Record<string, RawEngine> };
  try { raw = JSON.parse(siteText); } catch { return null; }
  const site = parseDuskModels(raw);
  if (!site || !raw.engines) return null;
  const skip = skipped(siteText);
  let changed = false;
  const placed: Addition[] = [];
  for (const addition of inOrder(additions)) {
    const { engine, row } = addition;
    if (skip.has(`${engine}:${row.id}`)) continue;
    if (raw.engines[engine] && !Array.isArray(raw.engines[engine]!.models)) return null;
    const entry = raw.engines[engine] ??= { models: [] };
    const held = entry.models.find(item => item?.id === row.id);
    if (held) {
      if (row.minVersion && held.minVersion === undefined) { held.minVersion = row.minVersion; changed = true; }
      continue;
    }
    entry.models.splice(placeOf(engine, entry.models, row.id), 0, { ...row });
    placed.push(addition);
    changed = true;
  }
  if (!changed) return null;
  // an app keeps its built-in copy unless this one is newer, and that copy is often the site's file of the same minute
  raw.updatedAt = new Date(Math.max(Date.parse(site.updatedAt) + 1000, ...additions.map(item => item.addedAt))).toISOString();
  const text = `${JSON.stringify(raw, null, 2)}\n`;
  const out = parseDuskModels(JSON.parse(text));
  if (!out || Buffer.byteLength(text) > FILE_BYTES || Date.parse(out.updatedAt) <= Date.parse(site.updatedAt)) return null;
  if (JSON.stringify(out.codex) !== JSON.stringify(site.codex)) return null;
  for (const [engine, before] of Object.entries(site.engines)) {
    const added = new Set(placed.filter(item => item.engine === engine).map(item => item.row.id));
    const kept = out.engines[engine]?.models.filter(row => !added.has(row.id)).map(asBefore);
    if (JSON.stringify(kept) !== JSON.stringify(before.models.map(asBefore)) || out.engines[engine]!.default !== before.default) return null;
  }
  for (const { engine, row } of placed) {
    if (!out.engines[engine]?.models.some(item => item.id === row.id && item.label === row.label)) return null;
    if (row.add && !pickerOf(out, engine).includes(row.id)) return null;
  }
  return text;
}
