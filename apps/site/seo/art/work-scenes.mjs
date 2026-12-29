import { C } from './stage.mjs';

export const WORK = {
  '/guides/claude-code-status': {
    set: { sky: 'pond', G: 450, ground: 'sand', clouds: [[84, 36]] },
    draw(s, b) {
      s.window(648, 48, 786, 402, { page: C.night, bar: C.cream });
      s.words('> /statusline', 450, 114, 50, C.paper).r(612, 120, 24, 48, C.lime);
      s.r(288, 198, 300, 18, C.blue).r(288, 240, 204, 18, C.sky);
      s.r(288, 306, 720, 108, C.ink).words('context', 396, 336, 48, C.paper);
      for (let i = 0; i < 10; i++) {
        s.r(516 + i * 48, 330, 36, 60, i < 6 ? C.blue : C.night);
      }
      s.box(852, 288, 264, C.sky, { foot: 306, lip: C.paper });
      s.r(720, 144, 264, 156, C.blue);
      for (let i = 0; i < 8; i++) s.r(720, 78 + i * 30, i % 2 ? 18 : 36, 6, C.night);
      for (const [x, y, d] of [[930, 174, 12], [912, 138, 18], [936, 108, 18]]) s.r(x, y, d, d, C.paper);
      s.r(810, 198, 96, 54, C.red).r(834, 186, 48, 78, C.red).r(906, 210, 12, 30, C.red);
      s.r(792, 210, 18, 30, C.red).r(780, 198, 12, 54, C.red).r(876, 210, 12, 12, C.ink);
      s.bot('kit', 'tangerine', 'look', 186, 1146, { flip: true }).say(b, 1284, 216, { right: true, size: 38 });
      s.prop('p-mug', 120, 162);
    },
    alt: 'an orange cat bot watches a fish in a tank filled to the same level as the context meter below the /statusline command',
  },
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
  '/use-cases/vendor-quote-comparison': {
    set: { sky: 'layers', G: 450, ground: 'sand' },
    draw(s, b) {
      s.r(162, 114, 618, 210, C.wood);
      for (const x of [138, 780]) s.r(x, 114, 24, 288, C.bark);
      for (const x of [204, 732]) {
        s.box(x, 108, 108, C.ink, { foot: 456 }).box(x, 60, 60, C.grey, { foot: 432 });
        s.r(x - 12, 390, 24, 24, C.ink);
      }
      s.box(468, 708, 108, C.wood, { foot: 408, lip: C.cream });
      for (let i = 0; i < 12; i++) {
        const x = 102 + i * 66, stripe = i % 2 ? C.cream : C.red;
        s.r(x, 90, 66, 48, stripe).box(x + 30, 66, 30, stripe, { foot: 156 });
      }
      s.box(468, 282, 72, C.night, { foot: 108, label: 'coffee', size: 46, ink: C.paper });
      s.r(144, 210, 114, 90, C.night).r(138, 198, 126, 24, C.grey).r(156, 186, 90, 12, C.ink);
      s.grid(['...###..', '..####.#', '.####.##', '####.###', '###.####', '##.####.', '#.####..', '..###...'], 6, 178, 236, { '#': C.wood });
      for (let i = 0; i < 3; i++) {
        const x = 360 + i * 156;
        s.paper(x, 174, 132, 144, { rows: 4, hi: i });
        s.r(x - 30, 168, 60, 18, C.gold);
      }
      s.box(468, 330, 66, C.cream, { foot: 390, label: 'quotes', size: 42 });
      s.bot('hop', 'blue', 'focus', 222, 1104, { flip: true }).say(b, 1248, 168, { right: true, size: 38 });
    },
    alt: 'a blue rabbit bot compares three clipped quotes with different lines highlighted on a coffee cart under a red striped awning',
  },
  '/use-cases/agency-client-report': {
    set: { sky: 'islands', G: 444, ground: 'lemon' },
    draw(s, b) {
      for (const [x, y, color] of [[192, 54, C.red], [330, 30, C.deep], [468, 60, C.pink], [330, 348, C.green]]) {
        s.box(x, 120, 90, C.paper, { foot: y + 90 });
        s.box(x, 36, 36, color, { foot: y + 48 }).box(x, 72, 24, color, { foot: y + 78 });
      }
      for (let i = 0; i < 7; i++) {
        s.r(96 + i * 30, 150 + i * 18, 468 - i * 60, 18, C.deep);
        s.r(138 + i * 30, 150 + i * 18, 36, 18, C.sky);
      }
      s.r(276, 270, 108, 42, C.deep).r(288, 270, 30, 42, C.sky);
      s.box(330, 522, 42, C.night, { foot: 174 });
      s.box(330, 198, 66, C.lemon, { foot: 204, label: 'leads', size: 42 });
      s.trail([[420, 390], [606, 390]], C.green, 24);
      s.bot('kit', 'violet', 'look', 204, 1140, { flip: true });
      s.box(786, 396, 264, C.paper, { foot: 450, lip: C.gold });
      const up = ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..', '..###..'];
      for (const [i, label] of ['spend', 'enquiries', 'qualified'].entries()) {
        const y = 216 + i * 78;
        s.words(label, 732, y, 40);
        if (i) s.grid(i === 1 ? up : [...up].reverse(), 7, 888, y - 6, { '#': i === 1 ? C.deep : C.red });
        else s.r(888, y + 6, 48, 12, C.ink).r(888, y + 30, 48, 12, C.ink);
      }
      s.say(b, 1224, 144, { right: true, size: 38 });
    },
    alt: 'a purple cat bot watches lead cards enter a funnel beside a report showing steady spend, more enquiries and fewer qualified leads so far',
  },
};
