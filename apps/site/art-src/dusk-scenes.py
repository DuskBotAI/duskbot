# the home page's pixel scenes after sunset, for its dark version: every flat colour of the day picture is moved to its
# dusk colour, so the drawing stays exactly the same. writes public/landing/art/dusk/<name>.webp
#   python3 art-src/dusk-scenes.py [preview.png]
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ART = Path(__file__).resolve().parent.parent / 'public' / 'landing' / 'art'
SCENES = ['wide-sails', 'p-sky', 'p-meadow', 'p-peaks', 'every-meadow', 'end-sea', 'where-computer', 'where-cloud', 'where-server']
# day: dusk
MAP = {
    '#0098ff': '#17104a', '#00b0ff': '#1f1560', '#00c4ff': '#271a74', '#00ccff': '#2b1d7d',
    '#21bdff': '#1f1560', '#3fc0ff': '#4a2aa6', '#4cc9ff': '#5630b8', '#74d7fb': '#8a45e0', '#8fdcfb': '#b04fdc', '#a6e1fc': '#e0559f', '#b8e6fb': '#ff5f98',
    '#78eaf2': '#ff8a3d', '#66c8fb': '#33228c', '#5fbcf8': '#2d1e80',
    '#ffffff': '#ffd9ea', '#f7f7f7': '#ffd9ea', '#cdc4f6': '#6a36c4', '#d6c6f8': '#6a36c4',
    '#87dbab': '#13524f', '#1bdc76': '#13524f', '#16c07a': '#104a4c', '#0fc24a': '#13524f', '#6fee3d': '#1b6f5c', '#7cf04f': '#1b6f5c', '#ccff3d': '#23866a', '#d2ff50': '#23866a',
    '#faec96': '#f2936b', '#ffe135': '#ffe98a', '#fff0a0': '#f2936b', '#fff3da': '#ffe2c4', '#f0e0cc': '#e9bfae',
    '#ffbfd4': '#ff5c9d', '#ffe34f': '#ffb02e',
}
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
day = np.array([rgb(k) for k in MAP], np.float32)
dusk = np.array([rgb(v) for v in MAP.values()], np.float32)

def inks(px, n):
    # the picture's own flat colours: the commonest colour, then the next one that is not just its paper grain
    bins, count = np.unique((px // 6).astype(int), axis=0, return_counts=True)
    seen = []
    for c in bins[np.argsort(-count)] * 6 + 3:
        if all(((c - s) ** 2).sum() > 26 ** 2 for s in seen): seen.append(c)
        if len(seen) == n: break
    return np.array(seen, np.float32)

def shift(name):
    im = Image.open(ART / f'{name}.webp').convert('RGB')
    a = np.asarray(im.filter(ImageFilter.MedianFilter(3)), np.float32)
    flat = a.reshape(-1, 3)
    own = inks(flat, 16)
    near = np.concatenate([((flat[i:i + 200000, None] - own[None]) ** 2).sum(-1).argmin(1) for i in range(0, len(flat), 200000)])
    to = dusk[((own[:, None] - day[None]) ** 2).sum(-1).argmin(1)]
    if '-v' in sys.argv: print(name, [('#%02x%02x%02x' % tuple(int(v) for v in o), '#%02x%02x%02x' % tuple(int(v) for v in t)) for o, t in zip(own, to)])
    ink = Image.fromarray(near.reshape(a.shape[:2]).astype(np.uint8), 'L').filter(ImageFilter.ModeFilter(3))
    return Image.fromarray(to[np.asarray(ink)].astype(np.uint8), 'RGB')

(ART / 'dusk').mkdir(exist_ok=True)
made = []
for name in SCENES:
    im = shift(name)
    im.save(ART / 'dusk' / f'{name}.webp', lossless=True, method=6)
    made.append(im)
if len(sys.argv) > 1:
    sheet = Image.new('RGB', (1800, 1260))
    for i, im in enumerate(made):
        t = im.convert('RGB'); t.thumbnail((600, 420)); sheet.paste(t, (i % 3 * 600, i // 3 * 420))
    sheet.save(sys.argv[1])
