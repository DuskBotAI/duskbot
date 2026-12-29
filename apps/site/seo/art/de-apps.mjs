import { C } from './stage.mjs';

function gondola(s, x, y, paint, label, load) {
  s.r(x - 12, y, 24, 72, C.night);
  for (const dx of [-36, 36]) s.box(x + dx, 36, 36, C.ink, { foot: y + 18 - dx / 6 });
  s.box(x, 114, 18, C.cream, { foot: y + 30 });
  s.box(x, 342, 270, paint, { foot: y + 324 });
  s.r(x - 150, y + 78, 300, 168, C.sky);
  s.box(x, 372, 36, C.night, { foot: y + 90, lip: C.cream });
  load(x, y + 246);
  s.r(x - 168, y + 246, 336, 72, paint);
  if (label) s.words(label, x, y + 258, 44, paint === C.red ? C.ink : C.paper);
  else for (const dx of [-1, 1]) s.r(x + dx * 132 - 18, y + 264, 36, 24, C.lemon);
  s.box(x, 306, 18, C.night, { foot: y + 336 });
}

export const SCENES = {
  '/de/ki-studentenrabatt': {
    set: { sky: 'birches', ground: 'sand', G: 444 },
    draw(s) {
      for (let i = 0; i < 12; i++) {
        for (const side of [-1, 1]) {
          const x = 402 + side * (162 - i * 12);
          s.r(x - 36, i * 12, 72, 12, C.red).r(x - 6, i * 12, 12, 12, C.blush);
        }
      }
      s.box(402, 672, 342, C.deep, { foot: 480 });
      s.box(402, 672, 270, C.paper, { foot: 474 });
      s.box(402, 138, 36, C.night, { foot: 186 }).r(366, 114, 72, 60, C.grey);
      s.r(378, 126, 48, 18, C.night).r(384, 114, 36, 24, C.red);
      s.r(96, 234, 222, 210, C.sky);
      s.bot('kit', 'tangerine', 'open', 186, 204, { foot: 432 });
      s.words('Uni-Ausweis', 516, 234, 54);
      s.r(354, 318, 294, 18, C.blue).r(354, 354, 198, 18, C.sky);
      for (let i = 0; i < 19; i++) s.r(354 + i * 18, 402, i % 3 ? 6 : 12, 42, C.night);
      s.prop('s-books', 192, 996, { foot: 456 });
      s.bot('kit', 'tangerine', 'happy', 276, 1032, { foot: 316, flip: true });
      s.r(924, 108, 210, 54, C.night);
      for (let i = 0; i < 9; i++) {
        const span = 198 - 42 * Math.abs(i - 4);
        s.r(1032 - span, 42 + i * 12, span * 2, 12, C.ink);
      }
      s.r(1020, 84, 126, 12, C.gold).r(1134, 96, 12, 84, C.gold);
      s.box(1140, 36, 54, C.gold, { foot: 216, lip: C.lemon });
    },
    alt: 'Ein orangefarbener Katzenbot mit Doktorhut sitzt auf Büchern. Sein Bild ist auch auf dem großen Uni-Ausweis am roten Band zu sehen.',
  },
  '/de/microsoft-copilot-kosten': {
    set: { sky: 'night', G: 468, hills: [[12, 180, 78], [1320, 198, 66]] },
    draw(s) {
      s.moon(72, 54, 15);
      s.r(966, 48, 66, 144, C.bark).r(954, 42, 90, 24, C.wood);
      s.r(120, 186, 1080, 288, C.wood);
      for (let i = 0; i < 15; i++) {
        const w = 72 + 78 * i;
        s.r(660 - w / 2, 24 + i * 12, w, 12, C.red);
        if (i >= 3) s.r(660 - w / 2 + 120, 24 + i * 12, w - 240, 12, C.wood);
      }
      s.r(72, 198, 1176, 30, C.red);
      for (const [x, shape, colour] of [[306, 'bruin', 'blue'], [660, 'kit', 'pink'], [1014, 'hop', 'emerald']]) {
        const centre = x === 660;
        s.r(x - 156, 228, 312, 204, centre ? C.lemon : C.cream);
        s.r(x - 156, 426, 312, 12, C.bark);
        s.bot(shape, colour, 'look', centre ? 204 : 174, x - (x > 660 ? -56 : 56), { foot: 426, flip: x > 660 });
        s.laptop(x + (x > 660 ? -78 : 78), { w: 162, foot: 432, screen: centre ? C.deep : C.blue });
        s.r(x - 168, 432, 336, 24, C.cream);
      }
      for (let i = 0; i < 13; i++) s.r(660 - (156 - i * 12), 216 - i * 12, 312 - i * 24, 12, C.night);
      s.r(654, 72, 12, 42, C.cream).prop('s-key', 138, 660, { foot: 222 });
      s.r(78, 468, 1164, 24, C.bark);
    },
    alt: 'Unter einem gemeinsamen Dach arbeiten drei Bots an ihren Laptops. Nur über dem mittleren Schreibtisch hängt ein goldener Schlüssel.',
  },
  '/de/openclaw-alternative': {
    set: { sky: 'cliffs', G: 450, water: [[0, 1320]] },
    draw(s) {
      for (let i = 0; i < 37; i++) s.r(i * 36, 210 - i * 6, 36, 12, C.night);
      gondola(s, 216, 180, C.red, '', (x, foot) => s.bot('bruin', 'blue', 'look', 174, x, { foot }));
      gondola(s, 648, 108, C.deep, 'Bericht', (x, foot) => {
        s.paper(x, foot - 144, 198, 162, { rows: 4, hi: 1 });
        s.r(x - 72, foot - 24, 150, 12, C.deep);
      });
      gondola(s, 1080, 36, C.red, 'Zeitplan', (x, foot) => s.prop('s-clock', 150, x, { foot }));
    },
    alt: 'Eine Seilbahn bringt einen blauen Bärenbot über das Wasser. Der Bericht und die Uhr für den Zeitplan fahren in getrennten Gondeln.',
  },
  '/de/openclaw-installieren': {
    set: { sky: 'pond', G: 420, water: [[264, 756]] },
    draw(s) {
      s.box(930, 666, 378, C.night, { foot: 426, lip: C.deep });
      s.r(624, 78, 612, 324, C.sky);
      s.box(930, 756, 48, C.cream, { foot: 462, lip: C.paper }).r(858, 414, 144, 18, C.grey);
      s.r(792, 186, 312, 216, C.deep);
      for (let i = 0; i < 8; i++) s.r(744 + i * 54, 174, 30, 48, C.cream);
      s.r(744, 210, 408, 48, C.cream);
      for (const x of [744, 1044]) {
        s.r(x, 252, 108, 150, C.cream).r(x, 276, 108, 12, C.wood);
        s.r(x + 42, 318, 24, 54, C.night);
      }
      s.box(948, 300, 84, C.paper, { foot: 186, label: 'Gateway', size: 48 });
      s.bot('pip', 'tangerine', 'happy', 174, 948, { foot: 402 });
      s.prop('s-mobile', 330, 168, { foot: 432 });
      s.bot('kit', 'white', 'look', 138, 168, { foot: 336 });
      for (const x of [300, 480, 654]) s.r(x, 348, 36, 132, C.wood).r(x - 12, 474, 60, 12, C.paper);
      s.r(252, 360, 498, 30, C.bark).r(246, 348, 510, 18, C.cream);
      s.trail([[264, 222], [330, 192], [420, 192], [594, 252], [708, 282]], C.paper, 24);
      s.prop('p-bubbles', 192, 456, { foot: 298, rot: -8 });
      s.lock(444, 300, false, 12, C.red);
    },
    alt: 'Eine Brücke mit rotem Schloss verbindet das Handy eines Katzenbots mit einem Laptop. Über ihr schweben Sprechblasen zum Tor mit der Aufschrift „Gateway“.',
  },
  '/de/perplexity-kosten': {
    set: { sky: 'layers', ground: 'lemon', G: 444 },
    draw(s) {
      for (const [x, label, ink, depth] of [[276, 'Monat', C.deep, 12], [1044, 'Jahr', C.red, 108]]) {
        for (let dy = 0; dy < depth; dy += 12) {
          const y = 444 - dy;
          s.r(x - 204, y - 12, 408, 6, C.paper).r(x - 204, y - 6, 408, 6, C.grey);
        }
        const top = 444 - depth - 246;
        s.box(x, 408, 246, C.paper, { foot: top + 246 });
        s.r(x - 204, top, 408, 84, ink);
        s.words(label, x, top + 18, 48, ink === C.red ? C.ink : C.paper);
        for (const offset of [-150, 150]) {
          s.r(x + offset - 24, top + 30, 48, 24, C.night);
          s.box(x + offset, 24, 84, C.cream, { foot: top + 42 });
        }
        for (let i = 0; i < 7; i++) {
          for (let j = 0; j < 3; j++) s.r(x - 168 + i * 48, top + 108 + j * 42, 36, 30, i > 4 ? C.blush : C.grey);
        }
      }
      s.bot('hoot', 'emerald', 'big', 258, 648, { foot: 450 });
      s.prop('p-magnifier', 186, 786, { foot: 438, rot: 16 });
      s.say('Pro Monat?', 534, 156, { size: 42 });
    },
    alt: 'Eine grüne Bot-Eule mit Lupe steht zwischen einem einzelnen Kalenderblatt und einem dicken Jahresblock und fragt „Pro Monat?“',
  },
};
