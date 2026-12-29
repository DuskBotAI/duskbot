import { C } from './stage.mjs';

export const GOOGLE_SCENES = {
  '/guides/gemini-cli-migration': {
    set: { sky: 'cliffs', G: 438, water: [[480, 1008]], clouds: [[852, 126, 'pink']] },
    draw(s, b) {
      for (let i = 0; i < 34; i++) s.r(336 + i * 24, 252 - i * 6, 30, 12, C.ink);
      for (const [x, y] of [[348, 252], [1134, 54]]) {
        s.r(x - 15, y, 30, 438 - y, C.wood).r(x - 15, y, 6, 438 - y, C.bark);
        s.box(x, 78, 48, C.ink, { foot: y + 30 }).box(x, 30, 24, C.cream, { foot: y + 18 });
      }
      s.r(696, 150, 18, 60, C.ink).box(705, 90, 36, C.gold, { foot: 180, rot: -14 });
      s.box(705, 288, 30, C.red, { foot: 222 });
      for (const x of [582, 816]) s.r(x, 222, 12, 120, C.ink);
      s.prop('p-folder', 120, 702, { foot: 342 });
      s.box(705, 276, 78, C.red, { foot: 402, lip: C.blush, label: 'skills' });
      s.bot('hop', 'sky', 'look', 186, 144).say(b, 120, 144, { size: 38 });
      s.paper(354, 312, 180, 126, { rows: 3 }).box(354, 234, 60, C.lemon, { foot: 450, label: 'GEMINI.md' });
      s.tile('Antigravity CLI', 252, 1140);
    },
    alt: 'a cable car carries a folder marked skills across the water to Antigravity CLI while GEMINI.md stays on the bank with a blue rabbit bot',
  },
  '/guides/gemini-api-key': {
    set: { sky: 'layers', G: 450, ground: 'lemon' },
    draw(s, b) {
      s.box(816, 528, 252, C.night, { lip: C.lilac }).box(816, 462, 84, C.paper, { foot: 426, label: 'project cap', size: 46 });
      for (let i = 0; i < 12; i++) {
        const x = 594 + i * 36;
        s.r(x, 252, 24, 60, i < 7 ? C.lime : C.ink).r(x + 6, 234, 12, 6, C.grey);
      }
      for (const [x, c, lip] of [[672, C.gold, C.lemon], [960, C.pink, C.blush]]) {
        s.box(x, 144, 18, C.ink, { foot: 210 });
        s.r(x - 18, 114, 36, 90, c).r(x + 12, 144, 30, 18, c).r(x + 12, 174, 18, 12, c);
        s.box(x, 120, 90, c, { foot: 132, lip }).box(x, 48, 30, C.night, { foot: 108 });
      }
      s.bot('kit', 'violet', 'big', 218, 306).say(b, 138, 174, { size: 40 });
      s.prop('s-coins', 142, 1188);
    },
    alt: 'a gold key and a pink key plug into the same project spending meter beside a coin purse and a purple cat bot',
  },
  '/guides/gemini-mac-app': {
    set: { sky: 'birches', G: 444, ground: 'sand' },
    draw(s, b) {
      s.window(456, 54, 492, 246, { bar: C.pink });
      for (let i = 0; i < 4; i++) {
        const y = 114 + i * 42;
        s.r(234, y, 24, 24, [C.blue, C.purple, C.gold, C.green][i]).r(282, y + 6, 114 + (i % 2) * 36, 12, C.grey);
      }
      s.window(702, 126, 468, 228, { bar: C.deep });
      for (const [i, height] of [48, 102, 72, 120, 78, 132].entries()) {
        s.r(504 + i * 66, 324 - height, 42, height, i === 5 ? C.green : C.blue);
      }
      s.r(492, 324, 402, 6, C.grey);
      for (const [x, w, label] of [[342, 258, 'option'], [714, 462, 'space']]) {
        s.box(x, w, 96, C.ink, { foot: 456 }).box(x, w - 12, 72, C.paper, { foot: 432, label, size: 44 });
      }
      s.bot('kit', 'tangerine', 'focus', 220, 1110, { flip: true }).say(b, 1260, 204, { right: true, size: 38 });
    },
    alt: 'an orange bot looks at overlapping list and chart windows above giant option and space keys, the Gemini shortcut on Mac',
  },
  '/guides/gemini-gmail': {
    set: { sky: 'islands', G: 432, clouds: [[120, 42]] },
    draw(s, b) {
      s.prop('s-mailbox', 228, 150);
      s.trail([[222, 216], [342, 108], [522, 84], [630, 120]], C.paper, 24);
      s.r(600, 108, 180, 30, C.paper).r(624, 96, 138, 12, C.paper).r(594, 72, 24, 54, C.deep);
      for (let i = 0; i < 4; i++) {
        s.r(666 - i * 12, 78 - i * 12, 42, 18, C.paper).r(666 - i * 12, 138 + i * 12, 42, 12, C.grey);
        s.r(654 + i * 24, 108, 12, 12, C.deep);
      }
      for (const [i, label] of ['booked', 'changed'].entries()) {
        const x = 438 + i * 312, foot = 426 - i * 36;
        s.box(x, 276, 174, C.paper, { foot, lip: i ? C.lime : C.pink, label });
        for (const dx of [-126, 114]) s.r(x + dx, foot - 108, 12, 36, i ? C.lime : C.pink);
        s.r(x - 114, foot - 36, 114, 12, C.grey);
        for (let j = 0; j < 7; j++) s.r(x + 36 + j * 12, foot - 48, j % 2 ? 6 : 12, 30, C.ink);
      }
      s.bot('pip', 'blue', 'look', 192, 1134, { flip: true }).prop('p-magnifier', 180, 925, { rot: -12 });
      s.say(b, 1212, 168, { right: true, size: 38 });
    },
    alt: 'a plane flies from a mailbox over two flight notices marked booked and changed, and a blue bot examines the newer one with a magnifier',
  },
};
