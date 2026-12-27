// the heroes, set by hand, of the pages people search for most (the backlog of december 2026). each is one idea of its own,
// so it never comes out of compose.mjs. drawn before some of the records were written: a page whose words end up saying
// something else should get a new scene here. merged into own-scenes.mjs
import { C } from './stage.mjs';
import { house, pane, coins, shop, door, belt, board, tag, gate } from './pieces.mjs';

const lines = (s, x, y, list) => list.forEach(([w, c], i) => s.r(x, y + i * 28, w, 12, c));
const table = (s, x, w, top) => { const g = s.at(x) + 6; s.box(x, w, 36, C.wood, { foot: top + 32, lip: C.cream }).r(x - w / 2 + 24, top + 32, 24, g - top - 32, C.bark).r(x + w / 2 - 48, top + 32, 24, g - top - 32, C.bark); return top; };

export const SEARCHED = {
  '/vs/claude-vs-chatgpt': {
    set: { sky: 'layers', G: 438, clouds: [[60, 20]] }, say: 'what are you making?',
    draw: (s, b) => { for (let i = 0; i < 7; i++) s.box(290 + (i % 2 ? 8 : -6), 230, 36, i % 3 ? C.paper : C.lemon, { foot: 444 - i * 36, lip: C.grey }); s.bot('boxo', 'tangerine', 'focus', 150, 290, { foot: 200 }).paper(480, 300, 120, 144, { rows: 4, hi: 0, rot: 4 }).box(330, 190, 60, C.lemon, { foot: 508, label: 'Claude', size: 44 }); s.r(654, 130, 12, 314, C.paper); s.r(850, 130, 18, 314, C.bark).r(1090, 130, 18, 314, C.bark).box(979, 330, 230, C.paper, { foot: 380 }).r(814, 380, 330, 18, C.wood).prop('s-palette', 120, 1200).bot('pip', 'blue', 'happy', 130, 760).box(990, 240, 60, C.blush, { foot: 508, label: 'ChatGPT', size: 44 }).say(b, 660 - b.length * 9 - 30, 108, { size: 36 }); },
    alt: 'pixel art: an orange bot on a tall stack of notes with one neat page beside it, marked Claude, and a blue bot at a big blank canvas with a palette, marked ChatGPT',
  },
  '/alternatives/chatgpt': {
    set: { sky: 'cliffs', G: 444, ground: 'sand', clouds: [[1080, 16]] }, say: 'which platform?',
    draw: (s, b) => { s.r(250, 60, 18, 390, C.bark).r(830, 60, 18, 390, C.bark).box(550, 640, 300, C.night, { foot: 372, lip: C.ink }); s.words('leaving ChatGPT', 550, 96, 42, C.lemon); [['Claude', C.lime], ['Gemini', C.sky], ['Perplexity', C.blush]].forEach(([n, c], i) => { const y = 162 + i * 64; s.raw(`<span class="words" style="left:266px;top:${y}px;width:auto;font-size:40px;color:${C.paper}">${n}</span>`).box(780, 76, 48, c, { foot: y + 46, label: String.fromCharCode(97 + i), size: 36 }); }); s.bot('mochi', 'pink', 'look', 160, 1010, { flip: true }).prop('p-briefcase', 120, 1160).bot('goo', 'mint', 'happy', 100, 110).say(b, 910, 230, { size: 38 }); },
    alt: 'pixel art: a station departures board headed "leaving ChatGPT", with trains to Claude, Gemini and Perplexity, and a pink bot with a suitcase reading it',
  },
  '/guides/claude-code-dangerously-skip-permissions': {
    set: { sky: 'terraces', G: 420, clouds: [[70, 20]] },
    draw: (s, b) => { s.box(720, 900, 120, '#fbe6b0', { foot: 480 }); s.box(700, 260, 70, C.red, { foot: 424 }).box(800, 90, 40, C.red, { foot: 366 }).bot('boxo', 'tangerine', 'big', 130, 680, { foot: 372 }); [610, 790].forEach((x) => s.box(x, 66, 66, C.ink, { foot: 450 }).r(x - 9, 408, 18, 18, C.grey)); [[470, 340], [440, 372], [480, 404]].forEach(([x, y], i) => s.r(x - i * 20, y, 70, 12, C.paper)); for (let i = 0; i < 17; i++) s.r(276 + i * 54, 420, 24, 96, C.paper).r(276 + i * 54, 408, 24, 12, C.pink); s.r(270, 450, 900, 18, C.paper); s.tile('Claude Code', 140, 130, { foot: 430 }).box(1040, 230, 66, C.lemon, { foot: 330, label: 'no brakes', size: 42, rot: 4 }).say(b, 820, 200, { size: 36 }); },
    alt: 'pixel art: an orange bot racing a little red car marked "no brakes", kept inside a fenced yard, beside a tile saying Claude Code',
  },
  '/vs/grok-vs-chatgpt': {
    set: { sky: 'dunes', G: 438, ground: 'lilac', clouds: [[600, 20]] },
    draw: (s, b) => { [[340, 'Grok', C.blue], [980, 'ChatGPT', C.pink]].forEach(([x, n, c], i) => { s.box(x, 460, 280, c, { foot: 410 }).box(x, 390, 210, i ? C.cream : C.sky, { foot: 380 }).r(x - 150, 396, 24, 48, C.bark).r(x + 126, 396, 24, 48, C.bark).box(x, n.length * 24 + 60, 60, C.paper, { foot: 508, label: n, size: 44 }); }); s.prop('p-megaphone', 120, 270, { foot: 364 }).prop('p-newspaper', 110, 430, { foot: 364 }).prop('s-palette', 120, 900, { foot: 364 }).prop('p-bubbles', 110, 1060, { foot: 364 }); s.bot('starry', 'sun', 'look', 130, 660).say(b, 660 - b.length * 9 - 30, 104, { size: 36 }); },
    alt: 'pixel art: two television sets side by side, Grok showing a megaphone and a newspaper, ChatGPT showing a paint palette and chat bubbles, and a yellow star bot watching both',
  },
  '/vs/claude-sonnet-vs-opus': {
    set: { sky: 'birches', G: 438, clouds: [[1060, 20, 'pink']] },
    draw: (s, b) => { s.bot('hop', 'sky', 'happy', 150, 330); [0, 1, 2].forEach((i) => s.prop('s-parcel', 78, 330 + (i % 2 ? 10 : -6), { foot: 270 - i * 66 })); s.box(330, 210, 60, C.lemon, { foot: 508, label: 'Sonnet', size: 44 }); s.r(654, 100, 12, 344, C.paper); s.bot('loaf', 'indigo', 'focus', 230, 960).box(960, 420, 150, C.grey, { foot: 258, lip: C.paper, label: 'the hard one', size: 44 }).box(960, 180, 60, C.lilac, { foot: 508, label: 'Opus', size: 44 }).say(b, 420, 92, { size: 32 }); },
    alt: 'pixel art: a small quick bot marked Sonnet balancing three everyday parcels, and a big one marked Opus lifting a single heavy block that says "the hard one"',
  },
  '/guides/claude-api-pricing': {
    set: { sky: 'sky', G: 444, clouds: [[80, 20]] }, say: 'words in, words out',
    draw: (s, b) => { const y = belt(s, 660, 1040); s.box(660, 220, 230, C.purple, { foot: y + 4, lip: C.lilac }).tile('Claude', 120, 660, { foot: y - 50 }); [230, 330, 430].forEach((x, i) => s.box(x, 72, 54, [C.lemon, C.blush, C.lemon][i], { foot: y + 2 })); [880, 990, 1100].forEach((x, i) => s.box(x, 72, 54, [C.lime, C.sky, C.lime][i], { foot: y + 2 })); s.box(300, 110, 54, C.paper, { foot: 508, label: 'in', size: 42 }).box(1000, 130, 54, C.paper, { foot: 508, label: 'out', size: 42 }); coins(s, 130, 2, { w: 80 }); coins(s, 1220, 5, { w: 80 }); s.say(b, 800, 150, { size: 36 }); },
    alt: 'pixel art: blocks riding a belt into a machine marked Claude and out the other side, with a short pile of coins at "in" and a taller one at "out"',
  },
  '/vs/claude-vs-gemini': {
    set: { sky: 'islands', G: 438, clouds: [[80, 16]] },
    draw: (s, b) => { const photo = (x, y, k = 1) => { s.box(x, 230 * k, 180 * k, C.paper, { foot: y + 180 * k }).r(x - 100 * k, y + 15 * k, 200 * k, 150 * k, C.sky).r(x - 100 * k, y + 110 * k, 200 * k, 55 * k, C.lime).r(x + 40 * k, y + 30 * k, 36 * k, 36 * k, C.gold); return s.bot('sprout', 'emerald', 'happy', 70 * k, x - 30 * k, { foot: y + 146 * k }); }; photo(660, 236); s.bot('boxo', 'tangerine', 'focus', 150, 440).paper(270, 260, 130, 170, { rows: 5, rot: -4 }).box(330, 190, 60, C.lemon, { foot: 508, label: 'Claude', size: 44 }); s.r(1000, 100, 15, 344, C.bark).r(1200, 100, 15, 344, C.bark); photo(1107, 130, 1.15); s.r(975, 340, 266, 15, C.wood).prop('s-palette', 100, 1080).bot('drip', 'blue', 'happy', 140, 890).box(1040, 200, 60, C.sky, { foot: 508, label: 'Gemini', size: 44 }).say(b, 660 - b.length * 9 - 30, 200, { size: 36 }); },
    alt: 'pixel art: a photo in the middle, an orange bot marked Claude writing down what is in it, and a blue bot marked Gemini painting a picture of its own on an easel',
  },
  '/vs/perplexity-vs-chatgpt': {
    set: { sky: 'pond', G: 438, clouds: [[60, 20]] },
    draw: (s, b) => { s.box(300, 420, 300, C.wood, { foot: 444, lip: C.bark }); [0, 1].forEach((r) => { s.r(108, 170 + r * 136, 384, 120, C.cream); for (let i = 0; i < 9; i++) { const h = 78 + ((i * 5 + r * 3) % 3) * 12; s.r(116 + i * 42, 288 + r * 136 - h, 30, h, [C.pink, C.blue, C.gold, C.lime, C.purple][(i + r) % 5]).r(122 + i * 42, 288 + r * 136 - h - 14, 18, 14, C.red); } }); s.prop('p-magnifier', 190, 540, { rot: 8 }).box(300, 260, 60, C.paper, { foot: 508, label: 'Perplexity', size: 42 }); s.prop('p-chart', 290, 960).prop('s-palette', 130, 1130).bot('mochi', 'pink', 'happy', 130, 790).box(960, 220, 60, C.paper, { foot: 508, label: 'ChatGPT', size: 42 }).say(b, 640, 150, { size: 36 }); },
    alt: 'pixel art: a bookcase where every book has a red marker, with a magnifying glass, marked Perplexity, and an easel and a palette with a pink bot, marked ChatGPT',
  },
  '/vs/copilot-vs-chatgpt': {
    set: { sky: 'terraces', G: 438, clouds: [[620, 16]] },
    draw: (s, b) => { s.box(350, 480, 370, C.lilac, { foot: 444, lip: C.purple }); [['p-chart', 230], ['p-folder', 350], ['s-mailbox', 470]].forEach(([p, x], i) => s.r(x - 54, 110, 108, 120, C.cream).prop(p, 96, x, { foot: 226 })); s.r(176, 262, 348, 150, C.cream).box(350, 250, 24, C.wood, { foot: 390 }).bot('pip', 'blue', 'focus', 96, 350, { foot: 370 }).box(350, 200, 60, C.paper, { foot: 508, label: 'Copilot', size: 42 }); shop(s, 980, 340, 230, 'ChatGPT', { c: C.pink }); s.bot('mochi', 'pink', 'happy', 90, 980, { foot: 372 }).bot('cheep', 'sun', 'look', 130, 720).bot('egg', 'mint', 'look', 90, 1230).say(b, 640, 136, { size: 36 }); },
    alt: 'pixel art: an office cut open to show a chart, a folder and a mailbox upstairs and a blue bot at a desk below, marked Copilot, and an open kiosk outside marked ChatGPT',
  },
  '/guides/claude-code-status': {
    set: { sky: 'night', G: 438, hills: [[880, 380, 60]] }, say: 'is it just me?',
    draw: (s, b) => { const f = s.at(880) + 6; [[150, 0], [138, 60], [126, 120], [114, 180]].forEach(([w, up], i) => s.box(880, w, 66, i % 2 ? C.red : C.paper, { foot: f - up })); s.box(880, 150, 18, C.ink, { foot: f - 240 }).r(844, f - 306, 72, 66, C.lemon).box(880, 110, 30, C.red, { foot: f - 300 }); [[-1, 0], [-1, 1]].forEach(([, k]) => { for (let i = 0; i < 9; i++) s.r(780 - i * 60, f - 300 + (k ? 20 + i * 14 : -i * 8), 40, 12, C.lemon); }); s.laptop(330, { w: 260 }).bot('boo', 'violet', 'look', 150, 540).tile('Claude Code', 130, 120).say(b, 420, 196, { size: 38 }); },
    alt: 'pixel art at night: a red and white lighthouse sweeping its beam over a purple ghost bot at a laptop, beside a tile saying Claude Code',
  },
  '/guides/install-codex-cli': {
    set: { sky: 'falls', G: 438, clouds: [[1040, 16]] },
    draw: (s, b) => { s.window(480, 70, 640, 330, { page: C.night, bar: C.blue }); s.raw(`<span class="words" style="left:196px;top:130px;width:auto;font-size:44px;color:${C.lime}">install codex</span>`); lines(s, 198, 210, [[330, '#5b6bb0'], [240, '#5b6bb0'], [400, '#5b6bb0'], [180, C.lime]]); s.box(1010, 260, 150, C.paper, { foot: 444, lip: C.grey }).words('enter', 1010, 320, 44).grid(['.......##', '.......##', '..#....##', '.##....##', '#########', '#########', '.##......', '..#......'], 6, 983, 378, { '#': C.ink }).bot('drip', 'blue', 'happy', 150, 1010, { foot: 300 }).say(b, 860, 116, { size: 36 }); },
    alt: 'pixel art: a terminal window with "install codex" typed in it, and a blue bot sitting on one big enter key',
  },
  '/vs/perplexity-vs-claude': {
    set: { sky: 'cliffs', G: 438, clouds: [[600, 16, 'pink']] },
    draw: (s, b) => { const k = board(s, 320, 480, 330, { head: C.bark, c: '#e9c79a' }); const pins = [[90, 60], [230, 110], [380, 60], [130, 210], [330, 220]]; pins.forEach(([x, y], i) => { if (i) s.trail([[k.left + pins[i - 1][0], k.top + pins[i - 1][1]], [k.left + x, k.top + y]], C.red, 16); }); pins.forEach(([x, y], i) => s.box(k.left + x, 90, 66, [C.paper, C.lemon, C.paper, C.sky, C.paper][i], { foot: k.top + y + 33 })); s.box(320, 260, 60, C.paper, { foot: 508, label: 'Perplexity', size: 42 }); const top = table(s, 980, 460, 330); s.paper(900, top - 170, 140, 170, { rows: 5 }).bot('boxo', 'tangerine', 'focus', 150, 1060, { foot: top + 6 }).box(980, 190, 60, C.paper, { foot: 508, label: 'Claude', size: 42 }).bot('tofu', 'violet', 'look', 130, 660).say(b, 590, 116, { size: 34 }); },
    alt: 'pixel art: a pinboard of notes joined by red string, marked Perplexity, and an orange bot writing one long page at a desk, marked Claude',
  },
  '/guides/install-claude-code': {
    set: { sky: 'layers', G: 444, hills: [[660, 240, 48]], clouds: [[80, 20]] },
    draw: (s, b) => { [['Mac', 150, C.blush, 250], ['Windows', 350, C.sky, 420], ['Linux', 1130, C.lemon, 900]].forEach(([n, x, c]) => s.sign(n, x, { w: n.length * 24 + 70, h: 72, pole: 110, bg: c, size: 42 })); s.trail([[210, 474], [560, 450]], C.paper, 34).trail([[1080, 474], [760, 450]], C.paper, 34); door(s, 660, 220, 250, C.purple, 'Claude Code', { size: 40, open: true }); s.bot('boxo', 'tangerine', 'happy', 110, 676, { foot: s.at(660) + 8 }).bot('hop', 'sky', 'happy', 120, 470, { flip: true }).bot('goo', 'mint', 'happy', 110, 900).say(b, 820, 190, { size: 36 }); },
    alt: 'pixel art: paths from signs saying Mac, Windows and Linux all leading to one open door marked Claude Code, with an orange bot waiting inside',
  },
  '/guides/update-claude-code': {
    set: { sky: 'cliffs', G: 426, clouds: [[100, 16]] }, say: 'good as new',
    draw: (s, b) => { s.r(0, 456, 1320, 48, '#8b8aa0'); for (let i = 0; i < 14; i++) s.r(20 + i * 96, 474, 48, 12, C.paper); s.box(660, 420, 300, C.blue, { foot: 462, lip: C.deep }).r(480, 230, 360, 228, C.night).box(660, 280, 66, C.paper, { foot: 226, label: 'update', size: 46 }); [510, 600, 690, 780].forEach((x, i) => s.box(x, 48, 170, [C.pink, C.gold][i % 2], { foot: 420 })); [[430, 250], [400, 330], [890, 260], [930, 340]].forEach(([x, y]) => s.box(x, 36, 36, C.paper, { foot: y })); s.bot('boxo', 'coral', 'sleepy', 150, 250, { foot: 466 }).box(280, 60, 36, '#c4976a', { foot: 440, rot: 20 }).bot('boxo', 'tangerine', 'happy', 160, 1070, { foot: 466 }).grid(['..#..', '..#..', '#####', '..#..', '..#..'], 9, 1160, 270, { '#': C.lemon }).tile('Claude Code', 120, 90, { foot: 440 }).say(b, 960, 220, { size: 38 }); },
    alt: 'pixel art: a tired, patched bot rolling into a wash tunnel marked "update" and coming out the other side bright and shining, beside a tile saying Claude Code',
  },
  '/guides/ai-agents-for-business': {
    set: { sky: 'layers', G: 438, clouds: [[1080, 20]] },
    draw: (s, b) => { shop(s, 330, 440, 300, 'open', { c: C.pink, size: 46 }); s.bot('mochi', 'pink', 'happy', 110, 260, { foot: 372 }).prop('s-parcel', 90, 420, { foot: 372 }); const top = table(s, 800, 340, 340); s.prop('s-phone', 90, 730, { foot: top + 4 }).bot('pip', 'blue', 'happy', 120, 860, { foot: top + 4 }); s.prop('s-books', 60, 1120).prop('p-receipt', 150, 1210).bot('hoot', 'violet', 'focus', 140, 1090, { foot: 392 }).say(b, 640, 190, { size: 36 }); },
    alt: 'pixel art: a shop marked open with a pink bot at the counter, a blue bot answering the phone and a purple one doing the books',
  },
  '/guides/reduce-claude-code-token-usage': {
    set: { sky: 'layers', G: 444, hills: [[1080, 330, 150]], clouds: [[90, 20, 'pink']] }, say: 'leave that one here',
    draw: (s, b) => { [[230, 0], [250, 1], [222, 2]].forEach(([x, k]) => s.prop('s-books', 84, x, { foot: 452 - k * 80 })); s.prop('s-computer', 120, 400).box(300, 280, 60, C.paper, { foot: 508, label: 'not needed', size: 40 }); s.bot('hop', 'emerald', 'happy', 170, 640, { flip: true }).prop('p-bag', 100, 740, { foot: 420 }).trail([[790, 440], [900, 370], [1000, 300]], C.paper, 34).r(1076, s.at(1080) - 110, 9, 116, C.ink).box(1122, 84, 54, C.red, { foot: s.at(1080) - 56 }).tile('Claude Code', 120, 90, { foot: 200 }).say(b, 480, 200, { size: 36 }); },
    alt: 'pixel art: a green bot setting off up a hill with one small bag, leaving a heap of books and a computer behind marked "not needed", beside a tile saying Claude Code',
  },
  '/vs/claude-fable-vs-opus': {
    set: { sky: 'sky', G: 456, hills: [[360, 330, 130], [960, 380, 250]], clouds: [[560, 30]] },
    draw: (s, b) => { [[360, 'Opus', C.lilac, 'hoot', 'violet'], [960, 'Fable', C.lemon, 'starry', 'sun']].forEach(([x, n, c, sh, col]) => { const f = s.at(x) + 6; s.bot(sh, col, 'happy', 130, x, { foot: f }).r(x + 90, f - 150, 9, 150, C.ink).box(x + 170, 160, 66, c, { foot: f - 88, label: n, size: 44 }); }); s.trail([[60, 470], [300, 350]], C.paper, 34).trail([[640, 460], [860, 260]], C.paper, 34).bot('hop', 'emerald', 'look', 100, 630).say(b, 120, 150, { size: 36 }); },
    alt: 'pixel art: two hills with a bot and a flag on each, the lower one marked Opus and the taller one marked Fable, and a green bot at the bottom choosing a path',
  },
  '/guides/claude-code-agent-teams': {
    set: { sky: 'lost', G: 420, water: [[0, 1320]], clouds: [[120, 20]] },
    draw: (s, b) => { s.box(640, 860, 84, C.wood, { foot: 500, lip: C.bark }).box(1070, 90, 60, C.wood, { foot: 470, rot: -18 }); [[330, 'pip', 'blue'], [470, 'mochi', 'pink'], [610, 'goo', 'mint'], [750, 'cheep', 'sun']].forEach(([x, sh, c]) => s.bot(sh, c, 'focus', 110, x, { foot: 430 }).raw(`<i style="left:${x + 10}px;top:400px;width:12px;height:130px;background:${C.cream};rotate:28deg"></i>`)); s.bot('boxo', 'tangerine', 'big', 150, 950, { foot: 430 }).prop('p-megaphone', 84, 1070, { foot: 370, flip: true }).tile('Claude Code', 130, 120, { foot: 330 }).say(b, 700, 210, { size: 36 }); },
    alt: 'pixel art: four bots rowing one boat in time while an orange bot calls the stroke through a megaphone, with a tile saying Claude Code',
  },
  '/guides/use-claude-code-free': {
    set: { sky: 'terraces', G: 438, hills: [[960, 300, 48]], clouds: [[70, 20]] }, say: 'powered at home',
    draw: (s, b) => { const f = s.at(960) + 6; s.box(960, 130, 210, C.cream, { foot: f }).box(960, 160, 36, C.pink, { foot: f - 200 }).r(936, f - 78, 48, 78, C.blue); [45, 135, 225, 315].forEach((r) => s.raw(`<i style="left:948px;top:${f - 350}px;width:24px;height:140px;background:${C.paper};transform-origin:50% 100%;rotate:${r}deg"></i>`)); s.box(960, 36, 36, C.ink, { foot: f - 194 }); s.trail([[880, f - 20], [700, 470], [470, 470]], C.ink, 16); s.laptop(360, { w: 270 }).bot('boxo', 'tangerine', 'happy', 140, 590).tile('Claude Code', 130, 120).say(b, 420, 220, { size: 38 }); },
    alt: 'pixel art: a windmill on a hill with a cable running down to an orange bot\'s laptop, beside a tile saying Claude Code',
  },
  '/guides/claude-code-router': {
    set: { sky: 'birches', G: 438, ground: 'lemon', clouds: [[1040, 16]] }, say: 'this one goes cheap',
    draw: (s, b) => { s.box(420, 300, 150, C.purple, { foot: 250, lip: C.lilac }).tile('Claude Code', 110, 420, { foot: 230 }); [[620, 'big', C.lime], [820, 'cheap', C.blush], [1020, 'local', C.sky]].forEach(([x, n, c], i) => { s.raw(`<i style="left:560px;top:206px;width:${[132, 306, 500][i]}px;height:18px;background:${C.bark};transform-origin:0 50%;rotate:${[46, 18, 11][i]}deg"></i>`).box(x + 30, 160, 130, c, { foot: 444, lip: C.paper }).words(n, x + 30, 372, 42); }); s.box(600, 54, 42, C.lemon, { foot: 246, rot: 40 }).box(890, 54, 42, C.lemon, { foot: 276, rot: 11 }); s.bot('pip', 'blue', 'focus', 150, 190).box(330, 60, 48, C.lemon, { foot: 444 }).box(400, 60, 48, C.lemon, { foot: 444 }).say(b, 760, 130, { size: 36 }); },
    alt: 'pixel art: a sorting machine marked Claude Code sending small parcels down three chutes into bins marked big, cheap and local, with a blue bot feeding it',
  },
  '/vs/grok-vs-claude': {
    set: { sky: 'islands', G: 438, clouds: [[620, 16, 'pink']] },
    draw: (s, b) => { s.box(320, 360, 60, C.wood, { foot: 444, lip: C.cream }).prop('p-megaphone', 190, 380, { foot: 390 }).bot('pip', 'blue', 'big', 150, 210, { foot: 390 }); [[540, 210], [570, 270], [540, 330]].forEach(([x, y]) => s.r(x, y, 48, 12, C.paper)); s.box(320, 150, 60, C.paper, { foot: 508, label: 'Grok', size: 44 }); house(s, 980, 400, 230, C.cream, C.purple); s.r(810, 250, 340, 180, '#f6e2bd').bot('boxo', 'tangerine', 'focus', 120, 900, { foot: 432 }).prop('s-books', 70, 1060, { foot: 434 }).paper(1040, 262, 90, 100, { rows: 3 }).box(980, 190, 60, C.paper, { foot: 508, label: 'Claude', size: 44 }).say(b, 560, 130, { size: 36 }); },
    alt: 'pixel art: a blue bot on a stage with a megaphone, marked Grok, and an orange bot in a quiet reading room full of books, marked Claude',
  },
  '/vs/claude-vs-copilot': {
    set: { sky: 'falls', G: 438, ground: 'lilac', clouds: [[1080, 16]] },
    draw: (s, b) => { const a = table(s, 320, 460, 330); s.paper(220, a - 150, 130, 150, { rows: 4 }).paper(360, a - 180, 130, 180, { rows: 5, hi: 3 }).bot('boxo', 'tangerine', 'focus', 130, 490, { foot: a + 6 }).box(320, 190, 60, C.lemon, { foot: 508, label: 'Claude', size: 44 }); s.window(980, 90, 520, 320, { bar: C.green }); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) s.r(744 + c * 84, 150 + r * 54, 76, 46, r === 1 && c === 2 ? C.lime : '#ecebf2'); s.box(1150, 130, 250, C.lilac, { foot: 396 }).bot('pip', 'blue', 'happy', 100, 1150, { foot: 380 }).box(980, 200, 60, C.paper, { foot: 508, label: 'Copilot', size: 44 }).say(b, 560, 106, { size: 34 }); },
    alt: 'pixel art: an orange bot at a desk with long pages, marked Claude, and a blue bot living in the side panel of a spreadsheet, marked Copilot',
  },
  '/vs/claude-vs-claude-code': {
    set: { sky: 'layers', G: 444, ground: 'lemon', clouds: [[70, 16]] },
    draw: (s, b) => { const t = house(s, 660, 860, 300, C.cream, C.pink); s.r(254, t + 24, 396, 264, C.sky).r(672, t + 24, 396, 264, C.lilac); s.box(400, 210, 60, C.purple, { foot: 440 }).bot('boxo', 'tangerine', 'happy', 120, 380, { foot: 392 }).prop('p-bubbles', 90, 540, { foot: 330 }); s.box(870, 340, 24, C.wood, { foot: 380 }).laptop(800, { w: 150, foot: 356 }).bot('boxo', 'tangerine', 'focus', 120, 960, { foot: 358 }); s.box(450, 160, 54, C.paper, { foot: 508, label: 'Claude', size: 40 }).box(870, 260, 54, C.paper, { foot: 508, label: 'Claude Code', size: 40 }).say(b, 660 - b.length * 9 - 30, 84, { size: 32 }); },
    alt: 'pixel art: one house cut open into two rooms with the same orange bot in both: chatting on a sofa, marked Claude, and at a workbench with a laptop, marked Claude Code',
  },
  '/vs/claude-chat-vs-cowork': {
    set: { sky: 'dunes', G: 438, ground: 'sand', clouds: [[600, 16]] }, say: 'told, or done?',
    draw: (s, b) => { s.box(310, 380, 36, C.wood, { foot: 384, lip: C.cream }).r(150, 384, 24, 60, C.bark).r(446, 384, 24, 60, C.bark).bot('kit', 'violet', 'happy', 130, 230, { foot: 354 }).bot('egg', 'mint', 'look', 110, 390, { foot: 354, flip: true }).prop('p-bubbles', 110, 300, { foot: 210 }).box(310, 150, 60, C.paper, { foot: 508, label: 'Chat', size: 44 }); s.r(654, 100, 12, 344, C.paper); s.bot('kit', 'violet', 'focus', 160, 820); [0, 1, 2].forEach((i) => s.prop('p-folder', 118, 1000 + (i % 2) * 14, { foot: 448 - i * 96 })); s.prop('p-chart', 200, 1170).box(990, 210, 60, C.lime, { foot: 508, label: 'Cowork', size: 44 }).say(b, 700, 180, { size: 36 }); },
    alt: 'pixel art: a purple cat bot talking on a bench, marked Chat, and the same bot beside a stack of finished folders and a chart, marked Cowork',
  },
  '/vs/chatgpt-work-vs-chat': {
    set: { sky: 'birches', G: 438, clouds: [[1080, 16, 'pink']] }, say: 'which counter?',
    draw: (s, b) => { s.box(620, 880, 330, C.lilac, { foot: 444, lip: C.purple }).box(620, 250, 66, C.paper, { foot: 160, label: 'ChatGPT', size: 46 }); [[400, 'Chat', C.blush], [840, 'Work', C.lime]].forEach(([x, n, c]) => s.r(x - 170, 220, 340, 170, C.cream).box(x, 370, 30, C.wood, { foot: 414 }).box(x, 140, 54, c, { foot: 506, label: n, size: 42 })); s.bot('mochi', 'pink', 'happy', 100, 330, { foot: 388 }).prop('p-bubbles', 80, 470, { foot: 380 }).bot('pip', 'blue', 'focus', 100, 760, { foot: 388 }).prop('s-parcel', 96, 900, { foot: 390 }).bot('cheep', 'sun', 'look', 140, 1170, { flip: true }).say(b, 1080, 230, { size: 34 }); },
    alt: 'pixel art: one building marked ChatGPT with two counters, a pink bot chatting at the one marked Chat and a blue bot handing over a parcel at the one marked Work',
  },
};
