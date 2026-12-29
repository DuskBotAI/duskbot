import { C } from './stage.mjs';

function seat(s, x, y, colour) {
  s.box(x, 42, 36, colour, { foot: y + 36 }).r(x - 30, y + 24, 60, 18, colour);
  for (const dx of [-18, 12]) s.r(x + dx, y + 42, 6, 6, colour);
}

function cart(s, x, full) {
  if (full) s.prop('s-parcel', 168, x, { foot: 282 });
  s.r(x - 168, 132, 54, 18, C.ink).r(x - 126, 144, 18, 156, C.ink);
  s.r(x - 114, 180, 234, 18, C.ink).r(x - 114, 282, 216, 18, C.ink);
  for (let i = 0; i < 3; i++) s.r(x + 108 - i * 12, 192 + i * 30, 18, 36, C.ink);
  for (let i = -2; i <= 2; i++) s.r(x - 12 + i * 36, 198, 12, 84, C.ink);
  s.r(x - 108, 234, 216, 12, C.ink);
  for (const dx of [-84, 60]) s.box(x + dx, 48, 48, C.ink, { foot: 348 }).r(x + dx - 6, 318, 12, 12, C.paper);
}

export const DUELS = {
  '/vs/openclaw-vs-chatgpt-agent': {
    set: { sky: 'night', G: 450 },
    draw(s, b) {
      s.moon(1140, 54, 18);
      s.r(84, 108, 588, 348, C.red).r(120, 144, 516, 270, C.night);
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 6; col++) {
          const x = 180 + col * 72 + (col > 2 ? 36 : 0);
          seat(s, x, 192 + row * 72, row === 1 && col === 5 ? C.lime : C.blue);
        }
      }
      s.box(378, 684, 120, C.gold, { foot: 162, lip: C.lemon });
      for (let i = 0; i < 18; i++) {
        for (const y of [60, 132]) s.r(66 + i * 36, y, 12, 12, C.paper);
      }
      s.box(378, 396, 60, C.ink, { foot: 132, label: 'box office', size: 44, ink: C.paper });
      s.trail([[624, 282], [720, 282], [816, 354]], C.lime, 24);
      s.prop('s-mobile', 216, 834, { rot: -9 }).bot('hoot', 'violet', 'big', 208, 1074, { flip: true }).say(b, 1104, 192, { right: true, size: 38 });
    },
    alt: 'a night owl waits by a phone while a single lime seat lights up on the box office seating chart under a crescent moon',
  },
  '/vs/openclaw-vs-zapier': {
    set: { sky: 'layers', G: 432, ground: 'sand' },
    draw(s, b) {
      s.box(396, 456, 276, C.paper, { foot: 390, lip: C.green });
      for (let i = 0; i < 5; i++) {
        const y = 138 + i * 48;
        if (i === 2) s.r(174, y, 444, 42, C.lemon);
        s.r(198, y + 12, 18, 18, i === 2 ? C.red : C.grey);
        for (const x of [234, 372, 474]) s.r(x, y + 12, 72 + 12 * ((i + x / 6) % 4), 18, i === 2 ? C.ink : C.grey);
      }
      s.box(690, 216, 306, C.deep, { foot: 438, lip: C.sky }).r(624, 162, 132, 234, C.night);
      for (const y of [198, 282, 366]) s.box(690, 102, 48, C.cream, { foot: y + 24, lip: C.paper });
      for (const [x, y] of [[984, 96], [1080, 264]]) {
        s.box(x, 336, 114, C.paper, { foot: y + 114 });
        s.r(x - 156, y + 108, 36, 24, C.paper).r(x - 156, y + 132, 18, 12, C.paper);
        s.r(x - 132, y + 30, 54, 54, C.red).r(x - 60, y + 30, 192, 18, C.ink).r(x - 60, y + 66, 120, 18, C.grey);
        s.r(x - 114, y + 36, 12, 24, C.paper).r(x - 114, y + 66, 12, 12, C.paper);
      }
      s.bot('bruin', 'sun', 'look', 180, 120).say(b, 30, 96);
    },
    alt: 'a yellow bot watches one flagged spreadsheet row pass through blue rollers and emerge as a pair of identical chat alerts',
  },
  '/vs/grok-bot-vs-cursor': {
    set: { sky: 'dunes', G: 432, ground: 'lemon' },
    draw(s, b) {
      s.r(0, 54, 894, 384, C.ink);
      for (let i = 0; i < 21; i++) {
        for (const y of [66, 402]) s.r(i * 42 + 18, y, 18, 18, C.cream);
      }
      for (const [i, colour] of [C.lemon, C.pink].entries()) {
        const x = 216 + i * 444;
        s.r(x - 210, 96, 420, 294, colour);
        cart(s, x + 24, i === 0);
      }
      s.bot('boxo', 'tangerine', 'look', 204, 1110, { flip: true }).say(b, 1296, 168, { right: true, size: 34 });
    },
    alt: 'an orange bot reviews two frames of a checkout bug recording. the parcel in the shopping cart disappears in the next frame',
  },
  '/vs/codex-vs-gemini-cli': {
    set: { sky: 'pond', G: 450, clouds: [[102, 42]] },
    draw(s, b) {
      s.box(660, 660, 312, C.deep, { foot: 450 });
      for (const [i, x] of [504, 816].entries()) {
        const side = i ? 1 : -1;
        for (let layer = 0; layer < 3; layer++) {
          const width = 300 - layer * 24;
          const left = i ? 666 : 654 - width;
          const y = 114 - layer * 30;
          s.r(left, y, width, 306, [C.grey, C.cream, C.paper][layer]);
          s.r(left + (i ? 0 : width - 42), y + 12, 42, 306, [C.grey, C.cream, C.paper][layer]);
        }
        s.r(x + side * 120 - 36, 180 + 96 * i, 78, 48, i ? C.pink : C.gold);
        s.words(i ? 'Gemini CLI' : 'Codex', 660 + side * 132, 90, 36);
        for (let j = 0; j < 5; j++) {
          const w = [162, 126, 174, 96, 150][j];
          s.r(660 + side * 132 - 84, 174 + j * 36, w, 18, j === 2 ? C.lime : C.grey);
        }
      }
      s.r(654, 72, 12, 306, C.grey);
      s.box(660, 300, 72, C.night, { foot: 450, label: 'AGENTS.md', size: 42, ink: C.paper });
      s.bot('kit', 'pink', 'focus', 216, 180).bot('hop', 'emerald', 'look', 210, 1116, { flip: true }).say(b, 1290, 186, { right: true, size: 34 });
    },
    alt: 'a cat and a rabbit read the same open AGENTS.md manual, with the matching instruction highlighted on both the Codex and Gemini CLI pages',
  },
  '/vs/open-webui-vs-librechat': {
    set: { sky: 'dunes', ground: 'sand', G: 306 },
    draw(s, b) {
      for (const d of [-1, 0, 1]) {
        const y = 336 + d * 162;
        for (let i = 0; i < 27; i++) {
          const x = 372 + i * 12, dy = 336 + i * 6 * d;
          if (i % 3 === 1) s.r(x, dy - 30, 18, 60, C.bark);
          for (const k of [-18, 12]) s.r(x, dy + k, 12, 12, C.night);
        }
        for (let x = 708; x < 1320; x += 42) s.r(x, y - 30, 18, 60, C.bark);
        for (const k of [-18, 12]) s.r(696, y + k, 624, 12, C.night);
      }
      for (let x = 0; x <= 378; x += 42) s.r(x, 306, 18, 60, C.bark);
      s.r(0, 318, 408, 12, C.night).r(0, 348, 402, 12, C.night);
      s.box(210, 240, 180, C.red, { foot: 282 });
      s.r(114, 114, 192, 132, C.sky).box(210, 282, 24, C.night, { foot: 132 });
      s.bot('bruin', 'tangerine', 'look', 126, 186, { foot: 246 });
      s.box(342, 180, 96, C.red, { foot: 282, lip: C.blush });
      s.r(360, 132, 36, 54, C.night).box(378, 54, 24, C.night, { foot: 144 });
      s.box(450, 48, 48, C.gold, { foot: 258 });
      s.r(66, 264, 390, 18, C.night);
      for (const x of [132, 240, 372]) s.box(x, 78, 78, C.ink, { foot: 336 }).box(x, 42, 42, C.cream, { foot: 318 });
      s.r(126, 288, 252, 18, C.grey);
      for (const x of [132, 240, 372]) s.r(x - 6, 288, 12, 18, C.red);
      s.say(b, 114, 90, { size: 36 });
      for (const [i, name] of ['ChatGPT', 'OpenAI API', 'Ollama'].entries()) {
        const y = 174 + 162 * i, x = [930, 1050, 882][i];
        s.box(x, 414, 36, [C.deep, C.red, C.green][i], { foot: y - 12 });
        s.box(x, 396, 84, C.paper, { foot: y - 42 });
        s.words(name, x + 54, y - 102, 38);
        if (i === 0) {
          s.r(x - 180, y - 120, 96, 78, C.grey).r(x - 180, y - 120, 96, 18, C.red);
          for (const d of [-162, -114]) s.r(x + d, y - 132, 12, 24, C.night);
          for (let j = 0; j < 6; j++) s.r(x - 168 + j % 3 * 24, y - 90 + Math.floor(j / 3) * 24, 18, 18, j === 4 ? C.red : C.paper);
        }
        if (i === 1) s.prop('s-coins', 84, x - 138, { foot: y - 42 });
        if (i === 2) {
          for (const dy of [114, 78]) {
            s.box(x - 132, 108, 30, C.night, { foot: y - dy + 30 });
            s.r(x - 174, y - dy + 12, 12, 12, C.lime).r(x - 144, y - dy + 12, 54, 12, C.blue);
          }
        }
      }
    },
    alt: 'a bear driving a red locomotive reaches a three-way junction. the ChatGPT platform carries a calendar, OpenAI API a purse of coins, and Ollama a server',
  },
  '/vs/openclaw-vs-open-webui': {
    set: { sky: 'night', G: 456, hills: [[1260, 180, 48]] },
    draw(s, b) {
      s.moon(690, 42, 16);
      s.r(0, 90, 630, 366, C.wood);
      for (let i = 0; i < 9; i++) s.r(0, i * 12, 396 + 30 * i, 108 - i * 12, C.red);
      s.r(0, 108, 606, 144, C.night).r(0, 276, 606, 162, C.deep);
      s.r(0, 252, 642, 12, C.cream).r(0, 438, 642, 12, C.cream);
      s.laptop(156, { w: 198, foot: 252, on: false });
      s.r(90, 138, 132, 96, C.ink);
      s.bot('loaf', 'pink', 'sleepy', 174, 396, { foot: 252 });
      s.zzz(480, 198, C.lemon);
      s.paper(282, 174, 96, 78, { rows: 2, hi: 0, rot: -8 });
      for (let i = 0; i < 3; i++) {
        const y = 288 + i * 48;
        s.box(174, 270, 42, C.night, { foot: y + 42, lip: C.ink });
        for (const x of [66, 90, 114]) s.r(x, y + 18, 12, 12, i === 1 && x === 90 ? C.gold : C.lime);
        s.r(180, y + 18, 102, 12, C.blue);
      }
      s.bot('kit', 'sun', 'focus', 162, 438, { foot: 438 });
      s.trail([[534, 378], [684, 378], [792, 282], [900, 264]], C.lemon, 24);
      s.grid([
        '.............ww', '..........wwwww', '.......wwwwwwwb', '....wwwwwwwwbb.',
        '.wwwwwwwwwwbbb.', 'wwwwwwwbwwbbb..', '...wwbbwwwwbb..', '.....bwwwwwb...',
        '.....bbbwwwb...', '.....bb..ww....', '.....b....w....',
      ], 9, 660, 246, { w: C.paper, b: C.blue });
      s.box(924, 192, 312, C.grey, { foot: 462, lip: C.paper });
      s.r(840, 180, 168, 234, C.night).r(888, 162, 72, 6, C.night).r(906, 426, 36, 18, C.paper);
      s.grid([
        '.....gg.....', '...gggggg...', '..ggyyyygg..', '.ggywwyyygg.',
        '.gyywyyyyyg.', '.gyyyyyyyyg.', '.gyyyyyyyyg.', '.gyyyyyyyyg.',
        'ggyyyyyyyygg', 'gyyyyyyyyyyg', 'gggggggggggg', '....yyyy....', '.....gg.....',
      ], 10, 864, 228, { g: C.gold, y: C.lemon, w: C.paper });
      s.bot('hop', 'emerald', 'big', 222, 1164, { flip: true });
      s.say(b, 1290, 144, { right: true, size: 36 });
    },
    alt: 'a sleeping pink bot beside a dark laptop upstairs, while a cat bot downstairs at a running server sends a paper plane to a phone with a yellow bell',
  },
};
