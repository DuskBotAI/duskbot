# cuts the real app screenshots in docs/readme (demo data) down to what the seo pages show, at web sizes. seo/shots.json
# says which part of which screenshot; this writes, into public/landing/art/shots:
#   <id>.webp        the part shown on a computer, at most 1320 wide
#   <id>-660.webp    the same at 660, when the source is wider than that
#   <id>-phone.webp  a tighter part, so the words stay readable on a phone
#   python3 seo/art/shots.py
import json, os
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
source = os.path.abspath(os.path.join(here, '..', '..', '..', '..', 'docs', 'readme'))
out = os.path.abspath(os.path.join(here, '..', '..', 'public', 'landing', 'art', 'shots'))
os.makedirs(out, exist_ok=True)
shots = json.load(open(os.path.join(here, '..', 'shots.json')))['shots']


def save(im, name, width):
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(os.path.join(out, name), quality=86, method=6)
    return name


kept = set()
for key, s in shots.items():
    im = Image.open(os.path.join(source, s['source'])).convert('RGB')
    wide, phone = im.crop(s['wide']), im.crop(s['phone'])
    kept.add(save(wide, f'{key}.webp', 1320))
    if wide.width > 660:
        kept.add(save(wide, f'{key}-660.webp', 660))
    kept.add(save(phone, f'{key}-phone.webp', 760))
for name in os.listdir(out):
    if name not in kept:
        os.remove(os.path.join(out, name))
print(f'{len(shots)} screenshots, {len(kept)} files')
