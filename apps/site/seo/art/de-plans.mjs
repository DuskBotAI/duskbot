import { C } from './stage.mjs';

function calendar(s, x, y, unit, colour) {
  const u = unit;
  s.box(x, 14 * u, 12 * u, C.paper, { foot: y + 12 * u });
  s.box(x, 14 * u, 3 * u, colour, { foot: y + 3 * u });
  for (const side of [-1, 1]) s.r(x + side * 4 * u - u, y - u, 2 * u, 3 * u, C.night);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) s.r(x + (j * 3 - 5.5) * u, y + (4 + i * 2.5) * u, 2 * u, 1.5 * u, j === 3 ? C.blush : C.grey);
  }
}

function mountains(s, x, y, step) {
  s.grid([
    'bbbbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbyyybbb', 'bbbbbbbbbbbyyyyybb', 'bbbbbbbwbbbyyyyybb',
    'bbbbbbwwwbbbyyybbb', 'bbbbbwwwwwwbbbbbbb', 'bbbbwwdwwdwwbbbwbb', 'bbbdddddddddwbwwwb',
    'bbdddddddddddwdwwd', 'bdddddddggggdddddd', 'dddddgggggggggdddd', 'gggggggggggggggggg',
  ], step, x, y, { b: C.sky, y: C.gold, w: C.paper, d: C.deep, g: C.grass });
}

export const SCENES = {
  '/de/claude-code-kosten': {
    set: { sky: 'teal', G: 444 },
    draw(s) {
      s.r(0, 402, 1320, 30, C.wood).r(0, 432, 1320, 18, C.bark);
      s.r(606, 336, 108, 54, C.night).box(660, 276, 24, C.ink, { foot: 402 });
      for (const side of [-1, 1]) {
        const x = 660 + side * 420;
        s.r(x - 12, 264, 24, 96, C.ink).r(x + (side === -1 ? 0 : -132), 336, 132, 24, C.ink);
        s.r(x - side * 132 - 12, 258, 24, 102, C.ink);
        s.r(x - side * 132 - 30, 246, 60, 42, C.cream);
      }
      s.box(660, 516, 312, C.cream, { foot: 360, lip: C.paper });
      s.r(426, 72, 468, 234, C.night);
      for (let i = 0; i < 7; i++) {
        for (const [x, sign] of [[510, -1], [786, 1]]) s.r(x + sign * (3 - Math.abs(3 - i)) * 18 - 12, 120 + i * 18, 30, 24, C.lime);
      }
      s.bot('kit', 'tangerine', 'focus', 198, 660, { foot: 300 });
      s.r(810, 324, 60, 12, C.green);
      s.box(204, 276, 168, C.paper, { foot: 258 });
      s.r(66, 114, 276, 30, C.deep).words('Abo', 240, 174, 52);
      s.r(90, 174, 54, 48, C.gold).r(90, 192, 54, 6, C.cream).r(114, 174, 6, 48, C.cream);
      s.box(204, 312, 48, C.night, { foot: 288, lip: C.blue });
      s.prop('s-key', 174, 1134, { foot: 216, rot: -10 });
      s.box(1116, 264, 84, C.night, { foot: 288, lip: C.red, label: 'API', ink: C.paper, size: 50 });
      for (let i = 0; i < 3; i++) s.coin(990 + i * 78, 360, 8);
    },
    alt: 'Ein orangefarbener Katzenbot sitzt zwischen zwei Codeklammern. Zum Bildschirm führen ein Kartenleser für das Abo und ein API-Schlüssel mit Münzen.',
  },
  '/de/claude-kosten': {
    set: { sky: 'layers', ground: 'sand', G: 468 },
    draw(s) {
      const cx = 894, cy = 240;
      s.sun(66, 54, 13);
      for (let i = 0; i < 17; i++) {
        for (const d of [-1, 1]) s.r(cx + d * i * 12 - 18, cy + i * 12, 36, 30, C.night);
      }
      s.box(cx, 510, 24, C.night, { foot: 480 });
      for (let i = 0; i < 120; i++) {
        const t = i * Math.PI / 60;
        s.r(cx + Math.cos(t) * 210 - 9, cy + Math.sin(t) * 168 - 9, 18, 18, C.night);
      }
      for (let i = 0; i < 12; i++) {
        const t = i * Math.PI / 6;
        for (let j = 4; j < 16; j++) s.r(cx + Math.cos(t) * j * 12 - 6, cy + Math.sin(t) * j * 12 - 6, 18, 18, C.cream);
      }
      for (let i = 0; i < 12; i++) {
        const t = i * Math.PI / 6;
        calendar(s, cx + Math.cos(t) * 210, cy + Math.sin(t) * 168 - 36, 6, [C.red, C.deep, C.green][Math.floor(i / 4)]);
      }
      s.box(cx, 192, 96, C.night, { foot: cy + 48, label: 'Jahr', size: 54, ink: C.paper });
      calendar(s, 228, 210, 18, C.red);
      s.box(228, 276, 84, C.night, { foot: 390, label: 'Monat', size: 52, ink: C.paper });
      s.box(228, 288, 42, C.bark, { foot: 468, lip: C.wood });
      s.bot('hop', 'blue', 'look', 222, 492);
    },
    alt: 'Ein blauer Hasenbot vergleicht einen einzelnen Monatskalender mit einem Riesenrad aus zwölf Kalenderblättern für ein Jahr.',
  },
  '/de/claude-limit': {
    set: { sky: 'cliffs', G: 372, water: [[0, 1320]] },
    draw(s) {
      s.sun(150, 42, 12);
      s.r(78, 354, 246, 36, C.red).r(96, 390, 210, 24, C.night).r(120, 414, 162, 12, C.deep);
      s.r(54, 330, 294, 24, C.cream).r(102, 238, 18, 96, C.night);
      s.r(66, 222, 54, 36, C.gold);
      s.bot('bruin', 'pink', 'look', 162, 222, { foot: 330 });
      for (const x of [72, 156, 270]) s.r(x, 444, 60, 12, C.paper);
      for (const [x, label, open] of [[468, 'Sitzung', true], [954, 'Woche', false]]) {
        s.r(x - 24, 132, 48, 294, C.night).box(x, 120, 48, C.bark, { foot: 432, lip: C.wood });
        s.box(x, 252, 78, C.paper, { foot: 156, label, size: 45 });
        s.box(x, 90, 90, C.ink, { foot: 252 });
        s.box(x, 54, 54, open ? C.green : C.red, { foot: 234 });
        for (let i = 0; i < 18; i++) {
          const dx = open ? 12 : 18, dy = open ? -12 : 0;
          s.r(x + dx * i, 300 + dy * i, open ? 36 : 18, 36, Math.floor(i / 3) % 2 ? C.paper : C.red);
        }
        s.box(x, 72, 72, C.gold, { foot: 354 }).r(x - 12, 306, 24, 24, C.night);
      }
    },
    alt: 'Ein Boot fährt auf zwei Schranken zu. Die Schranke für die Sitzung steht schon offen, die für das Wochenlimit ist noch geschlossen.',
  },
  '/de/claude-oder-chatgpt': {
    set: { sky: 'birches', ground: 'lemon', G: 432 },
    draw(s) {
      s.box(660, 858, 414, C.bark, { foot: 462, lip: C.wood });
      for (const side of [-1, 1]) {
        const x = 660 + side * 204;
        s.box(x, 402, 420, C.grey, { foot: 444 });
        s.box(x, 402, 390, C.paper, { foot: 420 });
        s.words(side === -1 ? 'Claude' : 'ChatGPT', x, 66, 49);
      }
      s.r(654, 48, 12, 390, C.cream).r(636, 24, 42, 24, C.red);
      for (const [i, w] of [258, 312, 234, 300, 174].entries()) s.r(300, 150 + i * 48, w, 18, i === 2 ? C.deep : C.grey);
      s.r(294, 264, 246, 12, C.red);
      for (let i = 0; i < 9; i++) s.r(486 + 12 * i, 252 - 12 * i, 36, 36, i < 1 ? C.night : i < 3 ? C.wood : i === 8 ? C.red : C.gold);
      mountains(s, 702, 138, 18);
      for (const x of [804, 858, 912]) s.r(x, 378, 24, 12, x === 804 ? C.deep : C.grey);
      s.bot('kit', 'blue', 'focus', 210, 162, { foot: 456 });
      s.bot('sprout', 'emerald', 'happy', 156, 1080, { foot: 462, flip: true });
      s.bot('boxo', 'tangerine', 'look', 138, 1218, { foot: 462, flip: true });
    },
    alt: 'Auf der Claude-Seite eines aufgeschlagenen Buches markiert ein Stift eine Textstelle. Auf der ChatGPT-Seite betrachten zwei Bots gemeinsam eine illustrierte Folie.',
  },
  '/de/gemini-kosten': {
    set: { sky: 'islands', ground: 'meadow', G: 480, hills: [[0, 312, 96], [1296, 276, 72]] },
    draw(s) {
      s.sun(96, 60, 14);
      s.cloud(1164, 36, 204, 'pink');
      for (const side of [-1, 1]) {
        for (let i = 0; i < 14; i++) s.r(666 + side * (402 - i * 6), 126 + i * 18, 12, 24, C.night);
      }
      for (const [x, y, w, h] of [[258, 126, 840, 48], [282, 102, 756, 54], [342, 78, 636, 66], [408, 54, 288, 54], [456, 30, 186, 48], [762, 48, 138, 66]]) {
        s.box(x + w / 2, w, h, C.paper, { foot: y + h });
      }
      s.words('Speicher', 678, 90, 54);
      s.box(672, 660, 72, C.bark, { foot: 414 });
      s.prop('p-folder', 162, 672, { foot: 348 });
      s.r(342, 228, 204, 132, C.paper);
      for (let i = 0; i < 8; i++) {
        for (const side of [-1, 1]) s.r(432 + side * i * 12, 294 - i * 9, 24, 18, C.red);
      }
      s.box(900, 198, 168, C.cream, { foot: 360, rot: 4 });
      mountains(s, 816, 216, 9);
      s.box(672, 738, 42, C.wood, { foot: 372, lip: C.cream });
      for (const x of [354, 558, 768, 972]) s.r(x, 354, 18, 72, C.night);
      s.bot('hop', 'tangerine', 'look', 168, 156, { foot: 408 });
    },
    alt: 'Eine Wolke mit der Aufschrift Speicher trägt einen gemeinsamen Korb mit einem Brief für Gmail, einem Ordner für Drive und einem Foto.',
  },
  '/de/grok-kosten': {
    set: { sky: 'night', G: 456 },
    draw(s) {
      s.moon(84, 54, 14);
      s.box(984, 456, 30, C.night, { foot: 474, lip: C.sky });
      for (const side of [-1, 1]) {
        for (let i = 0; i < 7; i++) s.r(972 + side * (114 + i * 12), 282 + 18 * i, 30, 54, C.red);
      }
      s.r(888, 384, 192, 60, C.ink).r(864, 408, 240, 24, C.grey);
      s.box(984, 276, 240, C.paper, { foot: 390 });
      for (let i = 0; i < 8; i++) s.r(972 - i * 18, 18 + i * 18, 24 + 36 * i, 18, C.red);
      s.box(984, 162, 132, C.sky, { foot: 288 });
      s.box(984, 132, 108, C.night, { foot: 276 });
      s.bot('bruin', 'pink', 'happy', 108, 984, { foot: 276 });
      s.words('Grok Bot', 984, 312, 48);
      for (let i = 0; i < 7; i++) s.r(558 + i * 42, 432 - i * 18, 42, 30 + i * 18, i % 2 ? C.grey : C.cream);
      s.r(294, 228, 18, 228, C.sky).r(564, 228, 18, 228, C.sky);
      s.bot('kit', 'blue', 'look', 198, 426, { foot: 462 });
      s.box(432, 432, 168, C.gold, { foot: 252, lip: C.lemon });
      s.words('Premium', 384, 141, 54);
      for (let i = 0; i < 7; i++) s.r(540, 90 + i * 24, 12, 12, C.night);
      for (const x of [576, 594, 624]) s.r(x, 120, x === 594 ? 18 : 6, 96, C.night);
      for (const x of [216, 636]) s.r(x, 150, 12, 36, C.night);
    },
    alt: 'Ein Katzenbot wartet unter einem gelochten Premium-Ticket vor der Treppe zu einer Rakete mit der Aufschrift Grok Bot.',
  },
};
