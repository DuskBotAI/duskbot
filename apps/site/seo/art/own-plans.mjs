// the heroes of the ai plan pages, set by hand: each one is the shape of that page's answer (a plan that comes inside
// another, a pool with two clocks, a seat that costs extra to sit in), never its numbers, because those change every week.
// "say" is the bubble when the record's own carries a number. merged into own-scenes.mjs
import { C } from './stage.mjs';
import { house, pane, coins, shop, chair, glass, gate, door, wagon, belt, well, bucket, umbrella, board, tag, van } from './pieces.mjs';

const hill = (c, half, rise) => [c, half, rise];
const row = (s, list, foot) => list.forEach(([shape, colour, pose, size, x, o = {}]) => s.bot(shape, colour, pose, size, x, { ...(foot ? { foot } : {}), ...o }));

export const PLANS = {
  '/ai-plans': {
    set: { sky: 'layers', G: 444, clouds: [[40, 20]] },
    draw: (s) => { const b = board(s, 640, 900, 340, { head: C.purple, c: C.cream }); ['Claude', 'ChatGPT', 'Gemini', 'Grok', 'Copilot', 'Kimi', 'Manus', 'n8n'].forEach((n, i) => { const x = b.left + 126 + (i % 4) * 216, y = b.top + 18 + Math.floor(i / 4) * 142; s.box(x, 192, 124, i === 5 ? C.lime : C.paper, { foot: y + 124 }).words(n, x, y + 22, 36).r(x - 60, y + 74, 120, 12, i === 5 ? C.paper : C.grey).r(x - 60, y + 96, 78, 12, i === 5 ? C.paper : C.grey); }); s.bot('pip', 'blue', 'look', 170, 1190, { flip: true }).prop('p-magnifier', 150, 1050, { foot: 400, rot: 14 }).bot('cheep', 'sun', 'happy', 120, 100); },
    alt: 'pixel art: a big board of plan cards, one each for Claude, ChatGPT, Gemini, Grok, Copilot, Kimi, Manus and n8n, with a blue bot holding a magnifying glass to it',
  },
  // ---- what each one costs ----
  '/ai-plans/antigravity': {
    set: { sky: 'layers', G: 444, clouds: [[80, 30]] }, say: 'skip plus for this',
    draw: (s, b) => { [[250, 90, 'free', C.cream], [520, 90, 'plus', C.grey], [790, 190, 'pro', C.lime], [1060, 280, 'ultra', C.gold]].forEach(([x, h, n, c]) => s.box(x, 264, h, c, { lip: C.paper }).words(n, x, 444 - 58, 44)); s.trail([[270, 270], [400, 130], [640, 110], [760, 170]], C.paper, 30).bot('hop', 'emerald', 'happy', 150, 780, { foot: 258 }).say(b, 340, 116); s.bot('loaf', 'tangerine', 'sleepy', 110, 520, { foot: 358 }).tile('Antigravity', 130, 90, { foot: 306, rot: -4 }); },
    alt: 'pixel art: steps marked free, plus, pro and ultra, where plus is no higher than free, and a green bot jumping straight over it to pro',
  },
  '/ai-plans/chatgpt': {
    set: { sky: 'dunes', ground: 'sand', G: 444, clouds: [[1060, 30, 'pink']] }, say: 'which size of pro?',
    draw: (s, b) => { s.tile('ChatGPT', 140, 110).box(700, 960, 36, C.wood, { foot: 396, lip: C.cream }).r(260, 396, 24, 54, C.bark).r(1120, 396, 24, 54, C.bark); [['go', 84, 300], ['plus', 112, 440], ['pro', 146, 610], ['pro', 186, 800], ['pro', 232, 1020]].forEach(([n, h, x], i) => { s.prop('p-mug', h, x, { foot: 364 }).box(x, 110, 48, i > 1 ? C.lime : C.paper, { foot: 446, label: n, size: 36 }); }); s.bot('mochi', 'pink', 'look', 140, 1230, { flip: true }).say(b, 330, 170); },
    alt: 'pixel art: five mugs on a table, each bigger than the last, marked go, plus and then pro three times, beside a tile saying ChatGPT',
  },
  '/ai-plans/claude-code': {
    set: { sky: 'birches', G: 438, clouds: [[600, 20]] },
    draw: (s, b) => { s.laptop(660, { w: 330 }).tile('Claude Code', 120, 660, { foot: 388 }); door(s, 230, 210, 250, C.lilac, 'a plan'); s.prop('s-key', 90, 380, { foot: 350 }).trail([[350, 474], [490, 474]], C.paper, 36); s.box(1080, 220, 250, C.cream).box(1080, 240, 60, C.paper, { foot: 188, label: 'by use', size: 40 }).r(1002, 222, 156, 78, C.night); [C.lime, C.lime, C.gold].forEach((c, i) => s.r(1020 + i * 42, 240, 30, 42, c)); s.r(1062, 324, 36, 12, C.ink).trail([[830, 474], [980, 474]], C.paper, 36); s.bot('boxo', 'tangerine', 'look', 130, 900).say(b, 520, 146, { size: 38 }); },
    alt: 'pixel art: a laptop with a tile saying Claude Code, reached two ways: through a door marked "a plan" with a key, or past a meter marked "by use"',
  },
  '/ai-plans/claude-team-and-enterprise': {
    set: { sky: 'layers', G: 438, ground: 'lemon', clouds: [[100, 30, 'pink']] },
    draw: (s, b) => { s.box(330, 480, 36, C.wood, { foot: 318, lip: C.cream }).r(120, 318, 24, 126, C.bark).r(516, 318, 24, 126, C.bark); [180, 330, 480].forEach((x, i) => chair(s, x, C.purple, { h: 130 })); s.box(330, 170, 60, C.paper, { foot: 276, label: 'team', size: 42 }).r(654, 90, 12, 354, C.paper); chair(s, 780, C.lilac, { h: 170 }); s.box(860, 260, 60, C.paper, { foot: 216, label: 'enterprise', size: 42 }).box(1040, 460, 120, C.cream, { foot: 456 }); for (let i = 0; i < 7; i++) s.r(828 + i * 62, 360, 38, 12, i % 3 ? C.grey : C.pink).r(828 + i * 62, 390, 30, 12, C.grey).r(828 + i * 62, 420, 38, 12, C.gold); s.bot('hoot', 'violet', 'big', 160, 1140, { foot: 346 }).say(b, 1010, 136, { size: 36 }); },
    alt: 'pixel art: a table with three plain chairs marked team, and one smart chair marked enterprise with a long receipt running out from under it',
  },
  '/ai-plans/claude': {
    set: { sky: 'terraces', G: 438, clouds: [[60, 20]] },
    draw: (s, b) => { s.tile('Claude', 140, 110); [[290, 84, 'pro'], [450, 132, 'max'], [670, 200, 'ultra']].forEach(([x, h, n]) => s.prop('s-parcel', h, x).box(x, 120, 48, C.paper, { foot: 504, label: n, size: 38 })); s.r(804, 120, 12, 324, C.paper); [930, 1050, 1170].forEach((x, i) => s.prop('s-parcel', 78, x, { foot: 300 }).bot(['pip', 'mochi', 'loaf'][i], ['blue', 'pink', 'tangerine'][i], 'happy', 110, x)); s.box(1050, 130, 48, C.lime, { foot: 504, label: 'team', size: 38 }).say(b, 400, 176, { size: 38 }); },
    alt: 'pixel art: three parcels, small, medium and large, marked pro, max and ultra beside a tile saying Claude, and three bots with one small parcel each, marked team',
  },
  '/ai-plans/codex': {
    set: { sky: 'islands', G: 438, hills: [hill(560, 360, 24)], clouds: [[1000, 30]] },
    draw: (s, b) => { s.box(520, 420, 70, C.purple, { foot: 200, rot: -10 }).tile('Codex', 170, 540, { foot: 262, rot: 6 }).bot('drip', 'blue', 'happy', 120, 380, { foot: 280 }).box(520, 400, 200, C.lilac, { lip: C.purple, label: 'ChatGPT', size: 56 }); s.bot('starry', 'sun', 'big', 170, 900).say(b, 860, 210, { size: 38 }); s.prop('s-coins', 90, 1080).trail([[1130, 450], [1290, 450]], C.paper, 36); },
    alt: 'pixel art: a big box marked ChatGPT with its lid off and a tile saying Codex already inside it, while a yellow star bot stands by with its purse shut',
  },
  '/ai-plans/cursor': {
    set: { sky: 'dunes', ground: 'sand', G: 438, clouds: [[560, 20]] }, say: 'where did pro go?',
    draw: (s, b) => { shop(s, 230, 300, 240, 'Cursor', { shut: true }); s.box(230, 170, 54, C.lemon, { foot: 330, label: 'moved', size: 40, rot: -7 }).trail([[400, 474], [880, 474]], C.paper, 42); shop(s, 1070, 330, 270, 'Grok Build', { c: C.deep }); s.bot('tofu', 'violet', 'happy', 100, 1070, { foot: 372 }); s.bot('hop', 'emerald', 'look', 160, 620, { flip: true }).say(b, 560, 230, { size: 38 }); },
    alt: 'pixel art: a shut shop marked Cursor with a "moved" sign, and a trail of footprints to an open one marked Grok Build',
  },
  '/ai-plans/deepseek': {
    set: { sky: 'sky', G: 438 }, say: 'mind the clock',
    draw: (s, b) => { s.r(0, 0, 660, 438, C.night); [[60, 60], [210, 130], [390, 50], [520, 170], [120, 230], [600, 90], [330, 200]].forEach(([x, y]) => s.r(x, y, 12, 12, C.lemon)); s.r(0, 432, 660, 100, '#8fb52b').moon(90, 90).sun(1160, 60); s.box(660, 260, 260, C.cream, { foot: 340 }).r(552, 102, 216, 216, C.paper).r(654, 132, 12, 84, C.ink).r(660, 210, 66, 12, C.pink); [[654, 108], [654, 300], [558, 204], [750, 204]].forEach(([x, y]) => s.r(x, y, 12, 12, C.ink)); coins(s, 330, 2); coins(s, 960, 4); s.bot('boo', 'violet', 'happy', 140, 190).bot('cheep', 'sun', 'big', 150, 1130).tile('DeepSeek', 120, 660, { foot: 480 }).say(b, 250, 262, { size: 38 }); },
    alt: 'pixel art: a clock between night and day. on the night side a small pile of coins and a pleased ghost bot, on the day side a pile twice as tall',
  },
  '/ai-plans/devin': {
    set: { sky: 'terraces', G: 444, clouds: [[60, 30]] }, say: 'one ticket for all of us',
    draw: (s, b) => { umbrella(s, 720, 760, { h: 390 }); row(s, [['pip', 'blue', 'happy', 120, 450], ['mochi', 'pink', 'happy', 120, 580], ['kit', 'violet', 'wink', 130, 800], ['loaf', 'tangerine', 'happy', 120, 930], ['goo', 'mint', 'happy', 100, 1050]]); tag(s, 720, 250, C.lemon, { w: 190, h: 72, label: 'one price', size: 36 }); s.tile('Devin', 150, 130).bot('bruin', 'emerald', 'look', 120, 1230, { flip: true }).say(b, 100, 250, { size: 36 }); },
    alt: 'pixel art: a whole team of bots under one big umbrella with a single tag saying "one price", beside a tile saying Devin',
  },
  '/ai-plans/gemini': {
    set: { sky: 'pond', ground: 'lilac', G: 438, clouds: [[60, 20]] },
    draw: (s, b) => { s.tile('Gemini', 130, 100); [[290, 100, 'plus', C.lime], [480, 140, 'pro', C.lemon], [700, 190, 'ultra', C.blush], [950, 250, 'ultra', C.blush]].forEach(([x, h, n, c]) => { const w = h * 0.7 + 70; bucket(s, x, w, h, 0.78, c); s.box(x, 126, 48, C.paper, { foot: 506, label: n, size: 38 }); }); s.bot('starry', 'sun', 'happy', 120, 290, { foot: 344 }).say(b, 330, 180, { size: 38 }).bot('drip', 'blue', 'look', 150, 1190, { flip: true }); },
    alt: 'pixel art: four buckets marked plus, pro, ultra and ultra, each bigger than the last, with a yellow star bot happily sitting on the smallest',
  },
  '/ai-plans/genspark': {
    set: { sky: 'birches', G: 438, ground: 'lemon', clouds: [[960, 20]] },
    draw: (s, b) => { s.box(500, 700, 36, C.wood, { foot: 372, lip: C.cream }).r(180, 372, 24, 72, C.bark).r(796, 372, 24, 72, C.bark); s.box(330, 230, 60, C.paper, { foot: 342 }); [0, 1, 2, 3].forEach((i) => s.box(264 + i * 44, 48, 90 - (i === 3 ? 36 : 0), '#f0b45c', { foot: 300, lip: '#ffd894' })); s.box(330, 190, 48, C.lime, { foot: 432, label: 'this week', size: 34 }); s.box(690, 130, 170, '#e8f8ff', { foot: 342 }); [0, 1, 2, 3, 4, 5].forEach((i) => s.coin(640 + (i % 2) * 48, 306 - Math.floor(i / 2) * 36, 6)); s.r(618, 162, 144, 18, C.purple).box(690, 150, 48, C.paper, { foot: 432, label: 'credits', size: 34 }); s.tile('Genspark', 140, 1190).bot('mochi', 'pink', 'happy', 170, 950).say(b, 900, 220, { size: 38 }); },
    alt: 'pixel art: a table with a loaf marked "this week", already partly eaten, and a closed jar of coins marked "credits" kept for later, beside a tile saying Genspark',
  },
  '/ai-plans/github-copilot': {
    set: { sky: 'layers', G: 438, clouds: [[620, 20]] }, say: 'what spends a credit?',
    draw: (s, b) => { gate(s, 330, { open: true, c: C.green, w: 180 }); s.box(330, 280, 60, C.paper, { foot: 506, label: 'completions', size: 40 }); for (let i = 0; i < 12; i++) s.box(290 + (i % 6) * 40, 34, 34, [C.pink, C.lime, C.sky, C.gold][i % 4], { foot: 396 + Math.floor(i / 6) * 40 }); s.r(654, 100, 12, 344, C.paper); gate(s, 900, { w: 200 }); s.box(900, 180, 60, C.paper, { foot: 506, label: 'agents', size: 40 }).box(1100, 120, 170, C.purple).r(1076, 312, 48, 12, C.ink).coin(1076, 222, 6); s.tile('Copilot', 130, 100).bot('boxo', 'cyan', 'happy', 130, 520).bot('bruin', 'emerald', 'look', 130, 1230, { flip: true }).say(b, 720, 200, { size: 38 }); },
    alt: 'pixel art: two lanes. the one marked completions has its gate up over a run of keys, the one marked agents has its bar down beside a coin slot',
  },
  '/ai-plans/grok': {
    set: { sky: 'cliffs', G: 438, clouds: [[640, 20, 'pink']] },
    draw: (s, b) => { shop(s, 380, 420, 270, '', { c: C.deep }); s.box(380, 330, 78, C.grey, { foot: 170, label: 'SuperGrok', size: 46 }).r(230, 126, 300, 12, C.red); s.box(880, 300, 84, C.lime, { foot: 306, label: 'Premium', size: 50, rot: -5 }); s.r(630, 200, 12, 244, C.wood).r(690, 200, 12, 244, C.wood); for (let i = 0; i < 5; i++) s.r(630, 230 + i * 42, 72, 12, C.wood); s.bot('loaf', 'tangerine', 'focus', 130, 666, { foot: 206 }).bot('hearty', 'pink', 'happy', 150, 930).tile('Grok', 140, 1180).say(b, 740, 170, { size: 38 }); },
    alt: 'pixel art: a bot on a ladder changing a shop\'s sign from SuperGrok, struck through, to Premium',
  },
  '/ai-plans/hermes-agent': {
    set: { sky: 'falls', G: 438, clouds: [[620, 20]] },
    draw: (s, b) => { const y = s.cloud(330, 170, 420, 'pink'); s.bot('hoot', 'violet', 'happy', 140, 250, { foot: y + 22 }).prop('p-receipt', 150, 420, { foot: y + 26 }).box(330, 270, 60, C.paper, { foot: 420, label: 'one bill', size: 42 }); s.r(654, 100, 12, 344, C.paper); s.prop('s-server', 100, 860).prop('p-receipt', 150, 860, { foot: 350 }).prop('s-plug', 130, 1090).prop('p-receipt', 150, 1090, { foot: 312 }).box(990, 290, 60, C.paper, { foot: 508, label: 'or two', size: 42 }); s.bot('boxo', 'tangerine', 'look', 110, 1250).say(b, 720, 150, { size: 38 }).tile('Hermes Agent', 120, 90); },
    alt: 'pixel art: a bot on a cloud with one receipt, marked "one bill", and beside it a server and a plug with a receipt each, marked "or two"',
  },
  '/ai-plans/kimi': {
    set: { sky: 'lost', G: 432, water: [[560, 780]], clouds: [[600, 30]] },
    draw: (s, b) => { shop(s, 300, 300, 240, 'yuan', { c: C.red }); shop(s, 1040, 300, 240, 'dollars', { c: C.green }); s.bot('mochi', 'pink', 'happy', 90, 300, { foot: 366 }).bot('goo', 'mint', 'happy', 90, 1040, { foot: 366 }); s.tile('Kimi', 120, 90).box(670, 300, 24, C.wood, { foot: 432, lip: C.cream }).r(560, 420, 12, 100, C.bark).r(770, 420, 12, 100, C.bark).bot('pip', 'blue', 'look', 140, 670, { foot: 410 }).say(b, 486, 226, { size: 36 }); },
    alt: 'pixel art: two shops either side of a river, one selling in yuan and one in dollars, and a blue bot on the bridge between them with a tile saying Kimi behind it',
  },
  '/ai-plans/manus': {
    set: { sky: 'layers', G: 444, clouds: [[1080, 20]] }, say: 'what does one job eat?',
    draw: (s, b) => { const y = belt(s, 660, 1010); s.tile('Manus', 130, 70, { foot: 440 }); [250, 340, 430].forEach((x, i) => s.coin(x - 24, y - 30 - (i % 2) * 6, 6)); s.box(620, 210, 210, C.purple, { foot: y + 4, lip: C.lilac }).r(560, y - 110, 120, 60, C.night).r(576, y - 92, 60, 12, C.lime).r(576, y - 68, 36, 12, C.pink).r(600, y - 236, 36, 36, C.ink); s.prop('p-chart', 130, 830, { foot: y + 4 }).prop('p-house', 130, 1030, { foot: y + 4 }); s.bot('drip', 'blue', 'big', 130, 1240).say(b, 740, 150, { size: 38 }); },
    alt: 'pixel art: coins riding a conveyor belt into a purple machine beside a tile saying Manus, and a finished chart and a little house coming out the other side',
  },
  '/ai-plans/muse': {
    set: { sky: 'dunes', ground: 'lilac', G: 438, clouds: [[640, 20, 'pink']] },
    draw: (s, b) => { shop(s, 470, 520, 310, 'Muse', { c: C.pink, size: 48 }); s.prop('p-bag', 130, 340, { foot: 376 }).prop('s-mobile', 130, 480, { foot: 376 }).prop('s-parcel', 110, 610, { foot: 376 }); [[340, 226], [480, 226], [610, 232]].forEach(([x, y]) => tag(s, x, y, C.lemon, { w: 78, h: 42 })); s.bot('tofu', 'violet', 'look', 170, 900, { flip: false }).prop('p-magnifier', 190, 1060).say(b, 820, 200, { size: 36 }); },
    alt: 'pixel art: a shop marked Muse with a bag, a phone and a parcel on the counter, every price tag blank, and a purple bot with a magnifying glass',
  },
  '/ai-plans/n8n': {
    set: { sky: 'terraces', G: 420, clouds: [[60, 20]] },
    draw: (s, b) => { s.r(0, 438, 1320, 12, C.bark); for (let i = 0; i < 28; i++) s.r(i * 48, 450, 24, 12, C.wood); wagon(s, 230, C.pink, { engine: true, foot: 436, w: 160 }); [C.lemon, C.lilac, C.sky, C.blush, C.lime].forEach((c, i) => wagon(s, 420 + i * 164, c, { foot: 436, w: 150, label: ['get', 'sort', 'ask', 'write', 'send'][i] })); s.bot('cheep', 'sun', 'happy', 100, 252, { foot: 330 }); tag(s, 740, 180, C.paper, { w: 210, h: 78, label: 'one run', size: 42 }); s.tile('n8n', 120, 1230, { foot: 300, rot: 5 }).say(b, 320, 200, { size: 38 }); },
    alt: 'pixel art: a little train of wagons marked get, sort, ask, write and send, all travelling on a single ticket that says "one run"',
  },
  '/ai-plans/openclaw': {
    set: { sky: 'layers', G: 438, clouds: [[90, 20]] },
    draw: (s, b) => { s.prop('s-parcel', 220, 660).tile('OpenClaw', 130, 660, { foot: 210 }).box(660, 150, 54, C.lime, { foot: 506, label: 'free', size: 42 }); s.prop('s-server', 100, 250).prop('p-receipt', 170, 250, { foot: 350 }).box(250, 250, 54, C.paper, { foot: 506, label: 'a computer', size: 40 }).prop('s-plug', 130, 1070).prop('p-receipt', 170, 1070, { foot: 316 }).box(1070, 150, 54, C.paper, { foot: 506, label: 'the ai', size: 40 }); s.words('+', 860, 330, 80, C.paper).words('+', 460, 330, 80, C.paper); s.bot('loaf', 'tangerine', 'wink', 110, 860).say(b, 790, 150, { size: 38 }); },
    alt: 'pixel art: a wrapped parcel marked free under a tile saying OpenClaw, with a server on one side and a plug on the other, each with its own receipt',
  },
  '/ai-plans/openrouter': {
    set: { sky: 'cliffs', G: 432, clouds: [[560, 20]] }, say: 'fill up less often',
    draw: (s, b) => { s.r(0, 456, 1320, 48, '#8b8aa0'); for (let i = 0; i < 14; i++) s.r(20 + i * 96, 474, 48, 12, C.paper); s.box(640, 170, 240, C.lilac, { foot: 456, lip: C.purple }).r(594, 264, 92, 72, C.sky).bot('boxo', 'indigo', 'open', 72, 640, { foot: 336 }).box(640, 200, 60, C.paper, { foot: 210, label: 'toll', size: 44 }); for (let i = 0; i < 6; i++) s.r(726 + i * 40, 372, 40, 24, i % 2 ? C.paper : C.red); van(s, 380, C.gold, { foot: 488, w: 230 }); s.coin(490, 330, 6).coin(540, 300, 6); ['Claude', 'GPT', 'Kimi'].forEach((n, i) => s.sign(n, 930 + i * 156, { w: 146, h: 66, pole: 60 + i * 70, bg: [C.lime, C.blush, C.lemon][i], size: 38, foot: 440 })); s.tile('OpenRouter', 130, 110, { foot: 420 }).say(b, 200, 190, { size: 38 }); },
    alt: 'pixel art: a yellow van paying at a toll booth beside a tile saying OpenRouter, with signs beyond it for Claude, GPT and Kimi',
  },
  '/ai-plans/perplexity': {
    set: { sky: 'pond', G: 444, clouds: [[1000, 20]] },
    draw: (s, b) => { const k = board(s, 470, 600, 330, { head: C.blue }); [['pro, yearly', 1], ['pro, monthly', 0], ['max, monthly', 1], ['max, yearly', 1]].forEach(([n, ok], i) => { const y = k.top + 14 + i * 68; s.raw(`<span class="words" style="left:${k.left + 36}px;top:${y + 12}px;width:auto;text-align:left;font-size:38px;color:${C.ink}">${n}</span>`); if (ok) s.r(k.left + 412, y + 10, 150, 36, C.lime); else s.r(k.left + 400, y, 174, 56, C.sky).bot('egg', 'coral', 'big', 60, k.left + 487, { foot: y + 58 }); }); s.tile('Perplexity', 130, 1210).bot('starry', 'sun', 'look', 170, 960, { flip: true }).say(b, 830, 200, { size: 34 }); },
    alt: 'pixel art: a price board with four rows, where the row for pro, monthly is a hole with a small bot looking out of it, beside a tile saying Perplexity',
  },
  '/ai-plans/zapier': {
    set: { sky: 'dunes', ground: 'sand', G: 444, clouds: [[80, 20]] }, say: 'every step is a task',
    draw: (s, b) => { ['get', 'look up', 'write', 'post'].forEach((n, i) => { const x = 330 + i * 200, h = 90 + i * 58; s.box(x, 190, h, [C.blush, C.lemon, C.sky, C.lilac][i], { lip: C.paper }).words(n, x, 444 - 58, 38).coin(x + 30, 444 - h - 34, 6); }); s.bot('hop', 'emerald', 'focus', 130, 500, { foot: 304 }).tile('Zapier', 140, 110).bot('cheep', 'sun', 'happy', 120, 1210).say(b, 360, 128, { size: 38 }); },
    alt: 'pixel art: four steps marked get, look up, write and post, with a coin left on every one, and a green bot climbing them beside a tile saying Zapier',
  },
  // ---- limits ----
  '/ai-plans/chatgpt-limits': {
    set: { sky: 'layers', G: 438, clouds: [[620, 20, 'pink']] },
    draw: (s, b) => { glass(s, 330, 0.25, C.pink, { cell: 20 }); glass(s, 600, 0.75, C.gold, { cell: 24 }); s.box(330, 210, 54, C.paper, { foot: 506, label: 'hours', size: 40 }).box(600, 210, 54, C.paper, { foot: 506, label: 'the week', size: 40 }); s.tile('ChatGPT', 130, 100); s.trail([[760, 300], [860, 180], [1010, 170], [1110, 290]], C.paper, 28).prop('p-bubbles', 130, 1190, { foot: 420 }).bot('mochi', 'pink', 'happy', 140, 930, { foot: 330 }).box(1190, 200, 54, C.lime, { foot: 506, label: 'just chat', size: 40 }).say(b, 800, 130, { size: 36 }); },
    alt: 'pixel art: two hourglasses marked hours and the week, one nearly run out, and a pink bot with a plain chat hopping straight past both',
  },
  '/ai-plans/claude-limits': {
    set: { sky: 'birches', G: 438, clouds: [[1080, 20]] },
    draw: (s, b) => { const f = 444; s.box(640, 560, 210, '#e8f8ff', { foot: f }).r(372, f - 120, 536, 114, C.blue).r(354, f - 216, 572, 18, C.purple); [['chat', 450, 'pip', 'blue'], ['code', 640, 'boxo', 'tangerine'], ['cowork', 830, 'kit', 'violet']].forEach(([n, x, sh, c]) => { s.r(x + 36, f - 270, 12, 230, C.pink).bot(sh, c, 'happy', 100, x - 10, { foot: f - 214 }).words(n, x, f - 66, 38, C.paper); }); s.prop('s-clock', 130, 230).prop('s-clock', 200, 1090).tile('Claude', 120, 80, { foot: 430 }).say(b, 930, 150, { size: 36 }); },
    alt: 'pixel art: three bots marked chat, code and cowork drinking from one tank, with a small clock on one side of it and a big one on the other',
  },
  '/ai-plans/gemini-limits': {
    set: { sky: 'terraces', G: 438, clouds: [[60, 20]] },
    draw: (s, b) => { well(s, 660, C.pink, { w: 230 }); [[190, 60, 60, 'a question', C.sky], [410, 90, 96, 'a file', C.blue]].forEach(([x, w, h, n, c]) => { bucket(s, x, w, h, 0.8, c); s.box(x, n.length * 21 + 34, 48, C.paper, { foot: 504, label: n, size: 34 }); }); bucket(s, 960, 240, 250, 0.85, C.deep); s.box(960, 170, 48, C.paper, { foot: 504, label: 'a video', size: 34 }).bot('bruin', 'emerald', 'big', 130, 1190).tile('Gemini', 120, 80, { foot: 420 }).bot('drip', 'blue', 'look', 110, 540).say(b, 770, 116, { size: 36 }); },
    alt: 'pixel art: a well with three buckets filled from it: a thimble marked "a question", a small one marked "a file" and a huge one marked "a video", beside a tile saying Gemini',
  },
  '/ai-plans/grok-limits': {
    set: { sky: 'islands', G: 438, clouds: [[600, 16]] }, say: 'one cake, all week',
    draw: (s, b) => { s.box(660, 620, 36, C.wood, { foot: 384, lip: C.cream }).r(380, 384, 24, 60, C.bark).r(916, 384, 24, 60, C.bark); s.box(620, 330, 60, '#f0b45c', { foot: 352 }).box(620, 330, 48, C.blush, { foot: 298 }).box(620, 330, 36, C.paper, { foot: 256 }); [500, 580, 660, 740].forEach((x) => s.box(x, 24, 24, C.red, { foot: 226 })); s.r(702, 218, 90, 138, C.sky).box(850, 96, 100, C.blush, { foot: 352, lip: C.paper }); row(s, [['pip', 'blue', 'look', 130, 260], ['boxo', 'tangerine', 'look', 130, 1040, { flip: true }], ['kit', 'violet', 'happy', 130, 1190, { flip: true }]]); ['chat', 'code', 'bots'].forEach((n, i) => s.box([260, 1040, 1190][i], 116, 48, C.paper, { foot: 504, label: n, size: 36 })); s.tile('Grok', 120, 90, { foot: 430 }).say(b, 300, 190, { size: 38 }); },
    alt: 'pixel art: one cake for the whole week with a slice already gone, and three bots marked chat, code and bots all waiting on it, beside a tile saying Grok',
  },
  // ---- which one, and is it worth it ----
  '/ai-plans/api-or-plan': {
    set: { sky: 'cliffs', G: 426, clouds: [[620, 20]] },
    draw: (s, b) => { s.r(0, 462, 1320, 54, '#8b8aa0'); for (let i = 0; i < 14; i++) s.r(20 + i * 96, 486, 48, 12, C.paper); van(s, 330, C.gold, { foot: 490, w: 270, roof: 'by use' }); s.r(270, 366, 90, 42, C.night).r(282, 378, 18, 18, C.lime).r(306, 378, 18, 18, C.lime).r(330, 378, 18, 18, C.pink); van(s, 900, C.pink, { foot: 490, w: 480 }); [0, 1, 2, 3].forEach((i) => s.r(690 + i * 96, 364, 72, 54, C.sky).bot(['pip', 'kit', 'loaf', 'goo'][i], ['blue', 'violet', 'tangerine', 'mint'][i], 'happy', 52, 726 + i * 96, { foot: 420 })); s.sign('a pass', 1230, { w: 160, h: 66, pole: 170, foot: 440, bg: C.lime }).bot('cheep', 'sun', 'look', 130, 560, { foot: 440 }).say(b, 480, 230, { size: 36 }); },
    alt: 'pixel art: a yellow taxi with a running meter and a sign saying "by use", and a pink bus full of bots by a stop marked "a pass"',
  },
  '/ai-plans/best-ai-subscription': {
    set: { sky: 'layers', G: 438, hills: [hill(660, 500, 36)], clouds: [[60, 30]] },
    draw: (s, b) => { const spots = [['ChatGPT', 'images, voice', 'p-bubbles', 'mochi', 'pink', C.blush], ['Claude', 'code, documents', 's-notebook', 'boxo', 'tangerine', C.lemon], ['Gemini', 'the low price', 's-coins', 'bruin', 'emerald', C.lime], ['Grok', 'you live on x', 'p-megaphone', 'pip', 'blue', C.lilac]]; spots.forEach(([n, why, prop, sh, c, bg], i) => { const x = 180 + i * 320, f = s.at(x) + 6; s.box(x, 280, 54, bg, { foot: f + 60, label: why, size: 34 }).prop(prop, 90, x + 66, { foot: f }).bot(sh, c, 'happy', 110, x - 60, { foot: f }).box(x, 200, 60, C.paper, { foot: f - 130, label: n, size: 42 }); }); s.say(b, 500, 150, { size: 38 }); },
    alt: 'pixel art: four stalls on a hill: ChatGPT for images and voice, Claude for code and documents, Gemini for the low price, Grok if you live on x',
  },
  '/ai-plans/chatgpt-plus-vs-pro': {
    set: { sky: 'birches', G: 390, clouds: [[80, 20]] }, say: 'is one gate worth it?',
    draw: (s, b) => { s.r(0, 396, 1320, 24, C.cream).box(120, 170, 60, C.paper, { foot: 380, label: 'plus', size: 44 }); gate(s, 460, { foot: 396, w: 130, label: 'hours' }); gate(s, 860, { foot: 396, w: 130, label: 'the week' }); s.bot('loaf', 'tangerine', 'look', 110, 310, { foot: 400, flip: true }); s.r(0, 492, 1320, 24, C.cream).box(120, 170, 54, C.gold, { foot: 484, label: 'pro', size: 44 }).bot('hop', 'emerald', 'happy', 100, 690, { foot: 496, flip: true }); s.trail([[230, 500], [620, 500]], C.wood, 40); s.tile('ChatGPT', 130, 1220, { foot: 390 }).say(b, 520, 116, { size: 38 }); },
    alt: 'pixel art: two paths. the one marked plus has two bars across it, hours and week; on the one marked pro a green bot is already past where the first would be',
  },
  '/ai-plans/claude-pro-vs-chatgpt-plus': {
    set: { sky: 'islands', G: 438, clouds: [[600, 20]] },
    draw: (s, b) => { [[320, 'Claude Pro', C.lemon], [1000, 'ChatGPT Plus', C.blush]].forEach(([x, n, c]) => { s.box(x, 460, 40, C.wood, { foot: 360, lip: C.cream }).r(x - 210, 360, 24, 84, C.bark).r(x + 186, 360, 24, 84, C.bark).box(x, 320, 66, c, { foot: 508, label: n, size: 44 }); tag(s, x, 366, C.paper, { w: 220, h: 54, label: 'same price', size: 34 }); }); s.laptop(250, { w: 190, foot: 326 }).paper(430, 180, 120, 144, { rows: 4 }).prop('p-bubbles', 110, 900, { foot: 326 }).prop('s-palette', 120, 1090, { foot: 326 }); s.bot('starry', 'sun', 'look', 150, 660).say(b, 500, 170, { size: 38 }); },
    alt: 'pixel art: two market tables with the same tag, "same price". Claude Pro has a laptop and a document on it, ChatGPT Plus has chat bubbles and a paint palette',
  },
  '/ai-plans/claude-pro-vs-max': {
    set: { sky: 'terraces', G: 444, clouds: [[60, 20, 'pink']] },
    draw: (s, b) => { const k = board(s, 520, 620, 320, { head: C.red }); for (let i = 0; i < 14; i++) { const x = k.left + 24 + (i % 7) * 82, y = k.top + 24 + Math.floor(i / 7) * 126; s.r(x, y, 72, 108, i % 7 > 4 ? '#eceaf4' : C.cream); if ([1, 4, 9].includes(i)) s.grid(['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], 9, x + 14, y + 32, { '#': C.red }); } s.box(1000, 130, 84, C.paper, { label: 'pro', size: 42 }).box(1180, 170, 190, C.gold, { label: 'max', size: 50 }).bot('kit', 'violet', 'look', 140, 100).say(b, 850, 200, { size: 38 }); },
    alt: 'pixel art: two weeks on a wall calendar with the bad days crossed out, a purple cat bot counting them, and a small box marked pro beside a big one marked max',
  },
  '/ai-plans/is-chatgpt-plus-worth-it': {
    set: { sky: 'dunes', ground: 'sand', G: 444, clouds: [[1060, 30]] },
    draw: (s, b) => { s.box(560, 700, 390, C.pink, { foot: 468 }).box(395, 320, 354, C.paper, { foot: 450 }).box(725, 320, 354, C.paper, { foot: 450 }).words('last week', 395, 118, 42); [['codex', 1], ['images', 1], ['dots', 0]].forEach(([n, ok], i) => { const y = 186 + i * 82; s.r(270, y, 48, 48, ok ? C.lime : C.grey).raw(`<span class="words" style="left:340px;top:${y + 4}px;width:auto;font-size:40px;color:${C.ink}">${n}</span>`); if (ok) s.grid(['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'], 6, 273, y + 6, { '#': C.ink }); }); s.prop('p-bubbles', 110, 725, { foot: 260 }).box(725, 230, 48, C.grey, { foot: 330, label: 'only chat', size: 36 }); s.bot('mochi', 'pink', 'look', 170, 1040, { flip: true }).tile('ChatGPT', 130, 100).say(b, 940, 250, { size: 32 }); },
    alt: 'pixel art: a big open diary headed "last week", with codex and images ticked, dots not, and "only chat" on the other page, while a pink bot thinks it over',
  },
  '/ai-plans/is-claude-max-worth-it': {
    set: { sky: 'layers', G: 438, clouds: [[1060, 20]] },
    draw: (s, b) => { s.box(660, 1000, 36, C.wood, { foot: 372, lip: C.cream }).r(190, 372, 24, 72, C.bark).r(1106, 372, 24, 72, C.bark); ['mon', 'tue', 'wed', 'thu', 'fri'].forEach((d, i) => { const x = 250 + i * 206; s.laptop(x, { w: 150, foot: 342, on: i < 4 }).box(x, 100, 48, i < 4 ? C.lime : C.grey, { foot: 440, label: d, size: 36 }); }); s.bot('boxo', 'tangerine', 'focus', 120, 760, { foot: 240 }).tile('Claude Max', 120, 80, { foot: 440 }).say(b, 830, 160, { size: 38 }); },
    alt: 'pixel art: one laptop for each working day from monday to friday, four of them lit, and an orange bot at work on a tile saying Claude Max',
  },
  '/ai-plans/is-claude-pro-worth-it': {
    set: { sky: 'pond', G: 438, clouds: [[620, 20]] },
    draw: (s, b) => { s.r(648, 170, 24, 270, C.wood).box(660, 170, 36, C.bark, { foot: 440 }); s.raw(`<i style="left:270px;top:176px;width:780px;height:24px;background:${C.bark};rotate:-7deg"></i>`); s.box(300, 300, 30, C.gold, { foot: 354 }).r(294, 226, 12, 100, C.paper).box(1020, 300, 30, C.gold, { foot: 270 }).r(1014, 144, 12, 100, C.paper); s.laptop(240, { w: 150, foot: 326 }).paper(380, 210, 90, 114, { rows: 3 }); coins(s, 1080, 2, { foot: 242, w: 78 }); s.words('a week of real work', 310, 372, 38).words('a month of pro', 1020, 290, 38).bot('hoot', 'violet', 'look', 140, 830).tile('Claude', 110, 80, { foot: 200 }).say(b, 720, 126, { size: 32 }); },
    alt: 'pixel art: a balance where "a week of real work", a laptop and a document, sits lower than the coins for "a month of pro"',
  },
  '/ai-plans/is-supergrok-worth-it': {
    set: { sky: 'falls', G: 438, ground: 'lilac', clouds: [[680, 20, 'pink']] },
    draw: (s, b) => { s.box(560, 300, 60, C.cream, { foot: 444 }).box(560, 240, 110, C.paper, { foot: 390 }).box(560, 330, 84, C.gold, { foot: 286, label: 'SuperGrok', size: 48, rot: -3 }).words('retired', 560, 322, 42); [330, 790].forEach((x) => s.r(x - 9, 330, 18, 114, C.gold).box(x, 36, 30, C.gold, { foot: 336 })); for (let i = 0; i < 18; i++) s.r(342 + i * 24, 360 + Math.round(Math.sin(i / 17 * Math.PI) * 42), 24, 12, C.red); s.prop('p-megaphone', 150, 1190, { flip: true }).bot('pip', 'blue', 'look', 150, 980, { flip: true }).bot('egg', 'mint', 'look', 110, 170).say(b, 880, 226, { size: 38 }); },
    alt: 'pixel art: a plate saying SuperGrok on a museum stand marked "retired", behind a red rope, with a blue bot looking on beside a megaphone',
  },
  // ---- one tool or the other ----
  '/ai-plans/claude-code-vs-codex': {
    set: { sky: 'terraces', G: 330, clouds: [[60, 20]] },
    draw: (s, b) => { [[336, C.lemon, 'Claude Code', 'boxo', 'tangerine', 690], [426, C.lilac, 'Codex', 'drip', 'blue', 640]].forEach(([y, c, n, sh, col, x]) => { s.r(0, y, 1320, 66, c).box(170, 270, 54, C.paper, { foot: y + 60, label: n, size: 42 }).trail([[340, y + 28], [x - 90, y + 28]], C.paper, 42).bot(sh, col, 'focus', 110, x, { foot: y + 58, flip: true }).paper(x + 108, y - 34, 72, 84, { rows: 2 }); }); for (let i = 0; i < 14; i++) s.r(1130 + (i % 2) * 18, 330 + i * 12, 18, 12, C.ink).r(1148 - (i % 2) * 18, 330 + i * 12, 18, 12, C.paper); s.r(1130, 100, 12, 232, C.wood).box(1210, 160, 84, C.lime, { foot: 190, label: 'done', size: 44 }).say(b, 470, 186, { size: 38 }); },
    alt: 'pixel art: a two-lane race. an orange bot for Claude Code and a blue one for Codex carry the same piece of work toward one finish flag',
  },
  '/ai-plans/claude-code-vs-cursor': {
    set: { sky: 'birches', G: 438, clouds: [[620, 16]] },
    draw: (s, b) => { let top = house(s, 300, 280, 180, C.cream, '#f0a56b'); s.r(264, 330, 72, 114, C.purple).tile('Claude Code', 110, 300, { foot: top + 52 }).bot('boxo', 'tangerine', 'happy', 120, 480); top = house(s, 960, 420, 200, C.cream, C.deep); s.r(810, 324, 84, 120, C.blue).r(1030, 324, 84, 120, C.lilac); s.box(850, 160, 54, C.paper, { foot: 312, label: 'Cursor', size: 38 }).box(1070, 160, 54, C.paper, { foot: 312, label: 'Claude', size: 38 }); s.box(1230, 72, 110, C.purple).r(1212, 366, 36, 9, C.ink).coin(1206, 282, 6).say(b, 470, 140, { size: 38 }); s.bot('tofu', 'violet', 'look', 120, 690); },
    alt: 'pixel art: a little house of its own for Claude Code, and a bigger house with one door for Cursor and a second for Claude that has a coin box beside it',
  },
  '/ai-plans/claude-code-vs-gemini-cli': {
    set: { sky: 'cliffs', G: 438, ground: 'sand', clouds: [[600, 20]] },
    draw: (s, b) => { s.prop('p-newspaper', 290, 330).box(330, 230, 60, C.lemon, { foot: 150, label: 'old news', size: 44, rot: -4 }); gate(s, 760, { w: 170 }); s.box(700, 220, 60, C.paper, { foot: 250, label: 'Gemini CLI', size: 38 }); s.trail([[850, 474], [1000, 474]], C.paper, 40); door(s, 1130, 190, 220, C.lime, 'Claude Code', { open: true, size: 38 }); s.bot('pip', 'blue', 'big', 130, 580).bot('boxo', 'tangerine', 'happy', 100, 1140).say(b, 760, 130, { size: 30 }); },
    alt: 'pixel art: a big old newspaper marked "old news", a lowered bar by a sign for Gemini CLI, and an open door marked Claude Code',
  },
  '/ai-plans/claude-code-vs-github-copilot': {
    set: { sky: 'layers', G: 438, clouds: [[60, 20]] },
    draw: (s, b) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 8 - (r === 2 ? 3 : 0); i++) s.box(140 + i * 60 + r * 15, 52, 52, r === 1 && i === 4 ? C.lime : C.paper, { foot: 330 + r * 58 }); s.box(330, 200, 60, C.lilac, { foot: 506, label: 'Copilot', size: 42 }).bot('mochi', 'pink', 'happy', 130, 420, { foot: 282 }).say('...and the rest?', 160, 200, { size: 36 }); s.r(654, 100, 12, 344, C.paper); s.bot('boxo', 'tangerine', 'happy', 170, 950, { flip: true }).prop('p-folder', 130, 950, { foot: 268 }).trail([[1050, 450], [1290, 450]], C.paper, 36).box(900, 270, 60, C.lemon, { foot: 506, label: 'Claude Code', size: 42 }).say(b, 860, 130, { size: 36 }); },
    alt: 'pixel art: a pink bot finishing the line you type on a big keyboard, marked Copilot, and an orange bot walking off with the whole folder, marked Claude Code',
  },
  '/ai-plans/claude-code-vs-opencode': {
    set: { sky: 'layers', G: 438, clouds: [[600, 20]] },
    draw: (s, b) => { s.box(260, 230, 190, C.cream, { foot: 330 }).box(260, 130, 110, C.purple, { foot: 294 }).r(230, 222, 18, 36, C.ink).r(272, 222, 18, 36, C.ink).box(260, 270, 60, C.paper, { foot: 508, label: 'Claude Code', size: 42 }).r(254, 330, 12, 110, C.cream).bot('boxo', 'tangerine', 'happy', 120, 450); s.box(960, 620, 150, C.cream, { foot: 330 }); ['Claude', 'GPT', 'Kimi', 'local'].forEach((n, i) => { const x = 740 + i * 147; s.box(x, 110, 84, [C.lemon, C.blush, C.lime, C.lilac][i], { foot: 306 }).r(x - 24, 246, 12, 30, C.ink).r(x + 12, 246, 12, 30, C.ink).words(n, x, 188, 32); }); s.r(954, 330, 12, 110, C.cream).box(960, 230, 60, C.paper, { foot: 508, label: 'OpenCode', size: 42 }).bot('goo', 'mint', 'look', 120, 780).bot('cheep', 'sun', 'happy', 120, 1150).say(b, 420, 170, { size: 36 }); },
    alt: 'pixel art: a single wall socket marked Claude Code, and a long strip marked OpenCode with sockets for Claude, GPT, Kimi and a local model',
  },
  '/ai-plans/codex-vs-cursor': {
    set: { sky: 'islands', G: 438, clouds: [[60, 20, 'pink']] },
    draw: (s, b) => { s.tile('Codex', 140, 420, { foot: 236, rot: -8 }).prop('p-bag', 270, 420).box(420, 230, 60, C.paper, { foot: 508, label: 'your ChatGPT', size: 34 }).bot('hearty', 'pink', 'big', 160, 210).say(b, 540, 98, { size: 34 }); shop(s, 1030, 340, 270, 'Cursor', { c: C.deep }); s.bot('tofu', 'violet', 'open', 90, 1030, { foot: 372 }).bot('loaf', 'tangerine', 'look', 120, 740, { flip: true }); },
    alt: 'pixel art: a tile saying Codex already sticking out of a bag marked "your ChatGPT", while a shop marked Cursor waits across the way',
  },
  '/ai-plans/codex-vs-opencode': {
    set: { sky: 'falls', G: 438, clouds: [[640, 20]] },
    draw: (s, b) => { door(s, 280, 230, 260, C.blue, 'Codex', { size: 44 }); door(s, 1040, 230, 260, C.lilac, 'OpenCode', { size: 44 }); s.lock(226, 300).lock(986, 300); s.prop('s-key', 190, 660, { foot: 400 }).trail([[560, 470], [410, 470]], C.paper, 36).trail([[770, 470], [910, 470]], C.paper, 36).bot('kit', 'violet', 'happy', 110, 660, { foot: 226 }).say(b, 500, 110, { size: 34 }); },
    alt: 'pixel art: one big golden key between two doors with the same lock, one marked Codex and one marked OpenCode',
  },
};
