import { C } from './stage.mjs';

function snapshot(s, x, y, k) {
  s.grid([
    'wwwwwwwwwwwwwwww', 'wbbbbbbbbbbbbbbw', 'wbbbbbbbbbyyybbw', 'wbbbbbbbbbyyybbw',
    'wbbbbggbbbbbbbbw', 'wbbbggggbbbllbbw', 'wbbggggggbllllbw', 'wbgggggggllllllw',
    'wggggggglllllllw', 'wwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwww',
  ], k, x, y, { w: C.paper, b: C.blue, y: C.lemon, g: C.green, l: C.lime });
}

function balloon(s, x, y, name, a, b) {
  for (const [i, half] of [5, 8, 10, 11, 12, 12, 12, 12, 12, 12, 11, 11, 10, 9, 8, 7, 6, 5, 4].entries()) {
    const w = half * 12, top = y + 12 * i;
    for (const [scale, fill] of [[1, a], [0.73, b], [0.46, a], [0.2, b]]) {
      const width = Math.round(w * scale / 6) * 6;
      s.r(x - width, top, 2 * width, 12, fill);
    }
  }
  s.r(x - 96, y + 228, 192, 18, C.bark);
  for (const dx of [-96, 84]) s.r(x + dx, y + 246, 12, 114, C.wood);
  s.box(x, 192, 66, C.paper, { foot: y + 138, label: name, size: 48 });
  if (name === 'Go') {
    s.paper(x - 12, y + 258, 120, 108, { rows: 3, rot: -14 });
    snapshot(s, x - 42, y + 294, 8);
  } else s.bot('kit', 'pink', 'look', 144, x, { foot: y + 370, flip: true });
  s.box(x, 204, 54, C.bark, { foot: y + 408, lip: C.cream });
  for (const dx of [-84, -36, 12, 60]) s.r(x + dx, y + 378, 24, 18, C.wood);
}

export const SCENES = {
  '/pt-br/cancelar-chatgpt': {
    set: { sky: 'teal', G: 450 },
    draw(s) {
      s.r(0, 420, 1320, 108, C.wood).r(0, 444, 1320, 12, C.bark);
      for (const [x, y, label, colour] of [[516, 114, 'Site', C.gold], [804, 54, 'iPhone', C.deep], [1092, 138, 'Android', C.pink]]) {
        s.box(x, 252, 300, C.paper, { foot: y + 300 });
        for (let i = 0; i < 10; i++) s.r(x - 120 + i * 24, y + 300, 12, 12, C.paper);
        s.r(x - 108, y + 18, 216, 18, colour).words(label, x, y + 60, 46);
        for (const [i, w] of [174, 132, 198].entries()) s.r(x - 96, y + 138 + 30 * i, w, 12, C.grey);
        for (let i = 0; i < 12; i++) s.r(x - 96 + 16 * i, y + 246, i % 3 ? 6 : 12, 30, C.night);
      }
      s.bot('bruin', 'tangerine', 'look', 282, 228, { foot: 432 });
      s.say('Onde assinei?', 48, 132, { size: 43 });
      s.prop('p-magnifier', 246, 426, { foot: 462 });
      s.box(834, 312, 78, C.red, { foot: 396, label: 'Cancelar', size: 48, ink: C.ink, rot: -8 });
      s.r(942, 456, 228, 24, C.night).r(972, 426, 168, 30, C.bark);
      s.r(1032, 390, 48, 42, C.bark).box(1056, 126, 48, C.wood, { foot: 408, lip: C.cream });
    },
    alt: 'Um robô com uma lupa procura onde assinou o ChatGPT entre recibos do site, do iPhone e do Android. Um carimbo vermelho diz Cancelar.',
  },
  '/pt-br/chatgpt-go-ou-plus': {
    set: { sky: 'islands', G: 480, water: [[0, 1320]], clouds: [[-30, 120, 'lemon'], [558, 126, 'pink'], [1176, 30, 'lemon']] },
    draw(s) {
      balloon(s, 354, 84, 'Go', C.red, C.gold);
      balloon(s, 930, 18, 'Plus', C.deep, C.sky);
      s.cloud(78, 402, 306, 'pink');
      s.cloud(1182, 348, 342, 'lemon');
      s.cloud(624, 12, 144, 'lemon');
    },
    alt: 'Dois balões sobrevoam ilhas. O balão do Go leva uma foto e um documento, e o do Plus leva um robô em forma de gato.',
  },
  '/pt-br/chatgpt-gratis': {
    set: { sky: 'pond', G: 390, water: [[0, 1320]] },
    draw(s) {
      for (const [i, x, y, colour, light] of [[0, 516, 42, C.deep, C.sky], [1, 816, 108, C.red, C.blush], [2, 1116, 66, C.green, C.lime]]) {
        const end = y + 180;
        s.r(x - 42, 0, 84, end, colour).r(x - 30, 0, 12, end, light);
        s.box(x, 120, 42, colour, { foot: end, lip: light });
        s.box(x, 198, 132, C.paper, { foot: end - 54 });
        if (i === 0) snapshot(s, x - 80, end - 174, 10);
        if (i === 1) s.grid([
          'bbbbbb...', 'bwwwwbb..', 'bwwwwbbb.', 'bwwwwwwbb', 'bwbbbbwwb', 'bwwwwwwwb',
          'bwbbbbwwb', 'bwwwwwwwb', 'bwbbbwwwb', 'bwwwwwwwb', 'bbbbbbbbb',
        ], 10, x - 45, end - 174, { b: C.deep, w: C.paper });
        if (i === 2) s.grid([
          '...ccc...', '..ccccc..', '..ccccc..', '..ccccc..', 'c.ccccc.c', 'c.ccccc.c',
          'c..ccc..c', '.c.....c.', '..ccccc..', '....c....', '..ccccc..',
        ], 10, x - 45, end - 174, { c: C.night });
        const dropY = [312, 324, 348][i];
        s.grid(['..b..', '..b..', '.bbb.', '.bwb.', 'bbwbb', 'bbbbb', '.bbb.'], 10, x - 25, dropY, { b: C.deep, w: C.sky });
        s.r(x - 72, 444 + i * 18, 144, 12, C.paper).r(x - 42, 468 + i * 18, 84, 6, C.sky);
      }
      s.bot('ribbit', 'emerald', 'look', 258, 216, { foot: 438 }).say('Qual é o limite?', 48, 156, { size: 40 });
      s.box(216, 324, 54, C.gold, { foot: 462, lip: C.lemon });
      for (const x of [102, 270]) s.r(x, 408, 60, 54, C.paper);
      s.r(72, 474, 294, 12, C.sky);
    },
    alt: 'Um robô em forma de sapo flutua numa boia e observa três canos com os símbolos de imagem, arquivo e voz. Cada um pinga no seu ritmo.',
  },
  '/pt-br/chatgpt-preco': {
    set: { sky: 'dunes', G: 432, ground: 'sand' },
    draw(s) {
      s.sun(1134, 42, 15);
      for (const x of [102, 900]) s.r(x, 126, 36, 336, C.bark).r(x, 132, 12, 330, C.wood);
      s.box(516, 864, 114, C.wood, { foot: 450, lip: C.cream });
      for (let i = 0; i < 9; i++) s.r(96 + i * 96, 354, 12, 96, C.bark);
      s.bot('cheep', 'pink', 'wink', 210, 300, { foot: 342 });
      s.box(744, 180, 108, C.deep, { foot: 336, lip: C.sky }).r(666, 264, 156, 48, C.night);
      s.words('R$', 744, 264, 42, C.paper);
      s.r(702, 192, 84, 36, C.paper).r(714, 210, 60, 6, C.grey);
      for (let j = 0; j < 6; j++) {
        const width = 72 + j * 2;
        for (let i = 0; i < 12; i++) {
          const cx = 516 + (i - 5.5) * width;
          s.r(cx - width / 2, 36 + j * 18, width + 6, 18, i % 2 ? C.paper : C.red);
          if (j === 5) s.box(cx, 84, 36, i % 2 ? C.cream : C.red, { foot: 168 });
        }
      }
      s.r(54, 330, 924, 24, C.bark);
      for (const [i, name] of ['Free', 'Go', 'Plus', 'Pro'].entries()) {
        const x = 174 + i * 228;
        s.box(x, 192, 84, C.paper, { foot: 420, label: name, size: 44 });
        s.r(x - 18, 324, 36, 24, C.gold);
      }
      s.bot('hop', 'blue', 'look', 282, 1140, { foot: 456, flip: true });
      s.prop('s-coins', 102, 984, { foot: 474 });
    },
    alt: 'Uma barraca de feira com toldo vermelho e branco exibe os planos Free, Go, Plus e Pro. O caixa tem o símbolo do real.',
  },
  '/pt-br/claude-code-preco': {
    set: { sky: 'teal', G: 456, hills: [[660, 300, 72]] },
    draw(s) {
      for (const sign of [-1, 1]) {
        const x = 660 + sign * 432, c = sign < 0 ? C.deep : C.red;
        s.r(Math.min(x, 660), 294, 432, 24, C.night);
        s.box(x, 312, 294, C.paper, { foot: 432, lip: c });
        s.box(x, 312, 78, c, { foot: 204, label: sign < 0 ? 'Assinatura' : 'API', ink: sign < 0 ? C.paper : C.ink, size: 42 });
        for (const dx of [-132, 108]) s.r(x + dx, 102, 24, 48, C.ink);
        if (sign < 0) {
          for (let i = 0; i < 15; i++) s.r(102 + (i % 5) * 54, 234 + Math.floor(i / 5) * 60, 36, 42, i === 11 ? C.deep : C.grey);
          s.grid(['....w', '...ww', 'w.ww.', 'www..', '.w...'], 6, 162, 360, { w: C.paper });
        } else {
          s.prop('s-key', 126, x, { foot: 342 });
          for (let i = 0; i < 3; i++) s.coin(x - 96 + 72 * i, 366, 6);
        }
      }
      s.bot('kit', 'tangerine', 'look', 240, 660, { foot: 246 });
      s.laptop(660, { w: 270, foot: 390, screen: C.night });
      for (const x of [384, 900]) s.r(x, 282, 36, 48, C.ink).r(x + 12, 282, 12, 48, C.grey);
    },
    alt: 'Um robô programa no notebook entre duas formas de cobrança do Claude Code. Um calendário representa a assinatura e uma chave com moedas representa a API.',
  },
  '/pt-br/claude-gratis': {
    set: { sky: 'night', G: 450, hills: [[1080, 330, 66]] },
    draw(s) {
      s.moon(30, 54, 12);
      for (const x of [162, 450]) s.r(x, 90, 24, 324, C.bark).r(x, 90, 6, 324, C.cream);
      for (let i = 0; i < 25; i++) {
        const half = Math.min(10, Math.abs(i - 12) + 1);
        s.r(318 - half * 12, 96 + i * 12, half * 24, 12, C.sky);
        if (i > 4 && i < 13) s.r(318 - (half - 1) * 12, 96 + i * 12, (half - 1) * 24, 12, C.gold);
        if (i > 17) s.r(318 - (i - 17) * 12, 96 + i * 12, (i - 17) * 24, 12, C.gold);
      }
      s.r(312, 234, 12, 24, C.gold).r(312, 270, 12, 12, C.gold).r(312, 300, 12, 12, C.gold);
      for (const y of [96, 438]) s.box(318, 372, 42, C.bark, { foot: y, lip: C.wood });
      s.r(222, 108, 18, 42, C.paper).r(396, 324, 18, 54, C.paper);
      s.box(1002, 492, 258, C.cream, { foot: 384, lip: C.paper });
      s.box(1002, 492, 78, C.red, { foot: 192, label: 'Semana', ink: C.ink, size: 45 });
      for (const x of [816, 1158]) s.box(x, 30, 72, C.grey, { foot: 144, lip: C.paper });
      for (let i = 0; i < 7; i++) {
        const x = 792 + i * 60;
        s.r(x, 228, 48, 114, i === 4 ? C.pink : C.paper);
        s.r(x + 6, 246, 36, 12, i === 4 ? C.red : C.grey);
      }
      s.bot('loaf', 'tangerine', 'sleepy', 282, 654, { foot: 450 });
      s.box(318, 246, 66, C.paper, { foot: 96, label: 'Sessão', size: 43 });
    },
    alt: 'Ao luar, um robô descansa entre uma ampulheta de areia amarela e um calendário semanal, os dois limites do plano grátis do Claude.',
  },
  '/pt-br/claude-ou-chatgpt': {
    set: { sky: 'layers', ground: 'sand', G: 450, clouds: [[318, 12, 'pink']] },
    draw(s) {
      s.box(282, 504, 264, C.bark, { foot: 414 });
      for (const x of [162, 402]) {
        s.box(x, 234, 282, C.cream, { foot: 390, lip: C.paper });
        s.r(x - 114, 108, 228, 258, C.paper);
      }
      s.words('PDF', 162, 132, 48);
      for (const [i, w] of [162, 126, 144, 162, 96].entries()) s.r(84, 210 + 30 * i, w, 12, i === 2 ? C.gold : C.grey);
      snapshot(s, 306, 126, 12);
      s.r(318, 276, 156, 12, C.grey).r(318, 306, 108, 12, C.grey).r(318, 336, 144, 12, C.grey);
      s.box(282, 234, 72, C.paper, { foot: 474, label: 'Claude', size: 46 });
      for (let i = 0; i < 14; i++) for (const sign of [-1, 1]) s.r(1080 + sign * (48 + i * 12) - 18, 84 + 30 * i, 36, 30, C.bark);
      snapshot(s, 864, 72, 27);
      s.r(834, 366, 486, 30, C.wood);
      s.box(1080, 270, 72, C.paper, { foot: 474, label: 'ChatGPT', size: 46 });
      s.bot('pip', 'indigo', 'happy', 282, 660, { foot: 450 });
      s.prop('p-magnifier', 168, 522, { foot: 354 });
      s.grid(['.........g', '.......ggg', '......bggg', '.....bbgg.', '....yybb..', '...yyyy...', '..yyyy....', '.yyyy.....', 'yyyy......', 'yyy.......'], 18, 738, 144, { g: C.green, y: C.gold, b: C.grey });
      s.prop('s-palette', 96, 810, { foot: 474 });
    },
    alt: 'Um robô com lupa e pincel compara a paisagem de um PDF aberto ao lado do nome Claude com a mesma cena pintada no cavalete do ChatGPT.',
  },
};
