// the hand-set heroes: one per key page (every pillar, alternative and comparison, and the guides people land on), each
// showing that page's own idea. by address: { set: the stage, draw: (stage, bubble) => ..., alt }. the bubble's words come
// from the record's art.bubble, so the text stays with the page. a page not listed here gets scene.mjs's arrangement.
// rivals are only ever a name on a plain tile, and no price is drawn, since a picture outlives a price.
import { stage, C } from './stage.mjs';
import { house, pane, jar } from './pieces.mjs';
import { PLANS } from './own-plans.mjs';
import { CLAW_SCENES } from './claw-scenes.mjs';
import { CODEX_SCENES } from './codex-scenes.mjs';
import { GOOGLE_SCENES } from './google-scenes.mjs';
import { DUELS } from './duel-scenes.mjs';
import { DESKS } from './desk-scenes.mjs';
import { ROUTINE_SCENES } from './routine-scenes.mjs';
import { WORK } from './work-scenes.mjs';
import { SEARCHED } from './own-search.mjs';

const hill = (c, half, rise) => [c, half, rise];
const row = (s, list, foot) => list.forEach(([shape, colour, pose, size, x, o = {}]) => s.bot(shape, colour, pose, size, x, { ...(foot ? { foot } : {}), ...o }));

export const OWN = {
  // ---- pillars ----
  '/agents-when-laptop-closed': {
    set: { sky: 'night', G: 432, hills: [hill(300, 330, 36)] },
    draw: (s, b) => { s.moon(96, 60).prop('p-laptop', 190, 330).bot('loaf', 'tangerine', 'sleepy', 140, 140).zzz(120, 262); const y = s.cloud(930, 250, 560, 'pink'); s.laptop(820, { w: 190, foot: y + 20 }).bot('pip', 'blue', 'focus', 170, 1020, { foot: y + 20, flip: true }).say(b, 1050, y - 160); },
    alt: 'pixel art at night: a closed laptop with an orange bot asleep beside it, and up on a big cloud a blue bot still working at an open laptop',
  },
  '/ai-agent-that-controls-your-computer': {
    set: { sky: 'birches', ground: 'meadow', G: 444, clouds: [[80, 40]] },
    draw: (s, b) => { s.r(570, 390, 60, 60, C.cream).box(600, 280, 24, C.cream, { foot: 456 }).box(600, 660, 380, C.cream, { foot: 402 }).r(300, 48, 600, 324, C.blue); s.window(560, 78, 460, 270); s.r(366, 150, 180, 18, C.grey).r(366, 186, 240, 18, C.grey).r(366, 222, 150, 18, C.grey).box(420, 150, 54, C.lime, { foot: 318, label: 'book it', size: 34 }); s.bot('kit', 'violet', 'focus', 170, 680, { foot: 342, flip: true }); s.trail([[900, 456], [990, 474], [1050, 450]], C.ink, 12).box(1110, 110, 66, C.pink, { foot: 462 }).r(1106, 396, 6, 30, C.ink).say(b, 990, 330); s.bot('mochi', 'pink', 'look', 120, 180, { foot: 452, flip: true }); },
    alt: 'pixel art: a purple cat bot inside a big computer screen, about to press a button on a page, with a mouse on a cable left within reach outside',
  },
  '/ai-chief-of-staff': {
    set: { sky: 'layers', G: 420, hills: [hill(1040, 300, 48)], clouds: [[120, 40, 'pink']] },
    draw: (s, b) => { [['mochi', 'pink', 's-mailbox', 130, 150], ['boxo', 'tangerine', 'p-folder', 104, 370], ['sprout', 'emerald', 's-clock', 116, 590]].forEach(([sh, c, p, h, x]) => { s.prop(p, h, x + 6, { foot: s.at(x) - 104 }).bot(sh, c, 'happy', 130, x, { flip: true }); }); s.box(1040, 260, 66, C.purple, { label: 'the lead' }).bot('kit', 'violet', 'open', 200, 1040, { foot: s.at(1040) - 54 }).paper(1210, 180, 120, 150, { rows: 4, rot: 5 }).say(b, 960, 142, { right: true }); },
    alt: 'pixel art: three small bots carrying a mailbox, a folder and a clock up to a purple cat bot on a platform, who holds one short list',
  },
  '/ai-employees': {
    set: { sky: 'birches', G: 432, ground: 'lemon', clouds: [[1080, 40]] },
    draw: (s, b) => { s.bot('pip', 'blue', 'focus', 230, 640, { foot: 336 }); s.box(640, 760, 42, C.wood, { foot: 336, lip: C.cream }).r(300, 336, 24, 104, C.bark).r(954, 336, 24, 104, C.bark); s.box(640, 300, 78, C.paper, { foot: 420, label: 'compare quotes', size: 36 }); s.prop('p-mug', 120, 350, { foot: 300 }).paper(850, 186, 120, 114, { rows: 3 }).paper(980, 150, 120, 150, { rows: 4, hi: 2 }); s.prop('p-chart', 230, 1170).prop('p-briefcase', 130, 130); s.say(b, 420, 130, { right: true }); },
    alt: 'pixel art: a blue bot at its own desk with a name plate saying "compare quotes", two sheets to compare, a mug and a chart',
  },
  '/ai-executive-assistant': {
    set: { sky: 'layers', G: 438, clouds: [[60, 30], [1110, 60, 'pink']] },
    draw: (s, b) => { s.r(420, 400, 18, 48, C.bark).r(888, 400, 18, 48, C.bark).box(660, 600, 330, C.cream, { foot: 408 }).r(366, 84, 588, 48, C.pink); for (let d = 0; d < 5; d++) s.r(378 + d * 114, 150, 102, 240, C.paper); [[0, 162, 60, C.blue], [0, 252, 48, C.lilac], [1, 192, 84, C.lime], [2, 162, 48, C.blush], [2, 240, 108, C.blue], [3, 180, 60, C.lemon], [4, 162, 84, C.lilac], [4, 282, 60, C.lime]].forEach(([d, y, h, c]) => s.r(390 + d * 114, y, 78, h, c)); s.box(770, 100, 78, C.gold, { foot: 372, rot: -6 }); s.bot('hearty', 'pink', 'happy', 180, 1080, { flip: true }).prop('p-folder', 120, 1230).bot('egg', 'mint', 'look', 130, 210, { flip: true }).say(b, 1010, 236); },
    alt: 'pixel art: a big week calendar standing in a field, a pink heart bot setting out the next day, with a folder of notes ready beside it',
  },
  '/ai-group-chat': {
    set: { sky: 'terraces', G: 432, hills: [hill(660, 640, 24)] },
    draw: (s, b) => { s.box(660, 520, 48, C.wood, { foot: 396, lip: C.cream }).r(480, 396, 24, 40, C.bark).r(816, 396, 24, 40, C.bark).paper(660, 246, 130, 108, { rows: 3, rot: -4 }); row(s, [['hoot', 'violet', 'happy', 180, 300], ['pip', 'blue', 'look', 180, 1020, { flip: true }], ['starry', 'sun', 'wink', 150, 1190]]); s.bot('mochi', 'pink', 'happy', 140, 130, { flip: true }); s.say('here is a draft', 330, 206).say(b, 990, 206, { right: true }).say('one fix', 1200, 262, { right: false, size: 36 }); },
    alt: 'pixel art: four bots round one table with a draft on it, taking turns: "here is a draft", "your turn now", "one fix"',
  },
  '/ai-teammates': {
    set: { sky: 'dunes', ground: 'sand', G: 432, clouds: [[540, 40, 'pink']] },
    draw: (s, b) => { s.trail([[110, 474], [1010, 474]], C.paper, 42); row(s, [['drip', 'blue', 'happy', 140, 130], ['loaf', 'tangerine', 'look', 160, 400, { flip: true }], ['bruin', 'emerald', 'happy', 160, 670, { flip: true }]]); s.prop('p-folder', 84, 260, { foot: 350 }).prop('p-folder', 96, 535, { foot: 350 }); s.arrow(208, 176, C.paper, 9).arrow(480, 176, C.paper, 9).arrow(770, 176, C.paper, 9); s.r(948, 150, 18, 290, C.wood).r(1236, 150, 18, 290, C.wood).box(1100, 340, 78, C.lime, { foot: 192, label: 'your call', size: 42 }); s.prop('s-parcel', 170, 1100); s.say(b, 610, 142, { right: true, size: 36 }); },
    alt: 'pixel art: three bots passing a folder down the line on a sandy path, to a finished parcel waiting under a gate that says "your call"',
  },
  '/claude-code-from-your-phone': {
    set: { sky: 'cliffs', G: 432, flip: false, clouds: [[620, 40]] },
    draw: (s, b) => { s.prop('s-mobile', 430, 250, { foot: 474 }).box(250, 170, 60, C.paper, { foot: 180, label: 'fix the test', size: 28 }).box(262, 146, 60, C.lime, { foot: 260, label: 'on it', size: 32 }).bot('boxo', 'tangerine', 'happy', 110, 250, { foot: 420 }); s.trail([[400, 270], [560, 190], [740, 220], [850, 300]], C.paper, 36); s.box(1010, 460, 36, C.wood, { foot: 372, lip: C.cream }).r(810, 372, 24, 66, C.bark).r(1188, 372, 24, 66, C.bark).laptop(940, { w: 240, foot: 342 }).bot('boxo', 'tangerine', 'focus', 170, 1130, { foot: 342, flip: true }); s.say(b, 1080, 150, { right: true }); },
    alt: 'pixel art: a big phone with a short chat to an orange bot, and a dotted trail to a desk by the sea where the same bot works at a laptop',
  },
  '/personal-ai-agent': {
    set: { sky: 'layers', G: 426, hills: [hill(560, 420, 48)], clouds: [[930, 40, 'pink']] },
    draw: (s, b) => { const f = s.at(560) + 6; s.bot('pip', 'blue', 'happy', 220, 560, { foot: f }); s.prop('s-notebook', 104, 560, { foot: f - 172 }); s.prop('s-books', 60, 560, { foot: f - 266 }); s.prop('p-house', 250, 1150).trail([[720, 462], [990, 450]], C.paper, 42).prop('s-mailbox', 180, 930).prop('s-clock', 130, 180); s.say(b, 440, 250, { right: true }); },
    alt: 'pixel art: a blue bot on a hill balancing your notebook and books on its head, on the path between a clock, a mailbox and a little house',
  },
  '/run-claude-code-24-7': {
    set: { sky: 'dusk', G: 432, hills: [hill(660, 500, 48)] },
    draw: (s, b) => { s.sun(80, 270, 12).moon(300, 130, 12).moon(630, 48, 15).moon(960, 130, 12).sun(1150, 270, 12); s.trail([[190, 280], [290, 190]], '#ffd6bd', 36).trail([[390, 130], [600, 84]], '#ffd6bd', 36).trail([[740, 84], [940, 130]], '#ffd6bd', 36).trail([[1050, 190], [1140, 280]], '#ffd6bd', 36); s.laptop(560, { w: 240 }).bot('boxo', 'cyan', 'focus', 140, 770, { flip: true }).say(b, 860, 240, { right: true }); s.bot('goo', 'mint', 'sleepy', 110, 330); },
    alt: 'pixel art: the sun, three moons and the sun again crossing the evening sky in an arc, while a cyan bot keeps working at a laptop below',
  },
  '/scheduled-ai-tasks': {
    set: { sky: 'terraces', ground: 'meadow', G: 432, clouds: [[1060, 30]] },
    draw: (s, b) => { ['mon', 'tue', 'wed', 'thu', 'fri'].forEach((d, i) => { const x = 140 + i * 260; s.sign(d, x, { w: 150, h: 72, pole: 150, size: 42, bg: [C.lemon, C.blush, C.lime, C.lilac, C.paper][i] }); if (i < 3) s.paper(x + 66, 318, 90, 108, { rows: 3, rot: i % 2 ? 4 : -4 }); }); s.bot('cheep', 'sun', 'happy', 140, 838).say(b, 810, 176); s.trail([[900, 474], [1260, 474]], C.paper, 42); },
    alt: 'pixel art: five signposts for monday to friday, a paper delivered at each of the first three, and a yellow bot on its way to the next',
  },
  '/use-your-ai-subscription': {
    set: { sky: 'pond', G: 432, ground: 'lilac', clouds: [[60, 30]] },
    draw: (s, b) => { ['Claude', 'ChatGPT', 'Gemini', 'Grok'].forEach((n, i) => { s.tile(n, 132, 140 + i * 160, { foot: i === 1 ? 270 : 300 }).r(128 + i * 160, 300, 24, 138, C.cream).r(110 + i * 160, 372, 60, 36, C.purple).r(122 + i * 160, 384, 12, 12, C.ink).r(146 + i * 160, 384, 12, 12, C.ink); }); s.trail([[330, 396], [420, 480], [760, 480], [900, 420]], C.deep, 10).box(328, 72, 48, C.gold, { foot: 414 }); s.bot('pip', 'blue', 'happy', 210, 1000, { flip: true }).laptop(1190, { w: 180 }); s.say(b, 900, 200); },
    alt: 'pixel art: four sockets under name tiles saying Claude, ChatGPT, Gemini and Grok, with one cable plugged in and running to a happy blue bot',
  },
  // ---- alternatives ----
  '/alternatives/ai-assistant-you-text': {
    set: { sky: 'layers', G: 438, ground: 'lemon', clouds: [[600, 30, 'pink']] },
    draw: (s, b) => { s.box(430, 560, 150, C.purple, { foot: 378, lip: C.lilac }).bot('mochi', 'pink', 'happy', 180, 440, { foot: 366 }).box(430, 560, 84, C.purple, { foot: 444, lip: C.lilac }).box(170, 78, 160, C.lilac, { foot: 444 }).box(690, 78, 160, C.lilac, { foot: 444 }).prop('s-mobile', 116, 566, { foot: 372, rot: 8 }); s.say(b, 800, 178, { right: true }); s.tile('WhatsApp', 130, 900, { foot: 210, rot: -4 }).tile('Telegram', 130, 1120, { foot: 170, rot: 4 }).tile('iMessage', 130, 1020, { foot: 356 }).tile('an app', 130, 1200, { foot: 330, rot: 5 }); },
    alt: 'pixel art: a pink bot on a purple sofa with a phone, choosing between tiles saying WhatsApp, Telegram, iMessage and an app',
  },
  '/alternatives/chatgpt-agent': {
    set: { sky: 'birches', G: 438, clouds: [[40, 30, 'pink']] },
    draw: (s, b) => { [[220, C.grey, 'agent'], [510, C.blue, 'work'], [800, C.purple, 'others']].forEach(([x, c, n], i) => { s.box(x, 220, 300, C.cream).r(x - 84, 162, 168, 282, i ? C.paper : C.night); s.r(x - (i ? 84 : 78), 162, i ? 48 : 156, 282, c); s.box(x, 200, 60, C.paper, { foot: 132, label: n, size: 40 }); }); s.box(220, 250, 36, C.wood, { foot: 270, rot: -14 }).box(220, 250, 36, C.wood, { foot: 350, rot: 10 }); s.bot('tofu', 'tangerine', 'look', 160, 655).bot('kit', 'violet', 'happy', 170, 1060, { flip: true }).say(b, 950, 230, { size: 34 }); },
    alt: 'pixel art: three doors in a wood. the one marked agent is boarded up, the ones marked work and others stand open, and an orange bot decides',
  },
  '/alternatives/claude-cowork': {
    set: { sky: 'layers', G: 426, hills: [hill(660, 600, 36)], clouds: [[70, 40]] },
    draw: (s, b) => { [['pip', 'blue', 'happy', 270, 'Claude', C.blush], ['kit', 'violet', 'open', 660, 'ChatGPT', C.lime], ['loaf', 'tangerine', 'wink', 1050, 'local', C.lemon]].forEach(([sh, c, p, x, n, bg]) => { s.sign(n, x + 112, { w: 210, h: 78, pole: 190, bg }).bot(sh, c, p, 180, x - 30); }); s.say(b, 500, 118); },
    alt: 'pixel art: three bots on a hill, each beside a flag naming the ai it uses: Claude, ChatGPT and local',
  },
  '/alternatives/genspark': {
    set: { sky: 'layers', G: 432, clouds: [[80, 30]] },
    draw: (s, b) => { s.tile('Genspark', 140, 150).prop('p-chart', 290, 330).prop('s-palette', 150, 520).paper(650, 250, 130, 180, { rows: 5, rot: 5 }); s.r(756, 90, 12, 354, C.paper); s.bot('hop', 'emerald', 'happy', 180, 920).prop('s-clock', 150, 1090).prop('s-notebook', 110, 1240); s.say(b, 950, 200); },
    alt: 'pixel art: on one side a studio with a chart, a palette and a page beside a tile saying Genspark, on the other a green bot with a clock and a notebook',
  },
  '/alternatives/grok-bot': {
    set: { sky: 'islands', G: 426, ground: 'meadow', hills: [hill(660, 460, 48)], clouds: [[60, 40]] },
    draw: (s, b) => { const f = s.at(660) + 6; s.r(648, 60, 24, f - 60, C.wood); [['an ai plan', 60, C.lime, 90], ['your chat apps', 156, C.blush, -100], ['a hosted one', 252, C.lemon, 90]].forEach(([t, y, bg, dx]) => s.box(660 + dx, 330, 78, bg, { foot: y + 78, label: t, size: 40 })); s.tile('Grok Bot', 140, 130, { rot: -5 }).trail([[230, 462], [450, 450]], C.paper, 42).bot('pip', 'blue', 'look', 160, 400).bot('mochi', 'pink', 'look', 150, 960, { flip: true }).bot('starry', 'sun', 'happy', 120, 1130); s.say(b, 372, 226, { right: true, size: 36 }); },
    alt: 'pixel art: a tall signpost on a hill pointing to "an ai plan", "your chat apps" and "a hosted one", with bots reading it and a tile saying Grok Bot left behind',
  },
  '/alternatives/gumloop': {
    set: { sky: 'sky', G: 432, clouds: [] },
    draw: (s, b) => { s.tile('Gumloop', 130, 110); [[260, 330, C.blush], [420, 330, C.lemon], [420, 210, C.lime], [580, 210, C.lilac], [580, 90, C.blush]].forEach(([x, y], i, l) => { if (i) { const [a, d] = l[i - 1]; s.r(Math.min(a, x), Math.min(d, y) + 42, Math.abs(x - a) || 18, d === y ? 18 : 120, C.deep); } }); [[260, 330, C.blush], [420, 330, C.lemon], [420, 210, C.lime], [580, 210, C.lilac], [580, 90, C.blush]].forEach(([x, y, c]) => s.box(x, 114, 96, c, { foot: y + 96 }).r(x - 30, y + 36, 60, 24, C.paper)); s.bot('boxo', 'indigo', 'focus', 110, 700); s.bot('hearty', 'pink', 'happy', 210, 1020).say(b, 790, 180); s.prop('s-parcel', 120, 1200); },
    alt: 'pixel art: a tower of coloured blocks wired together beside a tile saying Gumloop, and across the field a pink heart bot you simply talk to',
  },
  '/alternatives/hermes-agent': {
    set: { sky: 'dunes', G: 432, ground: 'lilac', clouds: [[1080, 40]] },
    draw: (s, b) => { s.tile('Hermes Agent', 150, 130); s.box(420, 330, 210, C.cream).box(420, 366, 42, C.purple, { foot: 150, rot: -14 }); s.r(276, 240, 288, 180, C.night); [[C.lime, 150], [C.sky, 220], [C.blush, 110], [C.lemon, 190], [C.lime, 90]].forEach(([c, w], i) => s.r(300 + (i % 3) * 18, 258 + i * 30, w, 12, c)); s.bot('boxo', 'tangerine', 'big', 150, 660, { flip: false }); s.bot('kit', 'violet', 'happy', 190, 1000).paper(1160, 270, 130, 160, { rows: 4, rot: 5 }).say(b, 960, 206, { right: false }); },
    alt: 'pixel art: a box with its lid off and its code showing beside a tile saying Hermes Agent, and on the right a purple cat bot holding a plain brief',
  },
  '/alternatives/lindy': {
    set: { sky: 'layers', G: 420, water: [[210, 750]], clouds: [[560, 30]] },
    draw: (s, b) => { s.tile('Lindy', 130, 110); for (let i = 0; i < 16; i++) s.coin(258 + (i * 67) % 450, 444 + (i % 3) * 24, 6); row(s, [['pip', 'blue', 'look', 120, 270], ['mochi', 'pink', 'happy', 120, 480], ['cheep', 'sun', 'look', 120, 680]], 444); s.r(210, 438, 540, 12, C.paper); s.bot('hoot', 'violet', 'happy', 170, 920).bot('sprout', 'emerald', 'wink', 150, 1120); s.prop('s-coins', 80, 1240).prop('s-coins', 80, 1020); s.say(b, 500, 270); },
    alt: 'pixel art: three bots dipping into one shared pool of coins beside a tile saying Lindy, and two bots on the grass each with a purse of its own',
  },
  '/alternatives/manus': {
    set: { sky: 'cliffs', G: 438, ground: 'sand', clouds: [[1080, 30, 'pink']] },
    draw: (s, b) => { s.tile('Manus', 140, 120); s.prop('p-chart', 250, 320); s.box(850, 860, 150, C.cream, { foot: 456 }); for (let i = 0; i < 11; i++) s.r(456 + i * 72, 336 + (i % 2) * 6, 42, 12, i % 4 === 1 ? C.pink : C.gold).r(456 + i * 72, 372, 30 + (i % 3) * 6, 12, C.grey).r(456 + i * 72, 402, 42, 12, C.grey); s.bot('drip', 'blue', 'big', 180, 620, { foot: 322 }).prop('p-magnifier', 170, 790, { foot: 390, rot: 12 }).say(b, 700, 150); s.bot('loaf', 'tangerine', 'happy', 130, 1130, { foot: 322 }); },
    alt: 'pixel art: a very long receipt unrolled across the sand from a finished chart and a tile saying Manus, with a blue bot reading along it through a magnifying glass',
  },
  '/alternatives/n8n': {
    set: { sky: 'lost', G: 420, ground: 'meadow', water: [[230, 1090]], clouds: [[80, 40]] },
    draw: (s, b) => { s.tile('n8n', 130, 110); [1, 2, 3, 4, 5].forEach((n, i) => s.box(320 + i * 116, 84, 60, C.cream, { foot: 462 - (i % 2) * 12, label: String(n), size: 38, lip: C.paper })); s.bot('hop', 'emerald', 'focus', 130, 436, { foot: 402 }); s.box(950, 250, 54, C.wood, { foot: 510, lip: C.bark }).bot('pip', 'blue', 'happy', 150, 906, { foot: 468 }).r(996, 260, 12, 200, C.bark).box(1050, 96, 84, C.pink, { foot: 366 }); s.sign('done', 1210, { w: 150, h: 72, pole: 90, bg: C.lime }).say(b, 850, 256, { right: true }); },
    alt: 'pixel art: a green bot crossing the water on numbered stepping stones from a tile saying n8n, while a blue bot sails straight to a sign saying "done"',
  },
  '/alternatives/openclaw-hosting': {
    set: { sky: 'islands', G: 432, hills: [hill(230, 210, 60), hill(660, 210, 60)], clouds: [[70, 30]] },
    draw: (s, b) => { s.prop('s-server', 100, 230).bot('boxo', 'indigo', 'happy', 100, 230, { foot: s.at(230) - 86 }).sign('a vps', 230, { w: 170, h: 66, pole: 0, foot: 504 }); s.box(660, 210, 72, C.grey, { lip: C.paper }).r(726, s.at(660) - 30, 12, 12, C.green).bot('bruin', 'emerald', 'open', 120, 660, { foot: s.at(660) - 60 }).sign('a mac mini', 660, { w: 250, h: 66, pole: 0, foot: 504 }); const y = s.cloud(1090, 220, 380, 'pink'); s.bot('mochi', 'pink', 'happy', 130, 1090, { foot: y + 14 }).sign('managed', 1090, { w: 210, h: 66, pole: 0, foot: 504 }); s.say(b, 1060, 116, { right: true, size: 38 }); },
    alt: 'pixel art: three homes for an agent side by side: a server box marked "a vps", a small computer marked "a mac mini" and a cloud marked "managed", a bot on each',
  },
  '/alternatives/openclaw-no-setup': {
    set: { sky: 'terraces', G: 432, clouds: [[220, 30]] },
    draw: (s, b) => { s.tile('OpenClaw', 140, 110); s.r(252, 330, 180, 108, C.night); [90, 130, 60].forEach((w, i) => s.r(270, 348 + i * 24, w, 12, C.lime)); s.trail([[470, 400], [560, 220], [680, 280], [740, 400]], C.paper, 24); s.bot('hop', 'sky', 'happy', 170, 640, { foot: 260 }); s.r(840, 174, 12, 268, C.wood).r(1272, 174, 12, 268, C.wood).box(1062, 450, 84, C.lime, { foot: 210, label: 'first reply', size: 46 }); s.prop('p-bubbles', 170, 1064).say(b, 720, 110, { size: 36 }); },
    alt: 'pixel art: a blue rabbit bot hopping clean over a terminal window from a tile saying OpenClaw, to a finish gate that says "first reply"',
  },
  '/alternatives/openclaw': {
    set: { sky: 'night', G: 432, hills: [hill(1050, 300, 36)] },
    draw: (s, b) => { s.moon(620, 48); s.tile('OpenClaw', 140, 110); s.prop('s-server', 150, 400, { rot: -4 }); [[330, 240], [366, 192], [330, 144]].forEach(([x, y], i) => s.r(x, y, 30 + i * 12, 24, '#7f8bc4').r(x + 90, y + 24, 24 + i * 6, 18, '#7f8bc4')); s.bot('loaf', 'tangerine', 'dizzy', 150, 680).box(790, 90, 54, C.red, { foot: 440 }).r(766, 366, 48, 12, C.ink).say(b, 610, 246); s.prop('p-house', 220, 1060).bot('mochi', 'pink', 'sleepy', 110, 1230).zzz(1200, 270); },
    alt: 'pixel art at night: a smoking server beside a tile saying OpenClaw, an orange bot with a toolbox and dizzy eyes, and a warm little house where another bot sleeps',
  },
  '/alternatives/perplexity-comet': {
    set: { sky: 'layers', G: 438, clouds: [] },
    draw: (s, b) => { s.window(330, 72, 520, 330, { bar: C.blue }); [0, 1, 2].forEach((i) => s.box(150 + i * 120, 108, 36, i ? C.grey : C.lime, { foot: 150 })); s.r(96, 174, 280, 18, C.grey).r(96, 210, 200, 18, C.grey).r(96, 246, 240, 18, C.grey).tile('Comet', 120, 490, { foot: 372 }).words('your tabs', 330, 420, 40); s.window(960, 72, 520, 330, { bar: C.pink, page: C.lilac }); s.bot('kit', 'violet', 'focus', 170, 860, { foot: 390 }).prop('s-notebook', 110, 1080, { foot: 384 }).say(b, 910, 190, { size: 36 }).words("the bot's own", 960, 420, 40); },
    alt: 'pixel art: two browser windows side by side. one is marked "your tabs" with a tile saying Comet in it, the other "the bot\'s own", where a purple cat bot works',
  },
  '/alternatives/poke': {
    set: { sky: 'dunes', G: 438, ground: 'sand', clouds: [[600, 30, 'pink']] },
    draw: (s, b) => { s.prop('s-mobile', 420, 260, { foot: 468 }); ['mum', 'Poke', 'sam'].forEach((n, i) => s.box(260, 180, 66, i === 1 ? C.lime : C.paper, { foot: 166 + i * 84, label: n, size: 38 })); s.window(950, 78, 620, 330, { bar: C.purple, page: C.lilac }); s.r(648, 120, 180, 276, '#f1eefe'); [['pip', 'blue'], ['mochi', 'pink'], ['loaf', 'tangerine']].forEach(([sh, c], i) => s.bot(sh, c, 'open', 66, 700, { foot: 204 + i * 84 }).r(750, 168 + i * 84, 60, 12, C.grey)); s.bot('pip', 'blue', 'happy', 180, 1080, { foot: 390 }).say(b, 860, 200, { size: 36 }); },
    alt: 'pixel art: a phone whose contacts are mum, Poke and sam, and beside it an app window with a list of bots and one of them chatting',
  },
  '/alternatives/relevance-ai': {
    set: { sky: 'birches', G: 438, clouds: [[700, 40]] },
    draw: (s, b) => { s.tile('Relevance AI', 140, 120); s.box(430, 380, 390, C.lilac, { lip: C.purple }); const cs = [['pip', 'blue'], ['kit', 'violet'], ['mochi', 'pink'], ['bruin', 'emerald'], ['loaf', 'tangerine'], ['cheep', 'sun'], ['goo', 'mint'], ['drip', 'coral'], ['boxo', 'indigo']]; cs.forEach(([sh, c], i) => { const x = 320 + (i % 3) * 110, y = 84 + Math.floor(i / 3) * 114; s.r(x - 42, y, 84, 90, C.sky).bot(sh, c, 'focus', 60, x, { foot: y + 90 }); }); s.bot('hearty', 'pink', 'happy', 180, 900).prop('p-folder', 130, 1070).sign("tomorrow's notes", 1130, { w: 330, h: 72, pole: 200, size: 36, bg: C.lemon, foot: 330 }).say(b, 760, 240, { size: 38, right: false }); },
    alt: 'pixel art: an office block with a bot at every window beside a tile saying Relevance AI, and outside one pink bot with a single folder of notes',
  },
  '/alternatives/sintra': {
    set: { sky: 'layers', G: 438, ground: 'lemon', clouds: [[1080, 30, 'pink']] },
    draw: (s, b) => { s.tile('Sintra', 130, 100); s.box(440, 480, 384, C.wood, { lip: C.bark }); [['seo', 'cheep', 'sun'], ['sales', 'loaf', 'tangerine'], ['social', 'mochi', 'pink'], ['email', 'drip', 'blue']].forEach(([n, sh, c], i) => { const x = 330 + (i % 2) * 220, y = 78 + Math.floor(i / 2) * 180; s.r(x - 96, y, 192, 160, C.cream).bot(sh, c, 'open', 96, x, { foot: y + 104 }).box(x, 130, 48, C.paper, { foot: y + 156, label: n, size: 34 }); }); s.bot('kit', 'violet', 'wink', 190, 860).sign('your job here', 1140, { w: 290, h: 90, pole: 120, bg: C.lime, size: 40 }).say(b, 900, 196); },
    alt: 'pixel art: shelves of boxed helpers labelled seo, sales, social and email beside a tile saying Sintra, and a purple cat bot next to a sign saying "your job here"',
  },
  '/alternatives/zapier-agents': {
    set: { sky: 'sky', G: 438, clouds: [] },
    draw: (s, b) => { s.tile('Zapier Agents', 140, 110); [[380, 'activities', 0.72, C.lime], [720, 'tasks', 0.4, C.pink]].forEach(([x, n, k, c]) => { s.box(x, 270, 330, C.cream, { foot: 444 }).r(x - 90, 138, 180, 200, C.paper); s.r(x - 90, 138 + 200 * (1 - k), 180, 200 * k, c); [0, 1, 2, 3].forEach((i) => s.r(x + 60, 156 + i * 48, 30, 6, C.ink)); s.box(x, 220, 60, C.paper, { foot: 420, label: n, size: 38 }); }); s.bot('tofu', 'violet', 'look', 180, 1010, { flip: false }).say(b, 970, 226, { size: 38 }).bot('egg', 'mint', 'open', 110, 1210); },
    alt: 'pixel art: two meters side by side, one marked activities and one marked tasks, filled to different heights, with a tile saying Zapier Agents and a purple bot comparing them',
  },
  // ---- comparisons ----
  '/vs/ai-agent-vs-chatbot': {
    set: { sky: 'terraces', G: 432, clouds: [[560, 30]] },
    draw: (s, b) => { s.bot('mochi', 'pink', 'happy', 180, 200).prop('p-folder', 110, 400).say('you could rename them', 160, 210, { size: 36 }).sign('chatbot', 200, { w: 190, h: 60, pole: 0, foot: 508 }); s.r(654, 96, 12, 342, C.paper); s.bot('pip', 'blue', 'focus', 180, 800); ['june', 'july', 'aug'].forEach((n, i) => s.prop('p-folder', 128, 990 + (i % 2) * 150, { foot: 440 - (i > 1 ? 118 : 0) }).box(990 + (i % 2) * 150, 110, 48, C.lime, { foot: 424 - (i > 1 ? 118 : 0), label: n, size: 34 })); s.sign('agent', 800, { w: 170, h: 60, pole: 0, foot: 508 }).say(b, 760, 206, { size: 36 }); },
    alt: 'pixel art: a chatbot saying "you could rename them" beside a messy folder, and an agent that has already stacked and labelled three folders june, july and aug',
  },
  '/vs/chatgpt-agent': {
    set: { sky: 'cliffs', G: 432, clouds: [[620, 30, 'pink']] },
    draw: (s, b) => { house(s, 210, 230, 170, C.grey, '#b9b8c6'); s.r(180, 340, 60, 98, C.ink); s.box(210, 190, 54, C.paper, { foot: 320, label: 'agent', size: 36, rot: -5 }); s.trail([[350, 474], [860, 474]], C.paper, 42); [['loaf', 'tangerine', 440], ['cheep', 'sun', 620]].forEach(([sh, c, x]) => s.bot(sh, c, 'happy', 130, x, { flip: true }).prop('s-parcel', 96, x, { foot: 326 })); house(s, 1040, 320, 200, C.cream, C.pink); s.r(1000, 324, 78, 114, C.blue); pane(s, 930, 290); pane(s, 1150, 290); s.box(1040, 170, 60, C.lime, { foot: 312, label: 'work', size: 42 }); s.say(b, 720, 180, { right: false, size: 36 }); },
    alt: 'pixel art: moving day. two bots carry parcels along a path from an empty grey house marked agent to a bright one marked work',
  },
  '/vs/claude-cowork': {
    set: { sky: 'layers', G: 438, hills: [hill(660, 260, 36)], clouds: [[70, 40]] },
    draw: (s, b) => { s.r(648, 150, 24, 270, C.wood).box(660, 150, 36, C.bark, { foot: 420 }).box(660, 720, 24, C.bark, { foot: 168 }); s.r(318, 168, 6, 120, C.paper).r(930, 168, 6, 120, C.paper); s.box(320, 300, 30, C.gold, { foot: 312 }).box(992, 380, 30, C.gold, { foot: 312 }); s.tile('Claude Cowork', 130, 250, { foot: 284 }).prop('s-parcel', 100, 390, { foot: 286 }); row(s, [['pip', 'blue', 'happy', 104, 870], ['kit', 'violet', 'wink', 104, 990], ['mochi', 'pink', 'happy', 104, 1110]], 286); s.words('one task', 320, 336, 40).words('a standing team', 992, 336, 40).say(b, 700, 124, { size: 38 }); },
    alt: 'pixel art: a balance scale with a parcel and a tile saying Claude Cowork on one side, marked "one task", and three bots on the other, marked "a standing team"',
  },
  '/vs/grok-bot': {
    set: { sky: 'islands', G: 432, hills: [hill(330, 340, 36)] },
    draw: (s, b) => { const top = house(s, 330, 380, 210, C.cream, C.pink); [['pip', 'blue', 230], ['mochi', 'pink', 330], ['loaf', 'tangerine', 430]].forEach(([sh, c, x]) => s.r(x - 42, top + 36, 84, 84, C.sky).bot(sh, c, 'happy', 72, x, { foot: top + 120 })); s.r(294, top + 138, 72, 72, C.blue).sign('your computer', 330, { w: 290, h: 60, pole: 0, foot: 510, size: 38 }); const y = s.cloud(1000, 190, 520, 'lemon'); s.tile('Grok Bot', 150, 930, { foot: y + 24 }).prop('s-computer', 150, 1100, { foot: y + 24 }).sign('their cloud', 1000, { w: 240, h: 60, pole: 0, foot: 510, size: 38 }); s.say(b, 560, 112, { size: 36 }); },
    alt: 'pixel art: a house marked "your computer" with bots at its windows, and a cloud marked "their cloud" carrying a computer and a tile saying Grok Bot',
  },
  '/vs/lindy': {
    set: { sky: 'terraces', G: 438, clouds: [[80, 30]] },
    draw: (s, b) => { s.box(330, 500, 240, C.lilac, { foot: 390, lip: C.purple }).r(120, 390, 24, 54, C.bark).r(516, 390, 24, 54, C.bark); s.tile('Lindy', 110, 170, { foot: 354 }); [['pip', 'blue'], ['mochi', 'pink'], ['cheep', 'sun']].forEach(([sh, c], i) => s.bot(sh, c, 'happy', 78, 290 + i * 100, { foot: 354 })); s.words('# team', 330, 186, 42); [['hoot', 'violet', C.pink, 750], ['sprout', 'emerald', C.blue, 950], ['drip', 'coral', C.gold, 1150]].forEach(([sh, c, roof, x]) => { house(s, x, 150, 150, C.cream, roof); s.bot(sh, c, 'happy', 96, x, { foot: 440 }); }); s.say(b, 720, 130, { size: 36 }); },
    alt: 'pixel art: a shared board marked "# team" with a tile saying Lindy and three faces on it, and three little houses with one bot at each door',
  },
  '/vs/manus': {
    set: { sky: 'layers', G: 438, ground: 'meadow', clouds: [[1060, 30, 'pink']] },
    draw: (s, b) => { s.tile('Manus', 130, 100); [6, 5, 3, 1].forEach((n, i) => { for (let k = 0; k < n; k++) s.box(250 + i * 116, 96, 42, C.gold, { foot: 444 - k * 42, lip: C.lemon }); }); s.prop('p-chart', 150, 598, { foot: 398 }); s.r(708, 96, 12, 342, C.paper); s.bot('kit', 'violet', 'happy', 190, 850); s.paper(1000, 290, 110, 144, { rows: 4, rot: -4 }).paper(1110, 290, 110, 144, { rows: 4, hi: 2, rot: 3 }).paper(1220, 290, 110, 144, { rows: 4, hi: 0, rot: -3 }); s.say(b, 300, 180, { size: 36 }); },
    alt: 'pixel art: stacks of coins getting shorter from a tile saying Manus to a finished chart, and a purple cat bot with three briefs lined up, one after another',
  },
  '/vs/openclaw-vs-hermes-agent': {
    set: { sky: 'dunes', G: 438, ground: 'lilac', clouds: [] },
    draw: (s, b) => { s.tile('OpenClaw', 170, 330, { foot: 330 }); [[90, 150], [130, 360], [330, 110], [540, 160], [540, 370]].forEach(([x, y], i) => { s.trail([[330, 250], [x, y]], C.paper, 30); s.box(x, 108, 72, [C.blush, C.lime, C.lemon, C.lilac, C.sky][i], { foot: y + 36 }).r(x - 30, y - 6, 12, 12, C.ink).r(x - 6, y - 6, 12, 12, C.ink).r(x + 18, y - 6, 12, 12, C.ink); }); s.tile('OpenClaw', 170, 330, { foot: 330 }).words('reach', 330, 440, 44); s.r(654, 72, 12, 372, C.paper); [0, 1, 2].forEach((i) => s.prop('s-books', 106, 1060 + (i % 2) * 14, { foot: 440 - i * 90 })); s.tile('Hermes Agent', 130, 1066, { foot: 172 }).bot('hoot', 'violet', 'focus', 150, 800).bot('cheep', 'sun', 'look', 110, 1240).words('memory', 1060, 446, 44); s.say(b, 680, 270, { size: 32 }); },
    alt: 'pixel art: a tile saying OpenClaw wired to five chat bubbles, marked reach, and a tile saying Hermes Agent on a tall stack of books, marked memory',
  },
  '/vs/openclaw': {
    set: { sky: 'falls', G: 438, clouds: [[660, 30]] },
    draw: (s, b) => { s.tile('OpenClaw', 140, 110); s.r(228, 132, 60, 312, C.cream).r(492, 132, 60, 312, C.cream).box(390, 370, 66, C.cream, { foot: 144, lip: C.purple }); s.r(300, 156, 180, 288, C.bark); [0, 1, 2].forEach((i) => s.r(312 + i * 60, 168, 36, 264, C.wood)); s.lock(363, 270); s.words('one gateway', 390, 96, 36); [['mail', 'mochi', 'pink', false], ['files', 'pip', 'blue', true], ['bank', 'loaf', 'tangerine', false]].forEach(([n, sh, c, open], i) => { const x = 740 + i * 200; s.box(x, 160, 230, C.lilac).r(x - 54, 252, 108, 192, open ? C.night : C.purple); s.box(x, 130, 48, C.paper, { foot: 246, label: n, size: 34 }).lock(x - 27, 306, open).bot(sh, c, 'happy', 80, x + 74); }); s.say(b, 760, 176, { size: 36 }); },
    alt: 'pixel art: a tile saying OpenClaw before one big locked gate, and beside it three small doors marked mail, files and bank, each with its own lock and its own bot',
  },
  '/vs/poke': {
    set: { sky: 'layers', G: 438, clouds: [[60, 30, 'pink']] },
    draw: (s, b) => { s.prop('s-mobile', 400, 330, { foot: 462 }).tile('Poke', 100, 330, { foot: 204 }).box(300, 110, 54, C.paper, { foot: 282 }).box(350, 130, 54, C.lime, { foot: 354 }); s.words('a contact', 120, 300, 40); s.arrow(490, 234, C.paper, 12, true); s.arrow(700, 234, C.paper, 12); s.prop('s-mobile', 400, 990, { foot: 462 }); [['pip', 'blue'], ['kit', 'violet'], ['mochi', 'pink'], ['loaf', 'tangerine']].forEach(([sh, c], i) => s.bot(sh, c, 'happy', 72, 936 + (i % 2) * 108, { foot: 216 + Math.floor(i / 2) * 110 })); s.box(990, 160, 54, C.paper, { foot: 408 }); s.words('its own app', 1212, 300, 38); s.bot('starry', 'sun', 'look', 150, 645).say(b, 560, 170, { size: 38 }); },
    alt: 'pixel art: a yellow star bot between two phones. in one, Poke is a contact in a chat; in the other, four bots share an app of their own',
  },
  '/alternatives/muse': {
    set: { sky: 'lost', G: 426, water: [[560, 960]], ground: 'sand', clouds: [[620, 40]] },
    draw: (s, b) => { s.bot('tofu', 'violet', 'look', 170, 180, { flip: true }).prop('p-binoculars', 130, 340).bot('drip', 'blue', 'look', 120, 480, { flip: true }).say(b, 200, 210); s.tile('Muse', 180, 1090, { foot: 392 }).prop('p-bag', 150, 1240, { foot: 392 }); for (let i = 0; i < 7; i++) s.r(978 + i * 54, 366, 24, 84, C.paper).r(978 + i * 54, 354, 24, 12, C.pink); s.r(972, 384, 348, 18, C.paper); s.trail([[580, 480], [950, 480]], C.paper, 42); },
    alt: 'pixel art: two bots on a beach looking through binoculars across the water at a tile saying Muse behind a picket fence',
  },
  '/vs/grok-bot-vs-claude': {
    set: { sky: 'layers', G: 432, clouds: [[80, 40]] },
    draw: (s, b) => { s.tile('Grok Bot', 180, 200); s.box(410, 100, 72, C.ink, { foot: 380, label: 'vs', size: 42, ink: C.lemon }); ['Duet', 'Cowork', 'Code'].forEach((n, i) => { const x = 650 + i * 240; s.box(x, 200, 280, C.cream).r(x - 72, 246, 144, 192, [C.blush, C.lilac, C.lime][i]).box(x, 180, 60, C.paper, { foot: 228, label: n, size: 42 }).r(x + 36, 330, 12, 24, C.ink); }); s.box(890, 210, 66, C.paper, { foot: 140, label: 'Claude', size: 48 }); s.bot('kit', 'violet', 'look', 130, 530, { flip: true }).say(b, 540, 230, { right: true, size: 36 }); },
    alt: 'pixel art: a tile saying Grok Bot facing three doors under the name Claude, marked Duet, Cowork and Code, with a purple cat bot wondering which',
  },
  '/vs/grok-bot-vs-muse': {
    set: { sky: 'islands', G: 420, water: [[400, 480], [840, 920]], clouds: [[70, 30]] },
    draw: (s, b) => { s.tile('Muse', 140, 120).prop('p-bag', 170, 290).sign('errands', 200, { w: 180, h: 60, pole: 0, foot: 508 }); s.tile('Grok Bot', 140, 580, { foot: 250 }).r(500, 250, 320, 24, C.wood).r(516, 274, 24, 156, C.bark).r(780, 274, 24, 156, C.bark); row(s, [['pip', 'blue', 'focus', 100, 590], ['mochi', 'pink', 'focus', 100, 720]]); s.prop('p-chart', 150, 730, { foot: 254 }).sign('a team', 660, { w: 170, h: 60, pole: 0, foot: 508 }); s.tile('dots', 140, 1040).bot('drip', 'violet', 'big', 130, 1200).sign('in ChatGPT', 1120, { w: 240, h: 60, pole: 0, foot: 508 }); s.say(b, 110, 190, { size: 36 }); },
    alt: 'pixel art: three islands. Muse with a shopping bag is marked errands, Grok Bot with two bots at work is marked a team, and dots is marked in ChatGPT',
  },
  '/vs/openbot': {
    set: { sky: 'birches', G: 438, clouds: [[620, 30, 'pink']] },
    draw: (s, b) => { s.tile('OpenBot', 130, 100); s.box(400, 420, 384, C.lilac, { lip: C.purple }); for (let i = 0; i < 12; i++) pane(s, 256 + (i % 4) * 96, 96 + Math.floor(i / 4) * 72, i % 5 !== 3, 54); s.box(400, 230, 126, C.cream).words('badge in', 400, 330, 38).lock(376, 378); const top = house(s, 960, 240, 150, C.cream, C.pink); s.r(990, 354, 54, 90, C.blue); pane(s, 900, top + 36); s.bot('kit', 'violet', 'happy', 130, 1160).bot('mochi', 'pink', 'happy', 110, 790).say(b, 1160, 206, { right: true, size: 36 }); },
    alt: 'pixel art: a tall office with a door that says "badge in" beside a tile saying OpenBot, and a small pink-roofed house with two bots in the garden',
  },
  '/vs/openclaw-vs-claude': {
    set: { sky: 'terraces', G: 438, clouds: [[590, 40]] },
    draw: (s, b) => { let top = house(s, 300, 280, 180, C.cream, C.blue); s.r(270, 342, 66, 102, C.purple); pane(s, 210, top + 42); pane(s, 390, top + 42); s.tile('Claude', 120, 500).sign('to let', 110, { w: 150, h: 66, pole: 110, bg: C.lemon, size: 40 }); top = house(s, 900, 280, 180, C.cream, C.pink); s.r(870, 342, 66, 102, C.blue); pane(s, 810, top + 42); s.box(990, 72, 48, C.bark, { foot: 372, rot: 12 }); s.tile('OpenClaw', 120, 1200).box(1070, 100, 60, C.red).r(1046, 366, 48, 12, C.ink); s.bot('boxo', 'tangerine', 'look', 120, 650).say(b, 610, 186, { size: 34 }); },
    alt: 'pixel art: a tidy house with a "to let" sign and a tile saying Claude, and one with a patched wall, a toolbox and a tile saying OpenClaw, an orange bot between them',
  },
  '/vs/openmausbot': {
    set: { sky: 'birches', G: 438, hills: [hill(660, 300, 36)], clouds: [[70, 30]] },
    draw: (s, b) => { s.r(636, 240, 48, 186, C.bark).r(612, 402, 96, 24, C.bark).r(390, 240, 270, 30, C.bark).r(390, 180, 30, 90, C.bark).r(660, 240, 270, 30, C.bark).r(900, 180, 30, 90, C.bark); [[405, C.green, '#6adf97'], [915, C.grass, C.lime]].forEach(([x, c, d]) => { s.box(x, 300, 108, c, { foot: 204 }).box(x, 200, 72, d, { foot: 126 }); }); s.tile('OpenMausBot', 150, 405, { foot: 222 }).bot('kit', 'violet', 'happy', 140, 915, { foot: 206 }).sign('the original', 170, { w: 260, h: 72, pole: 70 }).sign('the fork', 1150, { w: 210, h: 72, pole: 70, bg: C.lime }); s.bot('pip', 'blue', 'look', 130, 480).bot('cheep', 'sun', 'happy', 120, 850).say(b, 560, 150, { size: 34 }); },
    alt: 'pixel art: one tree with two branches. a tile saying OpenMausBot sits on the one marked "the original", a purple cat bot on the one marked "the fork"',
  },
  '/vs/rakazo': {
    set: { sky: 'cliffs', G: 438, ground: 'sand', clouds: [[620, 30]] },
    draw: (s, b) => { s.tile('Rakazo', 140, 110); [[290, 0, C.blue], [470, 0, C.pink], [380, 1, C.lime], [380, 2, C.gold]].forEach(([x, k, c]) => { s.box(x, 168, 96, c, { foot: 444 - k * 96 }); [0, 1, 2, 3].forEach((i) => s.r(x - 60 + i * 36, 444 - k * 96 - 78, 12, 60, C.paper)); }); s.bot('loaf', 'tangerine', 'focus', 130, 640); s.laptop(980, { w: 330 }).bot('kit', 'violet', 'happy', 110, 1050, { foot: 392 }).bot('mochi', 'pink', 'happy', 120, 1230); s.say(b, 600, 214, { size: 38 }); },
    alt: 'pixel art: a stack of shipping containers beside a tile saying Rakazo, and on the other side of the sand a laptop with a purple cat bot already in it',
  },
  
  '/alternatives/openai-dots': {
    set: { sky: 'islands', G: 438, clouds: [[80, 40]] },
    draw: (s, b) => { s.tile('ChatGPT', 160, 170).trail([[260, 330], [420, 270]], C.paper, 30); const y = s.cloud(640, 170, 480, 'pink'); s.prop('s-computer', 150, 730, { foot: y + 24 }).tile('dots', 110, 560, { foot: y + 24 }); row(s, [['pip', 'blue', 'look', 150, 960, { flip: true }], ['mochi', 'pink', 'happy', 130, 1110], ['starry', 'sun', 'wink', 130, 1240]]); s.say(b, 940, 226); },
    alt: 'pixel art: a tile saying dots with a computer of its own on a cloud, tied to a tile saying ChatGPT below, and three bots on the grass looking up at it',
  },
  '/alternatives/claude-duet': {
    set: { sky: 'birches', G: 438, clouds: [[620, 30]] },
    draw: (s, b) => { s.box(330, 480, 48, C.wood, { foot: 390, lip: C.cream }).r(120, 390, 24, 54, C.bark).r(516, 390, 24, 54, C.bark).tile('Claude Duet', 150, 220, { foot: 348 }).bot('hearty', 'coral', 'happy', 150, 430, { foot: 348 }); s.prop('s-signpost', 270, 720); row(s, [['kit', 'violet', 'happy', 150, 930], ['loaf', 'tangerine', 'wink', 130, 1080], ['goo', 'mint', 'happy', 130, 1220]]); s.say(b, 900, 220); },
    alt: 'pixel art: one coral bot sharing a bench with a tile saying Claude Duet, a signpost, and three bots standing together on the other side',
  },
  // ---- guides ----
  '/guides/best-model-for-openclaw': {
    set: { sky: 'layers', G: 438, clouds: [[70, 40]] },
    draw: (s, b) => { [[430, 132, 'cheap', C.lilac], [660, 210, 'top', C.gold], [890, 90, 'local', C.blush]].forEach(([x, h, n, c]) => s.box(x, 228, h, c, { lip: C.paper, label: n, size: 48 })); s.bot('starry', 'sun', 'happy', 160, 660, { foot: 240 }).bot('loaf', 'tangerine', 'wink', 140, 430, { foot: 318 }).bot('boxo', 'emerald', 'open', 140, 890, { foot: 360 }); s.tile('OpenClaw', 150, 170).prop('p-magnifier', 200, 1120).say(b, 730, 116); },
    alt: 'pixel art: a winners\' podium with bots on the steps marked top, cheap and local, between a tile saying OpenClaw and a magnifying glass',
  },
  '/guides/self-hosted-ai-agent': {
    set: { sky: 'layers', G: 438, hills: [hill(640, 520, 36)], clouds: [[1080, 30, 'pink']] },
    draw: (s, b) => { s.prop('p-house', 270, 360).prop('s-server', 130, 660); s.bot('boxo', 'indigo', 'happy', 120, 660, { foot: s.at(660) - 110 }).bot('pip', 'blue', 'happy', 150, 890); for (let i = 0; i < 24; i++) { const x = 18 + i * 56; if (x > 960 && x < 1080) continue; s.r(x, 414, 24, 90, C.paper).r(x, 402, 24, 12, C.blush); } s.r(0, 438, 966, 18, C.paper).r(1080, 438, 240, 18, C.paper); s.r(1068, 300, 12, 204, C.wood); s.box(1150, 220, 84, C.lemon, { foot: 372, label: 'my yard', size: 44 }); s.say(b, 720, 170); },
    alt: 'pixel art: a little house and a server box with its light on, inside a white picket fence with an open gate and a sign saying "my yard", two bots at home there',
  },
  '/guides/chatgpt-scheduled-tasks': {
    set: { sky: 'sky', G: 444, clouds: [] },
    draw: (s, b) => { s.box(560, 900, 30, C.wood, { foot: 390, lip: C.bark }).r(150, 390, 24, 60, C.bark).r(942, 390, 24, 60, C.bark); for (let i = 0; i < 5; i++) { const x = 200 + i * 180; s.box(x, 156, 180, i < 3 ? C.cream : '#8fdcfb', { foot: 360 }); if (i < 3) s.prop('s-clock', 120, x, { foot: 344 }); } s.bot('mochi', 'pink', 'happy', 120, 740, { foot: 354 }).bot('loaf', 'tangerine', 'sleepy', 130, 1080).zzz(1120, 268, C.paper).prop('s-clock', 90, 1210).say(b, 760, 156, { size: 38 }); },
    alt: 'pixel art: a shelf with room for five clocks. three slots are taken, a pink bot sits in a free one, and a paused clock rests on the grass',
  },
  '/guides/claude-cowork-pricing': {
    set: { sky: 'terraces', G: 438, clouds: [[80, 30]] },
    draw: (s, b) => { [[250, 170, 210, 'pro', C.lime], [560, 200, 280, 'max', C.lemon], [900, 230, 350, 'ultra', C.blush]].forEach(([x, w, h, n, c], i) => { jar(s, x, w, h, [0.3, 0.55, 0.85][i], c); s.bot('kit', 'violet', ['open', 'happy', 'wink'][i], 110, x, { foot: 438 }).box(x, 130, 54, C.paper, { foot: 506, label: n, size: 40 }); }); s.prop('p-receipt', 250, 1150).say(b, 640, 116, { right: true, size: 38 }); },
    alt: 'pixel art: the same purple cat bot in three jars marked pro, max and ultra, each bigger jar holding more to use, beside a long receipt',
  },
  '/guides/gemini-scheduled-actions': {
    set: { sky: 'layers', G: 438, clouds: [[560, 20]] },
    draw: (s, b) => { s.r(48, 132, 12, 310, C.wood).r(1026, 132, 12, 310, C.wood).r(48, 150, 984, 6, C.paper); for (let i = 0; i < 10; i++) s.paper(102 + i * 97, 162, 78, 102, { rows: 3, hi: i % 3 }).r(96 + i * 97, 144, 12, 24, [C.pink, C.gold, C.lime][i % 3]); s.bot('hop', 'sky', 'happy', 160, 560).prop('s-clock', 130, 260).bot('pip', 'blue', 'look', 130, 1180, { flip: false }).say(b, 640, 366, { size: 38 }); },
    alt: 'pixel art: ten small papers pegged on one washing line, all of its room taken, with a blue rabbit bot underneath and a clock',
  },
  '/guides/grok-bot-pricing': {
    set: { sky: 'layers', G: 438, clouds: [[90, 40, 'pink']] },
    draw: (s, b) => { s.tile('Grok Bot', 150, 130); s.box(480, 380, 330, C.cream, { foot: 444 }).r(318, 150, 324, 216, C.paper).r(318, 150, 276, 216, C.pink); [0, 1, 2, 3, 4, 5, 6].forEach((i) => s.r(318 + i * 54, 150, 6, 216, C.cream)); s.words('this week', 480, 384, 42); s.r(648, 240, 36, 30, C.purple).r(684, 240, 12, 150, C.purple); s.bot('loaf', 'tangerine', 'sleepy', 160, 830).zzz(900, 240, C.paper); s.prop('s-coins', 170, 1090).say(b, 640, 100, { right: false, size: 38 }); },
    alt: 'pixel art: a tank marked "this week" nearly used up beside a tile saying Grok Bot, an orange bot resting until it refills, and a coin purse',
  },
  '/guides/grok-tasks': {
    set: { sky: 'islands', G: 444, hills: [hill(230, 260, 24)] },
    draw: (s, b) => { const y = s.cloud(760, 150, 780, 'pink'); [560, 720, 880].forEach((x) => s.prop('s-clock', 110, x, { foot: y + 30 })); s.bot('kit', 'violet', 'focus', 130, 1020, { foot: y + 30, flip: true }); s.r(714, 318, 6, 60, C.ink).paper(716, 366, 96, 96, { rows: 3 }); s.prop('p-laptop', 190, 230).bot('mochi', 'pink', 'happy', 120, 420).trail([[540, 474], [690, 474]], C.paper, 36).prop('s-mobile', 150, 1000).say(b, 1050, 122, { size: 36, right: false }); },
    alt: 'pixel art: a purple cat bot minding a row of clocks up on a cloud, one report lowered on a string, and a closed laptop on the grass below',
  },
  '/guides/is-openclaw-safe': {
    set: { sky: 'falls', G: 438, clouds: [[1060, 20, 'pink']] },
    draw: (s, b) => { s.tile('OpenClaw', 150, 130); s.box(560, 560, 378, C.lilac, { lip: C.purple }); [['version', true], ['who can ask', true], ['skills', true], ['its computer', false]].forEach(([n, ok], i) => { const y = 96 + i * 84; s.box(520, 420, 66, C.paper, { foot: y + 66 }).words(n, 496, y + 14, 38).lock(762, y + 6, !ok, 6, ok ? C.gold : C.red); }); s.bot('bruin', 'emerald', 'big', 180, 970, { flip: false }).prop('p-magnifier', 200, 1130).say(b, 1000, 220, { size: 38, right: false }); },
    alt: 'pixel art: a gate with four locks marked version, who can ask, skills and its computer, three shut and the last one open, a tile saying OpenClaw and a green bot inspecting',
  },
  '/guides/move-from-grok-bot': {
    set: { sky: 'islands', G: 420, water: [[330, 930]], clouds: [[80, 30]] },
    draw: (s, b) => { s.tile('Grok Bot', 150, 130).prop('p-bubbles', 110, 266); s.box(640, 440, 72, C.wood, { foot: 510, lip: C.bark }).r(624, 180, 12, 264, C.bark).box(720, 168, 150, C.lemon, { foot: 342 }).prop('s-notebook', 74, 520, { foot: 446 }).prop('s-parcel', 96, 800, { foot: 446 }).bot('pip', 'blue', 'happy', 130, 640, { foot: 446, flip: true }); s.prop('p-house', 250, 1140).bot('kit', 'violet', 'happy', 120, 985).say(b, 590, 170, { size: 38, right: false }); },
    alt: 'pixel art: a blue bot sailing its notebook and a parcel from a tile saying Grok Bot, where the old chats stay, to a little house where a purple cat bot waits',
  },
  '/guides/uninstall-openclaw': {
    set: { sky: 'layers', G: 438, clouds: [[600, 30]] },
    draw: (s, b) => { s.prop('s-parcel', 170, 150).prop('p-shield', 100, 270).box(180, 210, 54, C.paper, { foot: 508, label: '1 back up', size: 38 }); s.arrow(338, 330, C.paper, 9); s.box(560, 270, 162, C.cream).box(560, 306, 36, C.purple, { foot: 240, rot: -12 }).tile('OpenClaw', 130, 560, { foot: 330, rot: 8 }).box(560, 270, 120, C.cream, { lip: C.wood }).box(560, 240, 54, C.lemon, { foot: 508, label: '2 uninstall', size: 38 }); s.arrow(758, 330, C.paper, 9); s.r(870, 330, 210, 108, C.night).r(888, 348, 90, 12, C.lime).r(888, 378, 130, 12, C.lime).box(975, 300, 54, C.blush, { foot: 508, label: '3 the command', size: 38 }); s.bot('hop', 'emerald', 'focus', 160, 1190, { flip: true }).say(b, 170, 200, { size: 38 }); },
    alt: 'pixel art: three steps in a row: a wrapped backup with a shield, a tile saying OpenClaw going into a box, and a small terminal window, with a green bot tidying up',
  },
};

export const STORIES = { ...WORK, ...CLAW_SCENES, ...CODEX_SCENES, ...GOOGLE_SCENES, ...DUELS, ...DESKS, ...ROUTINE_SCENES };
Object.assign(OWN, PLANS, SEARCHED, STORIES);

// a price or a limit changes sooner than a picture is redrawn, so a bubble that carries one gives way to the scene's own words
const words = (path, bubble) => (/[\d$€£¥%]/.test(bubble || '') ? OWN[path].say || '' : bubble || OWN[path].say || '');
export function ownScene(path) { return OWN[path] || null; }
export function ownHtml(path, bubble, art) { const o = OWN[path], s = stage({ seed: path, ...o.set }); o.draw(s, words(path, bubble)); return s.html(art); }
export const ownAlt = (path, bubble) => { const b = words(path, bubble), { alt } = OWN[path]; return alt + (b && !alt.includes(`"${b}"`) ? `. a bubble says "${b}"` : ''); };
