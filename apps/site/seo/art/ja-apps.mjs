import { C } from './stage.mjs';

function chat(s, x, y, k, c, dots) {
  s.grid([
    '.#########.', '###########', '###########', '##o##o##o##', '###########',
    '###########', '.#########.', '..##.......', '..#........',
  ], k, x, y, { '#': c, o: dots });
}

export const SCENES = {
  '/ja/claude-cowork': {
    set: { sky: 'terraces', G: 438, ground: 'sand' },
    draw(s) {
      const inks = [C.red, C.deep, C.green];
      for (const [i, c] of inks.entries()) {
        const x = 144 + i * 114, y = 42 + 48 * i;
        s.box(x, 162, 192, C.grey, { foot: y + 204 });
        s.box(x, 162, 192, C.paper, { foot: y + 192 });
        s.box(x, 72, 24, c, { foot: y + 12 });
        for (const [j, w] of [108, 84, 114, 90].entries()) s.r(x - 54, y + 42 + j * 36, w, 18, j === 1 ? c : C.grey);
      }
      for (const x of [126, 498, 828, 1176]) s.r(x, 366, 30, 78, C.night);
      s.box(660, 1248, 54, C.night, { foot: 396, lip: C.blue });
      for (let x = 60; x < 1260; x += 48) s.r(x, 360, 18, 18, C.grey);
      s.box(630, 300, 138, C.deep, { foot: 342 }).box(630, 276, 186, C.night, { foot: 222 });
      s.r(516, 60, 228, 150, C.sky).bot('kit', 'tangerine', 'focus', 168, 624, { foot: 210 });
      s.box(630, 336, 36, C.gold, { foot: 240, lip: C.lemon });
      s.r(522, 264, 216, 48, C.night);
      for (const [i, c] of inks.entries()) s.box(576 + i * 54, 30, 30, c, { foot: 300 });
      s.box(1008, 480, 288, C.green, { foot: 342, lip: C.lime });
      for (const [i, c] of inks.entries()) {
        const y = 114 + 72 * i;
        for (const [x, w] of [[792, 66], [870, 210], [1092, 132]]) s.r(x, y, w, 60, C.paper);
        s.box(822, 30, 30, c, { foot: y + 48 });
        s.r(894, y + 24, [156, 102, 126][i], 12, C.night);
        s.r(1110, y + 24, [60, 96, 78][i], 12, c);
      }
    },
    alt: 'ネコ型ロボットが操作する印刷機に会議メモが次々と入り、色分けされた一覧表になって出てくる。',
  },
  '/ja/claude-muryo': {
    set: { sky: 'night', G: 450, hills: [[1122, 342, 90], [198, 318, 30]] },
    draw(s) {
      s.moon(1086, 54, 16);
      for (const x of [450, 870]) s.r(x - 12, 78, 24, 342, C.bark);
      for (let i = 0; i < 17; i++) {
        const y = 90 + i * 18, w = Math.min(348, 84 + Math.abs(8 - i) * 48);
        s.r(660 - w / 2, y, w, 18, C.sky).r(678 - w / 2, y, w - 36, 18, C.deep);
        if (i < 4 || i > 12) s.r(690 - w / 2, y, 12, 18, C.paper);
      }
      for (const [i, w] of [156, 108, 60].entries()) s.r(660 - w / 2, 180 + i * 18, w, 18, C.gold);
      for (const [i, w] of [48, 120, 198, 300].entries()) s.r(660 - w / 2, 324 + i * 18, w, 18, C.gold);
      for (const [i, x] of [654, 654, 648, 660].entries()) s.r(x, 234 + i * 24, 12, 12, C.lemon);
      for (const foot of [90, 450]) s.box(660, 492, 54, C.wood, { foot, lip: C.cream });
      chat(s, 552, 102, 9, C.paper, C.deep);
      chat(s, 678, 108, 8, C.lemon, C.night);
      s.bot('hop', 'white', 'sleepy', 264, 264, { foot: 432, rot: 7 });
      s.laptop(1092, { w: 240, foot: 378, on: false });
      chat(s, 1002, 228, 8, C.pink, C.night);
    },
    alt: '夜空の下、吹き出しが入った大きな砂時計のそばで、白いウサギ型ロボットが眠っている。',
  },
  '/ja/claude-ryokin': {
    set: { sky: 'layers', G: 444, ground: 'lilac' },
    draw(s) {
      s.r(630, 72, 60, 372, C.bark).r(630, 72, 18, 372, C.wood);
      s.box(660, 312, 48, C.night, { foot: 450, lip: C.blue });
      s.box(660, 816, 30, C.night, { foot: 108 });
      s.grid(['..gggg..', '.gghhgg.', 'gggggggg', 'gggnnggg', 'gggnnggg', 'gggggggg', '.gggggg.', '..gggg..'], 12, 612, 42, { g: C.gold, h: C.lemon, n: C.night });
      for (const x of [288, 1032]) {
        for (let i = 0; i < 22; i++) {
          const d = 6 + i * 9;
          s.r(x - d - 12, 102 + i * 12, 18, 18, C.night).r(x + d, 102 + i * 12, 18, 18, C.night);
        }
        for (let i = 0; i < 4; i++) s.r(x - 228 + i * 24, 360 + i * 18, 456 - i * 48, 18, i ? C.gold : C.lemon);
      }
      s.box(288, 132, 186, C.night, { foot: 360 }).r(234, 198, 108, 132, C.pink);
      s.r(264, 186, 48, 6, C.paper).r(276, 342, 24, 6, C.paper);
      chat(s, 246, 234, 8, C.paper, C.red);
      s.laptop(1032, { w: 240, foot: 360, on: false });
      s.window(1032, 210, 186, 120, { bar: C.blue, page: C.paper });
      chat(s, 990, 252, 8, C.deep, C.paper);
      s.bot('mochi', 'coral', 'look', 210, 660, { foot: 402 });
    },
    alt: 'ピンクの画面のスマートフォンとブラウザを開いたノートパソコンを、赤いロボットが天秤にかけている。',
  },
  '/ja/codex-ryokin': {
    set: { sky: 'pond', ground: 'sand', G: 450 },
    draw(s) {
      s.box(492, 492, 192, C.night, { foot: 240, lip: C.grey });
      s.box(492, 408, 120, C.paper, { foot: 192 });
      chat(s, 348, 84, 10, C.deep, C.paper);
      for (const [i, c] of [C.pink, C.gold, C.green].entries()) s.r(498, 96 + i * 24, [126, 78, 102][i], 12, c);
      s.r(180, 198, 624, 48, C.night);
      s.box(492, 840, 264, C.blue, { foot: 456, lip: C.sky });
      s.box(492, 438, 204, C.night, { foot: 420 });
      s.grid(['#.......', '.#......', '..#.....', '...#....', '..#.....', '.#......', '#...####'], 18, 318, 258, { '#': C.lime });
      s.bot('boo', 'pink', 'happy', 156, 594, { foot: 396 });
      s.r(144, 252, 48, 144, C.night).r(96, 300, 144, 48, C.night);
      s.box(798, 66, 66, C.red, { foot: 336, lip: C.blush }).box(852, 60, 60, C.gold, { foot: 396, lip: C.lemon });
      s.r(1098, 96, 18, 144, C.night);
      s.prop('s-key', 162, 1110, { foot: 186, rot: -12 });
      s.box(1104, 288, 234, C.night, { foot: 456, lip: C.ink });
      s.r(984, 204, 240, 144, C.paper);
      for (const [i, h] of [42, 90, 72, 108].entries()) s.r(1008 + i * 54, 330 - h, 30, h, C.deep);
      s.box(1104, 180, 36, C.ink, { foot: 420 }).coin(1074, 378, 9);
    },
    alt: 'チャットのカセットを差した携帯ゲーム機にコードの入力画面が映り、隣には鍵とコイン投入口が付いたメーターがある。',
  },
  '/ja/github-copilot-ryokin': {
    set: { sky: 'sky', G: 486, water: [[0, 1320]], clouds: [[36, 48, 'pink']] },
    draw(s) {
      for (const [i, w] of [252, 360, 114, 300, 168].entries()) {
        const x = i % 2 ? 126 : 48, y = 156 + i * 42;
        s.r(x, y, w, 24, C.deep);
        for (let j = x + w + 12; j < 516; j += 36) s.r(j, y, 24, 24, C.paper);
      }
      s.box(612, 114, 162, C.red, { foot: 276, lip: C.blush });
      for (let i = 0; i < 5; i++) s.r(654 + i * 18, 156 + i * 18, 36, 108, C.red);
      s.r(552, 138, 120, 24, C.paper);
      s.bot('bruin', 'tangerine', 'look', 192, 930, { foot: 240 });
      s.box(876, 684, 96, C.red, { foot: 312 });
      for (const [i, w] of [468, 390, 300].entries()) s.r(1188 - w - 24 * i, 312 + i * 24, w, 24, C.red);
      s.r(534, 234, 678, 18, C.cream);
      s.r(1206, 96, 30, 360, C.night).box(1224, 84, 72, C.gold, { foot: 294, lip: C.lemon });
      for (let i = 0; i < 7; i++) s.r(780 - i * 30, 276 + i * 24, 192 - i * 12, 24, i === 5 ? C.paper : C.gold);
      s.box(1050, 174, 66, C.night, { foot: 336 });
      for (let i = 0; i < 5; i++) s.r(978 + i * 30, 282, 24, 42, i < 2 ? C.lime : C.grey);
      chat(s, 702, 54, 10, C.paper, C.deep);
    },
    alt: 'クマ型ロボットの飛行機が青いコードの続きを白い点線で描く。機体にはチャット用の残量計が付いている。',
  },
  '/ja/google-ai-pro-ryokin': {
    set: { sky: 'birches', ground: 'lemon', G: 426 },
    draw(s) {
      s.box(660, 744, 336, C.night, { foot: 402 });
      s.box(660, 696, 288, C.deep, { foot: 378 });
      s.r(588, 18, 144, 24, C.night).r(588, 42, 24, 24, C.night).r(708, 42, 24, 24, C.night);
      s.box(516, 348, 234, C.paper, { foot: 354 }).r(360, 138, 312, 186, C.sky);
      s.sun(558, 150, 9);
      for (let i = 0; i < 10; i++) s.r(360 + i * 12, 306 - i * 12, 240 - 24 * i, 18, i < 7 ? C.deep : C.paper);
      for (let i = 0; i < 5; i++) s.r(492 + i * 18, 306 - i * 18, 180 - 36 * i, 18, C.green);
      s.prop('p-folder', 222, 858, { foot: 318 });
      s.grid([
        'wwwwwwwwwwwww', 'rrwwwwwwwwwrr', 'wrrwwwwwwwrrw', 'wwrrwwwwwrrww', 'wwwrrwwwrrwww',
        'wwwwrrrrrwwww', 'wwwrrwwwrrwww', 'wwrrwwwwwrrww', 'wrrwwwwwwwrrw', 'rrwwwwwwwwwrr',
      ], 18, 654, 198, { w: C.paper, r: C.red });
      s.box(660, 804, 156, C.red, { foot: 456, lip: C.blush });
      for (const x of [384, 936]) {
        s.r(x - 30, 300, 60, 156, C.wood);
        s.box(x, 84, 54, C.gold, { foot: 390, lip: C.lemon }).r(x - 24, 360, 48, 18, C.night);
      }
      s.r(504, 360, 312, 36, C.night);
      for (const [x, w, c] of [[510, 96, C.blue], [606, 54, C.lime], [660, 60, C.gold]]) s.r(x, 366, w, 24, c);
      s.bot('sprout', 'emerald', 'look', 210, 150);
      s.prop('s-books', 96, 1188);
    },
    alt: '富士山の写真や封筒、フォルダが入った赤い旅行かばん。手前のメーターに、使っている容量が色分けされている。',
  },
  '/ja/openclaw-toha': {
    set: { sky: 'islands', G: 420, water: [[312, 846]] },
    draw(s) {
      s.box(168, 210, 336, C.night, { foot: 426 });
      s.r(78, 126, 180, 252, C.blue).r(138, 108, 60, 6, C.paper).r(150, 396, 36, 12, C.paper);
      chat(s, 96, 150, 10, C.paper, C.deep);
      chat(s, 132, 246, 10, C.lime, C.night);
      s.trail([[276, 210], [342, 210], [396, 264], [450, 264]], C.deep, 24);
      s.r(966, 330, 156, 90, C.grey).box(1044, 288, 36, C.night, { foot: 438 });
      s.box(1044, 426, 270, C.night, { foot: 360 }).r(852, 114, 384, 198, C.sky);
      s.bot('kit', 'coral', 'look', 204, 1062, { foot: 312, flip: true });
      s.r(1212, 324, 18, 18, C.lime);
      s.r(912, 54, 36, 54, C.night).r(558, 36, 414, 30, C.night);
      for (let i = 0; i < 6; i++) s.r(852 + i * 12, 60 + i * 12, 18, 24, C.night);
      s.r(576, 66, 12, 78, C.night);
      s.box(582, 108, 60, C.gold, { foot: 180, lip: C.lemon });
      for (const d of [-1, 1]) {
        for (let i = 0; i < 4; i++) s.r(564 + d * (42 + i * 30), 162 + i * 18, 48, 36, C.red);
        s.r(564 + d * 132, 222, 48, 78, C.red);
        for (let i = 0; i < 3; i++) s.r(564 + d * (120 - i * 24), 294 + i * 18, 42, 30, C.red);
      }
      chat(s, 498, 222, 16, C.paper, C.night);
      for (const x of [354, 516, 714]) s.r(x, 468, 96, 12, C.paper);
    },
    alt: '海を挟んでスマートフォンとパソコンが向かい合い、パソコンから伸びたクレーンの赤い爪がメッセージをつかむ。',
  },
};
