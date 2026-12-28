// pages in other languages: seo/languages/<lang>/<name>.json. they sit apart from seo/pages, so the daily loop never
// rewrites one in english, but their prices come from the same seo/facts files: a changed price reaches them in the next
// build. each page names its english counterpart ("en"), and both name each other with hreflang.
//   {{claude.pro.month}} {{local.de.chatgpt.plus.month}}   a value, written the way the language writes money
//   {{year12 claude.pro}} {{save claude.pro}} {{months claude.pro}} {{times ref 2}} {{sum a b}} {{diff a b}} {{plus ref 19}}   sums
//   [^claude-pricing]   a source by its name in plans.json, or in the record's own "sources"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANS, entry, plan, sourceRead, yearly, DUSK_SOURCES } from '../plans/data.mjs';
import { LANGS } from './words.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
export { LANGS };

export function loadPages(root = dir) {
  return Object.keys(LANGS).flatMap((lang) => {
    const at = path.join(root, lang);
    return (fs.existsSync(at) ? fs.readdirSync(at) : []).filter((f) => f.endsWith('.json')).sort().map((f) => ({ ...JSON.parse(fs.readFileSync(path.join(at, f), 'utf8')), lang, file: `seo/languages/${lang}/${f}` }));
  });
}
export const isLive = (p) => p.review?.status === 'approved';

// english address -> [[hreflang, address]], and the same list for each page of the group. only live pages count
export function alternates(pages) {
  const out = new Map();
  for (const p of pages.filter((x) => isLive(x) && x.en)) out.set(p.en, [...(out.get(p.en) || [['en', p.en], ['x-default', p.en]]), [LANGS[p.lang].tag, p.path]]);
  for (const p of pages.filter((x) => isLive(x) && x.en)) out.set(p.path, out.get(p.en));
  return out;
}

const local = (ref) => { const e = ref.split('.').slice(1).reduce((n, k) => n?.[k], PLANS.local); if (!e || !('value' in e)) throw new Error(`plans.json has no value ${ref}`); return e; };
const valueOf = (ref) => { const e = ref.startsWith('local.') ? local(ref) : entry(ref); if (e.value === null) throw new Error(`${ref} is not published, so no sentence can use it`); return e.value; };
const currencyOf = (ref) => (ref.startsWith('local.') ? local(ref).currency : PLANS.vendors[ref.split('.')[0]].plans[ref.split('.')[1]]?.currency) || 'USD';
const cents = (v) => Math.round(v * 100) / 100;

export function resolve(rec) {
  const { locale } = LANGS[rec.lang];
  const count = (v) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(v);
  const money = (v, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: Number.isInteger(cents(v)) ? 0 : 2, maximumFractionDigits: 2 }).format(cents(v)).replace(/ /g, ' ');
  const isMoney = (ref) => ref.startsWith('local.') ? Boolean(local(ref).currency) : /\.(?:month|year|year_month|api_credit|in|out)$/.test(ref);
  const num = (ref) => { const v = valueOf(ref); if (typeof v !== 'number') throw new Error(`${rec.file}: ${ref} is words in english; say it in ${rec.lang}`); return v; };
  const FN = {
    year12: (p) => money(plan(p).month.value * 12, plan(p).currency || 'USD'),
    peryear: (p) => money(yearly(plan(p)) / 12, plan(p).currency || 'USD'),
    save: (p) => money(plan(p).month.value * 12 - yearly(plan(p)), plan(p).currency || 'USD'),
    months: (p) => String(Math.ceil(yearly(plan(p)) / plan(p).month.value)),
    times: (a, k) => money(num(a) * Number(k), currencyOf(a)),
    sum: (...r) => money(r.reduce((t, x) => t + num(x), 0), currencyOf(r[0])),
    diff: (a, b) => money(num(a) - num(b), currencyOf(a)),
    ratio: (a, b) => count(Math.round(num(a) / num(b) * 10) / 10),
    plus: (a, pct) => money(num(a) * (1 + (Number(pct) || num(pct)) / 100), currencyOf(a)),
  };
  const order = [], own = rec.sources || {};
  const number = (id) => { if (!own[id] && !PLANS.sources[id] && !DUSK_SOURCES[id]) throw new Error(`${rec.file}: no source called ${id}`); if (!order.includes(id)) order.push(id); return order.indexOf(id) + 1; };
  const words = (s) => s.replace(/\{\{([^}]+)\}\}/g, (_, body) => {
    const [head, ...args] = body.trim().split(/\s+/);
    if (Object.hasOwn(FN, head)) return FN[head](...args);
    return isMoney(head) ? money(num(head), currencyOf(head)) : count(num(head));
  }).replace(/\[\^([a-z][a-z0-9-]*)\]/g, (_, id) => `[^${number(id)}]`);
  const deep = (v) => (typeof v === 'string' ? words(v) : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
  const out = { ...rec };
  for (const k of ['title', 'description', 'h1', 'answer', 'sections', 'faq']) out[k] = deep(rec[k]);
  out.sources = order.map((id) => own[id] || (DUSK_SOURCES[id] ? { ...DUSK_SOURCES[id] } : { label: PLANS.sources[id].label, url: PLANS.sources[id].url, checked: sourceRead(id) }));
  // the same promise the english plan pages make: a sentence like "the same price" is true only while its sums are
  out.broken = (rec.holds || []).filter(([a, b]) => { const value = (x) => { const sum = x.replace(/[a-z][\w-]*(?:\.[\w-]+){2,4}/g, (ref) => String(num(ref))); if (!/^[\d.\s+*/()-]+$/.test(sum)) throw new Error(`${rec.file}: cannot work out "${x}"`); return Function(`return (${sum})`)(); }; return Math.abs(value(a) / value(b) - 1) > 0.05; }).map(([a, b]) => `its words say ${a} equals ${b}, and that is no longer so`);
  return out;
}

const BANNED = /\u2014|open[- ]source-app|quelloffene App/i;
// what a page must have before it goes out. a price typed by hand would not follow the vendor, so none may be
export function problems(raw, page, { builtPaths }) {
  const out = [], say = (t) => out.push(`${raw.path}: ${t}`), all = JSON.stringify([raw.title, raw.description, raw.h1, raw.answer, raw.sections, raw.faq]);
  if (!raw.path.startsWith(`/${raw.lang}/`)) say(`its address must start with /${raw.lang}/`);
  if (page.title.length < 30 || page.title.length > 65) say(`title is ${page.title.length} characters (30 to 65)`);
  if (page.description.length < 70 || page.description.length > 165) say(`description is ${page.description.length} characters (70 to 165)`);
  if (BANNED.test(all)) say('an em dash or a banned word');
  const typed = all.replace(/\{\{[^}]+\}\}/g, '').match(/(?:US\$|R\$|[$€]) ?\d[\d.,]*|\d[\d.,]* ?(?:[$€]|US-Dollar|Euro\b|dólares|reais)/);
  if (typed && !(raw.typed || []).some((t) => t.text === typed[0])) say(`"${typed[0]}" is typed; name the value in seo/facts/plans.json`);
  if (/\{\{|\[\^[a-z]/.test(JSON.stringify([page.answer, page.sections, page.faq]))) say('a mark was not filled in');
  if (!page.sources.length) say('no sources');
  if (raw.en && !builtPaths.has(raw.en)) say(`its english page ${raw.en} is not built`);
  for (const [, to] of JSON.stringify([page.answer, page.sections, page.faq]).matchAll(/\]\((\/[^)#"?\\]*)/g)) if (!builtPaths.has(to)) say(`links to ${to}, which is not a page`);
  for (const b of page.broken) say(b);
  return out;
}

const day = (iso, lang) => new Intl.DateTimeFormat(LANGS[lang].locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// pages: every record, as loadPages gives them. approved ones are written and mapped, the rest only checked (SEO_PREVIEW=1
// writes them too, with noindex). a problem on an approved page stops the build, as the english gate does
export function buildLanguages({ pages, site, layout, write, SITE_URL, markdown, esc, text, bot, card, builtPaths, sameAs, preview = process.env.SEO_PREVIEW === '1' }) {
  const shown = pages.filter((p) => isLive(p) || preview), known = new Set([...builtPaths, ...shown.map((p) => p.path)]);
  const org = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'dusk bot', url: `${SITE_URL}/`, logo: `${SITE_URL}/art/icon-512.png`, ...(sameAs ? { sameAs } : {}) };
  // a folder whose record is gone or no longer approved goes too
  for (const lang of Object.keys(LANGS)) { const at = path.join(site, lang); for (const f of fs.existsSync(at) ? fs.readdirSync(at) : []) if (!f.endsWith('.md') && !shown.some((p) => p.path === `/${lang}/${f}`)) fs.rmSync(path.join(at, f), { recursive: true, force: true }); }
  const wrong = [];
  for (const raw of pages) {
    const p = resolve(raw), L = LANGS[p.lang], found = problems(raw, p, { builtPaths: known });
    if (found.length) { if (isLive(raw)) wrong.push(...found); else for (const f of found) console.warn(`language warning: ${f}`); }
    if (!shown.includes(raw)) continue;
    const md = (s) => markdown(s).replace(/<div class="table"([^>]*)>/g, `<div class="table"$1>`).replace(/aria-label="table"/g, `aria-label="${L.table}"`).replace(/\[\^(\d+)\]/g, (_, n) => `<sup><a href="#src-${n}" aria-label="${L.source} ${n}">${n}</a></sup>`);
    const inline = (s) => md(s).replace(/^<p>([\s\S]*)<\/p>$/, '$1');
    const siblings = shown.filter((x) => x.lang === p.lang).map((x) => resolve(x));
    const side = `<ul>${siblings.map((x) => `<li><a href="${x.path}"${x.path === p.path ? ' aria-current="page"' : ''}>${esc(x.nav)}</a></li>`).join('')}</ul>`;
    const read = p.sources.map((s) => s.checked).filter(Boolean).sort()[0];
    const time = (iso) => `<time datetime="${iso}">${day(iso, p.lang)}</time>`;
    const secs = p.sections.map((s) => `<section class="seo-sec" aria-labelledby="${slug(s.h)}"><h2 id="${slug(s.h)}">${esc(s.h)}</h2>\n${md(s.md)}\n</section>`).join('\n');
    const link = (s) => (s.url.startsWith('/') ? `<a href="${s.url}">${esc(s.label)}</a>` : `<a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a>`);
    const body = `<div class="docs wrap seo">
<aside class="docs-side"><nav class="docs-nav" aria-label="${L.all}"><h2>${L.all}</h2>${side}</nav></aside>
<details class="docs-jump"><summary><span>${L.all}</span><b>${esc(p.nav)}</b></summary><nav class="docs-nav" aria-label="${L.all}">${side}</nav></details>
<article class="doc prose seo-page">
<p class="crumb"><a href="/">dusk bot</a><span aria-hidden="true">/</span>${L.name}${p.en ? `<span aria-hidden="true">/</span><a href="${p.en}" hreflang="en" lang="en">English</a>` : ''}</p>
<header class="seo-top"><h1>${esc(p.h1)}</h1>
<p class="lede seo-answer">${inline(p.answer)}</p>
<p class="seo-meta seo-boiler">${L.by} <a href="/about">dusk bot</a> · ${L.edited} ${time(p.updated)}${read ? ` · ${L.sourcesRead} ${time(read)}` : ''}</p></header>
${secs}
${p.faq?.length ? `<section class="seo-faq" aria-labelledby="questions"><h2 id="questions">${L.questionsH}</h2>${p.faq.map((q) => `<details><summary>${esc(q.q)}</summary>${md(q.a)}</details>`).join('')}</section>` : ''}
<aside class="seo-cta seo-boiler" aria-label="dusk bot">${bot('kit', 'violet')}<div><p>${esc(L.cta)}</p><a class="btn dark" href="/download">${esc(L.button)}</a></div></aside>
<section class="seo-sources seo-boiler" aria-labelledby="sources"><h2 id="sources">${L.sources}</h2><ol>${p.sources.map((s, i) => `<li id="src-${i + 1}">${link(s)}${s.checked ? `, ${L.read} ${time(s.checked)}` : ''}</li>`).join('')}</ol></section>
<p class="seo-made seo-boiler" id="how-made">${esc(L.made)}</p>
</article>
<aside class="doc-toc"><nav aria-label="${L.onPage}"><h2>${L.onPage}</h2><ol>${p.sections.map((s) => `<li><a href="#${slug(s.h)}">${esc(s.h)}</a></li>`).join('')}${p.faq?.length ? `<li><a href="#questions">${L.questionsH}</a></li>` : ''}<li><a href="#sources">${L.sources}</a></li></ol></nav></aside>
</div>`;
    const plain = (s) => text(markdown(String(s).replace(/\[\^\d+\]/g, '')));
    const jsonld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['dusk bot', '/'], [p.nav, p.path]].map(([name, at], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${at}` })) },
      { '@context': 'https://schema.org', '@type': 'Article', headline: p.h1, description: p.description, inLanguage: L.tag, image: `${SITE_URL}${card.wide}`, datePublished: raw.published || p.updated, dateModified: p.updated, author: org, publisher: org, mainEntityOfPage: `${SITE_URL}${p.path}` },
      ...(p.faq?.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: L.tag, mainEntity: p.faq.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: plain(q.a) } })) }] : [])];
    // the hash leaves out the days sources were read, which move daily and are not a change to the page
    write(p.path, layout({ title: p.title, description: p.description, body, page: p.path.slice(1), at: p.path, section: 'languages', kind: 'p-doc p-seo p-seo-plan', ogImage: card.wide, ogAlt: card.alt, ogType: 'article', styles: ['seo.css', 'plans.css'], jsonld, noindex: !isLive(raw), lang: p.lang }),
      { index: isLive(raw), group: 'languages', lastmodKey: JSON.stringify([p.title, p.description, p.h1, p.answer, p.sections, p.faq]) });
  }
  if (wrong.length) throw new Error(`pages in other languages failed their check:\n  ${wrong.join('\n  ')}`);
  return shown.length;
}
