// the served file: the site's own copy with every model found since that holds up in an app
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

const inOrder = (additions: readonly Addition[]) => [...additions].sort((a, b) => a.released.localeCompare(b.released) || a.addedAt - b.addedAt || a.row.id.localeCompare(b.row.id));

/** what an app whose engine knows only the file's plain rows shows in its picker */
export function pickerOf(doc: DuskModelsDocument, engine: string, without?: string): string[] {
  const curated = doc.engines[engine];
  if (!curated) return [];
  const options = curated.models.filter(row => !row.add && row.id !== without).map(({ id, label }) => ({ id, label }));
  return curateModelCatalog({ default: options[0]?.id ?? "", options }, curated).options.map(option => option.id);
}

/** the text with one more addition, the same text when it needs nothing, or null when the result would not hold up in an app */
function withOne(text: string, { engine, row }: Addition, updatedAt: string): string | null {
  const raw = JSON.parse(text) as { updatedAt?: unknown; engines: Record<string, RawEngine> }, before = parseDuskModels(raw)!;
  const entry = raw.engines[engine] ??= { models: [] };
  if (!Array.isArray(entry.models)) return null;
  const held = entry.models.find(item => item?.id === row.id);
  if (held) {
    if (!row.minVersion || held.minVersion !== undefined) return text;
    held.minVersion = row.minVersion;
  } else entry.models.splice(placeOf(engine, entry.models, row.id), 0, { ...row });
  raw.updatedAt = updatedAt;
  const next = `${JSON.stringify(raw, null, 2)}\n`, out = parseDuskModels(JSON.parse(next));
  if (!out || Buffer.byteLength(next) > FILE_BYTES || JSON.stringify(out.codex) !== JSON.stringify(before.codex)) return null;
  const others = (doc: DuskModelsDocument, name: string) => JSON.stringify([doc.engines[name]?.default, doc.engines[name]?.models.filter(item => name !== engine || item.id !== row.id)]);
  if (Object.keys(before.engines).some(name => others(out, name) !== others(before, name))) return null;
  if (!out.engines[engine]?.models.some(item => item.id === row.id && (held || item.label === row.label))) return null;
  return held || !row.add || pickerOf(out, engine).includes(row.id) ? next : null;
}

/** the site's file with the additions, and the ones left out because they would not hold up; null when the file is not a model list */
export function overlay(siteText: string, additions: readonly Addition[]): { text: string; left: Addition[] } | null {
  let site: DuskModelsDocument | null = null;
  try { site = parseDuskModels(JSON.parse(siteText)); } catch {}
  if (!site) return null;
  // an app keeps its built-in copy, often this same file, unless the served one is newer; a later edit by hand is newer still
  const skip = skipped(siteText), updatedAt = new Date(Date.parse(site.updatedAt) + 1000).toISOString(), left: Addition[] = [];
  let text = siteText;
  for (const addition of inOrder(additions)) {
    if (skip.has(`${addition.engine}:${addition.row.id}`)) continue;
    const next = withOne(text, addition, updatedAt);
    if (next === null) left.push(addition); else text = next;
  }
  return { text, left };
}
