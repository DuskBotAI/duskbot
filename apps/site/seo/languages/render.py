from pathlib import Path
from tempfile import TemporaryDirectory
import io
import json
import subprocess
import sys

from PIL import Image
from playwright.sync_api import sync_playwright


here = Path(__file__).resolve().parent
out = here.parents[1] / 'public/landing/art/languages'
card = """
body { top:150px; transform:scale(calc(10 / 11)); transform-origin:top left; overflow:visible }
header { display:flex; align-items:center; justify-content:space-between; padding:0 48px;
  width:1320px; height:165px; top:-165px; gap:36px; color:var(--ink); background:var(--paper) }
h1 { font:500 88px/1 "General Sans", "Hiragino Sans", "Noto Sans CJK JP", sans-serif;
  letter-spacing:-.05em; white-space:nowrap }
b.brand { font-size:43px; font-weight:550; letter-spacing:-.04em; white-space:nowrap }
"""


def render(page, tmp, scene):
    name = scene['id']
    tmp.write_text(scene['hero'], encoding='utf-8')
    page.set_viewport_size({'width': 1320, 'height': 528})
    page.goto(tmp.as_uri())
    page.evaluate("""async lang => {
        document.documentElement.lang = lang;
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, i => i.decode()));
    }""", scene['lang'])
    image = Image.open(io.BytesIO(page.screenshot())).convert('RGB')
    image.save(out / f'{name}.webp', quality=80, method=6)
    image.resize((660, 264), Image.LANCZOS).save(out / f'{name}-660.webp', quality=80, method=6)
    page.set_viewport_size({'width': 1200, 'height': 630})
    page.add_style_tag(content=card)
    page.evaluate("""async ([title, paper, ink]) => {
        const bar = document.createElement('header');
        bar.style.setProperty('--paper', paper);
        bar.style.setProperty('--ink', ink);
        const h = document.createElement('h1'), brand = document.createElement('b');
        h.textContent = title;
        brand.className = 'brand';
        brand.textContent = 'dusk.bot';
        bar.append(h, brand);
        document.body.append(bar);
        await document.fonts.ready;
        let size = 88;
        while (h.offsetWidth > 1000 && size > 48) h.style.fontSize = --size + 'px';
        if (h.offsetWidth > 1000) throw new Error(title);
    }""", [scene['title'], scene['paper'], scene['ink']])
    page.screenshot(path=out / f'{name}.jpg', quality=92)


def main(names):
    scenes = json.loads(subprocess.check_output(['node', here / 'scenes.mjs']))
    out.mkdir(exist_ok=True)
    shells = sorted(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
    with sync_playwright() as pw, TemporaryDirectory() as temp:
        browser = pw.chromium.launch(headless=True, executable_path=shells[-1] if shells else None,
                                     args=['--use-mock-keychain', '--password-store=basic'])
        page = browser.new_page()
        for scene in scenes:
            if not names or scene['id'] in names:
                render(page, Path(temp) / 'scene.html', scene)
                print(scene['id'], flush=True)
        browser.close()


if __name__ == '__main__':
    main(sys.argv[1:])
