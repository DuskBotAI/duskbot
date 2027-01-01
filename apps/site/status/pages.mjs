// the build's half: writes every status page with no answer in it yet (the server fills it in, see index.js), the two
// tools that share its look, the drawings the server needs, and the share card each page names
import fs from 'node:fs';
import path from 'node:path';
import { SERVICES } from './catalog.js';
import { serviceBody, hubBody, faqOf, bot, inline, esc } from './render.js';
import { stateOf } from './compute.js';
import { botArt, writeSkies } from './art.mjs';
import { TOOLS } from './tools.mjs';

export const HUB = '/status';
const HUB_PAGE = { title: 'AI status: is Claude, ChatGPT, Gemini or Grok down?', description: "One page that says which AI is down right now. Claude, ChatGPT, Gemini, Grok, Copilot, Cursor and more, each read from the company's own status feed." };
const empty = { checkedAt: null, parts: null, incidents: [], from: null };

export const statusRedirects = () => ({ '/ai-status': HUB, '/is-ai-down': HUB, '/llm-status': HUB, '/tools/codex-reset': '/tools/usage-reset', '/tools/claude-limit-reset': '/tools/usage-reset', '/codex-reset-tracker': '/tools/usage-reset', '/token-counter': '/tools/token-counter', ...Object.fromEntries(SERVICES.flatMap((s) => [...s.aliases.map((a) => [a, s.path]), [`/status/${s.id}`, s.path]])) });

export function buildStatus({ site, layout, write, SITE_URL, cards, sameAs }) {
  writeSkies(site);
  const art = { bots: botArt(SERVICES) }, file = path.join(site, '_status.json'), body = JSON.stringify(art);
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) fs.writeFileSync(file, body);
  const now = Date.now(), views = Object.fromEntries(SERVICES.map((s) => [s.id, stateOf(s, empty, now)]));
  const org = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'dusk bot', url: `${SITE_URL}/`, logo: `${SITE_URL}/art/icon-512.png`, ...(sameAs ? { sameAs } : {}) };
  const crumb = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, at], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${at}` })) });
  const web = (at, title, description) => ({ '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${SITE_URL}${at}`, url: `${SITE_URL}${at}`, name: title, description, dateModified: '2026-12-28T00:00:00Z', isPartOf: { '@type': 'WebSite', name: 'dusk bot', url: `${SITE_URL}/` }, publisher: org });
  const faqLd = (items) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items });
  const out = (at, { title, description, body: html, jsonld, kind = 'p-status', scripts = ['status.js'] }) => write(at, layout({ title, description, page: at.slice(1), at, section: 'status', kind, ...cards(at), styles: ['status.css'], scripts, jsonld,
    body: `<!--st-->${html}<!--/st-->` }), { group: 'status', lastmodKey: html.replace(/<time[\s\S]*?<\/time>/g, '').replace(/<div data-slot="scene">[\s\S]*?<\/svg><\/div><\/div>|<div class="wrap st-read"[\s\S]*?<\/div>/g, '') });

  out(HUB, { ...HUB_PAGE, body: hubBody(art, views, { now, since: null, sourceFor: () => empty, checkedAt: null }), jsonld: [crumb([['dusk bot', '/'], ['AI status', HUB]]), web(HUB, HUB_PAGE.title, HUB_PAGE.description)] });
  for (const s of SERVICES) out(s.path, { title: s.title, description: s.description, body: serviceBody(art, s, views[s.id], empty, { now, since: null, all: views }),
    jsonld: [crumb([['dusk bot', '/'], ['AI status', HUB], [s.name, s.path]]), web(s.path, s.title, s.description), faqLd(faqOf(s))] });
  for (const t of TOOLS) write(t.path, layout({ title: t.title, description: t.description, page: t.path.slice(1), at: t.path, section: 'tools', kind: 'p-status p-tool', ...cards(t.path), styles: ['status.css'], scripts: [t.script], body: t.body({ bot: (id, mood, cls) => bot(art, id, mood, '', cls), inline, esc }),
    jsonld: [crumb([['dusk bot', '/'], ['Free tools', '/tools'], [t.nav, t.path]]), { '@context': 'https://schema.org', '@type': 'WebApplication', name: t.nav, url: `${SITE_URL}${t.path}`, description: t.description, applicationCategory: 'UtilitiesApplication', operatingSystem: 'any, in a browser', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: org }, faqLd(faqOf(t))] }), { group: 'status' });
  return SERVICES.length + 1 + TOOLS.length;
}
