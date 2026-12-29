import { C } from './stage.mjs';

export const SCENES = {
  '/pt-br/claude-preco': {
    set: { sky: 'birches', G: 450, ground: 'sand' },
    draw(s) {
      for (const [x, w, h, label, c] of [[186, 300, 318, 'Mensal', C.pink], [960, 624, 396, 'Anual', C.gold]]) {
        const y = 444 - h;
        s.box(x, w, h, C.bark, { foot: 462 }).box(x, w, h, C.paper, { foot: 444 });
        s.box(x, w, 96, c, { foot: y + 96 }).words(label, x, y + 32, 48);
        for (const dx of [60 - w / 2, w / 2 - 60]) s.box(x + dx, 30, 54, C.night, { foot: y + 30 });
      }
      for (let i = 0; i < 30; i++) s.r(66 + i % 7 * 36, 246 + Math.floor(i / 7) * 36, 24, 24, i % 7 === 6 ? C.pink : C.lilac);
      for (const [i, month] of ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].entries()) {
        s.box(744 + i % 4 * 144, 126, 72, C.cream, { foot: 240 + Math.floor(i / 4) * 90, label: month, size: 38 });
      }
      s.bot('kit', 'tangerine', 'look', 228, 492).say('Claude Pro?', 360, 162, { size: 40 });
      s.prop('s-coins', 120, 336, { foot: 486 });
    },
    alt: 'Um gatinho laranja compara o calendário de um mês com o ano inteiro para escolher a assinatura do Claude Pro.',
  },
  '/pt-br/codex-preco': {
    set: { sky: 'layers', G: 444 },
    draw(s) {
      s.r(192, 42, 222, 30, C.night).r(192, 72, 30, 60, C.night).r(384, 72, 30, 60, C.night);
      s.box(300, 372, 354, C.deep, { lip: C.blue });
      s.box(300, 480, 192, C.night, { lip: C.blue });
      s.tile('Codex', 210, 300, { foot: 300, rot: -8 });
      s.box(300, 408, 168, C.sky, { lip: C.paper, label: 'ChatGPT', size: 58 });
      for (const x of [144, 426]) s.r(x, 300, 30, 42, C.deep).r(x, 324, 30, 18, C.cream);
      s.bot('hop', 'emerald', 'look', 216, 690).say('E a chave?', 612, 156);
      s.paper(1074, 138, 312, 300, { rows: 5, hi: 3 });
      s.words('API', 1074, 318, 64, C.night);
      s.prop('s-key', 150, 1068, { foot: 207, rot: -15 });
    },
    alt: 'O Codex vai no bolso da mochila do ChatGPT. Um coelho verde olha para a chave de API sobre uma conta separada.',
  },
  '/pt-br/gemini-preco': {
    set: { sky: 'teal', G: 444 },
    draw(s) {
      s.prop('s-mailbox', 336, 192, { flip: true });
      s.bot('puff', 'blue', 'big', 216, 510).say('Ainda cabe?', 396, 192);
      s.box(984, 480, 282, C.wood, { foot: 450, lip: C.cream });
      s.box(984, 432, 108, C.bark, { foot: 426, lip: C.cream });
      s.box(984, 144, 36, C.night, { foot: 396 }).r(948, 366, 72, 12, C.paper);
      s.r(768, 180, 432, 48, C.ink);
      s.paper(1086, 72, 156, 138, { rows: 4, rot: 10 });
      s.prop('p-folder', 156, 876, { foot: 204, rot: -12 });
      s.box(984, 480, 78, C.gold, { foot: 276, lip: C.lemon, label: 'Armazenamento', size: 43 });
    },
    alt: 'Ao lado de uma caixa de correio, um robô azul tenta descobrir se ainda há espaço no arquivo cheio de pastas e papéis.',
  },
  '/pt-br/ia-para-estudantes': {
    set: { sky: 'pond', G: 444, ground: 'lemon' },
    draw(s) {
      for (const x of [438, 882]) s.r(x, 288, 30, 162, C.bark);
      s.box(672, 564, 342, C.wood, { foot: 372, lip: C.cream }).r(408, 48, 528, 306, C.night);
      s.r(558, 102, 12, 192, C.paper).r(558, 288, 264, 12, C.paper);
      for (let i = 0; i < 16; i++) s.r(558 + 16 * i, 102 + 12 * i, 24, 18, C.paper);
      s.r(594, 252, 12, 36, C.paper).r(570, 252, 36, 12, C.paper);
      s.words('?', 744, 114, 72, C.gold).r(834, 336, 60, 12, C.pink);
      s.bot('hoot', 'violet', 'look', 204, 180);
      s.grid([
        '.........nnn.........', '......nnnnnnnnn......', '...nnnnnnnnnnnnnnn...', 'nnnnnnnnnnyyyyyyyyyyn',
        '...nnnnnnnnnnnnnnn.y.', '.....ddddnnndddd...y.', '.....ddddddddddd...y.', '.....ddddddddddd..yyy',
        '..................yyy',
      ], 12, 54, 204, { n: C.night, d: C.deep, y: C.gold });
      s.say('Simulado?', 60, 144);
      s.prop('s-books', 138, 1122).bot('ribbit', 'lime', 'focus', 186, 1116, { foot: 324, flip: true });
    },
    alt: 'Uma coruja de capelo propõe um simulado. Um sapinho sentado nos livros olha para um triângulo retângulo no quadro.',
  },
  '/pt-br/instalar-claude-code': {
    set: { sky: 'dusk', G: 444 },
    draw(s) {
      s.r(324, 24, 306, 42, C.night).r(324, 66, 42, 72, C.night).r(588, 66, 42, 72, C.night);
      s.box(474, 744, 312, C.red, { lip: C.blush }).r(126, 162, 696, 252, C.night);
      s.window(300, 186, 288, 150, { bar: C.blue }).words('App', 300, 234, 56);
      s.window(648, 186, 300, 150, { bar: C.pink, page: C.ink }).words('Terminal', 648, 246, 44, C.lime);
      s.box(474, 792, 120, C.red, { foot: 450, lip: C.blush });
      for (const x of [168, 780]) s.box(x, 60, 66, C.gold, { foot: 390, lip: C.lemon }).r(x - 12, 342, 24, 18, C.night);
      s.box(474, 396, 78, C.paper, { foot: 432, label: 'Claude Code', size: 49 });
      s.bot('bruin', 'sky', 'look', 240, 1104, { flip: true }).say('Qual dos dois?', 1260, 168, { right: true });
    },
    alt: 'Um urso azul olha para duas opções na caixa de ferramentas do Claude Code, o aplicativo e o terminal.',
  },
  '/pt-br/openclaw-como-instalar': {
    set: { sky: 'islands', G: 414, water: [[336, 984]] },
    draw(s) {
      for (const side of [-1, 1]) {
        const x = 660 + side * 240;
        s.r(x - 18, 66, 36, 420, C.red).box(x, 60, 48, C.red, { foot: 90, lip: C.blush });
        for (let i = 0; i < 10; i++) {
          const u = i / 10;
          const y = 84 + 96 * (2 * u - u * u);
          s.r(x - side * (i * 24 + 12) - 12, y, 30, 18, C.red);
          if (i % 2) s.r(x - side * i * 24, y + 12, 6, 360 - y, C.cream);
        }
      }
      s.box(660, 732, 42, C.night, { foot: 408, lip: C.gold });
      s.box(660, 270, 72, C.paper, { foot: 150, label: 'Gateway', size: 46 });
      s.prop('s-computer', 234, 168).tile('OpenClaw', 156, 180, { foot: 174 });
      s.bot('boxo', 'blue', 'happy', 150, 636, { foot: 372 });
      s.prop('s-mobile', 288, 1152).say('Oi!', 1092, 114);
      s.trail([[774, 288], [960, 288], [1074, 240]], C.lime, 24);
      s.grid(['##########', '##########', '##########', '.##.......'], 9, 1104, 222, { '#': C.paper });
      s.grid(['#######', '#######', '#######', '.....##'], 9, 1134, 288, { '#': C.lime });
    },
    alt: 'A ponte do Gateway liga o computador com OpenClaw a um celular. Um robô azul atravessa a ponte e uma mensagem aparece no telefone.',
  },
  '/pt-br/perplexity-preco': {
    set: { sky: 'night', G: 444 },
    draw(s) {
      s.moon(78, 54, 14);
      s.bot('sprout', 'pink', 'look', 204, 282).say('Créditos?', 204, 168);
      for (const [x, label, c] of [[630, 'Bônus', C.pink], [1074, 'Mensais', C.sky]]) {
        s.box(x, 318, 210, c, { lip: C.cream }).r(x - 126, 270, 252, 18, C.night);
        s.box(x, 264, 90, C.paper, { foot: 408, label, size: 46 });
      }
      s.grid([
        '...ggggg...', '..gyyyyyg..', '.gyyyyyyyg.', 'gyyygggyyyg', 'gyyygypyyyg', 'gyyygypyyyg',
        'gyyygypyyyg', 'gyyypppyyyg', '.gyyyyyyyp.', '..pyyyyyp..', '...ppppp...',
      ], 12, 564, 84, { g: C.lemon, y: C.gold, p: C.bark });
      for (const x of [600, 648]) s.r(x, 36, 12, 30, C.lemon);
      s.prop('s-clock', 180, 1074, { foot: 222 });
    },
    alt: 'Um robô rosa observa dois cofres. Uma moeda cai no de bônus e um relógio marca a renovação dos créditos mensais no outro.',
  },
};
