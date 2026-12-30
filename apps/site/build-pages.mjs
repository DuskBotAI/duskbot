// builds the dusk.bot pages: wraps each page body in the shared layout, turns the legal pages (Markdown in the Dusk Bot
// repo's docs/legal) into terms/, privacy/, cookies/, refunds/, acceptable-use/, subprocessors/, license/ and security/, the docs (pages/docs/*.md, see build-docs.mjs) into
// docs/, releases/changelog.json into changelog/, and writes the sitemap, robots.txt, the manifest and the redirects. zero deps.
//   node apps/site/build-pages.mjs [path to the dusk bot checkout, default: this repo]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { DuskPixel, CROWD, COLOURS, bodyName, colourName } from './mascot-src/pixel/crowd.js';
import { buildDocs } from './build-docs.mjs';
import { buildSeo, seoFooter } from './seo/build-seo.mjs';
import { writeSitemaps, robotsTxt, llmsTxt } from './seo/sitemaps.mjs';
import { pageMarkdown } from './seo/page-markdown.mjs';
import { buildStatus, statusRedirects } from './status/pages.mjs';
import { buildShell } from './catalog/shell.mjs';
import { LANGS, alternates, buildLanguages, languageLinks, loadPages } from './seo/languages/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, 'public', 'landing');
const repo = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
// every link to the account web app goes through APP_URL, and every absolute address of this site through SITE_URL.
// DUSK_APP_URL is a path on this origin (default /app, where preview.dusk.bot serves the app) or a full address
export const APP_URL = (process.env.DUSK_APP_URL || '/dashboard').replace(/\/+$/, '');
export const SITE_URL = (process.env.SITE_URL || 'https://dusk.bot').replace(/\/+$/, '');
// DUSK_WAITLIST_HOME=1 is dusk.bot before launch: the waitlist page is the home page, on its own (no header, footer or
// links out, as waitlist-only.mjs had it), /waitlist sends people there, and every other page is the full site
export const WAITLIST_HOME = process.env.DUSK_WAITLIST_HOME === '1';
export const soloWaitlist = (html) => html.replace(/<a class="skip"[^>]*>[\s\S]*?<\/a>\s*/, '').replace(/<header class="bar">[\s\S]*?<\/header>\s*/, '')
  .replace(/<footer class="foot">[\s\S]*?<\/footer>\s*/, '').replace(/\s*<a class="wl-link" href="\/">[\s\S]*?<\/a>/, '').replace('<body>', '<body class="solo">');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function inline(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|\/[^)\s]*|#[^)\s]+|mailto:[^)\s]+|\{\{(?:app|site)[^}]*\}\})\)/g, '<a href="$2">$1</a>');
  // one legal draft pointing at another by file name is a page here
  s = s.replace(/\[([^\]]+)\]\((terms|privacy|license|security|refunds|cookies|acceptable-use|subprocessors)\.md\)/g, '<a href="/$2">$1</a>');
  // a link into the app's own repository has nowhere to go on the site, so only its words stay
  s = s.replace(/\[([^\]]+)\]\(\.\.?\/[^)\s]*\)/g, '$1');
  s = s.replace(/(^|[\s(])((?:hello|privacy|security)@dusk\.bot)/g, '$1<a href="mailto:$2">$2</a>');
  // [[⌘ K]] is a key combination, one cap per word
  s = s.replace(/\[\[((?:[^\]]|\](?=\]\]))+)\]\]/g, (_, keys) => `<span class="keys">${keys.trim().split(/\s+/).map((k) => `<kbd>${k}</kbd>`).join('')}</span>`);
  return s;
}

export const slug = (text) => text.toLowerCase().replace(/<[^>]+>|&\w+;|`/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// markdown for the legal drafts and the docs. besides the usual: a fenced block becomes a copyable command,
// a line that starts with < or {{ passes through as html (so a page can drop in a piece of the app or a macro), and
// "> note:" / "> careful:" quotes become callouts
export function markdown(md) {
  const out = [], lines = md.replace(/\r\n/g, '\n').split('\n'), seen = new Map();
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) {
      const level = m[1].length;
      let id = slug(m[2]);
      const n = seen.get(id) || 0; seen.set(id, n + 1); if (n) id += `-${n + 1}`;
      out.push(`<h${level} id="${id}">${inline(m[2])}</h${level}>`); i++; continue;
    }
    if ((m = /^```(\w*)\s*$/.exec(line))) {
      const body = []; i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++]);
      i++;
      const plain = m[1] === 'text';
      out.push(`<div class="code${plain ? ' plain' : ''}"><pre><code>${esc(body.join('\n'))}</code></pre>${plain ? '' : '<button class="copy" type="button" data-copy>copy</button>'}</div>`); continue;
    }
    if (/^(<|\{\{)/.test(line)) {
      const body = []; while (i < lines.length && lines[i].trim()) body.push(lines[i++]);
      out.push(body.join('\n')); continue;
    }
    if (/^---+\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (line.startsWith('>')) {
      const body = []; while (i < lines.length && lines[i].startsWith('>')) body.push(lines[i++].replace(/^>\s?/, ''));
      const text = body.join(' '), kind = /^(note|tip|careful):\s*/i.exec(text);
      out.push(kind ? `<p class="callout ${kind[1].toLowerCase()}">${inline(text.slice(kind[0].length))}</p>` : `<blockquote>${inline(text)}</blockquote>`); continue;
    }
    if (line.startsWith('|')) {
      const rows = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      const cells = (row) => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const [head, , ...body] = rows;
      out.push(`<div class="table"><table><thead><tr>${cells(head).map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line), items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        let item = lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''), blocks = '';
        // an indented line carries on the item; an indented fenced block is a command inside the step
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
          if (/^\s+```/.test(lines[i])) {
            const body = []; i++;
            while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) body.push(lines[i++].replace(/^\s{2,4}/, ''));
            i++;
            blocks += `<div class="code"><pre><code>${esc(body.join('\n'))}</code></pre><button class="copy" type="button" data-copy>copy</button></div>`;
          } else item += ' ' + lines[i++].trim();
        }
        items.push(`<li>${inline(item)}${blocks}</li>`);
      }
      out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`); continue;
    }
    const para = []; while (i < lines.length && lines[i].trim() && !/^(#|>|\||```|\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++].trim());
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

// {{bot name colour extra-classes}} in a page becomes one of the pixel bots (mascot-src/pixel) in its rest frame, so
// without script every bot still shows; mascot.js brings it to life. name is a pixel bot (pip, kit, boxo ...) or one of
// the older shapes (circle hex heart ...), colour an electric colour (blue, violet, tangerine ...) or an older name.
// the bot's 16 or 20 pixel grid fills the middle 80 of a 100 box, feet on 90
const rested = new Map();
export function pixelBot(name) {
  if (!rested.has(name)) {
    const r = DuskPixel.rest(name);
    rested.set(name, `<g class="px" transform="translate(10 10) scale(${80 / r.G})"><path class="px-b" fill="currentColor" d="${r.body}"/><path class="px-e" fill="#fff" d="${r.eyes}"/></g>`);
  }
  return rested.get(name);
}
export function bot(shape, colour, extra = '') {
  const body = bodyName(shape);
  return `<svg class="bot c-${colourName(colour)}${extra ? ' ' + extra : ''}" viewBox="0 0 100 100" shape-rendering="crispEdges" aria-hidden="true" data-px="${body}">${pixelBot(body)}</svg>`;
}
const CHIP_NAMES = { calendar: 'google calendar', drive: 'google drive', docs: 'google docs', sheets: 'google sheets' };
const logo = (name, eager) => `<img class="logo" src="/art/logos/${name}.${fs.existsSync(path.join(site, 'art', 'logos', `${name}.svg`)) ? 'svg' : 'png'}" alt="" width="20" height="20"${eager ? '' : ' loading="lazy"'} decoding="async">`;
// {{logo name}} is one mark, lazy unless written {{logo name eager}} (the sliding tape, where lazy marks arrive blank);
// {{chips a b c}} is a run of connector chips, each a logo and a name
const withChips = (html) => html.replace(/\{\{logo (\w+)( eager)?\}\}/g, (_, name, eager) => logo(name, eager)).replace(/\{\{chips ([\w ]+)\}\}/g, (_, names) => names.split(' ').map((n) => `<span class="chip">${logo(n)}${CHIP_NAMES[n] ?? n}</span>`).join(''));
// {{include name}} drops in pages/partials/name.html, so a big piece of a page can live in its own file
const withParts = (html) => html.replace(/\{\{include ([\w-]+)\}\}/g, (_, name) => {
  const file = path.join(here, 'pages', 'partials', `${name}.html`);
  if (!fs.existsSync(file)) return '';
  // the live demo's script is deferred, so it never holds up the rest of the home page; it sits before the page's other
  // deferred scripts, so it is still the first to run once the page is read (never async: safari holds async scripts
  // until deferred ones finish)
  // {{stamp file}} in a partial is that file's stamped address
  const part = fs.readFileSync(file, 'utf8').replace(/\{\{stamp ([\w./-]+)\}\}/g, (_, f) => stamped(f));
  return part + (name === 'home-window' && has('home-window.js') ? `<script src="${stamped('home-window.js')}" defer></script>` : '');
});
const has = (file) => fs.existsSync(path.join(site, file));
// the first-party analytics tracker (apps/dashboard/tracker/dusk.js in the Dusk Bot repo), served as /a.js; its beacons go to
// DUSK_TRACK_API (default /v1/t, the account service on this origin). Visits of signed-in admins are never counted.
export const TRACK_API = process.env.DUSK_TRACK_API || '/v1/t';
const tracker = path.join(repo, 'apps', 'dashboard', 'tracker', 'dusk.js');
if (fs.existsSync(tracker)) fs.copyFileSync(tracker, path.join(site, 'a.js'));
else console.warn('no tracker in the Dusk Bot checkout; pages are built without analytics');
const trackerTag = () => has('a.js') ? `<script src="${stamped('a.js')}" data-api="${TRACK_API}" defer></script>\n` : '';
// {{i name}} is a Gravity UI icon (MIT, icons/gravity, LICENSE beside them) or one of ours drawn in its style
// (icons/drawn); {{i name cls}} adds a class. Site names stay as they were, each pointing at its drawing.
const ICON_FILES = {
  check: 'gravity/check', minus: 'gravity/minus', plus: 'gravity/plus', 'arrow-right': 'gravity/arrow-right', 'arrow-left': 'gravity/arrow-left',
  'chevron-down': 'gravity/chevron-down', 'chevron-right': 'gravity/chevron-right', pencil: 'gravity/pencil', 'hard-drive': 'gravity/hard-drive',
  folder: 'gravity/folder', cloud: 'gravity/cloud', 'book-open': 'gravity/book-open', 'circle-question-mark': 'gravity/circle-question',
  clock: 'gravity/clock', copy: 'gravity/copy', 'corner-down-left': 'drawn/corner-down-left', 'credit-card': 'gravity/credit-card',
  download: 'gravity/arrow-down-to-line', 'external-link': 'gravity/arrow-up-right-from-square', 'file-text': 'gravity/file-text',
  globe: 'gravity/globe', hand: 'gravity/hand', house: 'gravity/house', info: 'gravity/circle-info', 'key-round': 'gravity/key',
  keyboard: 'gravity/keyboard', 'life-buoy': 'gravity/life-ring', lock: 'gravity/lock', mail: 'gravity/envelope', map: 'drawn/map',
  menu: 'gravity/bars', 'message-circle': 'gravity/comment', monitor: 'gravity/display', 'mouse-pointer-2': 'drawn/mouse-pointer',
  palette: 'gravity/palette', plug: 'gravity/plug-connection', rocket: 'gravity/rocket', search: 'gravity/magnifier', server: 'gravity/server',
  shield: 'gravity/shield', smartphone: 'gravity/smartphone', 'triangle-alert': 'gravity/triangle-exclamation', users: 'gravity/persons',
  wrench: 'gravity/wrench', x: 'gravity/xmark',
};
// a few gravity files clip to their own 16 box through id="a"; the clip changes nothing and the id repeats on a page
const ICONS = Object.fromEntries(Object.entries(ICON_FILES).map(([name, file]) => [name, fs.readFileSync(path.join(here, 'icons', `${file}.svg`), 'utf8')
  .replace(/^[^]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/<defs>[^]*?<\/defs>/g, '').replace(/<g clip-path="url\(#a\)">([^]*?)<\/g>/g, '$1')]));
const icon = (name, cls = '') => { if (!ICONS[name]) throw new Error(`no icon named ${name}`); return `<svg class="i${cls ? ' ' + cls : ''}" viewBox="-0.5 -0.5 17 17" fill="none" aria-hidden="true">${ICONS[name]}</svg>`; };
// {{sea}} is the bots in the last picture, drawn in the picture's own 1600 by 1067 space so they sit on its water at any
// width, each half under the waterline
function sea() {
  // far ones are small and sit higher on the water, near ones are bigger and lower; none on the sand or on a boat
  // the whole pixel crowd is out swimming, kit nearest the middle
  const swim = [
    ['pip', 'pink', 300, 770, 26], ['drip', 'emerald', 560, 752, 24], ['boxo', 'violet', 820, 782, 28], ['loaf', 'sun', 1290, 762, 26],
    ['puff', 'blue', 1400, 800, 30], ['hearty', 'tangerine', 680, 822, 30], ['starry', 'sun', 210, 830, 32],
    ['bruin', 'blue', 236, 884, 44], ['cheep', 'sun', 480, 900, 46], ['hoot', 'tangerine', 748, 880, 40], ['kit', 'violet', 900, 916, 46],
    ['hearty', 'pink', 1230, 902, 42], ['ribbit', 'lime', 1372, 884, 38], ['sprout', 'emerald', 1060, 930, 40],
    ['mochi', 'pink', 360, 800, 28], ['egg', 'mint', 620, 870, 32],
    ['tofu', 'pink', 100, 930, 40], ['goo', 'cyan', 800, 940, 44], ['wisp', 'coral', 1300, 940, 40], ['hop', 'sky', 1500, 925, 38]];
  const bots = swim.map(([shape, colour, x, y, size]) => `<g class="sb c-${colourName(colour)}" transform="translate(${x} ${y}) scale(${size / 100})" clip-path="url(#sea-line)" data-px="${bodyName(shape)}" data-size="${size}"><g class="dip"><g transform="translate(0 -6)">${pixelBot(bodyName(shape))}</g></g><rect class="foam" x="-14" y="64" width="128" height="8"/></g>`);
  return `<svg class="sea-bots" viewBox="0 0 1600 1067" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><defs><clipPath id="sea-line"><rect x="-30" y="-120" width="160" height="192"/></clipPath></defs>${bots.join('')}</svg>`;
}
// {{os name}} is a platform mark from public/landing/art/os, inlined. apple is simple-icons (cc0) and takes the text colour,
// as its official mark is single colour; windows, linux and android are gilbarbara/logos (cc0) and keep their own fills.
// ids get a per-use suffix so two copies of tux on one page do not share gradients
const monoOs = new Set(['apple']);
let osUses = 0;
// {{os name mono}} is the single colour version (art/os/<name>-mono.svg, apple is already one), in the text colour
const os = (name, mono) => {
  const n = ++osUses;
  const file = mono && !monoOs.has(name) ? `${name}-mono` : name;
  const svg = fs.readFileSync(path.join(site, 'art', 'os', `${file}.svg`), 'utf8').replace(/<title>.*?<\/title>/, '')
    .replace(/ role="img"| xmlns(:xlink)?="[^"]*"/g, '').replace(/(id="|url\(#|href="#)([\w-]+)/g, `$1$2-o${n}`).trim();
  return svg.replace(/<svg ?/, `<svg class="os" aria-hidden="true" focusable="false"${monoOs.has(name) || mono ? ' fill="currentColor"' : ''} `);
};
const withOs = (html) => html.replace(/\{\{os (\w+)( mono)?\}\}/g, (_, name, mono) => os(name, !!mono));
const withBots = (html) => (withOs(withChips(withParts(html))).replace(/\{\{bot (\w+) (\w+)((?: [\w-]+)*)\}\}/g, (_, shape, colour, extra) => bot(shape, colour, extra.trim()))
  .replace(/\{\{i ([\w-]+)(?: ([\w-]+))?\}\}/g, (_, name, cls) => icon(name, cls)).replace(/\{\{sea\}\}/g, sea));

// stamps a file's content hash on its url, so an edit is seen at once despite the cache header
// a file that is not there yet is left unstamped (and named in the log) rather than failing the whole build
const stamped = (file) => {
  const full = path.join(site, file);
  if (!fs.existsSync(full)) { console.warn(`missing ${file}`); return `/${file}`; }
  return `/${file}?v=${createHash('sha256').update(fs.readFileSync(full)).digest('hex').slice(0, 8)}`;
};

// {{app}} and {{app /billing}} are addresses in the account web app; {{site /docs}} is an absolute address of this site
const withLinks = (html) => html.replace(/\{\{app( \/[\w/?=&-]*)?\}\}/g, (_, rest) => APP_URL + (rest ? rest.trim() : '/')).replace(/\{\{site( \/[\w/.-]*)?\}\}/g, (_, rest) => SITE_URL + (rest ? rest.trim() : ''));

// what can be downloaded today. releases.json names the files; a release is out once publish-downloads.sh has put
// releases/latest.json on the site (or releases.json says "released": true). DUSK_RELEASED=1 or 0 forces either state,
// to look at the page both ways. {{#released}}…{{/released}} and {{^released}}…{{/released}} keep one of two pieces,
// {{dl key}} is a file's address (a full https address in files is used as is, for a build that is a release ahead), {{size key}} is its size from releases.json's sizes, {{version}} and {{released-on}} describe the release, {{android-version}} is " · x.y.z" of the apk when latest.json names it
const rel = JSON.parse(fs.readFileSync(path.join(here, 'releases.json'), 'utf8'));
const latestFile = path.join(site, 'releases', 'latest.json');
let latest = {};
try { latest = JSON.parse(fs.readFileSync(latestFile, 'utf8')); } catch {}
const forced = process.env.DUSK_RELEASED;
export const release = {
  ...rel,
  released: forced === '1' ? true : forced === '0' ? false : rel.released === true || typeof latest.version === 'string',
  version: latest.version || rel.version || '',
  date: rel.date || '',
};
// the android app has its own version, which latest.json names once a release carries the apk
release.trialDays = (() => { const d = Number(process.env.DUSK_TRIAL_DAYS || rel.trialDays); return Number.isInteger(d) && d >= 1 && d <= 30 ? d : 0; })();
release.androidVersion = /^\d+(\.\d+){1,3}$/.test(latest.android?.version || '') ? latest.android.version : '';
release.sums = release.version && fs.existsSync(path.join(site, 'releases', release.version, 'SHA256SUMS')) ? `/releases/${release.version}/SHA256SUMS` : `${rel.base}${rel.checksums}`;
const withRelease = (html) => {
  // pieces can sit inside each other, so this runs until nothing is left to decide
  for (let before; before !== html;) { before = html; html = html.replace(/\{\{([#^])([\w]+)\}\}((?:(?!\{\{[#^])[\s\S])*?)\{\{\/\2\}\}/g, (_, mark, key, inner) => (Boolean(release[key]) === (mark === '#') ? inner : '')); }
  return html.replace(/\{\{dl ([\w-]+)\}\}/g, (_, key) => { if (!rel.files[key]) throw new Error(`releases.json has no file ${key}`); return rel.files[key].startsWith('https://') ? rel.files[key] : rel.base + rel.files[key]; })
    .replace(/\{\{file ([\w-]+)\}\}/g, (_, key) => rel.files[key].split('/').pop()).replace(/\{\{(ios|android)-link\}\}/g, (_, key) => rel[key])
    .replace(/\{\{size ([\w-]+)\}\}/g, (_, key) => (rel.sizes?.[key] ? `${Math.round(rel.sizes[key] / 1e6)} mb` : '')).replace(/\{\{android-version\}\}/g, release.androidVersion ? ` · ${release.androidVersion}` : '').replace(/\{\{trial-days\}\}/g, String(release.trialDays)).replace(/\{\{version\}\}/g, release.version).replace(/\{\{released-on\}\}/g, release.date).replace(/\{\{sums\}\}/g, release.sums);
};
// {{crew}} on the brand page is the twenty pixel bots, kit first, each in its own colour with its name and a link to its svg
const CREW = [...CROWD.filter(([name]) => name === 'kit'), ...CROWD.filter(([name]) => name !== 'kit')].map(([name, colour]) => [name, colour]);
function crewList() { return `<ul class="crew">${CREW.map(([name, colour]) => `<li>{{bot ${name} ${colour}}}<span>${name}</span><a class="get" href="/brand/bots/${name}.svg" download>{{i download}}svg<span class="vh"> of ${name}</span></a></li>`).join('')}</ul>`; }
// partials first, so a partial may use {{app}} and the other link macros too
export const macros = (html) => withBots(withLinks(withRelease(withParts(html).replace(/\{\{crew\}\}/g, () => crewList()))));

// the nav, and every page in the footer
const NAV = [['/download', 'download'], ['/docs', 'docs'], ['/pricing', 'pricing']];
const MENU = [...NAV, ['/changelog', "what's new"], ['/about', 'about'], ['/contact', 'contact']];
const FOOT = [
  ['product', [['/download', 'download'], ['/pricing', 'pricing'], ['/changelog', "what's new"], [`${APP_URL}/`, 'sign in']]],
  ['learn', [['/docs', 'docs'], ['/docs/getting-started', 'get started'], ['/docs/your-own-server', 'your own server'], ['/docs/faq', 'questions'], ['/status', 'ai status'], ['/status/all', 'every status']]],
  ['dusk bot', [['/about', 'about'], ['/facts', 'facts'], ['/contact', 'contact'], ['/brand', 'brand'], ['/security', 'security']]],
  ['legal', [['/terms', 'terms'], ['/privacy', 'privacy'], ['/cookies', 'cookies'], ['/refunds', 'refunds'], ['/acceptable-use', 'acceptable use'], ['/subprocessors', 'subprocessors'], ['/license', 'license']]],
];
// the seo hubs (seo/), once any of their pages is live
{ const hubs = seoFooter(); if (hubs.length) FOOT.splice(2, 0, ['guides', hubs]); }
// the share cards (art-src/og6 draws them, seo/art/og6.json names each one's pages and alt text): every page names its card
// with og. og.jpg, a copy of the home card, is the picture for anything that names none
const OG6 = JSON.parse(fs.readFileSync(path.join(here, 'seo', 'art', 'og6.json'), 'utf8'));
const ogCard = (name) => {
  const c = OG6.find((x) => x.core?.includes(name));
  if (!c) throw new Error(`no share card for ${name}: add one in art-src/og6/cards.mjs`);
  if (!has(`art/og6/${c.id}.jpg`)) throw new Error(`the share card art/og6/${c.id}.jpg is not drawn: python3 art-src/og6/render.py`);
  return { wide: `/art/og6/${c.id}.jpg`, alt: c.alt };
};
// the pages in other languages (seo/languages), and which address says the same in which language, for hreflang
const FOREIGN = WAITLIST_HOME ? [] : loadPages(), HREFLANG = alternates(FOREIGN);
const ld = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

// page: its name (home, download, docs ...); at: its address on the site; section: the nav item it sits under;
// kind: extra classes on <main>; scripts, styles: more files after the shared ones; jsonld: structured data for search engines
// email_off: cloudflare's scrape shield email obfuscation leaves addresses between these comments as written, so crawlers
// and pages without js see hello@dusk.bot instead of [email protected]
export function layout({ title, description, body, page, at, section = page, og = section, ogImage: ogFile, ogType = 'website', ogAlt, kind = '', scripts = [], styles = [], jsonld = [], noindex = false, lang = null }) {
  const L = lang ? LANGS[lang] : null, say = (label) => L?.site[label] ?? label;
  const home = page === 'home';
  const card = ogFile ? { wide: ogFile, alt: ogAlt } : ogCard(og);
  const address = at ?? (home ? '/' : `/${page}`);
  const here_ = (href) => (href === address ? ' aria-current="page"' : href === `/${section}` ? ' class="is-here"' : '');
  const links = (list) => list.map(([href, label]) => `<a href="${href}"${here_(href)}>${say(label)}</a>`).join('');
  const foot = ([head, list]) => `<div><h2>${say(head)}</h2>${list.map(([href, label]) => `<a href="${href}"${href === address ? ' aria-current="page"' : ''}>${say(label)}</a>`).join('')}</div>`;
  const brand = '<a class="brand" href="/"><img src="/art/logo-96.webp" alt="" width="28" height="28">dusk bot</a>';
  const css = home ? ['site.css', 'motion-kit-v2.css', 'home.css', ...(has('home-window.css') ? ['home-window.css'] : [])] : ['site.css', 'pages.css', ...styles.filter(has)];
  const tail = home
    ? `<script src="${stamped('motion.min.js')}" defer></script>\n<script src="${stamped('motion-kit-v2.js')}" defer></script>\n<script src="${stamped('home.js')}" defer></script>${has('mascot.js') ? `\n<script src="${stamped('mascot.js')}" defer></script>` : ''}\n<script src="${stamped('site.js')}" defer></script>`
    : ['mascot.js', 'site.js', 'pages.js', ...scripts].filter(has).map((file) => `<script src="${stamped(file)}" defer></script>`).join('\n');
  return `<!doctype html>
<html lang="${L ? L.tag : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#ffffff">${noindex ? '\n<meta name="robots" content="noindex">' : `\n<meta name="robots" content="max-image-preview:large">\n<link rel="canonical" href="${SITE_URL}${address === '/' ? '/' : address}">\n<link rel="alternate" type="text/markdown" href="${address === '/' ? '/index' : address}.md">${(HREFLANG.get(address) || []).map(([tag, to]) => `\n<link rel="alternate" hreflang="${tag}" href="${SITE_URL}${to}">`).join('')}`}
<meta property="og:site_name" content="dusk bot">
<meta property="og:type" content="${ogType}">
<meta property="og:url" content="${SITE_URL}${address}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE_URL}${card.wide}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">${card.alt ? `\n<meta property="og:image:alt" content="${esc(card.alt)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE_URL}${card.wide}">${card.alt ? `\n<meta name="twitter:image:alt" content="${esc(card.alt)}">` : ''}
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="${stamped('art/icon-192.png')}" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="${stamped('art/apple-touch-icon.png')}">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/fonts/general-sans.woff2" as="font" type="font/woff2" crossorigin>
${css.map((file) => `<link rel="stylesheet" href="${stamped(file)}">`).join('\n')}${jsonld.map((data) => `\n${ld(data)}`).join('')}
</head>
<body${home ? ' class="is-home"' : ''}>
<!--email_off-->
<a class="skip" href="#main">${L ? L.skip : 'skip to the page'}</a>
<header class="bar">${brand}<nav aria-label="${L ? L.main : 'main'}">${links(NAV)}<a class="cta" href="${APP_URL}/">${say('sign in')}</a></nav><details class="menu"><summary><span class="vh">${L ? L.menu : 'menu'}</span><span class="burger" aria-hidden="true"><i></i><i></i><i></i></span></summary><nav aria-label="${L ? L.every : 'every page'}">${links(MENU)}<a class="cta" href="${APP_URL}/">${say('sign in')}</a></nav></details></header>
<main id="main" class="${home ? 'home' : `inner${kind ? ' ' + kind : ''}`}">
${macros(body).replace(/(src=")\/(art\/[\w./-]+)"/g, (_, lead, file) => `${lead}${stamped(file)}"`)}
</main>
<footer class="foot">
<div class="foot-in">
<div class="foot-brand">${brand}<p>${L ? L.tagline : 'a team of ai bots that runs where you want it to.'}</p><a class="foot-mail" href="mailto:hello@dusk.bot">hello@dusk.bot</a></div>
${FOOT.map(foot).join('\n')}
</div>
<p class="foot-fine">${L ? `<span>${L.fine}</span>` : '<span data-dusk>made at dusk. the bots did most of it.</span>'}${home ? ' the bots, chats and numbers shown on this page are samples.' : ''}</p>
</footer>
${trackerTag()}${tail}
<!--/email_off-->
</body>
</html>
`;
}

// every page that is written, for the sitemap and the log
const built = [];
function write(address, html, { index = true, group = 'core', lastmodKey } = {}) {
  const file = address === '/' ? path.join(site, 'index.html') : address.endsWith('.html') ? path.join(site, address) : path.join(site, address, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // an unchanged page is left alone, so a build of thousands of pages only touches what changed
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== html) fs.writeFileSync(file, html);
  built.push({ address, index, group, lastmodKey: lastmodKey || html });
}
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
// the questions on a page, as schema.org wants them: from <details><summary>q</summary>…a…</details>
const faqLd = (html) => {
  const qs = [...html.matchAll(/<details[^>]*><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => ({ '@type': 'Question', name: text(m[1]), acceptedAnswer: { '@type': 'Answer', text: text(m[2]) } }));
  return qs.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs }] : [];
};
// who makes the site, on the home and about pages, and the app itself on the home page. "dusk" alone is several other
// brands, so both carry the exact name, its other spellings and the profiles that are dusk bot's own (sameAs: the code,
// the x account, the product hunt listing); seo pages point at the same @id
export const SAME_AS = ['https://github.com/DuskBotAI/duskbot', 'https://x.com/duskbot_hq', 'https://www.producthunt.com/products/dusk-bot'];
export const ORG_ID = `${SITE_URL}/#organization`;
const orgLd = { '@context': 'https://schema.org', '@type': 'Organization', '@id': ORG_ID, name: 'dusk bot', alternateName: ['duskbot', 'dusk.bot'], url: `${SITE_URL}/`, logo: `${SITE_URL}/art/icon-512.png`, email: 'hello@dusk.bot', sameAs: SAME_AS };
const appLd = {
  '@context': 'https://schema.org', '@type': 'SoftwareApplication', '@id': `${SITE_URL}/#app`, name: 'dusk bot', alternateName: ['duskbot', 'dusk.bot'], url: `${SITE_URL}/`, image: `${SITE_URL}/art/og.jpg`,
  publisher: { '@id': ORG_ID }, sameAs: [...SAME_AS, ...(release.ios ? [release.ios] : [])], downloadUrl: `${SITE_URL}/download`,
  applicationCategory: 'ProductivityApplication', operatingSystem: 'macOS, Windows, Linux',
  description: 'A desktop app where you run a team of AI bots and message them like teammates. It runs on your computer, your own server or a dusk cloud computer, on the AI accounts you already have.',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
};
// the app with every plan, for the two pages that show them all: /facts and /pricing
const planLd = (name, price, unit, description) => ({ '@type': 'Offer', name, price: String(price), priceCurrency: 'USD', url: `${SITE_URL}/pricing`, description, ...(unit ? { priceSpecification: { '@type': 'UnitPriceSpecification', price: String(price), priceCurrency: 'USD', referenceQuantity: { '@type': 'QuantitativeValue', value: 1, unitCode: 'MON' } } } : {}) });
const appPlansLd = { ...appLd, offers: [planLd('free', 0, false, 'every feature, on your own computer, for personal use'), planLd('plus', 20, true, 'dusk cloud: 2 vcpu, 4 gb ram, 20 gb disk'), planLd('pro', 50, true, 'dusk cloud: 4 vcpu, 8 gb ram, 60 gb disk, and a work license for one person'), planLd('team license', 30, true, 'work use, with 2 seats')] };

// {{strip name | shape colour, shape colour ...}} is a band of one of the pixel pictures (art/strip-name.webp), torn at both
// edges, with a few bots standing in it. where each stands is in pages.css (.ph-name .b1 ...), in the picture's own space
export const strip = (name, crew = '', more = '') => `<div class="strip ph-${name}${more ? ' ' + more : ''}"><div class="ph-art"><img src="/art/strip-${name}.webp" alt="" width="1536" height="640" fetchpriority="high">${crew.split(',').map((b) => b.trim()).filter(Boolean).map((b, i) => `<span class="pb b${i + 1}">{{bot ${b}}}</span>`).join('')}</div><i class="cl c1"></i><i class="cl c2"></i></div>`;
const withStrips = (html) => html.replace(/\{\{strip ([\w-]+)(?: \| ([^}]+))?\}\}/g, (_, name, crew) => strip(name, crew));

const pages = JSON.parse(fs.readFileSync(path.join(here, 'pages.json'), 'utf8'));
for (const page of pages) {
  if (WAITLIST_HOME && page.name === 'home') continue;
  const body = withStrips(fs.readFileSync(path.join(here, 'pages', `${page.name}.html`), 'utf8'));
  if (WAITLIST_HOME && page.name === 'waitlist') {
    // the waitlist page is frozen as it went out, its structured data included
    write('/', soloWaitlist(layout({ ...page, page: page.name, at: '/', kind: page.kind || 'p-waitlist', body, jsonld: [{ ...orgLd, name: 'dusk bot' }] })));
    continue;
  }
  const at = page.name === 'home' ? '/' : page.name === '404' ? '/404.html' : `/${page.name}`;
  const jsonld = page.name === 'home' ? [appLd, orgLd, ...faqLd(macros(body))] : page.name === 'about' ? [orgLd, ...faqLd(macros(body))] : page.name === 'pricing' ? [appPlansLd, ...faqLd(macros(body))] : faqLd(macros(body));
  // once downloads are open the waitlist is gone and its address goes to /download
  if (release.released && page.name === 'waitlist') { fs.rmSync(path.join(site, 'waitlist'), { recursive: true, force: true }); continue; }
  // the waitlist never carries the site's bar or footer, wherever it is served
  // the phone app's link pages (/m/...) are for one person's phone, never for search
  const noindex = page.noindex === true || page.name === '404';
  const html = layout({ ...page, page: page.name, at, kind: page.kind || `p-${page.name.replace(/\//g, '-')}`, body, jsonld, noindex });
  write(at, page.name === 'waitlist' ? soloWaitlist(html) : html, { index: !noindex });
}

// the changelog is releases/changelog.json (written at release time, newest first): per release its version, date, an
// optional title, and its items grouped by where they apply (a release with no items, a silent one, is not listed). a missing or empty file shows the empty state
{
  let log = {};
  try { log = JSON.parse(fs.readFileSync(path.join(site, 'releases', 'changelog.json'), 'utf8')); } catch {}
  const AREAS = [['all', 'everywhere'], ['desktop', 'desktop app'], ['phone', 'phone app'], ['server', 'your own server'], ['cli', 'command line']];
  const GH = 'https://github.com/DuskBotAI/duskbot';
  const num = (n) => Number.isInteger(n) && n > 0;
  const day = (date) => { const d = new Date(`${date}T12:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).toLowerCase() : ''; };
  const releases = (Array.isArray(log.releases) ? log.releases : []).filter((r) => typeof r?.version === 'string' && /^[\w.-]+$/.test(r.version) && Array.isArray(r.items) && r.items.some((it) => typeof it?.text === 'string' && it.text.trim()));
  const entries = releases.map((r, i) => {
    const items = (Array.isArray(r.items) ? r.items : []).filter((it) => typeof it?.text === 'string' && it.text.trim());
    const groups = AREAS.map(([area, label]) => [label, items.filter((it) => (AREAS.some(([a]) => a === it.area) ? it.area : 'all') === area)]).filter(([, list]) => list.length);
    const refs = (it) => [num(it.issue) && `<a href="${GH}/issues/${it.issue}">#${it.issue}</a>`, num(it.pr) && `<a href="${GH}/pull/${it.pr}">#${it.pr}</a>`].filter(Boolean).join(' ');
    const lists = groups.map(([label, list]) => `<h4>${label}</h4><ul>${list.map((it) => `<li>${esc(it.text.trim())}${refs(it) ? ` ${refs(it)}` : ''}</li>`).join('')}</ul>`).join('');
    const date = typeof r.date === 'string' ? day(r.date) : '';
    // only the newest is what the download page hands out
    const get = `<p class="rel-get">get it: ${i === 0 ? '<a href="/download">download page</a> · ' : ''}<a href="${GH}/releases/tag/v${esc(r.version)}">github release</a></p>`;
    return `<article class="rel" id="v${slug(r.version)}"><header><h2>${esc(r.version)}</h2>${date ? `<time datetime="${esc(r.date)}">${date}</time>` : ''}</header><div class="prose">${typeof r.title === 'string' && r.title.trim() ? `<p class="rel-title">${esc(r.title.trim())}</p>` : ''}${lists}${get}</div></article>`;
  });
  const shell = withStrips(fs.readFileSync(path.join(here, 'pages', 'partials', 'changelog-shell.html'), 'utf8'));
  const body = shell.replace('{{entries}}', entries.join('\n')).replace(/\{\{([#^])entries\}\}([\s\S]*?)\{\{\/entries\}\}/g, (_, mark, inner) => ((entries.length > 0) === (mark === '#') ? inner : ''));
  // with no release yet the page is only its empty state, which search engines file as a soft 404
  const listed = entries.length > 0;
  write('/changelog', layout({ title: "what's new / dusk bot", description: 'Every dusk bot release, newest first: what changed and what got fixed.', page: 'changelog', kind: 'p-changelog', body, noindex: !listed }), { index: listed });
}

// the legal pages, each with a list of its sections beside it
const legal = [['terms', 'Terms of Service', 'terms'], ['privacy', 'Privacy Policy', 'privacy'], ['cookies', 'Cookie Policy', 'cookies'], ['refunds', 'Refund and Cancellation Policy', 'refunds'],
  ['acceptable-use', 'Acceptable Use Policy', 'acceptable use'], ['subprocessors', 'Subprocessors', 'subprocessors'], ['license', 'License', 'license'], ['security', 'Security', 'security']];
// what each one covers, for search results and share cards
const LEGAL_ABOUT = {
  terms: 'The terms for using dusk bot: the app, accounts, paid plans, dusk cloud desktops, and what each side promises.',
  privacy: 'What dusk bot collects in the app, the phone app, the account service, dusk cloud and this site, why, and how to get it deleted.',
  cookies: 'The few cookies and the local storage dusk.bot and the account pages use, what each is for, and your choices.',
  refunds: 'How cancelling a dusk bot plan works, when you can get a refund, and how to ask for one.',
  'acceptable-use': 'What you may not use dusk bot, its bots or dusk cloud desktops for, and what happens when someone does.',
  subprocessors: 'The outside services that process data for dusk bot, what each one does, and where.',
  license: 'The dusk bot license: free for personal use, what needs a work license, and the notices that come with the code.',
  security: 'Found a security issue in dusk bot? Email security@dusk.bot. What is in scope, what to include, when we reply (3 business days) and whether there is a bug bounty.',
};
// a search title where people look for the page by its task rather than its name
const LEGAL_TITLE = { security: 'report a security vulnerability in dusk bot / security policy' };
const licenseSummary = `<section class="lic-sum" aria-label="the license in short">
<p class="lic-lead">dusk bot's code is free for personal, non-commercial use. commercial use is not allowed without a separate written license from us.</p>
<dl>
<div><dt>you can</dt><dd>read the code, run dusk bot, change it and share it, for personal and other noncommercial use. anyone you share it with must also get the license and its required notice.</dd></div>
<div><dt>you can't</dt><dd>use it, or a changed copy, for commercial purposes without our license: at or for a business, inside a product, or as a commercial service. this applies to every version, including older copies.</dd></div>
<div><dt>commercial license</dt><dd><a href="mailto:hello@dusk.bot">hello@dusk.bot</a></dd></div>
</dl>
<p>the license is the <a href="https://polyformproject.org/licenses/noncommercial/1.0.0">polyform noncommercial license 1.0.0</a>; its full text is at the end of this page. dusk bot is a fork of <a href="https://github.com/milind-soni/OpenMausBot">openmausbot</a>; the parts originally from it stay under their original apache 2.0 license, listed in <a href="https://github.com/DuskBotAI/duskbot/tree/main/third_party/openmausbot">third_party/openmausbot</a>.</p>
</section>
`;
// the LICENSE file under its own heading, its headings a level down so they sit under it
const licenseText = (md) => `\n<h2 id="full-license-text">full license text</h2>\n<div class="lic-full">${markdown(md.replace(/^<(https?:[^>]+)>$/gm, '[$1]($1)').replace(/^(#{1,2}) /gm, (_, h) => `${'#'.repeat(h.length + 2)} `))}</div>`;
for (const [name, title] of legal) {
  // the site never shows a person's name as copyright holder
  const own = (md) => md.replace(/Copyright (\d{4}) [^.\n]+\./g, 'Copyright $1 dusk bot.');
  let html = markdown(own(fs.readFileSync(path.join(repo, 'docs', 'legal', `${name}.md`), 'utf8')));
  // the license page opens with what it means in plain words and ends with the repository's LICENSE in full
  if (name === 'license') html = licenseSummary + html + licenseText(own(fs.readFileSync(path.join(repo, 'LICENSE'), 'utf8')));
  const toc = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((m) => `<li><a href="#${m[1]}">${m[2]}</a></li>`).join('');
  const others = legal.map(([n, , s]) => `<a href="/${n}"${n === name ? ' aria-current="page"' : ''}>${s}</a>`).join('');
  write(`/${name}`, layout({ title: LEGAL_TITLE[name] || `${title.toLowerCase()} / dusk bot`, description: LEGAL_ABOUT[name], page: name, section: 'legal', og: 'legal', kind: 'p-legal',
    body: `<header class="phead wrap"><h1>${title.toLowerCase()}</h1></header>
${strip('layers', 'circle blue, hex orange', 'short')}
<div class="legal-wrap wrap">
<aside class="legal-side"><nav class="legal-tabs" aria-label="legal pages">${others}</nav><nav class="toc" aria-label="on this page"><h2>on this page</h2><ol>${toc}</ol></nav></aside>
<article class="legal prose">\n${html}\n</article>
</div>` }));
}

// /facts: what dusk bot is, costs, runs on and is not, in plain lines anyone can quote (pages/facts.md). FACTS_CHECKED is
// the day every line was last read against seo/facts/dusk.md, the pricing page and the changelog; move it only then
const FACTS_CHECKED = '2026-12-28';
{
  const releases = JSON.parse(fs.readFileSync(path.join(site, 'releases', 'changelog.json'), 'utf8')).releases.filter((r) => r.items?.length);
  const said = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).toLowerCase();
  const html = markdown(fs.readFileSync(path.join(here, 'pages', 'facts.md'), 'utf8').replace('{{latest-version}}', releases[0] ? `${releases[0].version}, ${said(releases[0].date)} ([what's new](/changelog))` : "[what's new](/changelog)"));
  const toc = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((m) => `<li><a href="#${m[1]}">${m[2]}</a></li>`).join('');
  const title = 'dusk bot facts: price, platforms, AI plans and license', description = 'What dusk bot is, what it costs, which AI plans and computers it runs on, what works with the laptop closed, its license, its limits and who makes it.';
  const page = { '@context': 'https://schema.org', '@type': 'WebPage', '@id': `${SITE_URL}/facts`, url: `${SITE_URL}/facts`, name: title, description, dateModified: FACTS_CHECKED, about: { '@id': `${SITE_URL}/#app` }, publisher: { '@id': ORG_ID } };
  write('/facts', layout({ title, description, page: 'facts', og: 'about', kind: 'p-legal', jsonld: [page, appPlansLd, orgLd],
    body: `<header class="phead wrap"><h1>facts about dusk bot</h1><p class="lede">every line checked against the app, the docs and the pricing page on <time datetime="${FACTS_CHECKED}">${said(FACTS_CHECKED)}</time>.</p></header>
<div class="legal-wrap wrap">
<aside class="legal-side"><nav class="toc" aria-label="on this page"><h2>on this page</h2><ol>${toc}</ol></nav></aside>
<article class="legal prose">\n${html}\n</article>
</div>` }));
}

// the brand page's downloads: each bot as a plain svg file in its own colour; the smooth bots' files go
const bots_ = path.join(site, 'brand', 'bots');
fs.rmSync(bots_, { recursive: true, force: true });
fs.mkdirSync(bots_, { recursive: true });
for (const [name, colour] of CREW) fs.writeFileSync(path.join(bots_, `${name}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400" shape-rendering="crispEdges">${pixelBot(name).replace('currentColor', COLOURS[colour])}</svg>\n`);
// kit as it stands in for the logo: white, with the logo's dark eyes
fs.writeFileSync(path.join(bots_, 'kit-white.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="400" height="400" shape-rendering="crispEdges">${pixelBot('kit').replace('fill="#fff" d', 'fill="#212121" d').replace('currentColor', '#fff')}</svg>\n`);

const docs = buildDocs({ here, site, markdown, layout, macros, strip, slug, text, write, esc, icon });
const seo = buildSeo({ site, markdown, layout, macros, text, write, esc, icon, bot, SITE_URL, release, waitlistHome: WAITLIST_HOME, sameAs: SAME_AS, languageLinks: (at) => languageLinks(HREFLANG, at) });

// the "is it down" pages, which server.js fills in live (status/)
const statusCards = (at) => { const c = OG6.find((x) => x.status === at); if (!c || !has(`art/og6/${c.id}.jpg`)) throw new Error(`${at}: no share card (python3 art-src/og6/render.py)`); return { ogImage: `/art/og6/${c.id}.jpg`, ogAlt: c.alt }; };
if (!WAITLIST_HOME) buildStatus({ site, layout, write, SITE_URL, cards: statusCards, sameAs: SAME_AS });
// the empty page the server puts the pages made from data into (catalog/)
buildShell({ site, layout, SITE_URL, cards: { home: ogCard('home'), status: (({ ogImage, ogAlt }) => ({ wide: ogImage, alt: ogAlt }))(statusCards('/status')) } });

// the pages in other languages, after the english ones they point at
buildLanguages({ pages: FOREIGN, site, layout, write, SITE_URL, markdown, esc, text, bot, card: ogCard('home'), builtPaths: new Set(built.map((b) => b.address)), sameAs: SAME_AS });

// the rest of what a site answers: where robots may go, every page, the installable-app manifest, and the short addresses
fs.writeFileSync(path.join(site, 'robots.txt'), robotsTxt(SITE_URL));
// the sitemap index, one sitemap for the core pages, one for the hubs and one per seo cohort, each with real lastmod dates
writeSitemaps({ site, SITE_URL, built, cohorts: seo.cohorts, persist: !WAITLIST_HOME });
// the main pages, docs and guides for ai assistants, with each page's own title and description
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const about = built.filter((b) => b.index).map((b) => {
  const html = fs.readFileSync(b.address === '/' ? path.join(site, 'index.html') : path.join(site, b.address, 'index.html'), 'utf8');
  return { ...b, html, title: unesc(/<title>([^<]*)<\/title>/.exec(html)?.[1] || b.address), description: unesc(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] || '') };
});
fs.writeFileSync(path.join(site, 'llms.txt'), llmsTxt(SITE_URL, about));
// every indexable page's text as markdown beside it; a copy whose page is gone goes too
for (const f of fs.readdirSync(site, { recursive: true })) if (f.endsWith('.md')) fs.rmSync(path.join(site, f));
for (const p of about) fs.writeFileSync(path.join(site, p.address === '/' ? 'index.md' : `${p.address}.md`), pageMarkdown(p.html, { url: SITE_URL + p.address, title: p.title, description: p.description, base: SITE_URL }));
// the indexnow key, at the site root where search engines look for it (seo/jobs/indexnow.mjs uses it)
const indexNowKey = fs.readFileSync(path.join(here, 'seo', 'indexnow-key.txt'), 'utf8').trim();
for (const f of fs.readdirSync(site)) if (/^[0-9a-f]{32}\.txt$/.test(f) && f !== `${indexNowKey}.txt`) fs.rmSync(path.join(site, f));
fs.writeFileSync(path.join(site, `${indexNowKey}.txt`), indexNowKey);
// pages taken down for good, which server.js answers with 410
fs.writeFileSync(path.join(site, '_gone.json'), JSON.stringify(seo.gone));
fs.writeFileSync(path.join(site, 'site.webmanifest'), JSON.stringify({
  name: 'dusk bot', short_name: 'dusk bot', description: 'Your own team of AI bots, in a chat app.', start_url: '/', display: 'browser', background_color: '#ffffff', theme_color: '#ffffff',
  icons: [{ src: '/art/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/art/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/art/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 2) + '\n');
// server.js reads this: short and old addresses, each sent on to the page that answers it
const redirects = { ...JSON.parse(fs.readFileSync(path.join(here, 'redirects.json'), 'utf8')), ...(WAITLIST_HOME ? {} : statusRedirects()), ...seo.redirects };
// with the waitlist at home, its own address and everything that pointed at it go home
if (release.released && !WAITLIST_HOME) redirects['/waitlist'] = '/download';
if (WAITLIST_HOME) { fs.rmSync(path.join(site, 'waitlist'), { recursive: true, force: true }); for (const [k, v] of Object.entries(redirects)) if (v.split('#')[0] === '/waitlist') redirects[k] = '/'; redirects['/waitlist'] = '/'; }
for (const [from, to] of Object.entries(redirects)) {
  const target = to.split('#')[0];
  if (target.startsWith('/') && !built.some((p) => p.address === target) && !fs.existsSync(path.join(site, target))) throw new Error(`redirects.json: ${from} goes to ${to}, which is not a page`);
}
fs.writeFileSync(path.join(site, '_redirects.json'), JSON.stringify(redirects));
console.log(`built ${built.length} pages into ${site} (${docs} of them docs; downloads ${release.released ? `open, version ${release.version || 'unknown'}` : 'not open yet'})`);
