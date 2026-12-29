import { C } from './stage.mjs';

export const WORK = {
  '/guides/claude-code-modes': {
    set: { sky: 'layers', G: 450, ground: 'sand' },
    draw(s, b) {
      s.tile('Claude Code', 156, 150).box(752, 684, 282, C.night, { lip: C.ink });
      for (const [i, mode] of ['manual', 'plan', 'auto'].entries()) {
        const x = 536 + 216 * i;
        s.words(mode, x, 198, 42, C.cream).r(x - 9, 264, 18, 150, C.ink);
        for (let y = 270; y < 420; y += 30) s.r(x + 24, y, 18, 6, C.sky);
        s.box(x, 120, 48, [C.pink, C.lime, C.gold][i], { foot: [378, 306, 426][i], lip: C.paper });
      }
      s.bot('boxo', 'tangerine', 'look', 170, 336).say(b, 320, 138, { size: 38 }).prop('p-shield', 136, 1180);
    },
    alt: 'an orange bot at a Claude Code mixing desk with three sliders labelled manual, plan and auto, beside a shield',
  },
  '/for/sales': {
    set: { sky: 'pond', G: 432, clouds: [[1050, 22]] },
    draw(s, b) {
      s.prop('s-phone', 156, 150);
      for (let i = 0; i < 25; i++) {
        const h = 12 + Math.round(8 * Math.sin(i * .64) ** 2 * Math.cos(i * .17) ** 2) * 12;
        s.r(216 + i * 18, 240 - h / 2, 12, h, C.paper);
      }
      s.bot('kit', 'pink', 'focus', 182, 534).say(b, 548, 138);
      s.box(952, 478, 180, C.wood, { lip: C.cream });
      for (const [i, label] of ['asked', 'agreed'].entries()) {
        const x = 840 + i * 222;
        s.r(x - 90, 300, 180, 24, C.bark).paper(x, i ? 234 : 166, 168, i ? 84 : 150, { rows: i ? 2 : 5, hi: i });
        s.box(x, 198, 72, i ? C.lime : C.cream, { foot: 414, label });
      }
    },
    alt: 'a pink cat bot sorts notes from a desk phone into two separate trays for what the buyer asked and what both sides agreed',
  },
  '/for/project-managers': {
    set: { sky: 'cliffs', G: 414, water: [[336, 1008]] },
    draw(s, b) {
      s.bot('bruin', 'sun', 'look', 176, 144).say(b, 144, 192, { size: 38 });
      for (const x of [300, 480, 840, 1020]) {
        s.r(x - 24, 330, 48, 162, C.bark).box(x, 180, 42, C.wood, { foot: 360, lip: C.cream });
      }
      s.r(552, 42, 12, 198, C.ink).r(750, 42, 12, 198, C.ink);
      s.box(660, 240, 72, C.gold, { foot: 252, label: 'blocked' }).box(660, 324, 36, C.bark, { foot: 60, lip: C.wood });
      s.trail([[570, 264], [570, 336], [744, 336], [744, 264]], C.paper, 20);
      s.prop('p-folder', 126, 1020, { foot: 318 }).bot('pip', 'blue', 'focus', 146, 1194, { flip: true });
    },
    alt: 'a missing bridge span marked blocked hangs above a gap between a waiting bot and the folder it needs',
  },
  '/use-cases/data-analysis': {
    set: { sky: 'birches', G: 450, ground: 'lemon' },
    draw(s, b) {
      for (const [i, label] of ['last week', 'this week'].entries()) {
        const x = 102 + i * 342;
        s.window(x + 150, 84, 300, 348, { bar: i ? C.lime : C.sky });
        s.words(label, x + 150, 138);
        for (let j = 0; j < 6; j++) {
          const y = 210 + j * 36;
          s.r(x + 30, y, 48, 18, C.grey);
          s.r(x + 96, y, [84, 126, 72, i ? 162 : 90, 108, 60][j], 18, j === 3 ? C.red : C.deep);
        }
      }
      s.prop('p-magnifier', 170, 744, { foot: 438, rot: -16 }).bot('hop', 'emerald', 'focus', 214, 1032, { flip: true }).say(b, 1212, 168, { right: true, size: 38 });
    },
    alt: 'two weekly spreadsheets with the same rows side by side, a green bot looking at the one red bar that grew',
  },
};
