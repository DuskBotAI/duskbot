// the seo system's own tests:  node --test seo/test/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { GONE, REFUSED, SUBSCRIPTION, jaccard, ownText, staleFacts, strayBold, unsourcedClaims } from '../quality.mjs';
import { evaluateGate, sliceSize, frozen, lastInLane, nextCohort } from '../jobs/release.mjs';
import { answerParts, ctaLink, duskFirst, MAX_EXTRAS, pickExtras, shotOf, sourcesRead } from '../templates.mjs';
import { bodyLinks, linkPlan, MIN_BODY_LINKS } from '../links.mjs';
import { dropPast, loadRecords } from '../records.mjs';
import { dataLinks } from '../data-links.mjs';
import { look, next } from '../jobs/data-pages.mjs';
import { trackingLink } from '../../check-index.mjs';
import { changes } from '../jobs/indexnow.mjs';
import { decide } from '../jobs/prune-report.mjs';
import { writeSitemaps, robotsTxt, llmsTxt, SEARCH_BOTS } from '../sitemaps.mjs';
import { scene, signature, altText } from '../art/scene.mjs';
import { pageMarkdown } from '../page-markdown.mjs';
import { isRead, kindOf, parse } from '../scripts/fetch-composio.mjs';

// a fixed calibration, so the tests check the gate's logic rather than today's numbers in seo/growth.json
const live = JSON.parse(fs.readFileSync(new URL('../growth.json', import.meta.url), 'utf8'));
const growth = { ...live, measure_day: 21, gate: { ...live.gate, seed_index_rate: { green: 0.6, at_day: 14 } }, caps: { max_share_of_indexed: 0.25, max_growth_vs_last: 2, per_day: 8 } };
const kit = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'public', 'landing', 'art');
const hits = (text) => SUBSCRIPTION.filter(([re]) => re.test(text)).map(([, why]) => why);

test('the claims rule catches false endorsement and free ai', () => {
  for (const bad of ['endorsed by Anthropic', 'an official OpenAI partner', 'free claude for everyone', 'unlimited chatgpt']) assert.ok(hits(bad).length, bad);
});
test('the claims rule lets plain subscription wording through', () => {
  for (const ok of ['use your claude subscription for automation', 'no api key needed', 'sign in to the ai you already use', 'what anthropic\'s page says about subscriptions']) assert.deepEqual(hits(ok), [], ok);
});

const site = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const gone = (text) => GONE.filter(([re]) => re.test(text)).map(([, why]) => why);
test('the gone rule catches the retired automations page and grok bot menu', () => {
  for (const bad of ['**automations** in the sidebar lists every routine', 'open **automations** and look at the history', 'run history under automations', 'settings → import → **Move from Grok Bot**', 'choose import, then **Move from Grok Bot**', 'Settings, Import, **Move from Grok Bot**']) assert.ok(gone(bad).length, bad);
  for (const ok of ['the tasks page calls its feature automations', 'open settings and choose **start import** under general', 'the routine in the bot\'s side panel lists its recent runs']) assert.deepEqual(gone(ok), [], ok);
});
test('the words a repo test refuses are refused on a page too', () => {
  const refused = (text) => REFUSED.some((re) => re.test(text));
  for (const bad of [['grok bot', 's own app'].join("'"), ['Grok Bot', 's own app'].join('\u2019'), ['cursor', 'icons'].join(' ')]) assert.ok(refused(bad), bad);
  for (const ok of ['grok bot has an app of its own', 'the icons in cursor']) assert.ok(!refused(ok), ok);
});
test('no page, doc or fact sends people to an app place that is gone', () => {
  const files = [
    ...fs.readdirSync(path.join(site, 'seo', 'pages')).flatMap((type) => fs.readdirSync(path.join(site, 'seo', 'pages', type)).map((f) => path.join('seo', 'pages', type, f))),
    ...fs.readdirSync(path.join(site, 'pages', 'docs')).filter((f) => f.endsWith('.md')).map((f) => path.join('pages', 'docs', f)),
    path.join('seo', 'facts', 'dusk.md'),
  ];
  const strings = (value) => (typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []);
  const read = (f) => { const raw = fs.readFileSync(path.join(site, f), 'utf8'); return f.endsWith('.json') ? strings(JSON.parse(raw)).join('\n') : raw; };
  const found = files.flatMap((f) => gone(read(f)).map((why) => `${f}: ${why}`));
  assert.deepEqual(found, []);
});

test('own text drops the parts every page shares', () => {
  const html = '<article class="doc prose seo-page"><p class="crumb">x / y</p><p>this page only</p><aside class="seo-cta seo-boiler"><div><p>join the waitlist</p></div></aside><section class="seo-sources"><h2>sources</h2></section></article>';
  assert.equal(ownText(html), 'this page only');
});
test('jaccard of word shingles', () => {
  const a = new Set(['a b c d e', 'b c d e f']), b = new Set(['a b c d e', 'x y z w v']);
  assert.equal(jaccard(a, a), 1);
  assert.equal(jaccard(a, b), 1 / 3);
});

const cohort = { id: '02', released: '2026-12-01' };
const pages = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6', 'u7', 'u8', 'u9', 'u10'];
const snap = (indexed, seen) => ({ pages: Object.fromEntries(pages.map((p, i) => [p, { indexed: i < indexed, coverage: i < indexed ? 'Submitted and indexed' : 'Crawled - currently not indexed', impressions: i < seen ? 3 : 0 }])) });
test('the gate waits for its measuring day', () => {
  assert.equal(evaluateGate({ cohort, pages, snapshot: snap(10, 10), growth, today: '2026-12-10' }).state, 'wait');
});
test('the gate is green when indexed and seen, amber in between, red below the line', () => {
  assert.equal(evaluateGate({ cohort, pages, snapshot: snap(8, 4), growth, today: '2026-12-22' }).state, 'green');
  assert.equal(evaluateGate({ cohort, pages, snapshot: snap(10, 2), growth, today: '2026-12-22' }).state, 'amber');
  assert.equal(evaluateGate({ cohort, pages, snapshot: snap(4, 4), growth, today: '2026-12-22' }).state, 'red');
});
test('the gate holds when a page has no data', () => {
  const s = snap(10, 10); delete s.pages.u3;
  assert.equal(evaluateGate({ cohort, pages, snapshot: s, growth, today: '2026-12-22' }).state, 'hold');
});
test('the seed is judged on indexing at day 14 only', () => {
  assert.equal(evaluateGate({ cohort, pages, snapshot: snap(8, 0), growth, today: '2026-12-15', seed: true }).state, 'green');
  const half = snap(5, 0); for (const p of pages.slice(5)) half.pages[p].coverage = 'URL is unknown to Google';
  assert.equal(evaluateGate({ cohort, pages, snapshot: half, growth, today: '2026-12-15', seed: true }).state, 'amber');
});
test('a slice never outgrows what is indexed or the last cohort', () => {
  assert.equal(sliceSize({ waiting: 30, growth, indexedTotal: 100, lastCohortSize: 30 }), growth.caps.per_day);
  assert.equal(sliceSize({ waiting: 30, growth, indexedTotal: 12, lastCohortSize: 30 }), 3);
  assert.equal(sliceSize({ waiting: 30, growth, indexedTotal: 1000, lastCohortSize: 2 }), 4);
});
test('a freeze window holds releases', () => {
  const g = { ...growth, freeze: [{ from: '2026-11-10', until: '2026-12-08', why: 'test' }] };
  assert.ok(frozen(g, '2026-11-20'));
  assert.equal(frozen(g, '2026-12-20'), null);
});

test('indexnow sends only new, changed and removed pages', () => {
  const { urls, next } = changes({ 'https://d/a': '2026-11-12', 'https://d/b': '2026-11-13' }, { 'https://d/a': '2026-11-12', 'https://d/b': '2026-11-12', 'https://d/c': '2026-11-01' }, ['https://d/c']);
  assert.deepEqual(urls, ['https://d/b', 'https://d/c']);
  assert.equal(next['https://d/c'], 'gone');
  assert.deepEqual(changes({ 'https://d/a': '1' }, { 'https://d/a': '1' }, []).urls, []);
});

test('the prune report asks for a refresh at day 60 and a decision at day 120', () => {
  const recs = [{ path: '/a', state: { live_at: '2026-01-01' } }, { path: '/b', state: { live_at: '2026-01-01' } }, { path: '/c', state: { live_at: '2026-03-05' } }];
  const s = { pages: { 'https://d/a': { indexed: false, coverage: 'Crawled - currently not indexed', impressions: 0 }, 'https://d/b': { indexed: true, impressions: 9 }, 'https://d/c': { indexed: false, impressions: 0 } } };
  const out = decide(recs, s, growth.prune, '2026-05-10', 'https://d');
  assert.equal(out.find((r) => r.path === '/a').action, 'refresh, last chance');
  assert.equal(out.find((r) => r.path === '/c').action, 'refresh');
  assert.equal(out.some((r) => r.path === '/b'), false);
});

test('sitemaps: an index, a file per group, and a lastmod that moves only when the content does', () => {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-site-'));
  const ledger = new URL('../lastmod.json', import.meta.url), saved = fs.existsSync(ledger) ? fs.readFileSync(ledger) : null;
  try {
    const built = [{ address: '/', index: true, group: 'core', lastmodKey: '<main>home ?v=12345678</main>' }, { address: '/x', index: true, group: '01', lastmodKey: 'record-x' }, { address: '/404.html', index: false }];
    fs.writeFileSync(ledger, '{}');
    writeSitemaps({ site, SITE_URL: 'https://d', built, cohorts: [{ id: '01' }], today: '2026-11-12' });
    const index = fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8');
    assert.match(index, /sitemaps\/core\.xml/); assert.match(index, /sitemaps\/cohort-01\.xml/);
    assert.match(fs.readFileSync(path.join(site, 'sitemaps', 'cohort-01.xml'), 'utf8'), /<loc>https:\/\/d\/x<\/loc><lastmod>2026-11-12<\/lastmod>/);
    built[0].lastmodKey = '<main>home ?v=87654321</main>';
    writeSitemaps({ site, SITE_URL: 'https://d', built, cohorts: [{ id: '01' }], today: '2026-11-20' });
    assert.match(fs.readFileSync(path.join(site, 'sitemaps', 'core.xml'), 'utf8'), /2026-11-12/, 'a new asset stamp is not a content change');
    built[1].lastmodKey = 'record-x, edited';
    writeSitemaps({ site, SITE_URL: 'https://d', built, cohorts: [{ id: '01' }], today: '2026-11-20' });
    assert.match(fs.readFileSync(path.join(site, 'sitemaps', 'cohort-01.xml'), 'utf8'), /2026-11-20/);
  } finally { if (saved) fs.writeFileSync(ledger, saved); else fs.rmSync(ledger, { force: true }); fs.rmSync(site, { recursive: true, force: true }); }
});
test('robots lets every search and answer engine in and names the sitemap', () => {
  const r = robotsTxt('https://dusk.bot');
  for (const bot of ['OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot', 'Googlebot', 'Bingbot', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot', 'YandexBot']) assert.ok(SEARCH_BOTS.includes(bot) && r.includes(`User-agent: ${bot}\nAllow: /`), bot);
  assert.match(r, /Sitemap: https:\/\/dusk\.bot\/sitemap\.xml/);
  assert.doesNotMatch(r, /Disallow: \/\n/);
});
test('llms.txt opens with what dusk bot is and lists every page it is given under its kind', () => {
  const t = llmsTxt('https://dusk.bot', [
    { address: '/', group: 'core', title: 'dusk bot', description: 'bots in a chat app' },
    { address: '/docs/memory', group: 'core', title: 'memory / docs', description: '' },
    { address: '/integrations', group: 'hubs', title: 'integrations', description: 'every app' },
    { address: '/integrations/gmail', group: '01', title: 'gmail', description: 'x' },
  ]);
  assert.match(t, /^# dusk bot\n\n> /);
  assert.match(t, /## about dusk bot\n\n- \[dusk bot\]\(https:\/\/dusk\.bot\/\): bots in a chat app/);
  assert.match(t, /## docs\n\n- \[memory \/ docs\]\(https:\/\/dusk\.bot\/docs\/memory\)\n/);
  assert.match(t, /## integrations\n\n- \[integrations\][^\n]*\n- \[gmail\]/);
});

test('scenes are the same every time and differ between pages', () => {
  const a = scene({ path: '/integrations/gmail', kind: 'integration', h1: 'x', art: { logo: 'gmail' } }, kit);
  assert.deepEqual(scene({ path: '/integrations/gmail', kind: 'integration', h1: 'x', art: { logo: 'gmail' } }, kit), a);
  const sigs = new Set(Array.from({ length: 40 }, (_, i) => signature(scene({ path: `/use-cases/t${i}`, kind: 'usecase', h1: 'x' }, kit))));
  assert.ok(sigs.size > 30);
  assert.match(altText(a), /^pixel art: .+ gmail/i);
});
test('a scene refuses kit pieces that do not exist', () => {
  assert.throws(() => scene({ path: '/x', kind: 'guide', h1: 'x', art: { props: ['p-unicorn'] } }, kit), /does not have/);
  assert.throws(() => scene({ path: '/x', kind: 'guide', h1: 'x', art: { logo: 'nope' } }, kit), /no mark/);
});

test('composio pages: reads and changes by dusk bot\'s own rule', () => {
  assert.equal(isRead('GMAIL_FETCH_EMAILS', 'gmail'), true);
  assert.equal(isRead('GMAIL_SEND_EMAIL', 'gmail'), false);
  assert.equal(isRead('GMAIL_SETTINGS_GET_IMAP', 'gmail'), false);
  assert.equal(isRead('GOOGLECALENDAR_EVENTS_LIST', 'googlecalendar'), true, 'known reads whose names put the noun first');
  assert.equal(kindOf('GITHUB_CREATE_AN_ISSUE_COMMENT', 'github'), 'send', 'a created comment is read by someone');
  assert.equal(kindOf('GMAIL_CREATE_EMAIL_DRAFT', 'gmail'), 'write', 'a draft is not a send');
  assert.equal(kindOf('STRIPE_CREATE_REFUND', 'stripe'), 'send', 'moving money is a send');
  assert.equal(kindOf('GITHUB_ADD_LABELS_TO_AN_ISSUE', 'github'), 'write');
  const html = '<div>All Toolkits</div><div>Gmail</div><div>Latest version</div><div>20261105_00</div><div>Gmail is mail.</div><div>Authentication Details</div><div>Composio-managed OAuth available</div><div>OAuth2</div><div>Tools (</div><div>2</div><div>)</div><div>Triggers (</div><div>0</div><div>)</div><span>Fetch emails</span><span>GMAIL_FETCH_EMAILS</span><span>Send Email</span><span>GMAIL_SEND_EMAIL</span>';
  const f = parse(html, 'gmail');
  assert.equal(f.name, 'Gmail'); assert.equal(f.managed_sign_in, true); assert.deepEqual(f.auth, ['OAuth2']);
  assert.deepEqual(f.tools.map((t) => t.kind), ['read', 'send']);
});

test('each lane is gated on its own last released cohort', () => {
  const cohorts = [{ id: '04', released: '2026-11-12' }, { id: '05', lane: 'action', released: '2026-11-12' }, { id: '06' }, { id: '07', lane: 'action' }];
  assert.equal(lastInLane(cohorts, cohorts[2]).id, '04');
  assert.equal(lastInLane(cohorts, cohorts[3]).id, '05');
  assert.equal(lastInLane([{ id: '01' }], { id: '01' }), null);
});

test('a held cohort waits and the next one without a hold goes first', () => {
  const cohorts = [{ id: '06', released: '2026-11-20' }, { id: '07', hold: 'actions not crawled yet' }, { id: '08' }];
  const queued = (id) => ({ '06': 0, '07': 15, '08': 4 })[id];
  assert.equal(nextCohort(cohorts, queued).next.id, '08');
  assert.deepEqual(nextCohort(cohorts, queued).held.map((c) => c.id), ['07']);
  assert.equal(nextCohort(cohorts.slice(0, 2), queued).next, null);
  assert.equal(nextCohort([{ id: '07' }], queued).next.id, '07');
});

test('the call to action links to a clean address and carries the page in data-dusk-source', () => {
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  for (const cta of [{ href: '/', button: 'join the waitlist' }, { href: '/waitlist', button: 'join the waitlist' }, { href: '/download', button: 'download dusk bot' }]) {
    const a = ctaLink(cta, '/guides/grok-tasks', esc);
    assert.equal(/href="([^"]*)"/.exec(a)[1], cta.href);
    assert.ok(!trackingLink(cta.href));
    assert.match(a, /data-dusk-source="seo:\/guides\/grok-tasks"/);
  }
});

test('no built page links to a home page copy with ?source= or ?ref=', () => {
  const root = path.join(site, 'public', 'landing'), bad = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name.endsWith('.html')) for (const [, href] of fs.readFileSync(f, 'utf8').matchAll(/\shref="([^"]+)"/g)) if (trackingLink(href)) bad.push(`${path.relative(root, f)}: ${href}`);
    }
  })(root);
  assert.deepEqual(bad, []);
});

const asMarkdown = (main) => pageMarkdown(`<body><nav>menu</nav><main id="main">${main}</main></body>`, { url: 'https://dusk.bot/x', title: 'a "b"', description: 'c', base: 'https://dusk.bot' });
test('a page as markdown keeps its headings, lists, tables, links and code', () => {
  const md = asMarkdown('<h1>one</h1><p>see <a href="/docs">the docs</a> &amp; <strong>this</strong>.</p><ol><li>first</li><li>second<ul><li>inner</li></ul></li></ol><table><tr><th>a</th><th>b</th></tr><tr><td>1|2</td><td>3</td></tr></table><pre><code>x &lt; y\n  z</code></pre>');
  assert.match(md, /^---\ntitle: "a \\"b\\""\ndescription: "c"\nurl: https:\/\/dusk\.bot\/x\n---\n\n# one\n/);
  assert.ok(md.includes('see [the docs](https://dusk.bot/docs) & **this**.'));
  assert.ok(md.includes('1. first\n2. second\n  - inner'));
  assert.ok(md.includes('| a | b |\n| --- | --- |\n| 1\\|2 | 3 |'));
  assert.ok(md.includes('```\nx < y\n  z\n```'));
});
test('a page as markdown leaves out what is only decoration, and keeps labels apart', () => {
  const md = asMarkdown('<svg><path/></svg><figure><img alt="art"></figure><script>bad()</script><span aria-hidden="true">/</span><aside class="docs-side">side</aside><li></li><p><b>researcher</b>reads the tabs</p><p>$0<small>forever</small></p>');
  assert.ok(md.endsWith('---\n\n**researcher** reads the tabs\n\n$0 forever\n'), md);
});
test('every page search engines may index has its markdown copy, with the page\'s own h1', () => {
  const root = path.join(site, 'public', 'landing');
  const pages = fs.readdirSync(path.join(root, 'sitemaps')).flatMap((f) => [...fs.readFileSync(path.join(root, 'sitemaps', f), 'utf8').matchAll(/<loc>https:\/\/dusk\.bot([^<]*)<\/loc>/g)].map((m) => m[1]));
  assert.ok(pages.length > 200);
  for (const at of pages) {
    const md = fs.readFileSync(path.join(root, at === '/' ? 'index.md' : `${at}.md`), 'utf8');
    assert.match(md, /^# \S/m, `${at}: no heading`);
    assert.ok(md.split(/\s+/).length > 60, `${at}: almost empty`);
    assert.doesNotMatch(md, /<\/?(?:div|span|p|a|svg)\b/, `${at}: html left in`);
  }
});

const pairs = (text) => (text.match(/\*\*/g) || []).length % 2 === 0;
test('the lede never cuts a bold run in half, and loses no words', () => {
  const bold = '**chatgpt allows 3 active scheduled tasks on free or go and 5 on plus, and this first sentence runs on for quite a while so that it fills the lede. business and edu allow 10 each.** those are the limits. more here.';
  assert.deepEqual(answerParts(bold)[0].slice(-19), 'so that it fills the lede.**'.slice(-19));
  assert.match(answerParts(bold)[1], /^\*\*business and edu allow 10 each\.\*\* those/);
  assert.deepEqual(answerParts('one short line.'), ['one short line.', '']);
  assert.deepEqual(answerParts(''), ['', '']);
  const bare = (t) => t.replaceAll('**', '').replace(/\s+/g, ' ').trim();
  for (const r of loadRecords()) {
    const [lede, rest] = answerParts(r.answer);
    assert.ok(pairs(lede) && pairs(rest), `${r.path}: ${lede}`);
    assert.equal(bare(`${lede} ${rest}`), bare(r.answer), r.path);
  }
});
test('raw ** marks are caught in text and let through in code', () => {
  assert.match(strayBold('<p>**chatgpt allows 3</p>'), /\*\*chatgpt/);
  assert.equal(strayBold('<p><strong>fine</strong></p><pre><code>src/**/*.js</code></pre><script>a**b</script>'), null);
});
test('dusk bot is the first column of a comparison', () => {
  assert.deepEqual(duskFirst(['OpenClaw', 'Poke', 'dusk bot']), [2, 0, 1]);
  assert.deepEqual(duskFirst(['Hostinger', 'dusk cloud']), [1, 0]);
  assert.deepEqual(duskFirst(['dusk bot', 'Grok Bot']), [0, 1]);
  assert.deepEqual(duskFirst(['a chatbot', 'an ai agent']), [0, 1]);
});
test('a page shows two extra blocks at most, and a record can choose them', () => {
  const full = { kind: 'guide', tip: { text: 'x' }, quick: { steps: ['x'] }, worked: {}, checklist: {}, decide: {}, saves: {}, mistakes: [{}] };
  assert.deepEqual(pickExtras(full), ['quick', 'worked']);
  assert.deepEqual(pickExtras({ ...full, blocks: ['mistakes', 'tip', 'quick'] }), ['mistakes', 'tip']);
  assert.deepEqual(pickExtras({ kind: 'action', mistakes: [], saves: {} }), []);
  for (const r of loadRecords()) assert.ok(pickExtras(r).length <= MAX_EXTRAS && !pickExtras(r).includes('saves'), r.path);
});
test('sources read is the oldest outside source, and nothing when there is none', () => {
  assert.equal(sourcesRead({ sources: [{ checked: '2026-11-20' }, { checked: '2026-11-12' }, { url: '/docs' }] }), '2026-11-12');
  assert.equal(sourcesRead({ sources: [{ url: '/docs' }] }), null);
});
test('a page takes the screenshot its record names, with its own words, and an unknown name stops the build', () => {
  const s = shotOf({ path: '/x', shot: { id: 'routines', caption: 'mine' } });
  assert.equal(s.caption, 'mine'); assert.ok(s.alt.length > 40);
  assert.equal(shotOf({ path: '/x' }), null);
  assert.throws(() => shotOf({ path: '/x', file: 'x.json', shot: 'nope' }), /no screenshot called nope/);
});
test('stale facts and unsourced claims are caught, other products are left alone', () => {
  const stale = (answer) => staleFacts({ answer }).length;
  for (const bad of ['**automations** shows a calendar and run history', 'find later runs in automations', 'on android, open the paired browser', 'use it until the google play release', 'team plans start at $100 monthly', 'your dedicated hosted computer', 'the machine is yours, not shared', 'pro gives you a dedicated machine', 'own-screen control is mac-only']) assert.ok(stale(bad), bad);
  for (const ok of ['free: 300 credits and 2 automations', 'the tasks page calls its feature automations', 'on android, download the .apk from /download', 'max costs $100 and ultra $200. team is separate', 'plus and pro each run in a sandbox. team has a dedicated machine', 'genspark offers a dedicated cloud computer', 'the mac-only guides are old']) assert.equal(stale(ok), 0, ok);
  assert.equal(unsourcedClaims({ answer: 'fine. most people stop editing the drafts at all.' }).length, 1);
  assert.equal(unsourcedClaims({ answer: 'most people stop at one bot.[^2] fine.' }).length, 0);
});
test('body links leave out the breadcrumb, the read next cards and the call to action', () => {
  const html = '<nav><a href="/side">s</a></nav><article class="doc"><p class="crumb"><a href="/guides">g</a></p><p><a href="/a#x">a</a> <a href="https://d/b">b</a></p><aside class="seo-cta seo-boiler"><a href="/download">d</a></aside><section class="seo-related seo-boiler"><a href="/c">c</a></section></article>';
  assert.deepEqual([...bodyLinks(html)], ['/a']);
});
test('the link plan brings every page to the minimum, nearest subjects first, and is the same every time', () => {
  const topics = ['email', 'calendar', 'invoice'];
  const page = (i) => ({ record: { path: `/p${i}`, tags: [topics[i % 3]], keyword: `${topics[i % 3]} job ${i}` }, links: new Set(i === 1 ? ['/p0'] : []) });
  const pages = Array.from({ length: 15 }, (_, i) => page(i)), plan = linkPlan(pages);
  const from = (to) => pages.filter((p) => p.record !== to && (p.links.has(to.path) || plan.get(p.record).includes(to))).map((p) => p.record);
  for (const { record } of pages) assert.ok(from(record).length >= MIN_BODY_LINKS, record.path);
  for (const [record, to] of plan) { assert.ok(!to.includes(record)); for (const o of to) assert.equal(o.tags[0], record.tags[0], `${record.path} -> ${o.path}`); }
  const names = (p) => [...p].map(([r, l]) => [r.path, l.map((o) => o.path)]);
  assert.deepEqual(names(linkPlan(Array.from({ length: 15 }, (_, i) => page(i)))), names(plan));
});
test('a page as markdown keeps a real screenshot\'s words, and its table in one piece', () => {
  const md = asMarkdown('<figure class="shot seo-shot sky"><picture><source srcset="/a-phone.webp"><img src="/a.webp" alt="the routines panel"></picture><figcaption>a bot\'s routines.</figcaption></figure><figure class="seo-hero"><img alt="art"></figure><table class="stack" role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader"></th><th>dusk bot</th><th>Poke</th></tr></thead><tbody><tr role="row"><th scope="row" role="rowheader">price <span class="seo-refs"><sup><a href="#src-4">4</a></sup></span></th><td role="cell" data-label="dusk bot"><span>free</span></td><td><span>$19</span></td></tr></tbody></table>');
  assert.ok(md.includes('![the routines panel](https://dusk.bot/a.webp)\n\na bot\'s routines.'), md);
  assert.ok(md.includes('|  | dusk bot | Poke |\n| --- | --- | --- |\n| price [4] | free | $19 |'), md);
  assert.ok(!md.includes('art'));
});

test('a copy button copies the message, not the label above it', () => {
  // pages.js copies the first code or p in the box
  const html = fs.readFileSync(path.join(site, 'public', 'landing', 'integrations', 'github', 'create-an-issue', 'index.html'), 'utf8');
  const box = /<div class="code seo-copy labelled">([\s\S]*?)<\/div>/.exec(html)[1];
  assert.match(box, /paste this into a chat with your bot/);
  assert.equal(/<(code|p)\b/.exec(box)[1], 'code');
});

test('a figure keeps its words in the page and in its markdown, and a page shows two at most', async () => {
  const { figures } = await import('../figures.mjs');
  const { pageMarkdown } = await import('../page-markdown.mjs');
  const draw = figures({ esc: (s) => s, inline: (s) => s, kitSizes: {} });
  const plan = JSON.parse(fs.readFileSync(new URL('../art/article-art.json', import.meta.url), 'utf8')).pages;
  for (const [at, { figures: list }] of Object.entries(plan)) {
    const drawn = draw({ path: at, figures: list });
    assert.equal(drawn.length, list.length);
    const md = pageMarkdown(`<main>${drawn.map((f) => f.html).join('')}</main>`, { url: 'https://dusk.bot' + at, title: 't', description: 'd', base: 'https://dusk.bot' });
    for (const f of list) {
      assert.ok(md.includes(f.h), `${at}: the markdown lost "${f.h}"`);
      for (const x of [...(f.items || []).map((i) => i.text), ...(f.rows || []).flatMap((r) => r.steps.map((s) => s.text)), ...(f.lanes || []).flatMap((l) => l.items)]) assert.ok(md.includes(x), `${at}: the markdown lost "${x}"`);
    }
    // the site's content security policy refuses style attributes, and every scene needs its alt text
    for (const f of drawn) { assert.doesNotMatch(f.html, /\sstyle=/); assert.match(f.html, /role="img" aria-label="[^"]{8,}"/); }
  }
  assert.throws(() => draw({ path: '/x', figures: [1, 2, 3] }), /2 at most/);
});

test('composed scenes: neighbours on a hub never share a sky and a drawing, a page keeps its picks, and no price is drawn', async () => {
  const { assign } = await import('../art/picks.mjs');
  const { compose, sides } = await import('../art/compose.mjs');
  const topics = ['telegram', 'discord', 'slack', 'whatsapp', 'memory', 'plugins', 'mcp', 'hooks', 'sandbox', 'docker', 'commands', 'review', 'not-working', 'command-not-found', 'ollama', 'settings'];
  const pages = topics.map((t) => ({ path: `/guides/openclaw-${t}`, type: 'guide', art: { bubble: 'what now?' } }));
  const first = assign(pages);
  for (let i = 1; i < pages.length; i++) { const [a, b] = [first[pages[i - 1].path], first[pages[i].path]]; assert.notEqual(a.look, b.look); assert.notEqual(a.cast, b.cast); assert.ok(a.group !== b.group || a.v !== b.v); }
  const later = assign([{ path: '/guides/openclaw-aaa', type: 'guide' }, ...pages], first);
  for (const p of pages) assert.deepEqual(later[p.path], first[p.path]);
  assert.deepEqual(sides('/vs/claude-vs-claude-code'), ['Claude', 'Claude Code']);
  assert.doesNotMatch(compose({ ...pages[0], art: { bubble: 'only $5' } }, first[pages[0].path], { base: '', font: '' }).html, /\$5/);
});

test('words with a last day leave the page after it, and words that are not there are refused', () => {
  const rec = { path: '/x', sections: [{ md: 'stays. ends soon. stays too.' }], until: [{ day: '2027-01-02', text: ' ends soon.' }] };
  assert.equal(dropPast(rec, '2027-01-02').sections[0].md, 'stays. ends soon. stays too.');
  assert.equal(dropPast(rec, '2027-01-03').sections[0].md, 'stays. stays too.');
  assert.equal(dropPast(rec, '2027-01-03').until, undefined);
  assert.throws(() => dropPast({ ...rec, until: [{ day: '2027-01-02', text: 'not there' }] }, '2026-12-29'), /exactly once/);
});

test('a written page links to the live pages about its own app or model, and only to those that are out', () => {
  const pages = { '/status/github': 'GitHub', '/status/slack': 'Slack', '/status/canvas': 'Canvas', '/models/claude-opus-5': 'Claude Opus 5', '/models/claude-opus-5-5': 'Claude Opus 5.5', '/models/claude-opus-4-8': 'Claude Opus 4.8', '/models/provider/anthropic': 'anthropic' }, to = (r, p = pages) => dataLinks(r, { pages: p }).map((x) => x.path);
  const app = { path: '/integrations/github', type: 'integration', app: { toolkit: 'github' } };
  assert.deepEqual(to(app), ['/status/github']); assert.deepEqual(to(app, {}), [], 'taken back or hidden: no link');
  assert.deepEqual(to({ path: '/routines/weekly-report', type: 'routine', connectors: ['slack', 'github'] }), [], 'it only uses them'); assert.deepEqual(to({ path: '/guides/chatgpt-canvas', type: 'guide' }), []);
  assert.deepEqual(to({ path: '/vs/claude-opus-5-5-vs-opus-4-8', type: 'comparison' }).sort(), ['/models/claude-opus-4-8', '/models/claude-opus-5-5'], 'the longer name wins');
  assert.deepEqual(to({ path: '/ai-plans/claude', type: 'plan-price' }), ['/models/provider/anthropic']); assert.equal(to({ path: '/guides/github-slack-reddit', type: 'guide' }).length, 2);
  const words = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((x) => dataLinks({ path: `/integrations/github/${x}`, type: 'integration', kind: 'action' }, { pages, app: { toolkit: 'github' } })[0].words)); assert.ok(words.size > 1, 'not the same words everywhere');
});
test('the list of live pages comes from the wave sitemaps, and a site in trouble does not empty it', async () => {
  const xml = (l) => l.map((p) => `<loc>https://dusk.bot${p}</loc>`).join(''), site = { '/sitemap.xml': xml(['/sitemaps/core.xml', '/sitemaps/wave-1.xml']), '/sitemaps/wave-1.xml': xml(['/status/acme', '/status/acme/2026-01', '/status/all', '/status/acme-vs-otter', '/status/nobody', '/models/m-1', '/models/provider/deep-seek']), '/models/data.json': JSON.stringify({ fields: ['slug', 'name'], models: [['m-1', 'M 1']] }) };
  const fetchImpl = async (u) => { const b = site[new URL(u).pathname]; return new Response(b ?? '', { status: b === undefined ? 404 : 200 }); }, services = [{ id: 'acme', name: 'Acme' }];
  assert.deepEqual(await look({ fetchImpl, services }), { '/models/m-1': 'M 1', '/models/provider/deep-seek': 'deep seek', '/status/acme': 'Acme' });
  delete site['/sitemaps/wave-1.xml']; await assert.rejects(look({ fetchImpl, services }), /404/);
  const was = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`/status/s${i}`, 'S'])), less = (n) => Object.fromEntries(Object.entries(was).slice(n)); assert.equal(next(was, less(3)).gone.length, 3); const held = next(was, less(30)); assert.deepEqual([held.held, held.changed, held.pages], [true, false, was], 'the old one stays for today'); const taken = next(was, less(30), { accept: true }); assert.equal(taken.changed, true); assert.equal(Object.keys(taken.pages).length, 20, 'still small on another day: it was a decision');
  assert.match(dataLinks({ path: '/integrations/excel', type: 'integration', app: { toolkit: 'excel' } }, { pages: { '/status/microsoft-365': 'Microsoft 365 for home' } })[0].words, /for home/);
});
