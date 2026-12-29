from functools import cache
from io import BytesIO
from math import cos, hypot, sin
from pathlib import Path
import sys

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
FONTS = ROOT.parents[3] / 'public/landing/fonts'
INK, WHITE, BLUE, NIGHT = '#1b1b1f', '#ffffff', '#286ef9', '#18275f'
PINK, RED, SKY = '#f99cc8', '#f75e51', '#a6e1fc'
W, H = 1200, 1500


class Curves(BasePen):

    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.contours = []

    def _moveTo(self, pt):
        self.contours.append([pt])

    def _lineTo(self, pt):
        x, y = self.contours[-1][-1]
        a, b = (pt[0] - x, pt[1] - y)
        n = int(hypot(a, b) / 24) + 1
        for i in range(1, n + 1):
            self.contours[-1].append((x + a * i / n, y + b * i / n))

    def _qCurveToOne(self, p, q):
        x, y = self.contours[-1][-1]
        for i in range(1, 17):
            u, v = (i / 16, 1 - i / 16)
            self.contours[-1].append((v * v * x + 2 * v * u * p[0] + u * u * q[0], v * v * y + 2 * v * u * p[1] + u * u * q[1]))

    def _closePath(self):
        self._lineTo(self.contours[-1][0])


@cache
def font(face, weight):
    f = TTFont(FONTS / (face + '.woff2'))
    return (f.getBestCmap(), f.getGlyphSet(location={'wght': weight}), f['head'].unitsPerEm)


@cache
def letters(s, face='general-sans', weight=500, track=-0.045):
    cmap, glyphs, em = font(face, weight)
    contours = []
    x = 0
    for ch in s:
        g = glyphs[cmap[ord(ch)]]
        pen = Curves(glyphs)
        g.draw(pen)
        contours.extend([[(x + px, -py) for px, py in c] for c in pen.contours])
        x += g.width + track * em
    xs, ys = zip(*(pt for c in contours for pt in c))
    x0, y0 = (min(xs), min(ys))
    w, h = (max(xs) - x0, max(ys) - y0)
    return ([[((px - x0) / w, (py - y0) / h) for px, py in c] for c in contours], w / h)


def path(d, color):
    return f'<path d="{d}" fill="{color}"/>'


def draw(contours, fn, color):

    def pt(x, y):
        return '%.2f,%.2f' % fn(x, y)
    return path(''.join(('M' + ' '.join((pt(x, y) for x, y in c)) + 'Z' for c in contours)), color)


def word(s, x, y, w, h, color, face='general-sans', weight=500, track=-0.045, warp=None):
    curves, aspect = letters(s, face, weight, track)
    if w is None:
        w = h * aspect
    if h is None:
        h = w / aspect
    return draw(curves, warp or (lambda u, v: (x + w * u, y + h * v)), color)


def circle(x, y, r, c):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'


def rect(x, y, w, h, c):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'


def brand(x, y, c):
    return word('dusk bot', x, y, 162, None, c, weight=550, track=-0.04)


def laptop():
    art = rect(0, 0, W, H, NIGHT)
    art += word('let your laptop', 43, 40, 549, None, WHITE, weight=400)
    y = 150
    for h in (357, 147, 77, 47, 29, 18, 12, 8, 5):
        art += word('sleep', 38, y, 1124, h, WHITE, weight=520, track=-0.054)
        y += h + 6
    art += rect(0, y, W, H - y, '#d2550a')
    art += f'<clipPath id="morning"><rect x="0" y="{y}" width="1200" height="1000"/></clipPath>'
    art += '<g clip-path="url(#morning)">' + circle(915, y + 40, 385, '#fb7c01') + '</g>'
    art += word('7am', 35, y + 26, 1128, 342, WHITE, 'geist', 500, -0.073)
    art += word('dusk cloud runs your morning brief', 42, 1305, 1111, None, WHITE, weight=400)
    return art + brand(42, 1428, WHITE)


def plan():
    art = rect(0, 0, W, H, WHITE)

    def ridge(t, r):
        return (594 + r * cos(t) + 0.07 * r * sin(2 * t), 780 + 1.16 * r * sin(t) - 0.09 * r * cos(t))
    for i, r in enumerate([293, 372, 473, 602, 768, 982]):

        def wrap(u, v):
            return ridge(-2.5 + 1.1 * i + u * 6.12, r * (1.221 - 0.221 * v))
        art += word('ChatGPT   Claude   Gemini   Grok', 0, 0, 1, 1, INK, 'geist', 445, -0.036, warp=wrap)
    art += word('use the', 429, 565, 281, None, '#0d9655', weight=460)
    art += word('AI plan', 380, 661, 439, None, '#0d9655', weight=520)
    art += word('you have', 415, 816, 382, None, '#0d9655', weight=460)
    return art + brand(517, 970, INK)


def computer():
    art = rect(0, 0, W, H, WHITE)
    angle = 0.42

    def desktop(x, y, owner, edge, side, ink):
        w, h, d = (730, 202, 390)
        points = [(x, y), (x + w, y - angle * w), (x + w + d, y + angle * (d - w)), (x + d, y + angle * d)]
        cap = 'M' + ' '.join((f'{a},{b}' for a, b in points)) + 'Z'
        base = path(cap, edge)
        base += path(f'M{x},{y}l{d},{d * angle}v{h}l{-d},{-d * angle}Z', side)
        base += path(f'M{x + d},{y + d * angle}l{w},{-w * angle}v{h}l{-w},{w * angle}Z', ink)
        base += word(owner, 0, 0, 1, 1, WHITE, 'geist', 500, -0.05, lambda u, v: (x + 18 + 354 * u, y + (18 + 354 * u) * angle + 22 + 160 * v))
        base += word('desktop', 0, 0, 1, 1, WHITE, 'geist', 500, -0.05, lambda u, v: (x + d + 20 + 690 * u, y + d * angle - (20 + 690 * u) * angle + 22 + 160 * v))
        return base
    art += desktop(40, 345, 'your', SKY, '#126fd4', NIGHT)
    art += desktop(40, 915, 'its', PINK, '#c82779', INK)
    art += word('dusk cloud gives each bot its own desktop', 40, 1375, 1120, None, INK, weight=410)
    return art


def text():
    art = rect(0, 0, W, H, '#007a44')

    def reply(x, y, r, flip):
        tail = 1 if flip else -1
        art = circle(x, y, r, WHITE)
        art += path(f'M{x + tail * 0.41 * r} {y + 0.65 * r} q{tail * 0.14 * r} {0.31 * r} {tail * 0.53 * r} {0.5 * r} q{-tail * 0.17 * r} {-0.38 * r} {-tail * 0.14 * r} {-0.69 * r}Z', WHITE)
        for i in (-1, 0, 1):
            art += circle(x + r * 0.409 * i, y, r * 0.136, '#007a44')
        return art
    art += word('tex', 47, 50, 850, 366, WHITE, weight=480, track=-0.029)
    art += word('t', 917, 50, 226, 366, WHITE, weight=480)
    art += word('y', 37, 473, 277, 348, WHITE, weight=480)
    art += reply(466, 615, 148, True)
    art += word('ur', 644, 473, 509, 287, WHITE, weight=480, track=-0.029)
    art += word('b', 51, 846, 280, 342, WHITE, weight=480)
    art += reply(503, 1041, 149, False)
    art += word('ts', 673, 843, 476, 344, WHITE, weight=480)
    art += word('on Telegram, Discord or the dusk bot app', 47, 1284, 1107, None, WHITE, weight=410)
    return art + brand(47, 1424, WHITE)


def grok():
    art = rect(0, 0, W, H, WHITE)
    art += word('move from Grok Bot', 44, 38, 1084, None, INK, weight=430)
    rows = [(45, 251, 860), (284, 481, 865), (41, 739, 875), (290, 1037, 870)]
    for (x, y, w), (x2, y2, w2), name, c in zip(rows, rows[1:], ['skills', 'memories', 'routines'], [BLUE, NIGHT, BLUE]):
        art += path(f'M{x},{y}h{w}L{x2 + w2},{y2}h{-w2}Z', c)

        def fold(u, v):
            u = 0.035 + 0.93 * u
            v = 0.13 + 0.74 * v
            return ((x + w * u) * (1 - v) + (x2 + w2 * u) * v, y + (y2 - y) * v)
        art += word(name, 0, 0, 1, 1, WHITE, 'geist', 440, -0.04, fold)
    art += word('to dusk bot', 279, 1080, 877, None, INK, weight=510, track=-0.052)
    art += word('import one bot at a time.', 283, 1311, 646, None, INK, weight=430)
    return art + word('routines arrive paused.', 284, 1380, 601, None, INK, weight=430)


def claw():
    art = rect(0, 0, W, H, '#101410')
    art += word('move from OpenClaw', 41, 43, 932, None, WHITE, weight=420)
    art += word('to dusk bot', 41, 154, 524, None, WHITE, weight=420)
    at = word('@', 94, 262, 1012, 944, WHITE, 'geist', 500, 0)
    art += f'<defs><g id="at">{at}</g><g id="shift">{at.replace(WHITE, RED)}</g></defs>'
    for i in range(80):
        offset = max(0, 1 - abs(i - 39.5) / 20) ** 2 * 342
        y = 260 + i * 12
        ref = 'shift' if 32 <= i < 48 else 'at'
        art += f'<clipPath id="a{i}"><rect x="0" y="{y}" width="{W}" height="12"/></clipPath>'
        art += f'<g clip-path="url(#a{i})"><use href="#{ref}" x="{offset}"/></g>'
    art += word('keep your', 740, 1249, 421, None, WHITE, weight=420)
    return art + word('Telegram bot', 306, 1345, 854, None, WHITE, weight=490)


def render():
    shells = sorted(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--use-mock-keychain', '--password-store=basic'], **{'executable_path': shells[-1]} if shells else {})
        page = browser.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        for piece in [laptop, plan, computer, text, grok, claw]:
            if sys.argv[1:] and piece.__name__ not in sys.argv[1:]:
                continue
            page.set_content(f'<!doctype html><body style="margin:0"><svg width="{W}" height="{H}" xmlns="http://www.w3.org/2000/svg">{piece()}</svg>')
            img = Image.open(BytesIO(page.screenshot(type='png'))).convert('RGB').resize((W, H), Image.Resampling.LANCZOS)
            img.save(ROOT / (piece.__name__ + '.webp'), lossless=True, method=6)
        browser.close()


if __name__ == '__main__':
    render()
