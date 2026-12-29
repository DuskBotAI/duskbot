import { C } from './stage.mjs';
import { belt, door, van } from './pieces.mjs';

function guestChair(s, x, title, c, cushion) {
  for (const dx of [-102, 72]) s.r(x + dx, 336, 30, 114, C.bark);
  s.box(x, 252, 204, c, { foot: 342, lip: cushion });
  s.box(x, 216, 60, C.paper, { foot: 222, label: title });
  s.box(x, 294, 54, c, { foot: 378, lip: cushion });
  s.r(x - 144, 276, 30, 84, cushion).r(x + 114, 276, 30, 84, cushion);
}

export const ROUTINE_SCENES = {
  '/routines/shipping-labels-without-scans': {
    set: { sky: 'terraces', G: 444, ground: 'sand' },
    draw(s, b) {
      const foot = belt(s, 648, 660);
      s.box(822, 258, 258, C.deep, { foot }).r(732, 156, 180, 198, C.sky);
      s.box(822, 294, 78, C.night, { foot: 150, label: 'pickup?', ink: C.paper, size: 44 });
      s.r(768, 150, 108, 18, C.ink).r(786, 162, 72, 12, C.red);
      for (let i = 0; i < 5; i++) s.r(756 + i * 30, 234, 12, 12, C.red);
      s.box(504, 264, 204, C.wood, { foot, lip: C.bark });
      s.r(480, 150, 42, 204, C.cream);
      s.box(504, 192, 126, C.paper, { foot: 312 });
      s.r(426, 204, 108, 12, C.grey).r(426, 222, 66, 12, C.grey);
      for (const [i, w] of [6, 12, 6, 6, 12, 6, 12, 6, 12].entries()) s.r(426 + i * 18, 252, w, 42, C.ink);
      van(s, 1146, C.gold, { w: 264 });
      s.arrow(1050, 324, C.ink, 9);
      s.bot('boxo', 'tangerine', 'look', 204, 174).say(b, 84, 132, { size: 38 });
    },
    alt: 'a parcel with a printed barcode waits on a conveyor belt before an empty pickup scanner and a yellow delivery van',
  },
  '/routines/monthly-customer-churn': {
    set: { sky: 'birches', G: 444, ground: 'lemon' },
    draw(s, b) {
      door(s, 186, 252, 300, C.green, 'joined', { open: true, size: 46 });
      door(s, 1134, 252, 300, C.red, 'left', { open: true, size: 46 });
      for (const [x, coat, hair] of [[198, C.lime, C.gold], [324, C.blue, C.red], [450, C.pink, C.bark], [1050, C.red, C.purple]]) {
        s.r(x - 36, 402, 24, 48, C.ink).r(x + 12, 402, 24, 48, C.ink);
        s.box(x, 108, 78, coat, { foot: 420, lip: C.paper });
        s.box(x, 84, 78, C.cream, { foot: 342 });
        s.box(x - 6, 96, 30, hair, { foot: 282 }).r(x - 54, 276, 24, 36, hair);
        for (const dx of [-6, 18]) s.r(x + dx, 294, 12, 18, C.ink);
      }
      s.arrow(174, 186, C.lime, 8).arrow(1122, 186, C.red, 8);
      s.bot('bruin', 'emerald', 'look', 204, 654).prop('p-magnifier', 222, 864, { rot: 12 });
      s.say(b, 534, 156, { size: 40 });
    },
    alt: 'three people come through the green entrance as a green bear bot turns its magnifier toward the one customer at the red exit',
  },
  '/routines/google-calendar-rsvp-check': {
    set: { sky: 'pond', G: 444, ground: 'lilac' },
    draw(s, b) {
      guestChair(s, 222, 'required', C.red, C.blush);
      guestChair(s, 570, 'optional', C.deep, C.sky);
      s.words('?', 222, 234, 72, C.paper);
      for (const x of [534, 564, 594]) s.r(x, 270, 12, 12, C.paper);
      s.box(870, 234, 210, C.cream, { foot: 450, lip: C.pink });
      s.r(762, 252, 216, 36, C.pink);
      for (const x of [810, 912]) s.r(x, 222, 18, 48, C.night);
      for (let i = 0; i < 15; i++) s.r(786 + (i % 5) * 36, 306 + Math.floor(i / 5) * 42, 24, 24, i === 7 ? C.red : C.lilac);
      s.bot('mochi', 'pink', 'look', 222, 1134, { flip: true }).say(b, 1236, 186, { right: true, size: 40 });
    },
    alt: 'a pink bot checks a date on a calendar beside two empty chairs marked required and optional, with a question mark on the required seat',
  },
  '/routines/missing-job-runs': {
    set: { sky: 'dusk', G: 444 },
    draw(s, b) {
      s.moon(78, 36, 16).sun(1104, 156, 18);
      s.trail([[228, 96], [336, 54], [456, 42], [582, 48], [696, 84]], C.lemon);
      s.box(498, 780, 168, C.ink, { foot: 444, lip: C.grey });
      for (let i = 0; i < 4; i++) {
        const x = 228 + i * 180;
        s.r(x - 72, 312, 144, 108, C.night);
        if (i < 3) {
          s.paper(x, 168, 120, 216, { rows: 5 });
          s.r(x - 18, 312, 36, 24, C.green);
        } else {
          s.trail([[x - 60, 168], [x + 60, 168], [x + 60, 384], [x - 60, 384], [x - 60, 168]], C.lemon, 24);
          s.words('?', x + 6, 264, 78, C.gold);
        }
      }
      s.bot('hoot', 'violet', 'big', 204, 1014, { flip: true }).say(b, 1050, 126, { right: true, size: 40 });
    },
    alt: 'a purple owl spots an empty slot beside three printed run logs on a time clock as the moon gives way to the sun',
  },
  '/vs/rakazo-vs-mausbot': {
    set: { sky: 'cliffs', G: 438, ground: 'sand', water: [[366, 504], [816, 954]] },
    draw(s, b) {
      s.tile('Rakazo', 228, 210).tile('MausBot', 228, 1110);
      s.grid(['.....oo.....', '....oooo....', '...yyyyyy...', '..yyyyyyyy..', '..yyyyyyyy..', '..yyyyyyyy..', '..yyyyyyyy..', '.yyyyyyyyyy.', 'oooooooooooo', '.....oo.....'], 12, 138, 60, { o: '#f79721', y: C.gold });
      for (const dx of [-1, 1]) {
        for (let i = 0; i < 3; i++) s.r(204 + (102 + i * 18) * dx, 90 - i * 12, 18, 18, C.night);
        s.r(192 + 114 * dx, 132, 30, 18, C.night);
      }
      s.prop('p-bubbles', 150, 1110, { foot: 204 });
      s.trail([[570, 258], [486, 192], [402, 150], [348, 144]], C.paper, 24);
      s.trail([[738, 258], [822, 192], [906, 150], [966, 144]], C.paper, 24);
      s.bot('kit', 'violet', 'big', 216, 660).say(b, 522, 132, { size: 38 });
    },
    alt: 'a purple cat bot stands between two routes across the water, a ringing trigger bell above Rakazo and a pair of chat bubbles above MausBot',
  },
};
