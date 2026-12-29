"""Render the six social posters with Python, Playwright Chromium and cwebp."""

import base64
import math
import random
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
fonts = here.parents[3] / 'public/landing/fonts'
white, paper, ink = '#ffffff', '#fbf0d9', '#1b1b1f'
night, blue, sky = '#18275f', '#286ef9', '#a6e1fc'
pink, red, lime, sun = '#f12b93', '#f75e51', '#c9f63f', '#f8dd3f'


def path(d, fill):
    return f'<path d="{d}" fill="{fill}"/>'


def line(d, color, width=2):
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}"/>'


def rect(x, y, w, h, color, r=0):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{color}" rx="{r}"/>'


def dot(x, y, r, color):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'


def group(transform, body):
    return f'<g transform="{transform}">{body}</g>'


def words(s, x, y, size, width, color=white, weight=450, face='General'):
    return (f'<text x="{x}" y="{y}" fill="{color}" font-family="{face}" '
            f'font-size="{size}" font-weight="{weight}" letter-spacing="{-size*.027}" '
            f'textLength="{width}" lengthAdjust="spacingAndGlyphs">{s}</text>')


def stamp(x, y, color=white):
    return words('dusk.bot', x, y, 42, 163, color, 520, 'Geist')


def cut(id, shape, art):
    return f'<clipPath id="{id}">{shape}</clipPath><g clip-path="url(#{id})">{art}</g>'


def screen(id, color, step=8, radius=2.6, angle=30):
    return (f'<pattern id="{id}" width="{step}" height="{step}" '
            f'patternTransform="rotate({angle})" patternUnits="userSpaceOnUse">'
            f'{dot(step/2, step/2, radius, color)}</pattern>')


def stars(seed, width, height, count, color):
    rng = random.Random(seed)
    out = ''
    for i in range(count):
        x, y = rng.randrange(width), rng.randrange(height)
        if i % 8:
            out += dot(x, y, rng.choice([1.4, 1.8, 2.5, 3]), color)
        else:
            out += group(f'translate({x},{y}) scale({rng.uniform(.4,1.3)})',
                         path('M0 -17 Q1 -1 15 0 Q1 1 0 17 Q-1 1 -15 0 Q-1 -1 0 -17', color))
    return out


def laptop():
    out = rect(0, 0, 1200, 1500, night) + stars(3, 1200, 915, 109, white)
    out += screen('dots', blue, 7, 2.6) + screen('sky', sky, 8, 2.1)
    out += dot(849, 289, 194, 'url(#dots)')
    out += path('M926 110 A193 193 0 1 0 1020 381 A171 171 0 0 1 926 110', lime)
    rays = ''
    for x in range(138, 1020, 23):
        rays += line(f'M0 {-x} A{x} {x} 0 0 1 {x} 0', blue, 1.7)
    for i in range(7):
        a = [103, 78, 55, 36, 21, 10, 4][i]
        lid = path('M-8 -10 L986 -10 Q1010 -10 1010 12 L0 12Z', [blue, blue, sky, sky, white, white, lime][i])
        lid += rect(45, -10, 862, 22, 'url(#dots)' if i < 4 else 'url(#sky)')
        lid += rect(0, -6, 972, 6, night)
        rays += group(f'rotate({-a})', lid)
    rays += path('M-13 -13 H987 Q1010 -13 1010 8 H-13Z', lime)
    rays += path('M-13 16 H1010 Q1003 63 940 63 H6 Q-13 63 -13 41Z', lime)
    rays += path('M63 44 H1000 Q986 63 941 63 H64Z', 'url(#dots)')
    for x in [30, 72]:
        rays += rect(x, 30, 30, 8, night, 4)
    rays += dot(130, 34, 5, night) + dot(3, 0, 26, lime) + dot(3, 0, 13, night)
    out += group('translate(95 990)', rays)
    out += words('close the lid.', 80, 1233, 172, 1020, white, 500)
    out += words('your bots can run on dusk cloud.', 92, 1310, 63, 882)
    return out + stamp(93, 1441)


def rosette(x, y, radius, color, folds, count):
    petals = ''
    for k in range(count):
        points = []
        phase = k * .18
        for j in range(1800):
            theta = j * math.tau / 1800
            shift = folds * theta + phase
            center = radius * (.715 + .062 * math.sin(8 * theta))
            offset = radius * (.175 + .028 * math.cos(phase))
            px = center * math.cos(theta) + offset * math.cos(shift)
            py = center * math.sin(theta) - offset * math.sin(shift)
            points.append(f'{px:.1f} {py:.1f}')
        petals += line('M' + 'L'.join(points) + 'Z', color, 1.9)
    return group(f'translate({x} {y})', petals)


def plan():
    out = rect(0, 0, 1200, 1500, lime)
    ticket = rect(0, -200, 968, 1900, ink)
    for i in range(40):
        y = -45 + i * 43
        ticket += dot(0, y, 14, lime) + dot(968, y, 14, lime)
    face = rosette(484, 0, 458, lime, 31, 13) + rosette(484, 1500, 458, lime, 31, 13)
    ticket += cut('plate', rect(35, -250, 898, 2100, white), face)
    for y in (480, 1030):
        ticket += dot(0, y, 58, lime) + dot(968, y, 58, lime)
        ticket += ''.join(dot(x, y, 3.5, lime) for x in range(64, 912, 15))
    ticket += words('use the ai plan', 70, 661, 134, 821, white, 510)
    ticket += words('you already', 70, 801, 144, 815, white, 510)
    ticket += words('pay for.', 70, 950, 150, 484, white, 510)
    ticket += stamp(710, 953)
    return out + group('translate(116 0) rotate(-10 484 750)', ticket)


def computer():
    out = rect(0, 0, 1200, 1500, white)
    out += screen('raster', night, 7, 2.4) + screen('snow', white, 8, 2.3)
    out += screen('blue', blue, 7, 2.5)
    for i in (0, 1):
        a = blue if i else night
        unit = rect(150, 674, 520, 33, a) + rect(319, 509, 101, 176, a)
        unit += path('M319 564 H420 V674 Z', 'url(#snow)')
        unit += rect(-200, -130, 972, 704, a, 28)
        unit += rect(0, -130, 771, 680, 'url(#raster)' if i else 'url(#blue)', 28)
        scene = rect(-200, -97, 942, 613, night if i else sky, 10)
        if i:
            scene += group('translate(0 -95)', stars(14, 740, 110, 14, white))
            scene += words('your bot', 38, 119, 85, 314)
            scene += words('can have its', 38, 212, 85, 391)
            scene += words('own desktop.', 38, 305, 85, 456, white, 510)
            scene += path('M0 387 Q381 649 766 324 V529 H0Z', 'url(#blue)')
        else:
            scene += dot(372, 121, 116, sun)
            scene += path('M-80 132 L79 99 L178 199 L284 170 L508 252 L701 44 L769 101 V542 H-80Z', blue)
            scene += path('M-80 135 L79 98 L125 145 L67 112 L-25 185Z M398 357 L701 44 L610 196 L642 179 L555 295 Z', white)
            scene += path('M-10 230 Q218 400 438 327 T800 275 V530 H-10Z', lime)
            scene += path('M-10 230 Q218 400 438 327 T800 275 V530 H-10Z', 'url(#raster)')
            scene += path('M-30 464 Q225 322 426 374 T800 386 V530 H-30Z', lime)
            for x, y, scale in [(36, 82, 1.1), (97, 111, .81), (127, 192, .62), (459, 49, .69)]:
                scene += group(f'translate({x} {y}) scale({scale})',
                               path('M0 23 Q8 -11 43 0 Q80 -44 124 5 Q174 -4 190 23Z', white))
        if i:
            scene = group('translate(742) scale(-1 1)', scene)
        unit += cut(f'screen{i}', rect(-100, -97, 842, 613, white, 10), scene)
        unit += dot(680, 548, 6, lime)
        board = rect(-170, 0, 900, 280, a, 11)
        for row in range(5):
            for col in range(12):
                if row == 4 and 3 <= col < 9:
                    continue
                board += rect(22 + col * 57, 19 + row * 50, 45, 40, white, 3)
        board += rect(193, 219, 330, 40, lime, 4)
        unit += group('matrix(1 0 -.43 .6 -10 739)', board)
        if i:
            unit = group('translate(772) scale(-1 1)', unit)
        out += group('matrix(1 -.34 0 1 626 528)' if i else 'matrix(1 .34 0 1 -198 266)', unit)
    return out + stamp(60, 1436, ink)


def text():
    out = rect(0, 0, 1200, 1500, white)
    out += screen('stipple', paper, 8, 2.2) + screen('inky', ink, 7, 2.1)
    out += path('M-60 -120 H659 A246 246 0 0 1 659 372 H311 Q257 438 84 464 Q156 436 177 372 H-60Z', pink)
    out += path('M-66 295 H663 Q880 293 905 120 A246 246 0 0 1 659 372 H311 Q257 438 84 464 Q156 436 177 372 H-66Z', 'url(#inky)')
    out = group("translate(0 -35)", out)
    for x in (220, 433, 646):
        out += dot(x, 113, 73, paper)
    out += path('M1280 373 H555 C195 373 195 881 555 881 H876 Q928 960 1106 983 Q1040 934 1031 881 H1280Z', ink)
    out += words('text', 417, 733, 332, 690, white, 500)
    out += path('M-70 916 H638 C1013 916 1013 1438 638 1438 H317 Q240 1521 105 1545 Q158 1491 163 1438 H-70Z', pink)
    out += path('M-70 916 H638 C800 916 914 1017 918 1178 Q895 988 665 988 H-70Z', 'url(#stipple)')
    out += words('your bot.', 53, 1238, 212, 808, white, 510)
    return out + stamp(992, 1437, ink)


def grok():
    out = rect(0, 0, 1200, 1500, white)
    out += screen('dot', ink, 7, 2.3) + screen('dark', red, 6, 2.2)
    out += words('move from', 48, 204, 211, 1001, ink, 485)
    out += words('grok bot.', 47, 407, 218, 778, ink, 485)
    out += path('M-146 666 L636 796 L803 614 L607 1090Z', red)
    out += path('M-146 666 L473 824 L636 796 L607 1090Z', 'url(#dot)')
    out += path('M452 842 L637 797 L605 1054 L386 922Z', sun)
    out += path('M610 896 L1036 533 L1150 677 L1017 625 L603 1088Z', ink)
    out += path('M611 913 L1036 533 L1018 625 L594 1095Z', red)
    out += path('M600 1086 L618 924 L1018 625Z', 'url(#dot)')
    out += path('M252 866 L1199 135 L614 1066 L562 1154Z', ink)
    out += path('M252 866 L1199 135 L547 1021Z', red)
    out += path('M252 866 L1199 135 L501 904Z', sun)
    for i in range(21):
        out += line(f'M{262 + i*12} {882+i*5.9} L1199 135', ink, 2)
    out += path('M547 1021 L1199 135 L601 1067Z', 'url(#dark)')
    out += path('M252 866 L547 1021 L562 1154Z', red)
    out += path('M252 866 L330 979 L562 1154Z', ink)
    out += words('bring your skills and memories along.', 60, 1324, 60, 986, ink, 435)
    return out + stamp(61, 1443, ink)


def claw():
    out = rect(0, 0, 1200, 1500, white)
    out += screen('hot', ink, 7, 2.4)
    out += path('M553 398 L1163 28 L984 560 L790 398 L697 530 L686 452Z', blue)
    out += path('M686 452 L1163 28 L765 369 L695 532Z', ink)
    out += path('M766 369 L1163 28 L686 452 L640 434Z', white)
    out += path('M765 369 L983 560 L788 398 L697 530Z', 'url(#hot)')
    out += path('M-170 1690 L113 1027 L478 1126 L280 1720Z', ink)
    out += path('M-166 1656 L109 1102 L423 1123 L114 1720Z', red)
    out += path('M-50 1581 L224 1114 L359 1113 L114 1720Z', 'url(#hot)')
    claw = ('M68 1142 C-94 686 51 297 562 141 C378 267 344 449 338 564 '
            'L391 548 L376 634 L430 622 L418 691 L461 691 L461 758 L516 752 '
            'L505 817 Q536 875 562 864 Q602 884 622 833 '
            'L612 780 L669 797 L667 740 L720 760 L724 693 L790 710 L796 666 '
            'Q962 648 1116 606 C964 803 771 1127 419 1172 Q213 1183 68 1142Z')
    out += path(claw, red)
    out += cut('crab', path(claw, white),
              path('M-5 776 C125 1198 707 1169 1017 598 L1200 616 V1203 H-20Z', ink) +
              path('M-15 753 C119 986 562 1153 1038 497 L1117 592 C817 1311 141 1359 -15 753Z', 'url(#hot)') +
              path('M562 141 Q-82 561 374 1000 L637 712 L509 37Z', 'url(#hot)') +
              path('M562 141 Q69 522 471 834 L552 852 L560 141Z', ink) +
              path('M58 751 Q33 466 433 208 Q194 379 102 665Z', white) +
              path('M810 695 L1043 635 L942 684Z', white) +
              ''.join(line(f'M{118 + i*5} {1142+i*2} Q147 1115 55 955', ink, 1.8) for i in range(20)))
    out += words('leaving', 736, 1152, 123, 399, ink, 515)
    out += words('openclaw?', 499, 1296, 137, 636, ink, 515)
    out += words('keep your telegram bot.', 519, 1394, 57, 615, ink, 440)
    return out + stamp(51, 90, ink)


def render():
    style = 'body{margin:0}'
    for name, file in [('General', 'general-sans'), ('Geist', 'geist')]:
        font = base64.b64encode((fonts / f'{file}.woff2').read_bytes()).decode()
        style += f'@font-face{{font-family:{name};font-weight:100 900;src:url(data:font/woff2;base64,{font})}}'
    with sync_playwright() as pw:
        shells = sorted(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
        browser = pw.chromium.launch(headless=True, **({'executable_path': shells[-1]} if shells else {}))
        page = browser.new_page(viewport={'width': 1200, 'height': 1500})
        for design in [laptop, plan, computer, text, grok, claw]:
            slug = design.__name__
            if sys.argv[1:] and slug not in sys.argv[1:]:
                continue
            page.set_content(f'<style>{style}</style><svg width="1200" height="1500">{design()}</svg>')
            page.evaluate('document.fonts.ready')
            subprocess.run(['cwebp', '-quiet', '-lossless', '-m', '6', '-o', str(here / f'{slug}.webp'), '--', '-'],
                           input=page.screenshot(), check=True)
        browser.close()


if __name__ == '__main__':
    render()
