"""Run with Python, Playwright Chromium and cwebp to render the six prints."""

import base64
import random
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'plate'))
from print import blue, cut, dot, fonts, group, ink, lime, line, night, paper, path, pink, rect, red, screen, sky, stamp, sun, white, words


def cover():
    out = rect(0, 0, 1200, 1500, blue)
    out += screen('grain', blue, 8, 2.9)
    fold = path('M-85 623 L484 89 Q586 -7 693 89 L1331 640 V1443 H-85Z', night)
    fold += path('M-85 623 L484 89 Q586 -7 693 89 L1331 640 V1443 H-85Z', 'url(#grain)')
    fold += group('rotate(5 612 651)', rect(100, 184, 963, 984, sky))
    page = rect(0, 0, 952, 1035, white)
    page += words('why this job?', 91, 200, 136, 753, night, 470)
    page += rect(92, 231, 749, 16, red)
    for row, width in enumerate([750, 512, 0, 689, 749, 610, 260, 0, 741, 666]):
        page += rect(92, 324 + 48*row, width, 17, blue)
    page += line('M576 412 C630 356 767 368 828 408 C911 475 804 585 585 560 C476 546 512 408 754 392', red, 9)
    fold += group('translate(95 132) rotate(-7 463 584)', page)
    fold += path('M-80 508 L686 1034 L-60 1521Z', sky)
    fold += path('M1290 509 L505 1046 L1290 1524Z', sky)
    fold += path('M1290 509 L505 1046 L1290 1524Z', 'url(#grain)')
    fold += path('M-60 1183 L500 871 Q600 797 700 871 L1280 1183 V1673 H-60Z', paper)
    fold += words('chatgpt', 381, 1071, 112, 438, blue, 490)
    fold += words('cover letter', 65, 1271, 209, 1068, night, 480)
    fold += words('ask it to interview you first.', 74, 1379, 64, 742, night)
    out += fold
    return out + stamp(981, 1440, night)


def resume():
    out = rect(0, 0, 1200, 1500, paper)
    out += screen('print', ink, 7, 2.6) + screen('shine', paper, 7, 2.6)
    document = rect(-840, -665, 895, 1710, ink)
    document += rect(-840, -665, 895, 1710, 'url(#shine)')
    document += rect(-840, -665, 865, 1710, ink)
    for j in range(7):
        y = -600+j*249
        document += dot(-569, y+20, 22, paper)
        for k, width in enumerate([438, 439, 390, 260]):
            document += rect(-501, y+k*45, width, 17, paper)
    document += rect(-623, -133, 684, 101, lime)
    document += words('can you prove it?', -586, -67, 59, 479, ink, 500)
    out += group('translate(592 554) rotate(9)', document)
    shaft = path('M0 0 L-120 -305 V-1540 H120 V-305Z', sun)
    shaft += path('M0 0 L-120 -305 V-1540 H-60 V-305Z', 'url(#print)')
    shaft += path('M0 0 L-120 -305 Q-89 -383 -56 -311 Q0 -400 53 -311 Q94 -393 120 -305Z', white)
    shaft += path('M0 0 L-120 -305 Q-89 -383 -56 -311Z', 'url(#print)')
    shaft += path('M0 0 L-43 -108 Q0 -130 43 -108Z', red)
    shaft += rect(56, -1500, 63, 1164, red)
    shaft += rect(-58, -1500, 8, 1180, ink)
    shaft += rect(50, -1500, 8, 1180, ink)
    for x in range(-100, -58, 12):
        shaft += rect(x, -1500, 3, 1154, ink)
    out += group('translate(506 588) rotate(41)', shaft)
    out += line('M-20 517 C56 472 402 548 508 586 Q370 559 -51 516', red, 13)
    out += words('chatgpt', 645, 880, 146, 480, ink, 500)
    out += words('resume', 611, 1059, 162, 516, ink, 500)
    out += words('prompts', 580, 1237, 151, 544, ink, 500)
    return out + stamp(960, 1437, ink)


def router():
    out = rect(0, 0, 1200, 1500, lime)
    out += screen('points', lime, 7, 2.2)
    rail = ''
    for angle in [-1, 1]:
        branch = line('M0 1900 V692 C0 282 810 326 832 -178', ink, 219)
        branch += line('M0 1900 V692 C0 282 810 326 832 -178', 'url(#points)', 198)
        branch += line('M0 1900 V692 C0 282 810 326 832 -178', ink, 137)
        branch += '<path d="M0 1900 V692 C0 282 810 326 832 -178" fill="none" stroke="'+paper+'" stroke-width="138" stroke-dasharray="15 27"/>'
        branch += line('M0 1900 V692 C0 282 810 326 832 -178', ink, 86)
        branch += line('M0 1900 V692 C0 282 810 326 832 -178', paper, 71)
        branch += line('M0 1900 V692 C0 282 810 326 832 -178', ink, 49)
        rail += group(f'scale({angle} 1)', branch)
    out += words('claude', 57, 933, 160, 461, ink, 500)
    out += words('code', 50, 1083, 160, 338, ink, 500)
    out += words('router', 42, 1284, 217, 565, ink, 500)
    out += words('which model answered?', 55, 1394, 54, 523, ink)
    signal = rect(-45, 0, 90, 657, ink)
    signal += line('M0 610 H580', ink, 45)
    signal += dot(0, 610, 88, ink) + dot(0, 610, 44, paper) + dot(0, 610, 22, ink)
    signal += rect(-138, -223, 276, 446, ink, 138)
    for y, color in [(-98, red), (98, white)]:
        signal += dot(0, y, 92, color)
        signal += path(f'M-87 {y-27} Q-10 {y+97} 84 {y-33} A90 90 0 1 1 -87 {y-27}', 'url(#points)')
    out += group('translate(241 381) rotate(-26) scale(.63)', signal)
    out += group('translate(535 -270) rotate(-17)', rail)
    return out + stamp(713, 1435, ink)


def login():
    out = rect(0, 0, 1200, 1500, ink)
    out += screen('lock', ink, 7, 2.45)
    hole = 'M-151 243 A292 292 0 1 1 151 243 L277 668 H-277Z'
    tunnel = ''
    for i in range(18):
        k = 4.82 * .879**i
        color = [pink, ink, white, ink][i%4]
        layer = path(hole, color)
        if i % 4 == 0:
            layer += cut(f'lock{i}', path(hole, white), path('M-400 -500 L160 0 L-180 708 H-430Z', 'url(#lock)'))
        tunnel += group(f'translate({i*13-146} {i*16-233}) scale({k})', layer)
    out += group('translate(594 364) rotate(15)', tunnel)
    out += path('M-140 1037 L1220 757 V1534 H-140Z', ink)
    out += group('translate(101 1254) rotate(-11)', words('grok login', 0, 0, 243, 1012, white, 465) +
                 words('use your original sign-in method.', 0, 125, 66, 926, white, 440))
    return out + stamp(981, 1441)


def cancel():
    out = rect(0, 0, 1200, 1500, white) + screen('torn', white, 6, 2.3)
    out += words('cancel chatgpt', 52, 198, 169, 1093, ink, 520)
    out += words('who billed you?', 57, 298, 75, 485, ink)
    for index, (name, color, width) in enumerate([('apple', red, 246), ('google play', blue, 449), ('chatgpt.com', night, 483)]):
        slip = rect(-347, -134, 694, 799, color)
        slip += rect(-321, -131, 38, 786, 'url(#torn)')
        slip += words(name, -229, 22, 77, width, white, 495)
        slip += rect(-229, 74, 480, 7, white)
        for i in range(5):
            slip += rect(-229, 134 + i*45, (4-i%3)*72, 12, white)
            slip += rect(151, 134 + i*45, 103, 12, white)
        for x in range(-345, 346, 37):
            slip += rect(x, 379, 19, 9, white)
        for x in [-347,347]:
            slip += dot(x, 382, 37, white)
        for i in range(60):
            slip += rect(-236+i*8, 456, 3 if i%3 else 7, 119, white)
        for x in range(-347, 348, 35):
            slip += path(f'M{x} 666 l17 -23 l18 23Z', white)
        transform = f'translate({177+index*359} {570+index*117}) rotate(-13) scale(.65 .87)'
        out += group(transform, slip)
    return out + stamp(61, 1443, ink)


def credit_card(c, secondary):
    chip = rect(-109, -67, 218, 134, c, 13) + rect(-109, -49, 218, 28, secondary)
    chip += rect(-84, -6, 43, 34, secondary, 6) + line('M-69 -6 V28 M-84 11 H-41', c, 3)
    chip += rect(-83, 44, 109, 5, secondary)
    return chip


def trial():
    out = rect(0, 0, 1200, 1500, night) + screen('shade', night, 6, 2.6)
    out += group('translate(167 1431) rotate(-90)', words('grok free trial', 0, 0, 183, 1337, white, 470))
    vessel = 'M-442 -760 C-443 -182 -48 -158 -48 0 C-48 158 -443 182 -442 760 H442 C443 182 48 158 48 0 C48 -158 443 -182 442 -760Z'
    hourglass = path(vessel, sky)
    body = path('M-41 48 C-140 318 -366 393 -417 715 H-519 V159Z', 'url(#shade)')
    body += path('M-536 -647 L518 -488 V-876 H-536Z', sun)
    body += path('M-480 673 L-36 402 Q24 368 69 407 L502 683 V852 H-480Z', blue)
    rng = random.Random(7)
    for y, n in [(-739, 5), (-620, 5), (-521, 4), (-424, 4), (-343, 3), (-245, 2), (-166, 1)]:
        for j in range(n):
            x = (j-(n-1)/2) * 161 + rng.randrange(-20, 20)
            color = [sun, paper, blue][rng.randrange(3)]
            body += group(f'translate({x} {y}) rotate({rng.randrange(-35,35)})', credit_card(color, night))
    for j in range(6):
        body += group(f'translate({-410+j*155} 647) rotate({rng.randrange(-22,23)})', credit_card(white, night))
    body += group('translate(0 -7) rotate(88) scale(.62)', credit_card(sun, night))
    body += group('translate(-15 237) rotate(-76) scale(.92)', credit_card(sun, night))
    body += group('translate(26 449) rotate(-18)', credit_card(sun, night))
    hourglass += cut('glass', path(vessel, white), body)
    out += group('translate(744 765) rotate(-7)', hourglass)
    out += words('when', 262, 729, 98, 242, white, 500)
    out += words('do i pay?', 260, 830, 82, 305, white, 500)
    return out + stamp(199, 1468)


designs = {
    'chatgpt-cover-letter': cover,
    'chatgpt-resume-prompts': resume,
    'claude-code-router': router,
    'grok-login': login,
    'cancel-chatgpt-subscription': cancel,
    'grok-free-trial': trial,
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
