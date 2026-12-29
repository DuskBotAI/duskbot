from io import BytesIO
from math import cos, pi, sin
from pathlib import Path
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / 'type'))
from render import H, W, BLUE, INK, NIGHT, RED, WHITE, brand, draw, letters, path, rect, word


def clip(key, shape, art):
    return f'<clipPath id="{key}">{shape}</clipPath><g clip-path="url(#{key})">{art}</g>'


def turn(x, y, angle, art):
    return f'<g transform="translate({x} {y}) rotate({angle})">{art}</g>'


def type_on_surface(text, fn, ink, weight=500, face='geist', track=-0.04):
    return word(text, 0, 0, 1, 1, ink, face, weight, track, fn)


def drafts():
    art = rect(0, 0, W, H, WHITE)
    art += word('Claude', 42, 42, 810, 182, INK, weight=470)
    art += word('vs', 887, 110, 200, 114, INK, weight=410)
    art += word('ChatGPT', 44, 246, 1100, 183, INK, weight=470)

    def curl(u):
        return sin(1.61 * pi * u)

    for i, (title, ink) in enumerate([('first draft', INK), ('second draft', BLUE), ('next draft', INK)]):
        def shape(u, v):
            x = -14 + 1228 * u + 26 * sin(v * pi)
            y = 572 + 282 * i + v * 277 - (112 + 18 * i) * curl(u) + 44 * i * (1 - 2 * u)
            return x, y

        def top(u, v):
            return shape(0.032 + 0.9 * u, 0.10 + v * 0.695)

        art += type_on_surface(title, top, ink, 460, 'general-sans', 0.008)
        for j in range(4):
            yline = 0.92 + j * 0.023
            points = [shape(k / 100, yline) for k in range(101)]
            art += f'<polyline points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in points)}" fill="none" stroke="{ink}" stroke-width="3"/>'
    return art


def feed():
    art = rect(0, 0, W, H, WHITE)
    art += word('Grok', 45, 45, 751, 249, INK, weight=520)
    for j in range(4):
        def stream(u, v):
            offset = .5 - .5 * cos(pi * min(1, max(0, (u - .65) / .26)))
            return 46 + 1118 * u, 334 - 140 * offset + (j + v * .82) * (58 + 54 * u ** 2)
        art += type_on_surface('live posts on X', stream, RED if j == 1 else INK, 530, 'geist', -0.032)
    art += word('vs', 44, 635, 199, 106, INK, weight=420)
    art += word('ChatGPT', 44, 780, 1112, 211, INK, weight=520)
    for j in range(6):
        x, y = 40 + j * 47, 1044 + j * 32
        art += rect(x, y, 886, 360, RED if j % 2 else INK)
    art += word('slides', 307, 1230, 820, 221, WHITE, weight=510)
    return art


def aperture():
    art = rect(0, 0, W, H, WHITE)
    art += word('Claude vs Gemini', 47, 44, 1106, None, INK, weight=420)
    center = 600, 874
    blades = ''
    for i in range(5):
        def lens(u, v):
            theta = (i + u * 0.925) * 2 * pi / 5 + 0.34 * v + pi * 0.055
            radius = 703 - 350 * v
            return radius * cos(theta), radius * sin(theta)
        blades += type_on_surface('photo', lens, NIGHT if i != 3 else '#fb7c01', 530, track=-0.01)
    art += clip('iris',rect(0, 186, 1200, 1314, WHITE),turn(*center, 0, blades))
    art += word('read or', 376, 712, 448, None, INK, weight=430)
    art += word('make a', 361, 842, 477, None, INK, weight=430)
    art += word('photo?', 394, 981, 412, None, INK, weight=450)
    return art


def team():
    art = rect(0, 0, W, H, INK)
    art += word('Claude Code', 42, 45, 945, None, WHITE, weight=440)
    art += word('agent teams', 46, 222, 941, None, WHITE, weight=440)

    def strand(offset, color, text):
        def wave(u):
            return 793 + 238 * sin((1.85 * u + offset + 0.53) * pi)

        def point(u, v):
            return -450 + 2100 * u, wave(u) + 275 * (v - .5)

        pts = [point(i / 240, 0) for i in range(241)] + [point(i / 240, 1) for i in reversed(range(241))]
        stripe = path('M' + ' '.join(f'{x:.2f},{y:.2f}' for x, y in pts) + 'Z', color)
        for j in range(3):
            def on_strand(u, v):
                return point(j / 3 + .022 + u * .289, .158 + .692 * v)
            stripe += type_on_surface(text, on_strand, WHITE, 500)
        return stripe

    client = strand(1, BLUE, 'client')
    server = strand(0, '#c82779', 'server')
    art += client + server
    art += clip('bridge',rect(620, 400, 580, 790, WHITE),client)
    art += word('let two reviewers', 45, 1202, 1114, None, WHITE, weight=410, track=-0.022)
    art += word('compare notes.', 46, 1336, 1013, None, WHITE, weight=410, track=-0.022)
    return art


def translate():
    art = rect(0, 0, W, H, WHITE)
    art += word('ChatGPT Translate', 43, 44, 1107, None, INK, weight=420)
    art += word('you', 42, 201, 1116, 406, INK, weight=510)
    for i in range(44):
        u = i / 43
        y = 578 + 260 * u
        x = 461 + 148 * u
        art += path(f'M{x},536 Q{x},{y} {45 + 369 * u},962 l5,0 Q{x+2},{y} {x+2},536 Z', '#0d9655')
        x = 613 + 148 * u
        art += path(f'M{x},536 Q{x},{y + 140} {500 + 646 * u},1070 l8,0 Q{x+2},{y + 140} {x+2},536 Z', BLUE)
    art += word('tú', 43, 998, 376, 315, '#0d9655', weight=530)
    art += word('usted', 494, 1115, 659, 198, BLUE, weight=500)
    return art + word('who are you writing to?', 44, 1352, 1107, None, INK, weight=420)


def delay():
    art = rect(0, 0, W, H, '#d2550a')
    art += word('why is', 42, 40, 596, None, WHITE, weight=420)
    art += word('ChatGPT', 43, 236, 1116, 208, WHITE, weight=500)
    art += word('so', 43, 476, 322, None, WHITE, weight=440)
    art += word('sl', 38, 709, 199, 508, WHITE, weight=530)
    art += word('w?', 825, 709, 336, 508, WHITE, weight=530, track=0.023)
    for i in range(19):
        u = i / 18
        cx = 510 + 96 * sin(u * pi) + 18 * u
        cy = 551 + 472 * u
        rx, ry = 97 + 164 * u, 77 + 130 * u
        surface = lambda x, y: (cx + rx * (2 * x - 1), cy + ry * (2 * y - 1))
        contours = letters('o', 'general-sans', 535 if i == 18 else 310, 0)[0]
        outer = max(contours, key=lambda points: max(x for x, y in points))
        small = lambda x, y: (cx + (rx - 8) * (2 * x - 1), cy + (ry - 8) * (2 * y - 1))
        if i == 18:
            art += draw([outer], surface, '#d2550a') + draw(contours, surface, WHITE)
        else:
            art += draw([outer], surface, WHITE) + draw([outer], small, '#d2550a')
    art += word('try a fresh chat with a short summary.', 44, 1315, 1108, None, WHITE, weight=410)
    return art + brand(44, 1427, WHITE)


POSTERS = {
    'claude-vs-chatgpt': drafts,
    'grok-vs-chatgpt': feed,
    'claude-vs-gemini': aperture,
    'claude-code-agent-teams': team,
    'chatgpt-translate': translate,
    'why-is-chatgpt-so-slow': delay,
}


def render():
    shells = sorted(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--use-mock-keychain', '--password-store=basic'], **{'executable_path': shells[-1]} if shells else {})
        page = browser.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
        for slug, piece in POSTERS.items():
            if sys.argv[1:] and piece.__name__ not in sys.argv[1:]:
                continue
            page.set_content(f'<!doctype html><body style="margin:0"><svg width="{W}" height="{H}" xmlns="http://www.w3.org/2000/svg">{piece()}</svg>')
            img = Image.open(BytesIO(page.screenshot(type='png'))).convert('RGB').resize((W, H), Image.Resampling.LANCZOS)
            img.save(ROOT / (slug + '.webp'), lossless=True, method=6)
        browser.close()


if __name__ == '__main__':
    render()
