// what the writer may and may not change in a page record, enforced in code whatever the writer did
const LOCKED = ['path', 'type', 'action', 'app', 'tool', 'connectors', 'art', 'tags', 'keyword', 'created', 'verified', 'voice'];
const FIELDS = new Set(['path', 'type', 'title', 'nav', 'h1', 'description', 'keyword', 'keywords', 'answer', 'updated', 'review', 'tags', 'connectors', 'related', 'art', 'og_line', 'sections', 'faq', 'sources', 'voice', 'quick', 'worked', 'checklist', 'decide', 'saves', 'mistakes', 'tip',
  'table', 'steps', 'verdict', 'compare', 'method', 'app', 'routines_intro', 'routines', 'asks', 'cannot', 'routine', 'safeguards', 'day', 'pack', 'knobs', 'fails', 'definition', 'example', 'tool', 'action', 'what', 'uses', 'watch', 'rules', 'created', 'verified', 'intro']);
const PROPS = /^(?:s-(?:books|button|clock|cloud|coins|computer|key|mailbox|map|mobile|notebook|palette|parcel|phone|plug|server|signpost)|p-(?:bag|binoculars|briefcase|bubbles|cap|chart|folder|house|laptop|magnifier|megaphone|mug|newspaper|receipt|shield))$/;

const strings = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
export const outsideLinks = (record) => [...new Set(strings({ ...record, sources: undefined }).flatMap((s) => s.match(/https?:\/\/[^\s)"'`<>\]]+/g) || []))];

export function acceptRecord({ kind, before, after, action, livePaths, today }) {
  if (!after || typeof after !== 'object' || Array.isArray(after)) throw new Error('the record is not a json object');
  let out;
  if (kind === 'retitle') out = { ...before, title: after.title, description: after.description };
  else if (kind === 'new') out = { ...after, path: action.path, type: action.type, voice: 2, connectors: after.connectors || [], created: today };
  else {
    out = { ...after };
    for (const k of LOCKED) if (k in before) out[k] = before[k]; else delete out[k];
  }
  const allowed = (k) => FIELDS.has(k) || (before && k in before);
  for (const k of Object.keys(out)) if (!allowed(k)) delete out[k];
  if (kind === 'new') {
    const props = (out.art?.props || []).filter((p) => PROPS.test(p)).slice(0, 2);
    out.art = { props: props.length ? props : ['s-notebook'], bubble: String(out.art?.bubble || 'here is the short answer').slice(0, 40), ...(out.art?.label ? { label: String(out.art.label).slice(0, 24) } : {}) };
  }
  const problems = [];
  // only pages that are out can be linked as related
  if (out.related) out.related = out.related.filter((p) => livePaths.has(p) && p !== out.path).slice(0, 5);
  if (kind !== 'retitle') {
    const had = new Map((before?.sources || []).map((s) => [s.url, s]));
    out.sources = (out.sources || []).map((s) => (s.url?.startsWith('/') || had.has(s.url) ? s : { ...s, checked: today }));
    for (const s of out.sources) if (!/^(?:https:\/\/|\/)/.test(s.url || '')) problems.push(`source ${s.label}: the address must be https or a page of ours`);
    const cited = new Set(out.sources.map((s) => s.url)), old = new Set(before ? outsideLinks(before) : []);
    for (const u of outsideLinks(out)) if (!cited.has(u) && !old.has(u)) problems.push(`links to ${u}, which is not in sources`);
    out.updated = today;
  }
  out.review = { status: 'needs_review', by: 'the seo loop', at: today };
  return { record: out, problems };
}
export const newSources = (before, after) => { const had = new Set((before?.sources || []).map((s) => s.url)); return (after.sources || []).filter((s) => !s.url.startsWith('/') && !had.has(s.url)).map((s) => s.url); };
