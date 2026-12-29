import { C } from './stage.mjs';

function cable(s, x, y, end, last, h, colour) {
  for (let i = x; i < end; i += 6) s.r(i, y + (last - y) * (i - x) / (end - x), 6, h, colour);
}

function photo(s, x, y, k) {
  s.grid([
    'wwwwwwwwwwwwwwww', 'wbbbbbbbbbbbbbbw', 'wbbbbbbbbbbyybbw', 'wbbbbbbbbbbyybbw',
    'wbbbbbwbbbbbbbbw', 'wbbbbwwwbbbbbbbw', 'wbbbwawawbbggbbw', 'wbbbaaaaabggggbw',
    'wbbaaaaaaggggggw', 'wbaaaaaagggggggw', 'waaaaaaggggggggw', 'wwwwwwwwwwwwwwww',
  ], k, x, y, { w: C.paper, b: C.blue, y: C.gold, a: C.deep, g: C.green });
}

function message(s, x, y, w, c, reverse = false) {
  s.box(x, w, 78, c, { foot: y + 78 });
  for (let i = 0; i < 4; i++) s.r(x + (reverse ? w / 2 - 30 : -w / 2 + 6), y + 72 + i * 6, 30 - i * 6, 6, c);
  for (const d of [-36, 0, 36]) s.r(x + d - 9, y + 30, 18, 18, c === C.paper ? C.deep : C.paper);
}

function gondola(s, x, top, c, dark) {
  s.r(x - 9, top + 12, 18, 96, C.night).box(x, 96, 30, C.night, { foot: top + 24 });
  for (let i = 0; i < 3; i++) s.r(x - 30 - 24 * i, top + 72 + 12 * i, 60 + 48 * i, 12, C.night);
  s.box(x, 354, 222, dark, { foot: top + 324 });
  s.box(x, 378, 192, c, { foot: top + 300 });
  s.r(x - 171, top + 126, 342, 120, C.night);
  s.box(x, 366, 18, C.cream, { foot: top + 126 });
  for (const d of [-132, 114]) s.r(x + d, top + 264, 24, 12, C.lemon);
}

function timer(s, x, y, sand, c) {
  for (const d of [-108, 96]) s.r(x + d, y + 12, 12, 264, C.bark);
  for (let i = 0; i < 20; i++) {
    const w = 12 + 12 * Math.min(6, Math.abs(i - 9.5));
    s.r(x - w, y + 24 + i * 12, 2 * w, 12, C.paper);
    s.r(x - w + 6, y + 24 + i * 12, 2 * w - 12, 12, C.sky);
    const fill = i >= 20 - sand || (i >= sand - 1 && i < 10);
    const a = fill ? w - 12 : i >= 10 ? 6 : 0;
    if (a) s.r(x - a, y + 24 + i * 12, 2 * a, 12, c);
  }
  for (const foot of [y + 24, y + 288]) s.box(x, 246, 30, C.wood, { foot, lip: C.cream });
}

export const SCENES = {
  '/ja/ai-gakuwari': {
    set: { sky: 'terraces', G: 432, clouds: [[6, 69, 'pink']] },
    draw(s) {
      s.r(0, 246, 474, 192, C.bark).r(0, 234, 474, 18, C.cream);
      for (let i = 0; i < 7; i++) for (const y of [276, 354]) {
        s.r(12 + 66 * i, y, 42, 54, C.cream).r(18 + 66 * i, y + 6, 30, 42, C.night);
      }
      s.r(114, 144, 156, 294, C.wood).r(102, 282, 180, 18, C.cream);
      for (let i = 0; i < 8; i++) s.r(180 - 12 * i, 54 + 12 * i, 24 + 24 * i, 12, C.red);
      s.r(180, 18, 12, 36, C.night).r(192, 18, 48, 24, C.red);
      s.r(156, 336, 72, 102, C.night).r(168, 324, 48, 12, C.night);
      s.grid([
        '....nnnn....', '..nnwwwwnn..', '.nwwwnwwwwn.', '.nwwwnwwwwn.',
        'nwwwwnwwwwwn', 'nnwwwnnwwwnn', 'nwwwwwnnwwwn', 'nwwwwwwnwwwn',
        '.nwwwwwwwwn.', '.nwwwwnwwwn.', '..nnwwwwnn..', '....nnnn....',
      ], 9, 138, 162, { n: C.night, w: C.paper });
      cable(s, 420, -72, 642, 96, 42, C.red);
      cable(s, 630, 96, 858, -72, 42, C.red);
      s.box(636, 552, 324, C.deep, { foot: 438 });
      s.box(636, 516, 282, C.paper, { foot: 414 });
      s.r(576, 114, 120, 36, C.night).r(600, 78, 72, 60, C.grey).r(612, 90, 48, 18, C.paper);
      s.r(402, 174, 210, 210, C.sky).bot('kit', 'tangerine', 'open', 186, 507, { foot: 384 });
      s.r(642, 186, 210, 24, C.deep).r(642, 240, 162, 18, C.grey).r(642, 282, 204, 18, C.grey);
      let pen = 642;
      for (const w of [12, 6, 18, 6, 6, 12, 18, 6, 12, 12, 6, 12]) {
        s.r(pen, 336, w, 48, C.ink);
        pen += w + 6;
      }
      s.bot('kit', 'tangerine', 'wink', 276, 1092, { foot: 396, flip: true });
      s.prop('s-books', 108, 1056, { foot: 474 });
      for (const [x, y] of [[324, 84], [378, 36], [948, 66], [1236, 240], [300, 390]]) {
        s.grid(['.pp..', 'pp.pp', '.pyp.', 'pp.pp', '..p..'], 8, x, y, { p: C.pink, y: C.lemon });
      }
    },
    alt: '大学の時計塔の前で、オレンジ色の猫ロボットが自分の写真入りの学生証の横でウインクしている。',
  },
  '/ja/chatgpt-go-plus': {
    set: { sky: 'cliffs', G: 474, ground: 'sand', water: [[156, 1164]] },
    draw(s) {
      s.sun(588, 156, 18);
      for (const [x, top, end, last] of [[0, 0, 1320, 204], [0, 204, 1320, 0]]) cable(s, x, top, end, last, 12, C.night);
      gondola(s, 330, 54, C.gold, C.bark);
      gondola(s, 990, 54, C.red, C.night);
      photo(s, 174, 192, 8);
      s.paper(252, 246, 126, 60, { rows: 1, hi: 0 });
      s.bot('mochi', 'pink', 'happy', 150, 408, { foot: 300 });
      s.bot('bruin', 'blue', 'look', 132, 906, { foot: 300, flip: true });
      s.prop('p-folder', 102, 1044, { foot: 300 }).prop('s-plug', 108, 1104, { foot: 294 });
      s.r(324, 180, 12, 120, C.gold).r(984, 180, 12, 120, C.red);
      s.cloud(36, 336, 246, 'pink');
      s.cloud(1260, 378, 264, 'lemon');
    },
    alt: '山あいですれ違う二台のゴンドラ。黄色いゴンドラには写真と書類、赤いゴンドラにはフォルダとプラグが載っている。',
  },
  '/ja/chatgpt-kaiyaku': {
    set: { sky: 'pond', G: 456, ground: 'lemon' },
    draw(s) {
      for (const y of [-114, 72, 282, 468]) {
        s.r(630, y, 240, 180, C.paper).r(654, y + 24, 60, 48, C.blush);
        s.r(654, y + 24, 60, 12, C.red);
        for (const d of [666, 690]) s.r(d, y + 12, 6, 24, C.night);
        for (const [x, k, w] of [[732, 30, 114], [732, 54, 72], [654, 96, 192], [654, 126, 144]]) s.r(x, y + k, w, 12, C.grey);
        for (let x = 636; x < 870; x += 24) s.r(x, y + 180, 12, 12, C.paper);
      }
      for (const d of [-1, 1]) {
        cable(s, 300, 234 + d * 54, 834, 234 - d * 108, 54, d === 1 ? C.blue : C.night);
        cable(s, 300, 234 + d * 54, 834, 234 - d * 108, 12, d === 1 ? C.sky : C.blue);
        for (let i = 0; i < 4; i++) s.r(834 + 12 * i, 234 - d * 108 + i * 6, 12, 48 - 12 * i, d === 1 ? C.blue : C.night);
        s.grid([
          '....rrrrrrr....', '..rrrrrrrrrrr..', '.rrr.......rrr.', 'rrr.........rrr',
          'rrr.........rrr', 'rrr.........rrr', 'rrr.........rrr', '.rrr.......rrr.',
          '..rrrrrrrrrrr..', '....rrrrrrr....',
        ], 17, 108, 174 + 96 * d, { r: C.red });
      }
      s.box(480, 72, 72, C.night, { foot: 294 }).box(480, 42, 42, C.gold, { foot: 282 });
      for (const [x, y, w, h] of [[882, 240, 60, 18], [894, 198, 30, 18], [894, 288, 30, 18]]) s.r(x, y, w, h, C.red);
      message(s, 1080, 48, 210, C.paper);
      message(s, 1188, 144, 186, C.deep, true);
      s.bot('pip', 'emerald', 'look', 228, 1092, { foot: 456, flip: true });
    },
    alt: '赤いはさみで連なった請求書を切る。右側には緑のロボットと会話の吹き出しが残っている。',
  },
  '/ja/chatgpt-muryo': {
    set: { sky: 'night', G: 450, hills: [[66, 228, 84], [1272, 240, 54]] },
    draw(s) {
      s.moon(66, 48, 14);
      s.bot('loaf', 'tangerine', 'happy', 264, 312, { foot: 444 });
      message(s, 330, 42, 216, C.paper);
      message(s, 480, 138, 180, C.deep, true);
      for (const [x, sand, c] of [[756, 3, C.gold], [1068, 8, C.red]]) {
        s.box(x, 264, 48, C.night, { foot: 456, lip: C.deep });
        timer(s, x, 126, sand, c);
      }
      photo(s, 696, 30, 8);
      s.paper(1068, 24, 114, 96, { hi: 0, rows: 3 });
    },
    alt: '笑顔のロボットの上に会話の吹き出しが浮かび、写真と書類の下にある二つの砂時計は砂の残り方が違う。',
  },
  '/ja/chatgpt-ryokin': {
    set: { sky: 'birches', G: 456, ground: 'sand' },
    draw(s) {
      s.r(0, 0, 1320, 372, C.night).r(0, 0, 1320, 54, C.red);
      for (let i = 0; i < 11; i++) {
        const c = i % 2 ? C.cream : C.red;
        s.box(60 + i * 120, 120, 90, c, { foot: 84 });
        s.r(18 + i * 120, 84, 84, 12, c);
      }
      s.r(0, 372, 1320, 156, C.wood).r(0, 372, 1320, 66, C.night).r(0, 438, 1320, 12, C.bark);
      for (let x = 12; x < 1320; x += 48) s.r(x, 384, 36, 42, C.grey);
      for (const [x, c] of [[108, C.deep], [354, C.red], [600, C.green], [846, C.gold]]) {
        s.box(x, 150, 42, C.cream, { foot: 378 }).r(x - 90, 342, 180, 18, c);
        s.box(x, 210, 18, C.paper, { foot: 342 });
      }
      message(s, 108, 222, 156, C.deep);
      photo(s, 282, 216, 9);
      s.prop('p-magnifier', 168, 600, { foot: 324 });
      s.prop('p-folder', 150, 846, { foot: 324 });
      s.bot('bruin', 'tangerine', 'focus', 252, 1116, { foot: 378, flip: true });
      s.box(1116, 222, 42, C.paper, { foot: 222, lip: C.grey });
      s.r(1092, 186, 48, 30, C.red).r(1098, 180, 36, 42, C.red);
      s.prop('s-coins', 144, 1110, { foot: 486 });
    },
    alt: '回転ずしのレーンを流れる四つの皿に、吹き出し、写真、虫眼鏡、フォルダが載っている。はちまきを巻いたクマのロボットが見守っている。',
  },
  '/ja/claude-code-install': {
    set: { sky: 'layers', G: 450, ground: 'meadow', clouds: [[168, 48, 'lemon'], [1050, 84, 'pink']] },
    draw(s) {
      s.box(570, 684, 234, C.night, { foot: 432 });
      s.r(252, 222, 636, 186, C.blue);
      s.r(252, 222, 636, 24, C.deep);
      s.box(570, 360, 36, C.night, { foot: 258 });
      s.box(570, 300, 150, C.red, { foot: 180, lip: C.blush });
      s.r(462, 54, 216, 90, C.cream);
      for (const [x, d] of [[522, -1], [606, 1]]) {
        for (let i = 0; i < 5; i++) s.r(x + d * (2 - Math.abs(2 - i)) * 12, 66 + i * 12, 24, 12, C.red);
      }
      for (let x = 438; x < 714; x += 36) s.r(x, 180, 18, 30, C.gold);
      for (const x of [306, 762]) {
        s.r(x + 24, 108, 24, 36, C.deep);
        for (let i = 0; i < 3; i++) s.r(x + i * 12, 144 + i * 12, 72 - 24 * i, 12, C.deep);
      }
      s.lock(516, 288, true, 12, C.lemon);
      for (let i = 0; i < 6; i++) s.r(228 - 18 * i, 426 + i * 12, 684 + i * 36, 12, C.cream);
      for (const y of [438, 456]) for (let x = 240; x <= 852; x += 54) s.r(x, y, 42, 12, C.grey);
      s.r(444, 474, 252, 12, C.grey);
      s.bot('boxo', 'indigo', 'look', 246, 1116, { foot: 450, flip: true });
      s.prop('s-key', 138, 972, { foot: 444, rot: -18 });
    },
    alt: 'コード記号の付いた赤いカートリッジがノートパソコンの差し込み口に向かっている。隣のロボットはログイン用の鍵を持っている。',
  },
  '/ja/claude-code-ryokin': {
    set: { sky: 'teal', G: 450, hills: [[60, 180, 66], [1218, 240, 48]] },
    draw(s) {
      s.cloud(708, 36, 234, 'lemon');
      s.r(0, 420, 1320, 108, C.bark).r(0, 420, 1320, 24, C.wood);
      s.box(294, 402, 306, C.cream, { foot: 420 });
      s.r(96, 114, 396, 66, C.red);
      for (let x = 132; x < 480; x += 78) s.box(x, 24, 66, C.night, { foot: 150, lip: C.grey });
      for (let i = 0; i < 35; i++) {
        if (i === 0 || i > 31) continue;
        const j = i % 7;
        s.r(120 + 51 * j, 198 + 42 * Math.floor(i / 7), 36, 30, j === 0 || j === 6 ? C.blush : C.grey);
      }
      s.prop('s-coins', 144, 204, { foot: 456 });
      s.bot('hoot', 'violet', 'big', 252, 660, { foot: 420 });
      s.prop('s-key', 102, 750, { foot: 426, rot: -30 });
      s.box(1020, 390, 234, C.night, { foot: 420 });
      s.box(1020, 348, 72, C.deep, { foot: 276 });
      for (let i = 0; i < 3; i++) s.box(1104 - 54 * i, 36, 30, [C.lime, C.gold, C.pink][i], { foot: 252 });
      s.box(1020, 306, 42, C.ink, { foot: 366 });
      s.r(912, 342, 216, 186, C.paper);
      for (let y = 366; y < 528; y += 36) {
        s.r(930, y, y % 72 === 6 ? 84 : 108, 12, C.grey);
        s.r(1068, y, 42, 12, C.red);
      }
      s.box(1020, 180, 24, C.ink, { foot: 198 });
      for (const [x, y] of [[876, 12], [948, 66], [996, 126]]) s.coin(x, y, 8);
    },
    alt: 'フクロウのロボットが鍵を手に、左にある月めくりのカレンダーと、右で長い明細を印刷する機械を見比べている。',
  },
};
