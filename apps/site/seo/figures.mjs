// the pictures inside an article, for what words say slowly: who runs where, what happens with the lid shut, whose plan
// pays, what a bot asks before doing, how something moves. a record lists at most two under "figures" (WRITING.md has the
// fields). the words are real text beside small drawn scenes, so they read on a phone, in a screen reader and in the page's
// .md version; each scene carries its own alt text from PICS.
import { botSvg } from '../art-src/og6/world.mjs';

export const MAX_FIGURES = 2;
// a small scene by name: the kit object, the bot's pose, what it shows in words, and where it stands
export const PICS = {
  laptop: { prop: 'p-laptop', pose: 'sleepy', night: true, words: 'a closed laptop at night, its bot asleep' },
  computer: { prop: 's-computer', pose: 'happy', words: 'a computer that is on, a bot beside it' },
  home: { prop: 'p-house', pose: 'happy', words: 'a little house with a bot outside' },
  server: { prop: 's-server', pose: 'focus', on: true, words: 'a server box with a bot at work on top' },
  cloud: { cloud: true, pose: 'happy', words: 'a bot sitting on a cloud' },
  phone: { prop: 's-mobile', pose: 'happy', words: 'a phone and a bot' },
  chat: { prop: 'p-bubbles', pose: 'happy', words: 'two chat bubbles and a bot' },
  plan: { prop: 's-plug', pose: 'happy', words: 'a bot plugged in to an ai plan' },
  bill: { prop: 'p-receipt', pose: 'look', words: 'a bot reading a receipt' },
  coins: { prop: 's-coins', pose: 'open', words: 'a coin purse and a bot' },
  work: { prop: 'p-briefcase', pose: 'open', words: 'a briefcase and a bot' },
  file: { prop: 'p-folder', pose: 'happy', words: 'a folder and a bot' },
  notes: { prop: 's-notebook', pose: 'focus', words: 'a bot reading a notebook' },
  clock: { prop: 's-clock', pose: 'happy', words: 'an alarm clock and a bot' },
  mail: { prop: 's-mailbox', pose: 'happy', words: 'a mailbox and a bot' },
  parcel: { prop: 's-parcel', pose: 'happy', words: 'a wrapped parcel and a bot' },
  shield: { prop: 'p-shield', pose: 'focus', words: 'a shield with a tick and a bot' },
  looking: { prop: 'p-magnifier', pose: 'look', words: 'a bot with a magnifying glass' },
};
const LANES = { go: ['happy', 'a happy bot'], ask: ['big', 'a bot looking up at you'], stop: ['sleepy', 'a bot sitting still'] };
const CAST = [['pip', 'blue'], ['mochi', 'pink'], ['loaf', 'tangerine'], ['kit', 'violet'], ['bruin', 'emerald'], ['cheep', 'sun'], ['hearty', 'pink'], ['boxo', 'indigo']];

export function figures({ esc, inline, kitSizes }) {
  // the engine leaves room round a bot for its moves; here the box is the body, and no style attribute (the site's csp)
  const bot = ([shape, colour], pose, size) => { const b = botSvg(shape, colour, pose, { grid: 18 }); return `<span class="seo-pic-bot" aria-hidden="true">${b.svg(size).replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, `viewBox="0 0 ${b.G} ${b.G}" width="${size}" height="${size}"`).replace(' style=""', '')}</span>`; };
  const kit = (name, h) => { const [w, k] = kitSizes[name] || [420, 420]; return `<img src="/art/${name.startsWith('p-') ? 'kit/' : ''}${name}.webp" alt="" width="${Math.round(w * h / k)}" height="${h}" loading="lazy" decoding="async">`; };
  const scene = (words, inner, cls = '') => `<div class="seo-pic${cls}" role="img" aria-label="${esc(words)}">${inner}</div>`;
  const pic = (name, who, at) => {
    const p = PICS[name]; if (!p) throw new Error(`${at}: no picture called ${name} (seo/figures.mjs PICS)`);
    if (p.cloud) return scene(p.words, `<span class="seo-pic-up">${bot(who, p.pose, 50)}<img src="/art/cloud-pink.png" alt="" width="132" height="44" loading="lazy" decoding="async"></span>`);
    if (p.on) return scene(p.words, `<span class="seo-pic-up">${bot(who, p.pose, 46)}${kit(p.prop, 48)}</span>`);
    return scene(p.words, `${kit(p.prop, p.prop === 's-notebook' || p.prop === 'p-bubbles' ? 62 : 78)}${bot(who, p.pose, 50)}`, p.night ? ' night' : '');
  };
  // cards side by side, on their own or joined by a plus or an arrow
  const JOIN = { places: '', pays: 'plus', route: 'next' };
  const cards = (f, who, at) => {
    const n = f.items?.length || 0, max = f.kind === 'places' ? 4 : 3;
    if (n < 2 || n > max) throw new Error(`${at}: a ${f.kind} figure has 2 to ${max} items, not ${n}`);
    const tag = f.kind === 'route' ? 'ol' : 'ul';
    return `<${tag} class="seo-fig-cards n${n}${JOIN[f.kind] ? ` ${JOIN[f.kind]}` : ''}">${f.items.map((x, i) => `<li>${pic(x.pic, who(f.kind === 'route' ? 0 : i), at)}<p><b>${inline(x.name)}</b> <span>${inline(x.text)}</span></p></li>`).join('')}</${tag}>`;
  };
  const KINDS = {
    places: cards, pays: cards, route: cards,
    // the same moments for each place a bot can live: awake or not at each
    night: (f, who, at) => {
      if (f.times?.length !== 3 || !f.rows?.length || f.rows.some((r) => r.steps?.length !== 3)) throw new Error(`${at}: a night figure has 3 times, and 3 steps in each row`);
      return f.rows.map((r, n) => `<div class="seo-fig-night"><p class="seo-fig-row"><b>${inline(r.name)}</b></p><ol>${r.steps.map((s, i) => {
        const p = r.pic === 'cloud' ? `<span class="seo-pic-up">${bot(who(n), s.on ? 'happy' : 'sleepy', 42)}<img src="/art/cloud-pink.png" alt="" width="102" height="34" loading="lazy" decoding="async"></span>` : `${kit(s.on ? 's-computer' : 'p-laptop', 60)}${bot(who(n), s.on ? 'happy' : 'sleepy', 40)}`;
        return `<li>${scene(`${r.pic === 'cloud' ? 'a bot on a cloud' : s.on ? 'a bot beside an open computer' : 'a bot beside a closed laptop'}, ${s.on ? 'awake' : 'asleep'}`, p, ['', ' night', ' dawn'][['day', 'night', 'dawn'].indexOf(f.light?.[i] || ['night', 'dawn', 'day'][i])])}<p><b>${esc(f.times[i])}</b> <span>${inline(s.text)}</span></p></li>`;
      }).join('')}</ol></div>`).join('');
    },
    // what goes ahead, what waits for you, what never happens
    lanes: (f, who, at) => {
      if (!(f.lanes?.length >= 2 && f.lanes.length <= 3)) throw new Error(`${at}: a lanes figure has 2 or 3 lanes`);
      return `<div class="seo-fig-lanes n${f.lanes.length}">${f.lanes.map((l) => { const m = LANES[l.mood]; if (!m) throw new Error(`${at}: a lane's mood is go, ask or stop`); return `<div class="lane-${l.mood}"><div class="seo-fig-face" role="img" aria-label="${m[1]}">${bot(who(0), m[0], 44)}</div><p><b>${inline(l.h)}</b></p><ul>${l.items.map((x) => `<li>${inline(x)}</li>`).join('')}</ul></div>`; }).join('')}</div>`;
    },
  };
  return (r) => {
    const list = r.figures || [];
    if (list.length > MAX_FIGURES) throw new Error(`${r.file || r.path}: ${list.length} figures; a page shows ${MAX_FIGURES} at most`);
    const start = [...r.path].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
    return list.map((f, n) => {
      const at = `${r.file || r.path}: figure ${n + 1}`;
      if (!KINDS[f.kind]) throw new Error(`${at}: no figure kind ${f.kind} (${Object.keys(KINDS).join(', ')})`);
      if (!f.h) throw new Error(`${at}: needs "h", the line above it`);
      const who = (i) => CAST[(start + n * 3 + i) % CAST.length];
      return { at: f.at, html: `<figure class="seo-fig" data-kind="${f.kind}"><figcaption><b>${esc(f.h)}</b></figcaption>${KINDS[f.kind](f, who, at)}${f.note ? `<p class="seo-fig-note">${inline(f.note)}</p>` : ''}</figure>` };
    });
  };
}
