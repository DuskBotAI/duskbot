import { C } from './stage.mjs';
import { board } from './pieces.mjs';

function typewriter(s, x) {
  s.r(x - 168, 264, 336, 18, C.ink).box(x, 312, 54, C.night, { foot: 300 });
  s.box(x, 228, 180, C.paper, { foot: 288 }).words('returns', x, 126, 46);
  for (const [i, w] of [168, 126, 156].entries()) s.r(x - 84, 192 + i * 24, w, 12, C.grey);
  s.r(x + 78, 240, 6, 24, C.red).r(x + 72, 258, 18, 6, C.red);
  s.box(x, 312, 132, C.red, { foot: 420, lip: C.blush });
  s.box(x, 264, 114, C.night, { foot: 432 });
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 8; j++) s.r(x - 120 + 6 * (i % 2) + 30 * j, 330 + i * 24, 24, 18, C.cream);
  }
  s.r(x - 72, 402, 144, 18, C.cream).box(x, 372, 30, C.red, { foot: 450, lip: C.blush });
}

function carton(s, x, y) {
  s.box(x, 108, 108, C.bark, { foot: y }).box(x - 6, 96, 96, C.wood, { foot: y - 12, lip: C.cream });
  s.r(x - 18, y - 108, 24, 36, C.gold).r(x - 36, y - 48, 42, 24, C.paper).r(x - 30, y - 42, 24, 6, C.bark);
}

function forklift(s) {
  s.r(126, 138, 24, 246, C.night).box(234, 276, 36, C.gold, { foot: 156, lip: C.lemon });
  s.box(150, 48, 30, C.red, { foot: 120, lip: C.blush });
  s.bot('bruin', 'blue', 'look', 180, 240, { foot: 342 });
  s.r(324, 276, 18, 90, C.night).box(330, 66, 18, C.ink, { foot: 282, rot: -22 });
  s.box(222, 336, 114, C.gold, { foot: 432, lip: C.lemon }).r(60, 354, 60, 18, C.red);
  s.box(222, 132, 54, C.night, { foot: 378, label: '74', ink: C.paper });
  s.r(378, 126, 36, 294, C.night).r(396, 132, 12, 246, C.blue).r(414, 378, 456, 18, C.night);
  for (const x of [114, 336]) {
    s.grid(['..###..', '.#####.', '##ooo##', '##o#o##', '##ooo##', '.#####.', '..###..'], 12, x - 42, 372, { '#': C.ink, o: C.grey });
  }
}

function calendar(s, x, w, h, colour, date, label) {
  const y = 420 - h;
  s.box(x, w, h, C.night, { foot: 450 }).box(x, w, h, C.grey, { foot: 438 });
  s.box(x, w, h, C.paper, { foot: 420 }).box(x, w, 90, colour, { foot: y + 90 });
  for (const dx of [-72, 72]) {
    s.box(x + dx, 36, 24, C.ink, { foot: y + 30 }).box(x + dx, 18, 48, C.cream, { foot: y + 18 });
  }
  s.words(label, x, y + 32, 40).words(date, x, y + 45 + h / 2 - w / 8, w / 4);
}

function cableStation(s, x, colour) {
  s.r(x - 24, 60, 48, 384, C.bark).r(x - 12, 60, 24, 384, C.wood);
  s.box(x, 102, 42, C.night, { foot: 72, lip: colour }).box(x, 108, 36, C.cream, { foot: 450 });
  for (const dx of [-24, 24]) s.r(x + dx - 6, 48, 12, 12, C.grey);
}

export const DESKS = {
  '/for/customer-success-managers': {
    set: { sky: 'pond', G: 444, ground: 'lemon' },
    draw(s, b) {
      board(s, 234, 348, 318, { head: C.green });
      s.words('logins', 234, 144, 46);
      for (const [i, h] of [54, 78, 66, 102, 126, 156].entries()) {
        s.r(108 + i * 42, 366 - h, 36, h, C.green);
      }
      s.r(96, 366, 282, 12, C.night);
      s.bot('hoot', 'violet', 'look', 216, 552).say(b, 510, 168);
      s.bot('mochi', 'pink', 'focus', 174, 762, { flip: true });
      typewriter(s, 1062);
    },
    alt: 'a violet owl bot asks a customer about a rising login chart while the customer still types returns by hand on a red typewriter',
  },
  '/for/operations-managers': {
    set: { sky: 'dunes', G: 444, ground: 'sand' },
    draw(s, b) {
      forklift(s);
      s.say(b, 198, 96, { size: 36 });
      for (let i = 0; i < 8; i++) carton(s, 486 + (i % 4) * 114, 378 - Math.floor(i / 4) * 114);
      s.box(660, 216, 60, C.lime, { foot: 132, label: 'accepted' });
      s.trail([[1092, 90], [1212, 90], [1212, 210], [1092, 210], [1092, 90]], C.night, 24);
      s.words('?', 1158, 114, 76, C.night);
      s.grid(['..wwwwtttww.', '.wwwwwtttwww', 'bwwwwwtttwww', 'bbwwwwtttwww', 'wbbwwwwwwwww', 'wwwbwwwwwwww', 'wwwwwpppppww', 'wwwwwpppppww', 'wwwwwwwwwwww', 'bbbbbbbbbbbb'], 12, 1086, 252, { w: C.wood, b: C.bark, t: C.gold, p: C.paper });
      s.box(1158, 228, 78, C.red, { foot: 450, lip: C.blush, label: 'hold', size: 42 });
    },
    alt: 'a blue bot driving a forklift with eight accepted cartons, a crushed ninth on hold and a dotted box where the tenth carton should be',
  },
  '/use-cases/contract-renewal-tracker': {
    set: { sky: 'layers', G: 444 },
    draw(s, b) {
      s.bot('kit', 'tangerine', 'look', 204, 132).say(b, 108, 144);
      s.prop('s-clock', 132, 282);
      calendar(s, 486, 228, 192, C.sky, 'jan 4', 'review');
      calendar(s, 810, 324, 330, C.gold, 'jan 15', 'notice');
      calendar(s, 1140, 240, 240, C.lilac, 'mar 1', 'renewal');
    },
    alt: 'an orange cat bot beside three desk calendars, with the notice deadline of january 15 enlarged between the january 4 review and march 1 renewal',
  },
  '/guides/move-a-telegram-or-discord-bot': {
    set: { sky: 'cliffs', G: 432, water: [[324, 996]] },
    draw(s, b) {
      s.r(0, 36, 1320, 12, C.night);
      cableStation(s, 102, C.pink);
      cableStation(s, 1218, C.lime);
      s.tile('OpenClaw', 168, 144, { foot: 258 }).tile('Hermes Agent', 168, 186, { foot: 444 });
      s.box(660, 96, 48, C.night, { foot: 60, lip: C.gold }).r(648, 60, 24, 120, C.night);
      s.box(660, 432, 234, C.red, { foot: 402, lip: C.blush }).r(462, 204, 396, 144, C.cream);
      s.bot('pip', 'blue', 'happy', 186, 576, { foot: 348 }).prop('s-mobile', 134, 762, { foot: 348 });
      s.grid(['######', '######', '######', '..#...'], 6, 738, 246, { '#': C.paper });
      s.grid(['######', '######', '######', '....#.'], 6, 750, 282, { '#': C.lime });
      s.box(660, 396, 30, C.red, { foot: 420 });
      for (const x of [498, 798]) s.r(x, 366, 24, 12, C.lemon);
      s.arrow(924, 216, C.paper, 10).prop('p-house', 216, 1116);
      s.box(1164, 204, 72, C.lime, { foot: 186, label: 'dusk bot' });
      s.say(b, 612, 144, { right: true, size: 36 });
    },
    alt: 'a blue bot and its phone ride a red cable car from the OpenClaw and Hermes Agent signs to a house marked dusk bot',
  },
  '/alternatives/carly': {
    set: { sky: 'terraces', G: 456, ground: 'sand' },
    draw(s, b) {
      for (const x of [180, 1104]) s.r(x, 396, 36, 96, C.bark);
      for (const x of [528, 756]) s.r(x, 126, 36, 180, C.bark).r(x, 126, 18, 180, C.wood);
      s.box(660, 264, 54, C.wood, { foot: 162, lip: C.cream });
      for (let i = 0; i < 4; i++) s.r(582 + i * 48, 162, 18, 126, C.wood);
      s.bot('kit', 'tangerine', 'look', 204, 306, { foot: 306 });
      s.bot('bruin', 'blue', 'look', 192, 1002, { foot: 306, flip: true });
      s.prop('s-mobile', 150, 450, { foot: 306 });
      for (const [x, y, c] of [[438, 210, C.paper], [456, 240, C.lemon]]) s.box(x, 36, 18, c, { foot: y });
      for (let i = 0; i < 10; i++) s.r(150 - i * 6, 288 + i * 12, 1020 + i * 12, 12, C.red);
      for (let i = 0; i < 19; i++) {
        s.r(90 + i * 60, 408, 60, 36, i % 2 ? C.blush : C.cream);
        s.r(90 + i * 60, 444, 60, 24, i % 2 ? C.red : C.blush);
      }
      for (const x of [306, 660, 1014]) {
        for (const [i, w] of [114, 174, 198, 216, 216, 198, 174, 114].entries()) s.r(x - w / 2, 300 + i * 12, w, 12, C.paper);
        for (const dx of [-12, 0, 12]) s.r(x - 138 + dx, 306, 6, 24, C.cream);
        s.r(x - 150, 330, 30, 12, C.cream).r(x - 138, 342, 6, 48, C.cream);
        s.r(x + 126, 306, 18, 42, C.cream).r(x + 126, 348, 6, 42, C.cream);
      }
      s.prop('s-clock', 162, 660, { foot: 372 });
      s.say(b, 222, 108, { size: 42 });
    },
    alt: 'an orange cat bot with a phone and a blue bear bot sit at a lunch table. a clock stands on the plate in front of an empty chair',
  },
  '/alternatives/simular': {
    set: { sky: 'night', G: 492, hills: [[198, 276, 48]] },
    draw(s, b) {
      s.prop('p-laptop', 258, 234, { foot: 450 });
      s.prop('s-cloud', 192, 888, { foot: 432 });
      for (const [inset, colour] of [[0, C.paper], [18, C.sky]]) {
        for (const [i, w] of [396, 504, 588, 648, 684, 708, 732].entries()) {
          s.r(888 - w / 2 + inset, 30 + i * 18 + inset, w - inset * 2, 318 - i * 18 - inset, colour);
        }
      }
      for (const [x, y, n] of [[588, 156, 5], [624, 168, 3], [1122, 174, 3]]) {
        for (let i = 0; i < n; i++) s.r(x + i * 18, y - i * 18, 24, 24, C.paper);
      }
      s.bot('kit', 'pink', 'focus', 216, 768, { foot: 318 });
      s.prop('s-computer', 222, 1008, { foot: 318 });
      s.box(888, 756, 48, C.deep, { foot: 366, lip: C.cream });
      for (const x of [1164, 1200]) s.r(x, 342, 18, 12, C.lime);
      s.say(b, 492, 126, { right: true, size: 44 });
    },
    alt: 'a pink cat bot works at a computer under a glass dome on a cloud. a separate laptop is closed on a hill below',
  },
};
