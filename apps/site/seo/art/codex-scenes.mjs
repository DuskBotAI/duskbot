import { C } from './stage.mjs';
import { wagon } from './pieces.mjs';

export const CODEX_SCENES = {
  '/guides/claude-code-to-codex': {
    set: { sky: 'cliffs', G: 384, water: [[240, 1080]], clouds: [[78, 36, 'pink']] },
    draw(s, b) {
      s.sun(1116, 54, 12);
      for (const [x, name] of [[144, 'Claude Code'], [1176, 'Codex']]) {
        for (const dx of [-96, 96]) {
          s.r(x + dx - 15, 312, 30, 150, C.bark).r(x + dx - 21, 312, 42, 18, C.cream);
        }
        s.box(x, 276, 36, C.wood, { foot: 384, lip: C.cream }).tile(name, 186, x, { foot: 348 });
      }
      s.r(372, 186, 60, 162, C.night).r(372, 216, 60, 36, C.paper);
      s.box(402, 84, 36, C.red, { foot: 192, lip: C.blush });
      for (const [x, y, w] of [[402, 114, 42], [357, 66, 54], [288, 24, 72]]) s.box(x, w, 30, C.paper, { foot: y + 24 });
      s.box(606, 276, 198, C.cream, { foot: 360 }).r(486, 168, 240, 168, C.sky);
      s.bot('bruin', 'blue', 'look', 168, 606, { foot: 336 }).say(b, 516, 106);
      s.box(606, 318, 30, C.red, { foot: 168, lip: C.blush });
      s.prop('p-folder', 168, 873, { foot: 354 });
      s.box(873, 162, 60, C.lemon, { foot: 342, label: 'skills', size: 42 });
      for (let i = 0; i < 5; i++) s.r(318 + i * 18, 348 + i * 24, 702 - i * 42, 24, [C.red, C.paper, C.deep, C.deep, C.night][i]);
      for (const x of [630, 702, 774, 846]) s.box(x, 30, 30, C.sky, { foot: 432 });
      s.grid([
        '...rrrrr...', '..rrwwwrr..', '.rrwwrwwrr.', 'rrwrwrwrwrr', 'rwwwrrrwwwr', 'rwrrryrrrwr',
        'rwwwrrrwwwr', 'rrwrwrwrwrr', '.rrwwrwwrr.', '..rrwwwrr..', '...rrrrr...',
      ], 16, 366, 294, { r: C.red, w: C.cream, y: C.gold });
      for (const x of [294, 378, 576, 876, 948]) s.r(x, 468, 66, 12, C.paper);
    },
    alt: 'a blue bear bot pilots a paddlewheel ferry carrying a folder marked skills from the Claude Code dock to the Codex dock',
  },
  '/guides/codex-computer-use': {
    set: { sky: 'night', G: 474 },
    draw(s, b) {
      s.r(576, 384, 168, 108, C.grey).box(660, 384, 30, C.cream, { foot: 510, lip: C.paper });
      s.box(660, 1176, 420, C.grey, { foot: 444, lip: C.paper });
      s.r(96, 48, 1128, 354, C.night);
      s.window(960, 114, 432, 252, { bar: C.purple, page: C.lilac });
      s.grid([
        'wwwwwwwwwwwww', 'bbwwwwwwwwwbb', 'wbbwwwwwwwbbw', 'wwbbwwwwwbbww', 'wwwbbwwwbbwww',
        'wwwwbbbbbwwww', 'wwwbbwwwbbwww', 'wwbbwwwwwbbww', 'wbbwwwwwwwbbw',
      ], 12, 942, 174, { b: C.blue, w: C.paper });
      s.words('mail', 1020, 294, 43, C.night);
      s.window(486, 72, 696, 312, { bar: C.blue, page: C.cream });
      s.r(138, 108, 84, 276, C.grey);
      for (const [i, colour] of [C.red, C.gold, C.lime, C.deep, C.ink].entries()) s.r(156, 126 + i * 48, 48, 36, colour);
      s.grid([
        '.......b....', '......b..ggg', '......bgggg.', '.....ll.....', '....llll....', '....llll....',
        '...llwllg...', '..llwllllg..', '.llwllllllg.', '.lllllllllg.', '.llllllllgg.', '..llllllgg..', '...gggggg...',
      ], 18, 270, 132, { b: C.bark, g: C.green, l: C.grass, w: C.lemon });
      s.bot('kit', 'tangerine', 'focus', 168, 678, { foot: 366, flip: true }).say(b, 798, 192, { right: true, size: 38 });
      s.grid(['......pp', '.....ppp', '....yyp.', '...yyy..', '..yyy...', '.byy....', '.bb.....', 'k.......'], 12, 480, 252, { p: C.pink, y: C.gold, b: C.wood, k: C.ink });
    },
    alt: 'an orange cat bot draws a green pear in a paint window while a separate mail window stays in the background',
  },
  '/guides/codex-automations': {
    set: { sky: 'layers', ground: 'sand', G: 432, clouds: [[180, 30, 'pink']] },
    draw(s, b) {
      s.sun(48, 84, 14);
      for (let x = 6; x < 1320; x += 54) s.r(x, 438, 30, 36, C.bark);
      s.r(0, 432, 1320, 12, C.night).r(138, 354, 936, 18, C.ink);
      for (const [x, name, colour] of [[252, 'local', C.lime], [594, 'worktree', C.sky]]) {
        s.prop('p-folder', 144, x, { foot: 324 });
        wagon(s, x, colour, { w: 294, h: 108, foot: 430, label: name });
      }
      s.box(924, 222, 204, C.red, { foot: 330 });
      s.r(834, 144, 180, 156, C.cream).box(924, 264, 30, C.night, { foot: 138 });
      s.bot('kit', 'blue', 'look', 150, 924, { foot: 288 }).say(b, 834, 102, { right: true, size: 38 });
      s.box(1038, 456, 114, C.red, { foot: 396, lip: C.pink });
      s.r(1128, 216, 66, 72, C.night);
      s.prop('s-clock', 198, 1158, { foot: 264 }).box(1248, 48, 48, C.gold, { foot: 348 });
      for (const x of [864, 1032, 1200]) {
        s.box(x, 84, 78, C.ink, { foot: 432 }).r(x - 18, 378, 36, 36, C.cream);
      }
    },
    alt: 'a train at sunrise with a clock on its engine and a blue cat bot looking back at two folders in wagons marked local and worktree',
  },
  '/guides/codex-exec': {
    set: { sky: 'night', G: 444 },
    draw(s, b) {
      s.moon(1182, 42, 12);
      s.bot('hop', 'tangerine', 'look', 210, 210).say(b, 54, 138, { size: 40 });
      s.box(804, 732, 180, C.sky, { foot: 444, lip: C.blue });
      for (const [i, name] of ['answer', 'events'].entries()) {
        const x = 636 + i * 336;
        s.box(x, 288, 36, C.night, { foot: 324 }).words(name, x, 354, 46);
      }
      s.paper(636, 132, 222, 174, { rows: 5, hi: 2 });
      s.r(834, 0, 276, 306, C.paper);
      for (let y = 6; y < 300; y += 24) {
        for (const x of [846, 1086]) s.r(x, y, 12, 12, C.night);
      }
      for (const [i, w] of [156, 120, 186, 96, 162, 114].entries()) {
        s.r(876, 24 + i * 48, w, 18, i % 2 ? C.deep : C.pink);
      }
      for (const x of [480, 1128]) s.r(x, 372, 18, 18, C.green);
    },
    alt: 'an orange rabbit bot watches a printer produce one sheet marked answer beside a long perforated roll of events',
  },
  '/guides/codex-worktrees': {
    set: { sky: 'teal', G: 444, hills: [[600, 390, 24]] },
    draw(s, b) {
      s.r(630, 336, 60, 114, C.bark);
      for (const [side, label] of [[-1, 'local'], [1, 'worktree']]) {
        const x = 660 + side * 312;
        for (let i = 0; i < 9; i++) {
          s.r(630 + side * (i + 1) * 36, 330 - i * 18, 60, 48, C.bark);
        }
        s.box(x, 348, 36, C.bark, { foot: 204, lip: C.wood });
        s.prop('p-folder', 132, x, { foot: 174 });
        s.box(x, 228, 66, side < 0 ? C.lemon : C.lime, { foot: 192, label });
      }
      s.box(660, 282, 72, C.cream, { foot: 444, label: 'git history' });
      s.bot('sprout', 'tangerine', 'look', 162, 138).say(b, 24, 290, { size: 36 });
      s.bot('boxo', 'blue', 'happy', 156, 1164, { flip: true }).paper(1038, 312, 114, 126, { rows: 4, rot: -9 });
    },
    alt: 'the trunk of a tree marked git history branches into a local folder and a separate worktree where a blue bot has the patch',
  },
  '/guides/codex-api-key': {
    set: { sky: 'pond', G: 444, ground: 'lemon' },
    draw(s, b) {
      s.box(498, 810, 396, C.night, { lip: C.deep });
      s.tile('ChatGPT', 174, 234, { foot: 270 }).prop('s-key', 138, 738, { foot: 234, rot: -12 });
      s.words('your plan', 234, 318, 46, C.paper).words('API bill', 738, 318, 46, C.paper);
      s.r(384, 162, 228, 36, C.ink).r(576, 114, 36, 84, C.ink);
      for (let i = 0; i < 8; i++) s.r(486 - 12 * i, 246 - 12 * i, 30, 30, C.cream);
      s.box(408, 84, 84, C.gold, { foot: 204, lip: C.lemon });
      s.box(498, 84, 84, C.grey, { foot: 306 }).r(480, 246, 36, 36, C.ink);
      s.bot('bruin', 'pink', 'big', 204, 1104, { flip: true }).say(b, 1296, 150, { right: true, size: 35 });
    },
    alt: 'a pink bear bot beside a large account selector with its lever pointing to the ChatGPT plan instead of the key for an API bill',
  },
};
