import { C } from './stage.mjs';
import { house, pane } from './pieces.mjs';

export const CLAW_SCENES = {
  '/guides/openclaw-backup': {
    set: { sky: 'sky', G: 444, ground: 'lemon' },
    draw(s, b) {
      s.box(630, 492, 252, C.deep, { foot: 336, lip: C.sky }).box(630, 444, 198, C.night, { foot: 312 });
      s.prop('p-folder', 210, 540, { foot: 336, rot: -8 }).paper(714, 144, 186, 174, { rows: 5, rot: 8 });
      s.prop('s-key', 142, 660, { foot: 336, rot: -18 });
      s.box(630, 516, 162, C.deep, { foot: 450, lip: C.sky });
      for (const x of [420, 816]) s.r(x, 288, 30, 162, C.night).box(x + 15, 54, 60, C.gold, { foot: 372, lip: C.lemon });
      s.box(630, 228, 72, C.paper, { foot: 402, label: '.tar.gz', size: 48 });
      s.prop('s-computer', 246, 1110).trail([[900, 348], [996, 348]], C.paper, 24);
      s.bot('bruin', 'tangerine', 'focus', 174, 132).prop('p-magnifier', 172, 282, { rot: -18 }).say(b, 18, 222, { size: 34 });
    },
    alt: 'an orange bear bot inspects a blue .tar.gz suitcase holding a key, folder and notes before the move to another computer',
  },
  '/guides/openclaw-cron-jobs': {
    set: { sky: 'teal', G: 444 },
    draw(s, b) {
      s.box(264, 282, 210, C.paper, { foot: 264 }).box(264, 282, 42, C.red, { foot: 96 });
      for (const x of [186, 342]) s.box(x, 24, 48, C.grey, { foot: 78 });
      s.words('monday', 264, 108, 40).words('9:00', 264, 150, 70);
      s.box(264, 348, 216, C.blue, { foot: 450, lip: C.sky }).box(264, 282, 36, C.night, { foot: 306 });
      s.r(150, 282, 228, 144, C.paper);
      for (const y of [294, 324, 354, 384]) s.r(168, y, 192, 18, C.grey);
      s.trail([[450, 276], [540, 186], [702, 186], [816, 300]], C.cream, 26);
      s.box(600, 156, 102, C.gold, { foot: 240, lip: C.lemon });
      for (let i = 0; i < 6; i++) {
        for (const x of [522 + i * 12, 666 - i * 12]) s.r(x, 144 + i * 12, 12, 12, C.bark);
      }
      s.prop('s-mailbox', 240, 888).bot('pip', 'emerald', 'look', 176, 1134, { flip: true }).say(b, 1260, 246, { right: true });
    },
    alt: 'a label printer with a calendar set to monday at 9:00, a gold envelope on the way to the mailbox by a waiting green bot',
  },
  '/guides/openclaw-tailscale': {
    set: { sky: 'islands', G: 360, ground: 'meadow', water: [[396, 924]] },
    draw(s, b) {
      const top = house(s, 222, 264, 204, C.cream, C.red);
      for (const x of [162, 282]) pane(s, x, top + 30, false, 60);
      s.r(216, 336, 24, 132, C.night).r(216, 444, 852, 24, C.night).r(1044, 336, 24, 132, C.night);
      for (let x = 258; x < 1044; x += 36) s.r(x, 450, 18, 12, C.lime);
      s.r(96, 246, 252, 114, C.night).prop('s-server', 108, 222).lock(594, 354, false, 15);
      s.prop('s-mobile', 194, 1056).lock(1026, 246, false, 7, C.paper).bot('kit', 'pink', 'happy', 160, 1212, { flip: true }).say(b, 1260, 108, { right: true });
    },
    alt: 'a cable with a gold lock runs beneath the water from a server at home to a phone on the far shore with a pink cat bot',
  },
};
