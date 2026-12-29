"""Render the guide posters with Python, Playwright Chromium and cwebp."""

import base64
import math
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'plate'))
from print import blue, cut, dot, fonts, group, ink, lime, line, night, paper, path, pink, rect, red, screen, sky, stamp, stars, sun, white, words


def permissions():
    out = rect(0, 0, 1200, 1500, ink)
    out += screen('dots', ink, 7, 2.7) + screen('punched', red, 6, 2.4)
    opened = path('M-172 -51 H300 L390 32 H839 V717 H-172Z', red)
    opened += path('M-172 -51 H300 L390 32 H839 V717 H-172Z', 'url(#dots)')
    for i in range(3):
        x, y = 17 + i*30, i*66 - 96
        page = rect(x, y, 550, 630, paper)
        page += rect(x, y, 550, 630, 'url(#punched)')
        page += rect(x+20, y+17, 510, 600, paper)
        page += ''.join(rect(x+52, y+50+k*38, 448 if k%3 else 320, 9, ink) for k in range(10))
        opened += group(f'rotate({i*7-6} 224 513)', page)
    opened += path('M-170 255 H292 L385 159 H878 L839 717 H-170Z', red)
    opened += path('M-170 500 L844 400 L839 717 H-170Z', 'url(#dots)')
    out += group('translate(-43 118) rotate(-9 432 231)', opened)
    out += path('M530 882 L908 444 L934 502 L729 925Z', ink)
    out += path('M169 933 L495 833 L551 903 L412 1032Z', red)
    out += path('M169 933 L495 833 L551 903 L412 1032Z', 'url(#dots)')
    snip = ''
    for turn in (-1, 1):
        blade = path('M-47 11 L-43 -643 Q-3 -620 21 -471 L52 -4 L43 207 L-18 240Z', white)
        blade += path('M-47 11 L-43 -643 L10 -28 L-10 199Z', 'url(#dots)')
        blade += path('M-46 22 H52 L43 207 L-18 240Z', red)
        blade += path('M-25 119 Q-21 163 -77 217 A162 190 0 1 0 141 225 Q54 170 48 119Z', red)
        blade += f'<ellipse cx="35" cy="354" rx="93" ry="119" fill="{ink}"/>'
        blade += path('M-110 271 Q-153 438 47 543 Q-144 530 -110 271Z', 'url(#dots)')
        snip += group(f'rotate({turn*31}) scale({turn} 1)', blade)
    snip += dot(0, 0, 43, ink) + dot(0, 0, 22, white) + rect(-18, -3, 36, 6, ink)
    out += group('translate(797 507) rotate(-54)', snip)
    out += words('claude code in', 53, 1140, 132, 828)
    out += words('bypass mode', 46, 1290, 165, 1092, white, 510)
    out += words('it can delete files without asking.', 55, 1431, 53, 746)
    return out + stamp(977, 1431)


def codex():
    out = rect(0, 0, 1200, 1500, night)
    out += screen('holes', night, 8, 3) + screen('speck', sky, 6, 2.4)
    out += words('install', 58, 193, 193, 475, white, 490)
    out += words('codex cli', 55, 373, 184, 667, white, 490)
    out += words('mac, linux or windows.', 66, 471, 56, 541)
    panel = ''
    for i, color in enumerate([sky, blue, lime]):
        layer = path('M-760 0 V82 L0 439 L760 82 V0Z', color)
        layer += path('M0 358 L760 0 V82 L0 440Z', 'url(#holes)')
        layer += path('M-760 0 L0 -358 L760 0 L0 358Z', color)
        layer += path('M-760 0 L0 -358 L760 0 L0 358Z', 'url(#holes)')
        layer += path('M-652 0 L0 -306 L652 0 L0 306Z', color)
        layer += path('M-418 0 L0 -197 L418 0 L0 197Z', night)
        layer += path('M-400 9 L0 -176 L400 9 L0 197Z', 'url(#speck)')
        for k in range(32):
            layer += rect(-535+k*12, 69+k*5.64, 5, 39, night)
        panel += group(f'translate(0 {348-i*174})', layer)
    out += group('translate(590 937)', panel)
    arrow = path('M-110 -620 H106 V-20 H261 L0 242 L-260 -20 H-110Z', white)
    arrow += path('M-110 -620 H0 V242 L-260 -20 H-110Z', blue)
    arrow += path('M-110 -620 H0 V242 L-260 -20 H-110Z', 'url(#holes)')
    for i in range(6):
        arrow += rect(9+i*14, -620, 4, 576, lime)
    out += group('translate(754 685) skewX(-23)', arrow)
    return out + stamp(67, 596)


def pricing():
    out = rect(0, 0, 1200, 1500, sun)
    out += screen('tape', ink, 7, 2.5) + screen('fold', sun, 7, 2.5)
    out += path('M-79 55 H875 Q1130 62 1130 327 Q1130 583 875 604 H-79Z', ink)
    out += path('M859 55 Q1112 126 1080 341 Q1045 522 879 599 H685 Q900 513 909 320 Q908 136 747 55Z', 'url(#fold)')
    out += dot(904, 314, 103, sun) + dot(927, 314, 103, ink) + dot(909, 314, 70, 'url(#fold)')
    out += path('M579 108 Q681 168 683 271 H-26 V112Z', 'url(#fold)')
    out += path('M-45 258 H708 Q688 596 844 812 H1275 V1325 H259 Q-26 1151 -45 258Z', white)
    out += path('M-54 260 H78 Q62 1040 503 1325 H244 Q-56 1058 -54 260Z', 'url(#tape)')
    out += path('M684 610 Q750 812 927 812 H1260 V919 H801 Q710 821 684 610Z', 'url(#tape)')
    out += group('translate(110 440) skewY(3)', words('grok bot', 0, 0, 133, 540, ink, 520) +
                 words('pricing', 16, 146, 151, 512, ink, 520))
    out += path('M255 680 Q294 963 584 963 H1260 V1325 H605 Q338 1283 255 680Z', ink)
    out += words('what happens at', 488, 1098, 82, 631)
    out += words('the weekly limit?', 490, 1184, 82, 621)
    out += ''.join(path(f'M{x} 1325 l20 -41 l20 41Z', sun) for x in range(251, 1270, 40))
    return out + stamp(959, 1438, ink)


def routines():
    out = rect(0, 0, 1200, 1500, blue)
    out += screen('day', blue, 7, 2.4) + screen('shade', sky, 7, 2)
    disk = dot(0, 0, 757, night)
    disk += rect(-800, -800, 1600, 800, sky)
    disk += dot(0, 0, 381, sun)
    for i in range(30):
        ray = path('M-15 -376 L-46 -715 H46 L15 -376Z', sun)
        disk += group(f'rotate({i*6 - 87})', ray)
    disk += path('M-415 -87 Q-383 -238 -310 -234 Q-278 -327 -137 -251 Q-19 -301 8 -238 Q89 -215 87 -87Z', white)
    disk += path('M-415 -87 Q-367 -202 -258 -182 Q-129 -124 -16 -198 Q59 -215 87 -87Z', 'url(#day)')
    disk += path('M-811 0 H811 V801 H-811Z', night)
    disk += cut('stars', dot(0,0,626,white), group('translate(-632 33)', stars(91, 1264, 588, 96, white)))
    disk += path('M126 102 A239 239 0 1 0 187 446 A220 220 0 0 1 126 102Z', white)
    disk += path('M-191 202 A239 239 0 0 0 187 446 A270 270 0 0 1 -191 202Z', 'url(#day)')
    for from_y in range(18, 130, 12):
        disk += rect(-410 + from_y*3, from_y, 820 - from_y*6, 4, 'url(#shade)')
    for i in range(60):
        color = white if 15 < i < 45 else night
        disk += group(f'rotate({i*6})', rect(-4, -734, 8, 74 if i%5==0 else 39, color))
    disk += group('rotate(-60)', rect(-22, -477, 44, 487, night))
    disk += group('rotate(114)', rect(-13, -613, 26, 613, sun))
    disk += dot(0, 0, 53, white) + dot(0, 0, 32, blue)
    out += group('translate(823 280) scale(.90)', cut('dial', dot(0, 0, 755, white), disk))
    out += words('claude code', 57, 1045, 121, 619, white, 500)
    out += words('routines', 45, 1249, 234, 945, white, 500)
    out += words('schedule a morning review in the cloud.', 61, 1348, 50, 816)
    return out + stamp(963, 1441)


def kanban():
    out = rect(0, 0, 1200, 1500, white)
    out += screen('shade', white, 7, 2)
    out += group('translate(155 1446) rotate(-90)', words('hermes agent', 0, 0, 133, 834, ink, 480) +
                 words('kanban', 881, 0, 143, 510, ink, 520))
    out += stamp(979, 1455, ink)
    cards = ''
    for idx, (label, color, width) in enumerate([('outline', pink, 342), ('draft', blue, 255), ('review', ink, 315)]):
        frame = rect(0, 0, 727, 327, color)
        frame += path('M0 0 H105 V327 H0Z', 'url(#shade)')
        frame += dot(358, 42, 33, white) + dot(358, 282, 33, white)
        frame += words(label, 163, 200, 109, width, white, 500)
        for k in range(15):
            frame += rect(594+k*6, 39, 3 if k%4 else 5, 251, white)
        cards += group(f'translate(0 {idx*464})', frame)
    for y in (-180, 282, 746, 1210):
        loop = rect(332, y-17, 52, 260, ink, 26) + rect(333, y-16, 20, 253, 'url(#shade)', 17)
        loop += rect(352, y-17, 10, 259, sun, 5)
        cards += loop
    out += group('translate(350 130) rotate(-9 361 623)', cards)
    return out


def gemini():
    out = rect(0, 0, 1200, 1500, night)
    out += screen('halftone', night, 7, 2.5)
    out += stars(5, 1200, 900, 113, white)
    out += dot(1112, 56, 319, red)
    out += cut('planet', dot(1112, 56, 319, white), path('M735 143 Q1086 84 1222 194 V397 H770Z', 'url(#halftone)'))
    out += path('M458 627 Q719 278 1252 175 Q621 253 385 585Z', red)
    for i in range(22):
        out += line(f'M{118 + i*29} {949-i*6} L{511+i*14} 288', sky, 2.1)
    cards = ''
    for i in range(7):
        color = [blue, blue, sky, sky, lime, lime, white][i]
        card = path('M-288 0 V-324 H-94 L-25 -264 H288 V0Z', color)
        card += path('M-288 0 V-324 H-94 L-25 -264 H288 V0Z', 'url(#halftone)')
        card += rect(-266, -246, 532, 210, white)
        card += rect(-239, -223, 478, 14, night if i == 6 else color)
        card += path('M-321 -180 H302 L288 0 H-288Z', color)
        if i == 6:
            card += words('skills', -102, -60, 89, 203, night, 460, 'Geist')
        else:
            card += path('M-321 -180 H302 L288 0 H-288Z', 'url(#halftone)')
        cards += group(f'translate({i*48} {-i*66}) rotate({i*4 - 21})', card)
    out += group('translate(358 815) rotate(-11)', cards)
    out += words('from gemini cli', 45, 1105, 142, 940)
    out += words('to antigravity cli', 43, 1250, 141, 1027, white, 510)
    out += words('keep GEMINI.md in place.', 52, 1364, 64, 697)
    return out + stamp(986, 1430)


designs = {
    'claude-code-dangerously-skip-permissions': permissions,
    'install-codex-cli': codex,
    'grok-bot-pricing': pricing,
    'claude-code-routines': routines,
    'hermes-agent-kanban': kanban,
    'gemini-cli-migration': gemini,
}


def render():
    style = 'body{margin:0}'
    for name, file in [('General', 'general-sans'), ('Geist', 'geist')]:
        font = base64.b64encode((fonts / f'{file}.woff2').read_bytes()).decode()
        style += f'@font-face{{font-family:{name};font-weight:100 900;src:url(data:font/woff2;base64,{font})}}'
    with sync_playwright() as pw:
        shells = sorted(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
        browser = pw.chromium.launch(headless=True, **({'executable_path': shells[-1]} if shells else {}))
        page = browser.new_page(viewport={'width': 1200, 'height': 1500})
        for slug, design in designs.items():
            if sys.argv[1:] and slug not in sys.argv[1:]:
                continue
            page.set_content(f'<style>{style}</style><svg width="1200" height="1500">{design()}</svg>')
            page.evaluate('document.fonts.ready')
            subprocess.run(['cwebp', '-quiet', '-lossless', '-m', '6', '-o', str(here / f'{slug}.webp'), '--', '-'],
                           input=page.screenshot(), check=True)
        browser.close()


if __name__ == '__main__':
    render()
