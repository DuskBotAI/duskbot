// how each kind of seo page is laid out. every page shares one frame (the docs' three columns: its hub's pages on the
// left, the article, "on this page" on the right) and gets, in this order: the answer, what its kind is built around (an
// action table, a comparison, a routine to copy ...), a real screenshot when it has one, its picture, the record's own
// sections, questions, one gentle call to action, sources, related pages and a note on how the page was made. parts that every page of a kind shares are
// marked seo-boiler, so the quality gate counts only what is this page's own.
import fs from 'node:fs';
import path from 'node:path';
import { seoDir, HUBS } from './records.mjs';
import { sceneId } from './art/scene.mjs';
import { ownScene } from './art/own-scenes.mjs';
import { composed } from './art/picks.mjs';
import { figures } from './figures.mjs';
import { linkPlan, bodyLinks, closestSection } from './links.mjs';
import { dataLinks } from './data-links.mjs';
import { setups, KINDS } from './mcp.mjs';
import { planBlocks } from './plans/template.mjs';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export const day = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const shortDay = (iso) => day(iso).replace(/ ([a-z]{3})[a-z]* /, ' $1 ');
const connectorFacts = new Map();
export function connector(toolkit) {
  if (!connectorFacts.has(toolkit)) {
    const file = path.join(seoDir, 'facts', 'connectors', `${toolkit}.json`);
    if (!fs.existsSync(file)) throw new Error(`no facts for the ${toolkit} toolkit: run node seo/scripts/fetch-composio.mjs ${toolkit}`);
    connectorFacts.set(toolkit, JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return connectorFacts.get(toolkit);
}

// the call to action. its address never carries a query: /?source=seo:<page> made one crawlable copy of the home page per
// seo page. the tracker already counts the click on the page it happens on; for the waitlist form, the page that sent
// someone rides on data-dusk-source, which pages.js keeps for the session (sessionStorage dusk:source)
export function ctaLink(cta, at, esc) {
  return `<a class="btn dark" href="${esc(cta.href)}" data-dusk-source="${esc(`seo:${at}`)}">${esc(cta.button)}</a>`;
}

// the day a page's outside sources were last all read: the oldest of them, so the date never claims more than was done
export const sourcesRead = (r) => (r.sources || []).map((s) => s.checked).filter(Boolean).sort()[0] || null;

// the answer opens the article, but only its first sentence or two sit under the h1 as the lede; the rest follows as the
// first paragraph. a split inside a bold run closes it in the first part and opens it again in the second
const LEDE_MAX = 170;
export function answerParts(text) {
  const said = String(text || '').trim().split(/(?<=[.?!](?:\*\*|\[\^\d+\])*)\s+(?=(?:\*\*)?[a-z0-9"(])/);
  let lede = said.shift() || '';
  while (said.length && lede.length + said[0].length + 1 <= LEDE_MAX) lede += ' ' + said.shift();
  const rest = said.join(' '), open = (lede.match(/\*\*/g) || []).length % 2 === 1;
  return open ? [`${lede}**`, `**${rest}`] : [lede, rest];
}

// a comparison reads from our side: dusk bot's column comes first, whatever order the record lists them in
export function duskFirst(cols) {
  const at = cols.findIndex((c) => /^dusk (?:bot|cloud)$/i.test(c)), order = cols.map((_, i) => i);
  return at > 0 ? [at, ...order.filter((i) => i !== at)] : order;
}

// at most this many extra blocks (EXTRAS) on a page
export const MAX_EXTRAS = 2;
// which ones win when a record carries more, by kind: a page that already has steps or a routine to copy skips the quick
// steps, a comparison leads with its decision table. a record can choose for itself with "blocks"
const EXTRA_ORDER = {
  guide: ['worked', 'quick', 'decide', 'mistakes', 'checklist', 'tip'],
  compare: ['decide', 'mistakes', 'worked', 'checklist', 'tip', 'quick'],
  integration: ['worked', 'mistakes', 'decide', 'checklist', 'tip'],
  action: ['worked', 'mistakes', 'checklist', 'decide', 'tip'],
  usecase: ['worked', 'mistakes', 'checklist', 'decide', 'tip'],
  role: ['mistakes', 'worked', 'checklist', 'decide', 'tip', 'quick'],
  routine: ['mistakes', 'checklist', 'worked', 'decide', 'tip'],
  glossary: ['decide', 'mistakes', 'tip'],
  tool: ['mistakes', 'tip', 'quick'],
  mcp: ['decide', 'worked', 'checklist', 'tip'],
  plan: ['decide', 'mistakes', 'tip'],
};
const EXTRA_LAYOUT = ['quick', 'worked', 'decide', 'checklist', 'mistakes', 'tip'];
export function pickExtras(r) {
  const has = (k) => (Array.isArray(r[k]) ? r[k].length > 0 : Boolean(r[k]));
  const chosen = (r.blocks || EXTRA_ORDER[r.kind]).filter(has).slice(0, MAX_EXTRAS);
  return r.blocks ? chosen : EXTRA_LAYOUT.filter((k) => chosen.includes(k));
}

const SHOTS = JSON.parse(fs.readFileSync(path.join(seoDir, 'shots.json'), 'utf8'));
// a page's real screenshot: the record's own "shot", or the one seo/shots.json gives its address
export function shotOf(r) {
  const asked = r.shot || SHOTS.pages[r.path];
  if (!asked) return null;
  const own = typeof asked === 'string' ? { id: asked } : asked, base = SHOTS.shots[own.id];
  if (!base) throw new Error(`${r.file}: no screenshot called ${own.id} in seo/shots.json`);
  return { ...base, ...own };
}

// three columns or more turn into one card per row on a phone (seo.css .stack). each cell carries its column's name for
// that, and the roles are spelled out because safari drops a table's meaning once its parts are laid out as blocks
export const stacked = (html) => html.replace(/<table><thead><tr>([\s\S]*?)<\/tr><\/thead><tbody>([\s\S]*?)<\/tbody><\/table>/g, (all, head, body) => {
  const names = [...head.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<sup[\s\S]*?<\/sup>|<[^>]+>|\[\^\d+\]/g, '').trim());
  if (names.length < 3) return all;
  const rows = body.replace(/<tr>([\s\S]*?)<\/tr>/g, (_, cells) => { let i = 0; return `<tr role="row">${cells.replace(/<(th|td)([^>]*)>([\s\S]*?)<\/\1>/g, (__, tag, attrs, value) => { const n = i++; return n === 0 ? `<${tag}${attrs} role="rowheader">${value}</${tag}>` : `<${tag}${attrs} role="cell" data-label="${names[n]}"><span>${value}</span></${tag}>`; })}</tr>`; });
  return `<table class="stack" role="table"><thead role="rowgroup"><tr role="row">${head.replace(/<th/g, '<th role="columnheader"')}</tr></thead><tbody role="rowgroup">${rows}</tbody></table>`;
});

export const inGroup = (g, o) => g.types.includes(o.type) && (!g.part || g.part === o.part);

export function templates(ctx) {
  const { markdown, esc, icon, bot, records, byPath, config, cta, preview } = ctx;
  // a planned seo address with no built page (queued, rejected, not written yet) stays as plain words
  const plannedPaths = ctx.plannedPaths || new Set();
  const linkable = (at) => { const r = byPath.get(at); if (Object.values(HUBS).some((h) => h.at === at)) return (ctx.hubs || []).some((h) => h.at === at); return r ? r.built : !plannedPaths.has(at); };
  // a link to a seo page that is not out yet stays as words, so no page ever links to something that is not there
  const guard = (html) => html.replace(/<a href="(\/[^"#?]*)([^"]*)">([\s\S]*?)<\/a>/g, (all, at, rest, words) => (linkable(at.replace(/\/$/, '') || '/') ? all : words));
  const sup = (html) => html.replace(/\[\^(\d+)\]/g, (_, n) => `<sup><a href="#src-${n}" aria-label="source ${n}">${n}</a></sup>`);
  const md = (s) => guard(sup(stacked(markdown(String(s || '')))));
  const inline = (s) => md(s).replace(/^<p>([\s\S]*)<\/p>$/, '$1');
  const slug = (s) => s.toLowerCase().replace(/<[^>]+>|&\w+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const copyBox = (message, label) => `<div class="code seo-copy${label ? ' labelled' : ''}">${label ? `<span class="code-label">${esc(label)}</span>` : ''}<pre><code>${esc(message)}</code></pre><button class="copy" type="button" data-copy>copy</button></div>`;
  // clouds drift over a hero, except one with words of its own drawn in: they would sit behind them on a phone
  const hero = (r) => `<figure class="seo-hero"><img src="/art/seo/${sceneId(r.path)}.webp" srcset="/art/seo/${sceneId(r.path)}-660.webp 660w, /art/seo/${sceneId(r.path)}.webp 1320w" sizes="(max-width: 760px) 100vw, 660px" alt="${esc(r.alt)}" width="1320" height="528" loading="lazy" decoding="async">${ownScene(r.path) || composed(r) ? '' : '<i class="seo-drift d1" aria-hidden="true"></i><i class="seo-drift d2" aria-hidden="true"></i>'}<i class="seo-twinkle t1" aria-hidden="true"></i><i class="seo-twinkle t2" aria-hidden="true"></i></figure>`;
  const section = (h, body, cls = '') => `<section class="seo-sec${cls ? ' ' + cls : ''}" aria-labelledby="${slug(h)}"><h2 id="${slug(h)}">${esc(h)}</h2>\n${body}\n</section>`;
  const list = (items) => `<ul>${items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`;
  const sections = (r) => (r.sections || []).map((s) => section(s.h, `${s.show ? plans.show(r, s.show, s.h) : ''}${md(s.md)}`)).join('\n');
  // the table scrolls sideways inside its box on a narrow screen, so the box is a named, focusable region
  const table = (head, rows, label = 'table') => stacked(`<div class="table" role="region" aria-label="${esc(label)}" tabindex="0"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`);
  // a row's sources back every cell in it, so they sit on the row's name
  const srcRefs = (src) => (src?.length ? ` <span class="seo-refs">${src.map((n) => `<sup><a href="#src-${n}" aria-label="source ${n}">${n}</a></sup>`).join(' ')}</span>` : '');

  // the related pages: those named in the record first, then the closest by shared apps, tags and kind, other kinds first
  function ranked(r) {
    const score = (o) => (r.related || []).includes(o.path) * 100 + (o.connectors || []).filter((c) => (r.connectors || []).includes(c)).length * 4
      + (o.tags || []).filter((t) => (r.tags || []).includes(t)).length * 3 + (o.type !== r.type) * 2 + (o.hub === r.hub);
    return records.filter((o) => o !== r && o.built && (preview || o.indexable || !r.indexable)).map((o) => [score(o), o]).filter(([s]) => s > 2)
      .sort((a, b) => b[0] - a[0] || a[1].path.localeCompare(b[1].path)).map(([, o]) => o);
  }
  // "read next" leaves out what the article already links to, so it always adds something
  const related = (r, linked = new Set()) => ranked(r).filter((o) => !linked.has(o.path)).slice(0, config.related_count);
  const card = (o, lazy = true) => `<li><a href="${o.path}"><img src="/art/seo/${sceneId(o.path)}-660.webp" alt="" width="660" height="264"${lazy ? ' loading="lazy"' : ''} decoding="async"><b>${esc(o.h1)}</b><span>${esc(o.og_line || o.description)}</span></a></li>`;
  const ctaBlock = (r) => `<aside class="seo-cta seo-boiler" aria-label="get dusk bot">${bot('kit', 'violet')}<div><p>${esc(r.cta_line || cta.line)}</p>${ctaLink(cta, r.path, esc)}</div></aside>`;
  const faq = (r) => (r.faq?.length ? section('questions', r.faq.map((q) => `<h3 id="${slug(q.q)}">${esc(q.q)}</h3>\n${md(q.a)}`).join('\n'), 'seo-faq') : '');
  const sources = (r) => (r.sources?.length ? `<section class="seo-sources" aria-labelledby="sources"><h2 id="sources">sources</h2><ol>${r.sources.map((s, i) => `<li id="src-${i + 1}">${s.url.startsWith('/') ? `<a href="${s.url}">${esc(s.label)}</a>` : `<a href="${esc(s.url)}" rel="nofollow noopener">${esc(s.label)}</a>`}${s.checked ? `, checked ${day(s.checked)}` : ''}</li>`).join('')}</ol></section>` : '');

  // the blocks any page may carry when they are true for it: try it in 2 minutes, a worked example, a checklist or decision
  // table, common mistakes and fixes, and a mascot tip. pickExtras chooses at most two
  const pick = (r, list) => list[[...r.path].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];
  const BOTS = ['pip blue', 'hearty pink', 'boxo tangerine', 'starry sun', 'puff cyan', 'mochi pink', 'cheep sun', 'ribbit lime', 'goo mint', 'drip blue', 'hoot violet', 'loaf tangerine'];
  const mini = (r, salt, cls = 'seo-mini') => { const [shape, colour] = pick({ path: r.path + salt }, BOTS).split(' '); return bot(shape, colour, cls); };
  const extras = {
    quick: (r) => r.quick ? section(r.quick.h || 'try it in 2 minutes', `<ol class="seo-quick">${r.quick.steps.map((x, i) => `<li>${mini(r, 'q' + i)}<span>${inline(x)}</span></li>`).join('')}</ol>`, 'seo-quick-sec') : '',
    worked: (r) => r.worked ? section(r.worked.h || 'what it looks like', `${r.worked.intro ? md(r.worked.intro) : ''}<div class="seo-ba"><div><p class="code-label">${esc(r.worked.before_label || 'before')}</p><div class="code plain"><pre><code>${esc(r.worked.before)}</code></pre></div></div><div><p class="code-label">${esc(r.worked.after_label || 'after the bot')}</p><div class="code plain"><pre><code>${esc(r.worked.after)}</code></pre></div></div></div><p class="seo-fact">an illustration with made-up names and numbers.</p>`) : '',
    checklist: (r) => r.checklist ? section(r.checklist.h || 'quick checklist', `<ul class="seo-check">${r.checklist.items.map((x) => `<li>${icon('check')}<span>${inline(x)}</span></li>`).join('')}</ul>`) : '',
    decide: (r) => r.decide ? section(r.decide.h || 'which one fits', `${r.decide.intro ? md(r.decide.intro) : ''}${table(r.decide.cols.map(esc), r.decide.rows.map((row) => row.map((c) => inline(c))), r.decide.h || 'which one fits')}`) : '',
    mistakes: (r) => r.mistakes?.length ? section(r.mistakes_h || 'mistakes people make', `<div class="seo-mistakes">${r.mistakes.map((m, i) => `<div>${mini(r, 'm' + i)}<p><b>${inline(m.mistake)}</b></p><p>${inline(m.fix)}</p></div>`).join('')}</div>`) : '',
    tip: (r) => r.tip ? `<aside class="seo-tip${r.tip.careful ? ' careful' : ''}">${mini(r, 'tip', 'seo-mini big')}<p>${inline(r.tip.text)}</p></aside>` : '',
  };
  const extraBlocks = (r) => pickExtras(r).map((k) => extras[k](r)).join('\n');

  // the app's other actions, in the article itself, so every action page links on to the ones closest to it and back to
  // its app: those named in related first, then by shared tags and words in the address. it is the same list shape on every
  // action page, so it counts as boiler, not as the page's own words
  function siblings(r, appName, app) {
    const near = (o) => (r.related || []).includes(o.path) * 100 + (o.tags || []).filter((t) => (r.tags || []).includes(t)).length * 3
      + o.path.split('/').pop().split('-').filter((w) => w.length > 3 && r.path.split('/').pop().split('-').includes(w)).length;
    const list = records.filter((o) => o !== r && o.kind === 'action' && o.action?.toolkit === r.action.toolkit && o.built && (preview || o.indexable || !r.indexable))
      .map((o) => [near(o), o]).sort((a, b) => b[0] - a[0] || a[1].path.localeCompare(b[1].path)).slice(0, 8).map(([, o]) => o);
    if (!list.length) return '';
    const hubLink = app && app.built ? `<p><a href="${app.path}">everything a bot can do in ${esc(appName)}</a></p>` : '';
    return section(`more a bot can do in ${appName}`, `<ul class="seo-actions">${list.map((o) => `<li><a href="${o.path}">${esc(o.nav || o.h1)}</a></li>`).join('')}</ul>${hubLink}`, 'seo-boiler seo-more');
  }

  const plans = planBlocks({ esc, table, srcRefs, day });
  // the body each kind of page is built around
  const BODY = {
    // sections that may open with a table drawn from seo/facts/plans.json (seo/plans/template.mjs)
    plan: (r) => { const first = r.sections.findIndex((s) => s.show && s.show.t !== 'agents'); return r.sections.map((s, i) => section(s.h, `${s.show ? plans.show(r, s.show, s.h) : ''}${i === first ? plans.taxLine(r) : ''}${s.md ? md(s.md) : ''}`)).join('\n'); },

    guide: (r) => `${r.table ? section(r.table.h, `${r.table.intro ? md(r.table.intro) : ''}${table(r.table.cols.map(esc), r.table.rows.map((row) => [inline(row.label) + srcRefs(row.src), ...row.cells.map((c) => inline(c) || '')]), r.table.h)}`) : ''}${sections(r)}${r.steps ? section(r.steps.h, `<ol class="seo-steps">${r.steps.items.map((s) => `<li>${inline(s)}</li>`).join('')}</ol>`) : ''}`,

    compare: (r) => {
      const name = r.competitor?.name || r.compare.cols[0];
      const verdict = `<div class="seo-verdict"><div><h3>pick ${esc(r.verdict.them_title || name)} if</h3>${list(r.verdict.them)}</div><div><h3>pick ${esc(r.verdict.dusk_title || 'dusk bot')} if</h3>${list(r.verdict.dusk)}</div></div>`;
      const order = duskFirst(r.compare.cols);
      const rows = r.compare.rows.map((row) => [inline(row.label) + srcRefs(row.src), ...order.map((c) => inline(row.cells[c]))]);
      const heads = order.map((i) => r.compare.cols[i]).map((c) => (/^dusk (?:bot|cloud)$/i.test(c) ? `<span class="seo-th">${bot('kit', 'violet', 'seo-mini')}${esc(c)}</span>` : esc(c)));
      return `${section('the short version', verdict)}\n${section(r.compare.h || 'side by side', `${r.compare.intro ? md(r.compare.intro) : ''}<div class="seo-compare">${table(['', ...heads], rows, `${name} and the others, side by side`)}</div>`)}\n${sections(r)}\n${section('how we checked', md(r.method))}`;
    },

    integration: (r) => {
      const app = r.app, f = app.toolkit ? connector(app.toolkit) : null;
      let can = '';
      if (f) {
        const reads = f.tools.filter((t) => t.kind === 'read').length, sends = f.tools.filter((t) => t.kind === 'send').length;
        // an example a reader would call a send, or none: the catalog's first send is often a label or a bookmark
        const sendExample = [...app.highlight.map((h) => f.tools.find((x) => x.slug === h.slug)), ...f.tools].find((x) => x?.kind === 'send' && !x.deprecated && /^(?:send|reply|post|publish|create|add) .*\b(?:e?mails?|messages?|comments?|posts?|repl(?:y|ies)|invitations?|invites?|refunds?|tweets?)\b/i.test(x.name) && !/label|bookmark|reaction|draft/i.test(x.name));
        const rows = app.highlight.map((h) => { const t = f.tools.find((x) => x.slug === h.slug); if (!t) throw new Error(`${r.file}: ${h.slug} is not a ${app.toolkit} action in seo/facts/connectors/${app.toolkit}.json`); return [esc(t.name), { read: 'read', write: 'change', send: 'send: emails wait for your yes, the rest can go out alone' }[t.kind], inline(h.use)]; });
        can = section(`what a bot can do in ${app.name}`, `${md(app.intro)}${table(['action', 'dusk bot treats it as', 'what you would use it for'], rows, `${app.name} actions`)}<p class="seo-fact">composio, the connection service behind dusk bot's apps, lists <b>${f.tools_count} ${esc(f.name)} actions</b> (version ${esc(f.version)}, read ${day(f.fetched_at)}${srcRefs([r.sources.findIndex((s) => s.url === f.source) + 1])}). dusk bot treats ${reads} as reads, ${sends} as sends and ${f.tools_count - reads - sends} as changes.</p><p class="seo-fact">only actions starting with a read word (get, list, search) count as reads, so a read-only bot can't call the rest. a send reaches people or moves money${sendExample ? ', like ' + esc(sendExample.name.toLowerCase()) : ''}.</p><p class="seo-fact">on a new bot an email or a payment waits for your <b>Allow</b>. other sends go out, up to 25 a day, until you set <b>Sending on your behalf</b> to <b>Ask every time</b>.</p>${f.managed_sign_in ? '' : `<p class="callout careful">composio has no ready-made sign-in for ${esc(app.name)}. connecting it needs your own composio project key and an auth config of your own, added under <b>Settings</b>, <b>API keys</b>. on dusk cloud, ask us first.</p>`}`);
      } else can = section(`what a bot can do with ${app.name}`, md(app.intro));
      const steps = app.toolkit ? `<ol class="seo-steps seo-boiler"><li>open <b>Connected apps</b> in the sidebar.</li><li>pick ${esc(app.name)} and sign in on ${esc(app.name)}'s own page, so your password goes to them and never to a bot.</li><li>choose which bots may use it, and whether each may only read or may also change things. your bookkeeper doesn't need your ${esc(app.name)}.</li><li>ask in plain words. reading and drafting happen freely. a new bot shows you an email before it goes; to see messages, comments and posts first too, set <b>Sending on your behalf</b> to <b>Ask every time</b>.</li></ol>` : '';
      const routines = r.routines.map((x) => `<div class="seo-routine"><h3>${esc(x.name)}</h3>${copyBox(x.message)}<p class="seo-runs"><span>${esc(x.when)}</span>${x.output ? ` · ${inline(x.output)}` : ''}</p></div>`).join('');
      const acts = records.filter((o) => o.kind === 'action' && o.action?.toolkit === app.toolkit && o.built && (preview || o.indexable || !r.indexable));
      const more = acts.length ? section(`more things a bot can do in ${app.name}`, `<ul class="seo-actions">${acts.map((o) => `<li><a href="${o.path}">${esc(o.nav || o.h1)}</a></li>`).join('')}</ul>`) : '';
      return `${can}\n${more}\n${section(`connect ${app.name}`, `${steps}${app.setup ? md(app.setup) : ''}`)}\n${section('routines to copy', `${r.routines_intro ? md(r.routines_intro) : ''}${routines}`)}\n${section('what it asks you first', md(r.asks))}\n${section('what it cannot do', list(r.cannot))}\n${sections(r)}`;
    },

    usecase: (r) => `${section('the routine', `${r.routine.intro ? md(r.routine.intro) : ''}${copyBox(r.routine.message, 'paste this into a chat with your bot')}<dl class="seo-specs"><div><dt>when</dt><dd>${inline(r.routine.when)}</dd></div><div><dt>needs</dt><dd>${inline(r.routine.needs)}</dd></div></dl>${r.routine.output ? `<p class="code-label">what comes back looks like this (an example, not a real inbox)</p><div class="code plain seo-sample"><pre><code>${esc(r.routine.output)}</code></pre></div>` : ''}`)}\n${sections(r)}\n${section('the guard rails', list(r.safeguards))}`,

    role: (r) => `${section(r.day_h || 'a day with bots', table(['when', 'what a bot does'], r.day.map((d) => [esc(d.when), inline(d.what)]), r.day_h || 'a day with bots'))}\n${section('the routines', r.pack.map((p) => `<div class="seo-routine"><h3>${esc(p.name)}</h3>${copyBox(p.message)}${p.note ? `<p class="seo-runs">${inline(p.note)}</p>` : ''}</div>`).join(''))}\n${sections(r)}`,

    routine: (r) => `${section('the message', `${copyBox(r.routine.message, 'paste this into a chat with your bot')}<dl class="seo-specs"><div><dt>when</dt><dd>${inline(r.routine.when)}</dd></div><div><dt>needs</dt><dd>${inline(r.routine.needs)}</dd></div></dl>`)}\n${r.routine.output ? section('what comes back', `<p class="code-label">an example, not a real run</p><div class="code plain seo-sample"><pre><code>${esc(r.routine.output)}</code></pre></div>`) : ''}\n${section('make it yours', list(r.knobs))}\n${section('when it goes wrong', list(r.fails))}\n${sections(r)}`,

    glossary: (r) => `${section('in one line', `<p class="seo-def">${inline(r.definition)}</p>`)}\n${section('an example', md(r.example))}\n${sections(r)}`,

    // one app action. the facts (what composio says it does, its inputs, the permissions it asks for, how dusk bot treats
    // it) come from seo/facts/connectors; the words (what it's for, a routine, steps, limits) are the record's own. three
    // layouts, picked from the address, so pages of one app don't read as one page with the name swapped
    action: (r) => {
      const f = connector(r.action.toolkit), t = f.tools.find((x) => x.slug === r.action.slug);
      if (!t) throw new Error(`${r.file}: ${r.action.slug} is not a ${r.action.toolkit} action`);
      if (t.deprecated) throw new Error(`${r.file}: ${r.action.slug} is deprecated`);
      const app = records.find((o) => o.kind === 'integration' && o.app?.toolkit === r.action.toolkit);
      const appName = app?.app.name || f.name;
      const kindWords = { read: 'a read: it looks and changes nothing', write: 'a change: it alters something in ' + esc(appName) + ', and the sending setting does not cover it', send: 'a send: it reaches people or moves money, so it waits for your <b>Allow</b> (unless you set a daily amount, or the bot is on <b>Full access</b> with no sending rule, which lets it send up to 25 a day)' }[t.kind];
      const variant = [...r.path].reduce((n, c) => n + c.charCodeAt(0), 0) % 3;
      const H = [
        { what: 'what it does', uses: 'when you would use it', try: 'try it', steps: 'set it up', rules: 'how dusk bot handles it', watch: 'where it stops' },
        { what: `${t.name.toLowerCase()}, in plain words`, uses: 'good jobs for it', try: 'a routine to copy', steps: 'how to start', rules: 'before it runs', watch: 'limits worth knowing' },
        { what: 'the short version', uses: 'where it helps', try: 'send this to your bot', steps: 'step by step', rules: 'permissions and asking first', watch: 'what can go wrong' },
      ][variant];
      const part = {
        what: section(H.what, md(r.what)),
        uses: section(H.uses, list(r.uses)),
        try: section(H.try, `${copyBox(r.routine.message, 'paste this into a chat with your bot')}<dl class="seo-specs"><div><dt>when</dt><dd>${inline(r.routine.when)}</dd></div><div><dt>needs</dt><dd>${inline(r.routine.needs)}</dd></div></dl>${r.routine.output ? `<p class="code-label">what comes back looks like this (an example)</p><div class="code plain seo-sample"><pre><code>${esc(r.routine.output)}</code></pre></div>` : ''}`),
        steps: section(H.steps, `<ol class="seo-steps">${r.steps.map((x) => `<li>${inline(x)}</li>`).join('')}</ol>`),
        rules: section(H.rules, `<p>dusk bot counts <b>${esc(t.name)}</b> as ${kindWords}.${t.kind === 'read' ? ' a bot you allow only to read can use it.' : ' a bot you allow only to read can never call it.'}</p>${Array.isArray(t.scopes) && t.scopes.length ? `<p class="seo-fact">the permissions ${esc(appName)} asks for to run it: ${t.scopes.slice(0, 4).map((x) => `<code>${esc(x.replace(/^https:\/\/www\.googleapis\.com\/auth\//, ''))}</code>`).join(', ')}.</p>` : ''}${r.rules ? md(r.rules) : ''}`),
        watch: section(H.watch, list(r.watch)),
      };
      const order = [['what', 'uses', 'try', 'steps', 'rules', 'watch'], ['what', 'try', 'uses', 'rules', 'steps', 'watch'], ['uses', 'what', 'steps', 'try', 'watch', 'rules']][variant];
      return order.map((k) => part[k]).join('\n') + sections(r) + '\n' + siblings(r, appName, app);
    },

    // one mcp server. its facts and the setup for each app come from seo/facts/mcp.json; the setup is the same shape on
    // every page, so it counts as boiler. each app's setup is closed but the first, so nobody scrolls past four they don't use
    mcp: (r) => {
      const m = r.mcp, name = m.name.toLowerCase();
      const glance = `<div class="table" role="region" aria-label="${esc(name)} mcp server at a glance" tabindex="0"><table><thead><tr><th scope="col">${esc(name)}</th><th scope="col">${esc(KINDS[m.kind])}</th></tr></thead><tbody>${m.glance.map((row) => `<tr><th scope="row">${esc(row.label)}${srcRefs(row.src)}</th><td>${inline(row.cells[0])}</td></tr>`).join('')}</tbody></table></div>`;
      const apps = setups(m, r.apps).map((s, i) => `<details class="seo-app seo-boiler"${i ? '' : ' open'}><summary>${esc(s.name)}${icon('chevron-down')}</summary>${s.skip ? `<p>${inline(s.skip)}</p>` : s.steps.map((x) => (x.code ? copyBox(x.code, x.label) : `<p>${inline(x.text)}</p>`)).join('')}</details>`).join('');
      const can = r.can;
      return `${section('at a glance', glance)}\n${section(`connect ${name}`, `${r.before ? md(r.before) : ''}${apps}${r.after ? md(r.after) : ''}`)}\n${section('what it can read and change', `${can.intro ? md(can.intro) : ''}${table(['', 'read', 'change'], can.rows.map((row) => [inline(row.label) + srcRefs(row.src), ...row.cells.map((c) => inline(c))]), `what the ${name} mcp server can read and change`)}${can.after ? md(can.after) : ''}`)}\n${section('a safe first question', `${copyBox(r.first.ask, 'paste this into your ai app')}${md(r.first.why)}`)}\n${sections(r)}\n${section('when it does not connect', table(['what you see', 'why', 'what to do'], r.errors.map((e) => [inline(e.see) + srcRefs(e.src), inline(e.why), inline(e.fix)]), `${name} mcp errors`))}\n${section('when a plain integration is simpler', md(r.simpler))}`;
    },

    tool: (r) => {
      const file = path.join(seoDir, 'tools', `${r.tool}.html`);
      return `<div class="seo-tool">${stacked(fs.readFileSync(file, 'utf8'))}</div>\n${section('how it works out the numbers', md(r.method))}\n${sections(r)}`;
    },
  };

  function sidebar(r, hub) {
    const same = (o) => (r.kind === 'action' ? (o.kind === 'action' && o.action?.toolkit === r.action.toolkit) || (o.kind === 'integration' && o.app?.toolkit === r.action.toolkit) : o.kind !== 'action');
    const sibs = records.filter((o) => o.hub === r.hub && same(o) && o.built && (preview || o.indexable || !r.indexable));
    const near = related(r).map((o) => o.path);
    const shown = sibs.length > config.sidebar_max ? sibs.filter((o) => o === r || near.includes(o.path)).concat(sibs.filter((o) => o !== r && !near.includes(o.path))).slice(0, config.sidebar_max) : sibs;
    const groups = r.kind === 'action' ? [[{ title: 'this app' }, shown.filter((o) => o.kind === 'integration')], [{ title: 'its actions' }, shown.filter((o) => o.kind === 'action')]].filter(([, l]) => l.length)
      : hub.groups.map((g) => [g, shown.filter((o) => inGroup(g, o))]).filter(([, l]) => l.length);
    return groups.map(([g, l]) => `<div role="group" aria-label="${esc(g.title)}"><p class="nh" aria-hidden="true">${esc(g.title)}</p><ul>${l.map((o) => `<li><a href="${o.path}"${o === r ? ' aria-current="page"' : ''}>${esc(o.nav || o.h1)}</a></li>`).join('')}</ul></div>`).join('')
      + `<p class="seo-all"><a href="${hub.at}">every page in ${esc(hub.nav)}</a></p>`;
  }

  // the art layer: a small kit object beside two of the page's section headings, and a mascot beside the sections about
  // limits and mistakes; which object and which bot vary with the page's address
  const SPOTS = ['p-magnifier', 'p-folder', 's-notebook', 'p-chart', 's-mailbox', 'p-bubbles', 'p-megaphone', 's-parcel', 's-key', 's-plug', 'p-mug', 'p-newspaper', 's-clock', 's-books', 'p-shield', 'p-receipt', 's-map', 'p-binoculars'];
  const SIZE = ctx.kitSizes || {};
  function decorate(r, html) {
    let n = 0;
    const want = new Set([1, 3]);
    return html.replace(/<section class="seo-sec([^"]*)" aria-labelledby="([^"]+)"><h2 id="\2">([\s\S]*?)<\/h2>(?=\s*(<[^>]+>))/g, (all, cls, id, h, next) => {
      const i = n++;
      if (/cannot|watch|limit|stops|wrong|mistake|careful|guard|asks/.test(id)) return `<section class="seo-sec seo-warned${cls}" aria-labelledby="${id}"><h2 id="${id}">${h}</h2><span class="seo-mascot" aria-hidden="true">${mini(r, 'warn' + i)}</span>`;
      // the object floats beside text; a table, a copy box or cards need the whole width
      if (!want.has(i) || next !== '<p>' || /class="(?:table|code)\b/.test(html.slice(html.indexOf(all), html.indexOf('</section>', html.indexOf(all))))) return all;
      const prop = pick({ path: r.path + i }, SPOTS), file = prop.startsWith('p-') ? `kit/${prop}.webp` : `${prop}.webp`, [w, hh] = SIZE[prop] || [420, 420];
      return `<section class="seo-sec seo-spotted${cls}" aria-labelledby="${id}"><h2 id="${id}">${h}</h2><img class="seo-spot" src="/art/${file}" alt="" width="${w}" height="${hh}" loading="lazy" decoding="async">`;
    });
  }

  const contentOf = new Map();
  const content = (r) => { if (!contentOf.has(r)) contentOf.set(r, `${BODY[r.kind](r)}\n${extraBlocks(r)}`); return contentOf.get(r); };
  // the see also links of every page, worked out once over all indexable pages. a page that is not out links nowhere extra
  let plan;
  const seeAlso = (r) => {
    plan ||= linkPlan(records.filter((o) => o.indexable).map((o) => ({ record: o, links: bodyLinks(content(o) + faq(o)) })));
    return plan.get(r) || [];
  };
  // the words of an added link name the page on their own, away from its hub: "send email in gmail", "poke vs dusk bot"
  const linkName = (o) => {
    const name = o.nav || o.h1;
    if (o.kind === 'action') return `${name} in ${(o.parent ? byPath.get(o.parent.path).app.name : connector(o.action.toolkit).name).toLowerCase()}`;
    if (o.type === 'alternative' && o.competitor && !/alternative|hosting|setup|assistant/.test(name)) return `${name} alternatives`;
    if (o.type === 'comparison' && !/\bvs\b/.test(name)) return `${name} vs dusk bot`;
    return name;
  };

  // one block per section; whatever stands outside a section (a tool, a tip) stays with the one before it
  const blocksOf = (html) => html.split(/(?=<section class="seo-sec)/);
  const isSection = (b) => b.startsWith('<section class="seo-sec');
  const headOf = (b) => /<h2 id="[^"]+">([\s\S]*?)<\/h2>/.exec(b)?.[1].toLowerCase();

  function addLinks(r, blocks) {
    const spots = blocks.map((b, i) => i).filter((i) => isSection(blocks[i]) && !/seo-boiler/.test(blocks[i].slice(0, 80)));
    const under = new Map();
    for (const o of spots.length ? seeAlso(r) : []) {
      const at = spots[closestSection(spots.map((i) => blocks[i].replace(/<[^>]+>/g, ' ')), o)];
      under.set(at, [...(under.get(at) || []), o]);
    }
    // the live pages about the same app or model. they are not part of the record, so they never give a page a new date
    for (const o of spots.length && r.indexable ? dataLinks(r, { app: r.app || r.parent?.app }) : []) {
      const at = spots[closestSection(spots.map((i) => blocks[i].replace(/<[^>]+>/g, ' ')), { path: o.path, keyword: `${o.words} error not working fails` })];
      under.set(at, [...(under.get(at) || []), { path: o.path, nav: o.words }]);
    }
    return blocks.map((b, i) => (under.has(i) ? b.replace('</section>', () => `<p class="seo-see seo-boiler">see also: ${under.get(i).map((o) => `<a href="${o.path}">${esc(linkName(o))}</a>`).join(', ')}</p>\n</section>`) : b));
  }

  const shotFigure = (r, s) => {
    const src = (part) => `/art/shots/${s.id}${part}.webp`, dims = (part) => ctx.imageSize(src(part));
    const [w, h] = dims(''), [pw, ph] = dims('-phone');
    return `<figure class="shot seo-shot ${pick(r, ['sky', 'lilac', 'lime', 'lemon', 'pink'])}"><picture><source media="(max-width: 760px)" srcset="${src('-phone')}" width="${pw}" height="${ph}"><img src="${src('')}" srcset="${src('-660')} 660w, ${src('')} ${w}w" sizes="660px" alt="${esc(s.alt)}" width="${w}" height="${h}" loading="lazy" decoding="async"></picture><figcaption>${inline(s.caption)}</figcaption></figure>`;
  };
  const figuresOf = figures({ esc, inline, kitSizes: SIZE });
  // the answer and the first useful thing (a table, steps, a message to copy) come before any picture. a screenshot sits
  // under the section it shows; the drawn picture keeps two sections away from it, and never lands right by a figure
  function place(r, blocks) {
    const secs = blocks.map((b, i) => i).filter((i) => isSection(blocks[i]));
    const useful = r.kind === 'tool' ? 0 : secs.slice(0, 2).find((i) => /class="(?:table|seo-steps|seo-quick|code)\b/.test(blocks[i])) ?? secs[0] ?? 0;
    const s = shotOf(r), after = new Map();
    let art = useful;
    if (s) {
      const heading = s.at === 'last' ? r.sections?.at(-1)?.h : s.at;
      const named = heading ? secs.find((i) => headOf(blocks[i]) === esc(heading).toLowerCase()) : useful;
      if (named === undefined && r.shot) throw new Error(`${r.file}: the screenshot goes after "${s.at}", which is not a heading on the page`);
      const at = named ?? useful;
      after.set(at, shotFigure(r, s));
      if (Math.abs(at - useful) < 2) art = Math.min(at + 2, blocks.length - 1);
    }
    for (const f of figuresOf(r)) {
      const at = f.at === 'last' ? secs.at(-1) : secs.find((i) => headOf(blocks[i]) === esc(f.at || '').toLowerCase());
      if (at === undefined) throw new Error(`${r.file}: a figure goes after "${f.at}", which is not a heading on the page (${secs.map((i) => headOf(blocks[i])).join('; ')})`);
      after.set(at, `${f.html}\n${after.get(at) || ''}`);
    }
    if (r.figures?.length && after.has(art)) art = secs.find((i) => i > art && !after.has(i)) ?? secs.find((i) => !after.has(i)) ?? art;
    after.set(art, `${after.get(art) || ''}${hero(r)}`);
    return blocks.map((b, i) => (after.has(i) ? `${b.trimEnd()}\n${after.get(i)}\n` : b)).join('');
  }

  function page(r) {
    const hub = HUBS[r.hub];
    const main = decorate(r, place(r, addLinks(r, blocksOf(content(r)))));
    const heads = [...main.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)];
    const rel = related(r, bodyLinks(main + faq(r)));
    const toc = `<aside class="doc-toc"><nav aria-label="on this page"><h2>on this page</h2><ol>${heads.map((m) => `<li><a href="#${m[1]}">${m[2]}</a></li>`).join('')}${r.faq?.length ? '<li><a href="#questions">questions</a></li>' : ''}${r.sources?.length ? '<li><a href="#sources">sources</a></li>' : ''}</ol></nav></aside>`;
    const updated = r.updated || r.verified, read = sourcesRead(r);
    const [lede, rest] = answerParts(r.answer);
    const body = `<div class="docs wrap seo">
<aside class="docs-side"><nav class="docs-nav" aria-label="${esc(hub.nav)}">${sidebar(r, hub)}</nav></aside>
<details class="docs-jump"><summary><span>${esc(hub.nav)}</span><b>${esc(r.nav || r.h1)}</b>${icon('chevron-down')}</summary><nav class="docs-nav" aria-label="${esc(hub.nav)}, every page">${sidebar(r, hub)}</nav></details>
<article class="doc prose seo-page">
<p class="crumb"><a href="/">dusk bot</a><span aria-hidden="true">/</span><a href="${hub.at}">${esc(hub.nav)}</a>${r.parent ? `<span aria-hidden="true">/</span><a href="${r.parent.path}">${esc(r.parent.nav)}</a>` : ''}</p>
<header class="seo-top"><h1>${esc(r.h1)}</h1>
<p class="lede seo-answer">${inline(lede)}</p>
<p class="seo-meta seo-boiler">by <a href="${config.author_url}">${esc(config.byline)}</a> · edited <time datetime="${updated}">${shortDay(updated)}</time>${read ? ` · sources read <time datetime="${read}">${shortDay(read)}</time>` : ''} · <a href="#how-made">how we made this</a>${ctx.languageLinks?.(r.path) || ''}</p></header>
${rest ? `<p class="seo-answer seo-answer-more">${inline(rest)}</p>\n` : ''}${main}
${faq(r)}
${ctaBlock(r)}
${sources(r)}
${rel.length ? `<section class="seo-related seo-boiler" aria-labelledby="related"><h2 id="related">read next</h2><ul class="seo-cards">${rel.map((o) => card(o)).join('')}</ul></section>` : ''}
<p class="seo-made seo-boiler" id="how-made">${esc(config.made)}</p>
</article>
${toc}
</div>`;
    return { body, related: rel };
  }

  function hubPage(hub) {
    const pages = records.filter((o) => o.hub === hub.id && o.built && (preview || o.indexable));
    const groups = hub.groups.map((g) => [g, pages.filter((o) => inGroup(g, o))]).filter(([, l]) => l.length);
    const others = Object.entries(HUBS).filter(([id]) => id !== hub.id && ctx.hubs.some((h) => h.id === id));
    // every live action, grouped by app, so each one has a way in from the hub
    const acts = hub.id === 'integrations' ? pages.filter((o) => o.type === 'integration').map((app) => [app, records.filter((o) => o.kind === 'action' && o.action?.toolkit === app.app?.toolkit && o.built && (preview || o.indexable))]).filter(([, l]) => l.length) : [];
    const actBlock = acts.length ? `<section class="wrap seo-hub seo-hubs" aria-labelledby="actions"><h2 id="actions">what a bot can do, app by app</h2>${acts.map(([app, l]) => `<h3>${esc(app.nav || app.h1)}</h3><ul>${l.map((o) => `<li><a href="${o.path}">${esc(o.nav || o.h1)}</a></li>`).join('')}</ul>`).join('')}</section>` : '';
    const body = `<header class="phead wrap"><p class="crumb"><a href="/">dusk bot</a><span aria-hidden="true">/</span>${esc(hub.nav)}</p><h1>${esc(hub.h1)}</h1><p class="lede">${esc(hub.lede)}</p></header>
<figure class="wrap seo-hub-hero"><img src="/art/seo/${sceneId(hub.at)}.webp" srcset="/art/seo/${sceneId(hub.at)}-660.webp 660w, /art/seo/${sceneId(hub.at)}.webp 1320w" sizes="(max-width: 760px) 100vw, 1160px" alt="${esc(HUBS[hub.id].alt)}" width="1320" height="528" fetchpriority="high" decoding="async"></figure>
${hub.id === 'plans' ? plans.index(new Map(pages.filter((o) => o.type === 'plan-price' && o.vendor).map((o) => [o.vendor, o.path]))) : ''}
${groups.map(([g, l], i) => `<section class="wrap seo-hub" aria-labelledby="${g.id}"><h2 id="${g.id}">${esc(g.title)}</h2><ul class="seo-cards">${l.map((o) => card(o, i > 0 || l.indexOf(o) > 2)).join('')}</ul></section>`).join('\n')}
${hub.id === 'mcp' ? `<section class="wrap seo-hub seo seo-servers" aria-labelledby="every-server"><h2 id="every-server">every server in one table</h2>${table(['server', 'who makes it', 'where it runs', 'sign-in', 'read-only switch'], [...pages].sort((a, b) => a.mcp.name.localeCompare(b.mcp.name)).map((o) => { const v = (f) => inline(o.mcp.facts[f]?.value || ''); return [`<a href="${o.path}">${esc(o.mcp.name.toLowerCase())}</a>`, `${v('made_by')} (${esc(KINDS[o.mcp.kind])})`, v('runs'), v('sign_in'), v('read_only')]; }), 'mcp servers, who makes them, where they run and how they sign in')}</section>` : ''}
${actBlock}
${hub.intro ? `<section class="wrap seo-hub prose" aria-labelledby="${slug(hub.intro.h)}"><h2 id="${slug(hub.intro.h)}">${esc(hub.intro.h)}</h2>\n${md(hub.intro.md)}</section>` : ''}
${others.length ? `<nav class="wrap seo-hubs" aria-label="more"><h2>more to read</h2><ul>${others.map(([, h]) => `<li><a href="${h.at}">${esc(h.nav)}</a></li>`).join('')}<li><a href="/docs">the docs</a></li></ul></nav>` : ''}`;
    return { body, pages };
  }

  return { page, hubPage, related, planDataset: plans.dataset };
}
