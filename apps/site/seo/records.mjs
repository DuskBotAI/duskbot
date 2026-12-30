// the seo pages' data: one json record per page in seo/pages/<type>/<name>.json, the release ledger (seo/release.json:
// which cohort each page belongs to and whether it is draft, queued, live, noindex or pruned) and the settings
// (seo/config.json). the build, the art kit and the release job all read the pages through here.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePlanRecord } from './plans/data.mjs';
import { resolveFacts } from './facts.mjs';

export const seoDir = path.dirname(fileURLToPath(import.meta.url));
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// every kind of page. kind picks the template (seo/templates.mjs), hub the index page it sits under, words the least
// page-specific words its main content needs, needs the record fields it cannot go without
export const TYPES = {
  pillar: { kind: 'guide', hub: 'guides', words: 650, needs: ['sections'] },
  guide: { kind: 'guide', hub: 'guides', words: 550, needs: ['sections'] },
  alternative: { kind: 'compare', hub: 'alternatives', words: 550, needs: ['compare', 'verdict', 'method'] },
  comparison: { kind: 'compare', hub: 'alternatives', words: 550, needs: ['compare', 'verdict', 'method'] },
  integration: { kind: 'integration', hub: 'integrations', words: 500, needs: ['app', 'routines', 'cannot', 'asks'] },
  'use-case': { kind: 'usecase', hub: 'use-cases', words: 450, needs: ['routine', 'sections', 'safeguards'] },
  role: { kind: 'role', hub: 'use-cases', words: 450, needs: ['day', 'pack', 'sections'] },
  routine: { kind: 'routine', hub: 'routines', words: 280, needs: ['routine', 'knobs', 'fails'] },
  glossary: { kind: 'glossary', hub: 'glossary', words: 200, needs: ['definition', 'example'] },
  tool: { kind: 'tool', hub: 'tools', words: 280, needs: ['tool', 'method'] },
  // one mcp server, connected to each app: its address, sign-in and facts come from seo/facts/mcp.json (seo/mcp.mjs)
  mcp: { kind: 'mcp', hub: 'mcp', words: 420, needs: ['server', 'can', 'first', 'errors', 'simpler'] },
  // the ai plan pages: their numbers, sums and sources come from seo/facts/plans.json (seo/plans/)
  'plan-price': { kind: 'plan', hub: 'plans', words: 300, needs: ['sections'] },
  'plan-limits': { kind: 'plan', hub: 'plans', words: 300, needs: ['sections'] },
  'plan-choice': { kind: 'plan', hub: 'plans', words: 300, needs: ['sections'] },
  'plan-tools': { kind: 'plan', hub: 'plans', words: 300, needs: ['sections'] },
  // one composio action of a connected app: /integrations/<app>/<action>, listed on its app's page (seo/scripts/plan-actions.mjs)
  action: { kind: 'action', hub: 'integrations', words: 320, needs: ['action', 'what', 'uses', 'routine', 'steps', 'watch'] },
};

// the index pages. each lists its live pages in groups, and only exists while at least one of them is live. a group
// with a part takes only the pages whose record says that part. a hub is indexed
// once it has min live pages (3 unless it says), and intro is an optional section of its own under the lists
export const HUBS = {
  guides: { at: '/guides', nav: 'guides', title: 'Guides to AI bots that work for you / dusk bot', h1: 'guides',
    description: 'Plain-words guides to AI agents and bots: keeping them running with your laptop shut, scheduled AI tasks, group chats, safety and what it all costs.',
    lede: 'plain-words guides to bots that do real work: where they run, what they cost, what to trust them with, and how to set one up.',
    groups: [{ id: 'start-here', title: 'start here', types: ['pillar'] }, { id: 'how-and-why', title: 'how it works, and the fine print', types: ['guide'] }] },
  alternatives: { at: '/alternatives', nav: 'alternatives', title: 'Alternatives and comparisons, checked and dated / dusk bot',
    description: 'Honest comparisons of AI agent apps: OpenClaw, Hermes Agent, Manus, Claude Cowork, Poke and more, with dated sources and who should pick what.',
    h1: 'alternatives and comparisons', lede: 'side by side, with a date and a source on every claim. where another tool fits you better, the page says so. already running bots in grok bot, openclaw or hermes agent? dusk bot can bring them in, in settings.',
    groups: [{ id: 'alternatives', title: 'alternatives', types: ['alternative'] }, { id: 'comparisons', title: 'one on one', types: ['comparison'] }] },
  integrations: { at: '/integrations', nav: 'integrations', title: 'Connect AI bots to the apps you use / dusk bot',
    description: 'What your bots can do in Gmail, Google Calendar, Slack, Notion, GitHub and more: the real actions, what it asks first, and routines to copy.',
    h1: 'integrations', lede: 'connect an app once and a bot can work inside it. each page lists what it can really do there, what it asks you first, and routines to copy.',
    groups: [{ id: 'apps', title: 'apps', types: ['integration'] }] },
  'use-cases': { at: '/use-cases', nav: 'use cases', title: 'What people hand to AI bots, by task and by role / dusk bot',
    description: 'Real jobs for AI bots, by task and by role: inbox triage, morning briefings, research, invoices, and routine packs for founders and small teams.',
    h1: 'use cases', lede: 'the jobs people hand to bots, each with the exact message to send, what it needs and where it stops to ask you.',
    groups: [{ id: 'by-task', title: 'by task', types: ['use-case'] }, { id: 'by-role', title: 'by role', types: ['role'] }] },
  routines: { at: '/routines', nav: 'routines', title: 'Routines to copy: scheduled AI tasks that run for you / dusk bot',
    description: 'Copy-ready routines for AI bots: the message to send, when it runs, what it needs and what it hands back. Paste one into a chat and it is set up.',
    h1: 'routines to copy', lede: 'a routine is a job a bot does on a schedule, or when something happens. each one here is a message you paste into a chat.',
    groups: [{ id: 'routines', title: 'routines', types: ['routine'] }] },
  glossary: { at: '/glossary', nav: 'glossary', title: 'Glossary: AI agent words in plain English / dusk bot',
    description: 'Short, plain definitions of the words around AI agents and bots, each with an example of what it means in practice.',
    h1: 'glossary', lede: 'the words around ai agents, in plain english, each with an example.', groups: [{ id: 'words', title: 'words', types: ['glossary'] }] },
  plans: { at: '/ai-plans', nav: 'ai plans', title: 'AI plan prices and limits, compared and dated / dusk bot',
    description: 'What Claude, ChatGPT, Gemini, Grok, Copilot and more cost and allow: every plan in one table, each price with its source and the day it was last read.',
    h1: 'what ai plans cost and allow', lede: 'every plan in one table, each price with its source and the day we last read it. sort it, download it, or open a vendor for the limits and the sums.',
    groups: [{ id: 'prices', title: 'prices, vendor by vendor', types: ['plan-price'] }, { id: 'limits', title: 'usage limits', types: ['plan-limits'] }, { id: 'choosing', title: 'which plan, and is it worth it', types: ['plan-choice'] }, { id: 'coding-tools', title: 'coding tools compared', types: ['plan-tools'] }] },
  mcp: { at: '/mcp', nav: 'mcp servers', title: 'MCP servers: how to connect each one / dusk bot',
    description: 'How to connect one MCP server at a time to Claude, Claude Code, Codex and Cursor: the official address, the sign-in, what it can change and what goes wrong.',
    h1: 'mcp servers, one at a time', lede: 'an mcp server lets an ai app work inside another tool. each page here has the address or command to copy, who makes it, what it can read and change, and a safe first thing to ask.',
    art: { props: ['s-plug', 's-server'], bubble: 'which one first?' },
    groups: [{ id: 'work', title: 'work apps', types: ['mcp'], part: 'work' }, { id: 'code', title: 'code, design and testing', types: ['mcp'], part: 'code' }, { id: 'data', title: 'data and infrastructure', types: ['mcp'], part: 'data' }, { id: 'home', title: 'files, notes, games and home', types: ['mcp'], part: 'home' }] },
  tools: { at: '/tools', nav: 'free tools', title: 'Free tools for planning AI bots / dusk bot',
    description: 'Small free calculators and helpers for planning AI bots: what keeping one running costs, and more. They run in your browser.',
    h1: 'free tools', lede: 'small helpers that run in your browser. nothing you type leaves the page.', groups: [{ id: 'tools', title: 'tools', types: ['tool'] }],
    // a tool is a page of real working parts, so one is enough for the hub to be indexed; the intro says what it works out
    min: 1,
    intro: { h: 'what the calculator works out', md: "**keeping a bot running costs less in power than in your time.** the always-on cost calculator puts four places side by side: your own laptop, a spare computer at home, a rented server and dusk cloud.\n\nyou type six numbers:\n\n- how many hours a day bots should run\n- your electricity price, from your last bill\n- what the spare computer draws when idle\n- your server's monthly price\n- the hours a month you'd spend on upkeep\n- what an hour of your time is worth\n\nit then shows a month of each, with your time counted. dusk bot is free to run on your own computer or [your own server](/docs/your-own-server). dusk cloud is a flat $20 a month on plus or $50 on pro, and we do the upkeep ([pricing](/pricing)).\n\nevery sum runs in your browser, and the page shows the arithmetic one step per line, so you can check it against your own bill.\n\nthree more that live here: [when does my limit reset](/tools/usage-reset) for claude, codex and chatgpt, a [token counter](/tools/token-counter), and [which ai is down right now](/status)." } },
};
export const STATUSES = ['draft', 'queued', 'live', 'noindex', 'pruned'];

export function loadConfig() { return readJson(path.join(seoDir, 'config.json')); }
export function loadRelease() { return readJson(path.join(seoDir, 'release.json')); }
export function saveRelease(release) { fs.writeFileSync(path.join(seoDir, 'release.json'), JSON.stringify(release, null, 2) + '\n'); }

// words that stop being true on a known day, such as an offer that ends: a record lists them as "until": [{ "day": the last day
// they hold, "text": exactly those words }], and the first build after that day leaves them out
export function dropPast(rec, today = new Date().toLocaleDateString('sv')) {
  if (!rec.until) return rec;
  const { until, ...rest } = rec;
  for (const { day, text } of until) {
    let found = 0;
    const cut = (v) => (typeof v === 'string' ? (v.includes(text) ? (found++, v.replace(text, () => '')) : v) : Array.isArray(v) ? v.map(cut) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cut(x)])) : v);
    const without = /^\d{4}-\d\d-\d\d$/.test(day || '') && text ? cut(rest) : null;
    if (found !== 1) throw new Error(`${rec.path}: "until" needs a day and words that stand on the page exactly once`);
    if (today > day) Object.assign(rest, without);
  }
  return rest;
}

export function loadRecords() {
  const root = path.join(seoDir, 'pages'), out = [];
  for (const type of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    if (!TYPES[type]) throw new Error(`seo/pages/${type}: no page type called ${type} (seo/records.mjs TYPES)`);
    for (const file of fs.readdirSync(path.join(root, type)).filter((f) => f.endsWith('.json'))) {
      let rec;
      try { rec = readJson(path.join(root, type, file)); } catch (err) {
        // while records are being written (SEO_CHECK runs beside each other), a half-written file is skipped
        if (process.env.SEO_CHECK === '1' && !(process.env.SEO_CHECK_ONLY || '').includes(`/${file.slice(0, -5)}`)) { console.log(`warning: skipped seo/pages/${type}/${file}: ${err.message}`); continue; }
        throw new Error(`seo/pages/${type}/${file}: ${err.message}`);
      }
      if (rec.type !== type) throw new Error(`seo/pages/${type}/${file}: type is "${rec.type}" but the file sits in ${type}/`);
      if (!/^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2}$/.test(rec.path || '')) throw new Error(`seo/pages/${type}/${file}: path "${rec.path}" is not a lowercase /address`);
      rec = dropPast(rec);
      try { rec = TYPES[type].kind === 'plan' ? resolvePlanRecord(rec) : resolveFacts(rec); } catch (err) {
        if (process.env.SEO_CHECK === '1' && !(process.env.SEO_CHECK_ONLY || '').includes(rec.path)) { console.log(`warning: skipped seo/pages/${type}/${file}: ${err.message}`); continue; }
        throw err;
      }
      out.push({ ...rec, kind: TYPES[type].kind, hub: TYPES[type].hub, file: `seo/pages/${type}/${file}` });
    }
  }
  const seen = new Map();
  for (const r of out) { if (seen.has(r.path)) throw new Error(`${r.file} and ${seen.get(r.path)} both claim ${r.path}`); seen.set(r.path, r.file); }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

// every page with its release state. SEO_PREVIEW=1 also builds queued pages (with noindex, out of the sitemaps and
// hubs), to look at them before they go out
export function plan({ preview = process.env.SEO_PREVIEW === '1' } = {}) {
  const config = loadConfig(), release = loadRelease(), records = loadRecords();
  for (const r of records) {
    const state = release.pages[r.path] || { status: 'draft' };
    if (!STATUSES.includes(state.status)) throw new Error(`seo/release.json: ${r.path} has status "${state.status}"`);
    if (state.cohort && !release.cohorts.some((c) => c.id === state.cohort)) throw new Error(`seo/release.json: ${r.path} is in cohort ${state.cohort}, which is not listed`);
    r.state = state;
    r.indexable = state.status === 'live';
    r.built = state.status === 'live' || state.status === 'noindex' || (preview && state.status === 'queued');
  }
  for (const at of Object.keys(release.pages)) if (!records.some((r) => r.path === at)) throw new Error(`seo/release.json lists ${at}, but no record in seo/pages has that path`);
  const indexable = records.filter((r) => r.indexable);
  const built = records.filter((r) => r.built);
  // a hub is built while any of its pages is live (or, in preview, built)
  const hubs = Object.entries(HUBS).filter(([id]) => built.some((r) => r.hub === id && (r.indexable || preview))).map(([id, h]) => ({ id, ...h }));
  return { config, release, records, indexable, built, hubs, preview };
}
