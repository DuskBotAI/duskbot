import { C } from './stage.mjs';
import { glass, wagon } from './pieces.mjs';

function picture(s, x, y) {
  s.box(x, 168, 138, C.paper, { foot: y + 138 });
  s.r(x - 72, y + 12, 144, 114, C.sky).sun(x + 12, y + 24, 5);
  for (let i = 0; i < 5; i++) s.r(x - 72 + i * 12, y + 114 - i * 12, 120 - i * 24, 12, C.green);
  for (let i = 0; i < 4; i++) s.r(x - 24 + i * 12, y + 114 - i * 12, 96 - i * 24, 12, C.deep);
}

export const SCENES = {
  '/de/chatgpt-alternative': {
    set: { sky: 'birches', G: 438, ground: 'sand' },
    draw(s) {
      s.r(654, 48, 36, 396, C.wood).r(678, 48, 12, 396, C.bark);
      for (const [y, text, left, c] of [[84, 'Schreiben', true, C.lemon], [180, 'Quellen', false, C.paper], [276, 'Lokal', false, C.lime]]) {
        const x = left ? 546 : 798;
        s.box(x, 336, 78, c, { foot: y + 78, label: text, size: 46 });
        for (let i = 0; i < 7; i++) s.r(left ? x - 168 - i * 6 : x + 162 + i * 6, y + i * 6, 12, 78 - i * 12, c);
      }
      s.prop('s-notebook', 174, 162).bot('kit', 'violet', 'look', 192, 420).prop('s-map', 102, 552, { foot: 456 });
      s.prop('s-books', 114, 1146, { foot: 228 }).laptop(1146, { w: 228 });
      s.r(1014, 228, 264, 18, C.wood);
      for (const x of [1032, 1242]) s.r(x, 246, 18, 42, C.bark);
    },
    alt: 'Eine violette Bot-Katze mit Landkarte steht an einem Wegweiser. Die Schilder zeigen zum Notizbuch, zu den Quellen und zum eigenen Laptop.',
  },
  '/de/chatgpt-go-oder-plus': {
    set: { sky: 'cliffs', G: 438, ground: 'sand', clouds: [[348, 30, 'pink']] },
    draw(s) {
      for (let x = 0; x < 1320; x += 72) s.r(x, 444, 48, 30, C.bark);
      s.r(0, 432, 1320, 18, C.ink).r(240, 390, 846, 18, C.ink);
      wagon(s, 174, C.red, { engine: true, w: 222, h: 114 });
      s.bot('pip', 'blue', 'look', 132, 198, { foot: 258, flip: true });
      wagon(s, 552, C.gold, { w: 432, h: 90, label: 'Go' });
      s.prop('p-folder', 174, 462, { foot: 342 });
      picture(s, 666, 204);
      wagon(s, 1044, C.lilac, { w: 432, h: 90, label: 'Plus' });
      s.box(1044, 342, 234, C.night, { foot: 342, lip: C.ink });
      s.words('Modellwahl', 1044, 132, 42, C.paper);
      s.box(1044, 276, 54, C.ink, { foot: 282 });
      for (const [i, c] of [C.pink, C.green, C.blue].entries()) s.box(954 + i * 90, 60, 30, c, { foot: 270 });
      s.r(1080, 204, 12, 108, C.cream).r(1074, 192, 24, 18, C.cream);
    },
    alt: 'Eine kleine Lok zieht zwei Wagen. Im Wagen Go liegen ein Ordner und ein Bild. Auf dem Wagen Plus steht ein Schalter für die Modellwahl.',
  },
  '/de/chatgpt-kosten': {
    set: { sky: 'layers', G: 444, ground: 'lilac' },
    draw(s) {
      s.box(630, 528, 258, C.deep, { foot: 408, lip: C.sky });
      for (const [x, text] of [[504, 'Abo'], [756, 'API']]) {
        s.box(x, 222, 30, C.night, { foot: 222 }).box(x, 186, 168, C.paper, { foot: 204, label: text, size: 48 });
        for (const y of [66, 168]) s.r(x - 66, y, 132, 12, C.grey);
      }
      for (let i = 0; i < 8; i++) s.box(432 + i % 4 * 72, 54, 42, i < 4 ? C.paper : C.sky, { foot: 288 + Math.floor(i / 4) * 60 });
      s.box(774, 156, 102, C.gold, { foot: 348, lip: C.lemon, label: '€', size: 72 });
      s.box(630, 630, 90, C.night, { foot: 450, lip: C.ink }).box(630, 186, 24, C.grey, { foot: 420 });
      s.bot('bruin', 'tangerine', 'focus', 204, 174).prop('s-coins', 198, 1128);
      s.say('Zwei Belege?', 66, 156, { size: 42 });
    },
    alt: 'Ein orangefarbener Bärenbot steht an einer Kasse mit Eurotaste. Für das ChatGPT-Abo und die API kommen getrennte Belege aus der Kasse.',
  },
  '/de/chatgpt-kostenlos': {
    set: { sky: 'islands', G: 432, water: [[420, 774]] },
    draw(s) {
      for (const [i, width] of [114, 198, 240, 282, 306, 318, 318, 306, 288, 258, 216, 168, 132].entries()) {
        const y = 36 + i * 18;
        s.r(342 - width / 2, y, width, 18, C.red);
        for (const side of [-1, 1]) s.r(342 + side * width / 4 - 15, y, 30, 18, C.lemon);
      }
      for (const x of [276, 396]) s.r(x, 270, 12, 54, C.ink);
      s.box(342, 192, 72, C.wood, { foot: 384, lip: C.cream, label: 'Text', size: 44 });
      s.prop('p-bubbles', 144, 636, { foot: 246, rot: -8 });
      s.bot('hop', 'emerald', 'look', 204, 894, { flip: true });
      picture(s, 1134, 150);
      glass(s, 1134, .5, C.gold, { cell: 12 });
      s.say('Bilderlimit?', 798, 132, { size: 38 });
    },
    alt: 'Ein Heißluftballon mit der Aufschrift „Text“ schwebt über dem Wasser. Neben einem grünen Hasenbot steht eine Sanduhr unter einem Bild.',
  },
  '/de/chatgpt-kuendigen': {
    set: { sky: 'pond', G: 444, ground: 'sand' },
    draw(s) {
      s.prop('p-receipt', 318, 174);
      for (const [x, label, c] of [[510, 'Web', C.blue], [816, 'Apple', C.pink], [1122, 'Google Play', C.green]]) {
        s.box(x, 270, 228, C.cream, { foot: 450 });
        s.r(x - 72, 282, 144, 168, C.night).r(x - 54, 294, 108, 156, C.wood).r(x + 18, 354, 18, 18, C.ink);
        for (let i = 0; i < 8; i++) s.box(x - 126 + i * 36, 36, i % 2 ? 48 : 60, i % 2 ? C.paper : c, { foot: i % 2 ? 246 : 258 });
        s.box(x, 264, 72, C.paper, { foot: 192, label, size: 40 });
      }
      s.bot('kit', 'violet', 'look', 144, 288).say('Wer hat abgebucht?', 192, 108, { size: 38 });
    },
    alt: 'Eine Bot-Katze prüft einen Beleg vor drei Läden mit den Schildern „Web“, „Apple“ und „Google Play“. Sie fragt, wer abgebucht hat.',
  },
  '/de/claude-code-installieren': {
    set: { sky: 'night', G: 444 },
    draw(s) {
      s.moon(1086, 42, 14);
      s.window(402, 78, 606, 252, { bar: C.blue, page: C.ink });
      s.words('Terminal', 402, 138, 42, C.sky).words('claude --version', 402, 210, 50, C.paper);
      s.r(390, 282, 30, 12, C.lime);
      s.prop('p-folder', 174, 204).box(486, 342, 78, C.cream, { foot: 420, label: 'Projektordner', size: 42 });
      s.trail([[720, 210], [774, 162], [846, 138], [948, 192]], C.lime, 24);
      s.window(1056, 210, 384, 228, { bar: C.pink });
      s.lock(1011, 264, true, 10, C.gold).words('Anmeldung', 1056, 366, 42);
      s.bot('hoot', 'violet', 'look', 174, 756);
    },
    alt: 'Eine Eule sitzt zwischen dem Projektordner und der Anmeldung im Browser. Im Terminal steht der Prüfbefehl „claude --version“.',
  },
};
