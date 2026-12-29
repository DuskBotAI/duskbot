# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==4.5.4", "numpy<2", "fonttools", "skia-pathops", "brotli", "pillow", "playwright"]
# ///
"""Render all six posters with uv run render.py or preview one with uv run render.py --draft plan."""

import argparse
import base64
import io
import re
import tempfile
from functools import lru_cache
from math import sin, cos, pi, radians
from pathlib import Path

import bpy
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont, OverlapMode
from mathutils import Vector
from PIL import Image
from playwright.sync_api import sync_playwright

OUT = Path(__file__).resolve().parent
LANDING = OUT.parents[3] / 'public/landing'
BLACK, RUBBER, INK = '09090b', '272727', '131316'
CREAM, BONE, WHITE = 'fffae2', 'e9e9e6', 'ffffff'
ORANGE, BLUE, CORAL, LEMON = 'ff7d1f', '286ef9', 'ef4a41', 'f8c623'
SILVER, MINT = 'c8c8c8', '26cb96'
FRONT = (90, 0, 0)
ZERO = (0, 0, 0)


def rgb(h):
    return tuple((int(h[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4))


@lru_cache(None)
def material(h, metal=0, rough=.42):
    m = bpy.data.materials.new(h)
    m.use_nodes = True
    s = m.node_tree.nodes.get('Principled BSDF')
    s.inputs['Base Color'].default_value = (*rgb(h), 1)
    s.inputs['Roughness'].default_value = rough
    s.inputs['Specular IOR Level'].default_value = .24
    s.inputs['Metallic'].default_value = metal
    return m


def place(obj, loc, parent=None, rot=ZERO, color=None, edge=0):
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = loc
    obj.rotation_euler = tuple(map(radians, rot))
    if color:
        obj.data.materials.append(material(color) if isinstance(color, str) else material(*color))
    if edge:
        mod = obj.modifiers.new('Edge', 'BEVEL')
        mod.width = edge
        mod.segments = 6
        mod.harden_normals = True
        obj.modifiers.new('Faces', 'WEIGHTED_NORMAL')
    return obj


def group(loc=ZERO, rot=ZERO, parent=None):
    return place(bpy.data.objects.new('Group', None), loc, parent, rot)


def prism(points, d, color, p, loc=ZERO, edge=0, rot=ZERO, taper=1):
    mesh = bpy.data.meshes.new('Profile')
    n = len(points)
    verts = [(x*f,y*f,z) for z,f in ((-d/2,1),(d/2,taper)) for x,y in points]
    faces = [tuple(reversed(range(n))), tuple(range(n,n*2))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh.from_pydata(verts, [], faces)
    return place(bpy.data.objects.new('Solid', mesh), loc, p, rot, color, edge)


def roundbox(p, loc, size, color, r=.08, edge=.015, rot=ZERO, taper=1):
    w,h,d = size
    r = min(r,w*.499,h*.499)
    corners = [(1,1),(-1,1),(-1,-1),(1,-1)]
    points = []
    for i,(sx,sy) in enumerate(corners):
        for k in range(13 if r else 1):
            a = (i+k/12)*pi/2
            points.append((sx*(w/2-r)+r*cos(a),sy*(h/2-r)+r*sin(a)))
    return prism(points,d,color,p,loc,edge,rot,taper)


def disc(p, loc, r, d, color, edge=.005, rot=ZERO):
    n = 160 if r>.25 else 48
    points = [(r*cos(2*pi*i/n),r*sin(2*pi*i/n)) for i in range(n)]
    return prism(points,d,color,p,loc,edge,rot)


@lru_cache(None)
def font(name, weight):
    f = TTFont(LANDING / f'fonts/{name}.woff2')
    f.flavor = None
    instantiateVariableFont(f, {'wght':weight}, inplace=True, overlap=OverlapMode.REMOVE_AND_IGNORE_ERRORS)
    file = Path(tmp) / f'{name}-{weight}.ttf'
    f.save(file)
    return bpy.data.fonts.load(str(file))


def ink(p, loc, value, w, color=WHITE, angle=0):
    f = bpy.data.curves.new('Type','FONT')
    f.font = font('general-sans', 500)
    f.body = value
    f.align_x = 'CENTER'
    f.align_y = 'CENTER'
    f.space_character = .963
    f.resolution_u = 24
    text = place(bpy.data.objects.new(value, f),loc,p,(0,0,angle),color)
    bpy.context.view_layer.update()
    text.scale = (w / text.dimensions.x if w else .177 / text.dimensions.y,)*3
    return text


def badge(p, loc, slug, width):
    svg = (LANDING / f'brand/bots/{slug}.svg').read_text()
    rows = [(c, list(map(float, r))) for c,path in re.findall(r'fill="#([\da-f]+)" d="([^"]+)"',svg)
            for r in re.findall(r'M(\d+) (\d+)h(\d+)v(\d+)',path)]
    lo = min(a for c,(a,b,w,h) in rows)
    hi = max(a+w for c,(a,b,w,h) in rows)
    y = (min(b for c,(a,b,w,h) in rows)+max(b+h for c,(a,b,w,h) in rows))/2
    s = width/(hi-lo)
    mark = group(loc, parent=p)
    for c,(a,b,w,h) in rows:
        col = WHITE if c=='fff' else c
        roundbox(mark,((a+w/2-(lo+hi)/2)*s, (y-b-h/2)*s,0), (w*s,h*s,.001),(col,0,.92),0,0)


def light(loc, power, size, tint, target=ZERO):
    l = bpy.data.lights.new('Softbox', type='AREA')
    l.energy = power
    l.shape = 'DISK'
    l.size = size
    l.color = tint
    ob = place(bpy.data.objects.new('Softbox',l),loc)
    ob.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()


def studio(yaw, pitch, height, focus=ZERO, roll=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material.cache_clear()
    font.cache_clear()
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('Bounce')
    scene.world.color = (.23,.23,.23)
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.engine = 'CYCLES'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 9
    scene.cycles.samples = 4 if DRAFT else 18
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.render.film_transparent = True
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 2000
    scene.render.resolution_percentage = 35 if DRAFT else 100
    camera = bpy.data.cameras.new('Orthographic')
    camera.type = 'ORTHO'
    camera.ortho_scale = height
    rig = group(focus, (90-pitch, 0, yaw))
    scene.camera = place(bpy.data.objects.new('Frame', camera),(0,0,20), rig,(0,0,roll))
    light((-4,-5,7), 710, 5, (1,.96,.9))
    light((4,-3,1), 150, 4, (.78,.86,1))
    light((2,4,5), 550, 3, (1,.93,.83))


def laptop():
    studio(26, 19, 6.17, (0,0,1.494), -8)
    body = group((.04,0,.15), (0,0,-12))
    metal = (SILVER,.78,.31)
    roundbox(body,(0,0,0),(5.7,3.78,.21), metal, .26, .067)
    roundbox(body,(0,0,.1),(5.62,3.72,.07), BLACK,.22,.027)
    roundbox(body,(0,0,.19),(5.7,3.78,.12), metal,.26,.036)
    roundbox(body,(0,-1.89,.067),(1.24,.07,.005), RUBBER,.04,.001,FRONT)
    for y in (1.02,1.36):
        roundbox(body,(2.85,y,-.01),(.193,.072,.011),BLACK,.034,.002,(90,0,90))
    dial = group((.12,.25,1.99),(88,0,12))
    chrome = (BONE,.83,.26)
    for r,d,z,col,edge in [(1.59,.71,0,MINT,.14),(1.485,.1,.344,chrome,.042),
                         (1.432,.068,.391,RUBBER,.023),(1.389,.047,.412,INK,.02)]:
        disc(dial,(0,0,z),r,d,col,edge)
    disc(dial,(0,1.62,0),.176,.087,RUBBER,.012,FRONT)
    disc(dial,(0,1.705,0),.31,.12,ORANGE,.027,FRONT)
    for i in range(60):
        arm = group(rot=(0,0,-i*6),parent=dial)
        long = i%5==0
        roundbox(arm,(0,1.246 if long else 1.304,.448),(.038 if long else .012,.164 if long else .058,.013),WHITE,0,.002)
        if long:
            a = radians(i*6)
            ink(dial,(sin(a)*1.02,cos(a)*1.02,.443),str(i//5 or 12),None)
    badge(dial,(-.437,.21,.447),'puff',.4)
    ink(dial,(.42,-.43,.45),'dusk cloud',.56)
    for ang,length,w,z,c in [(210,.735,.105,.482,WHITE),(0,.88,.071,.522,WHITE),(76,1.31,.022,.574,ORANGE)]:
        pivot = group(rot=(0,0,-ang),parent=dial)
        roundbox(pivot,(0,length/2-.15,z),(w,length+.29,.027),c,.08,.006)
    disc(dial,(0,0,.56),.112,.14,chrome,.01)
    disc(dial,(0,0,.648),.078,.043,ORANGE,.01)
    return INK, [(52,52,164,'laptop asleep.'),(1540,1839,106,'routines run on dusk cloud.')]


def computer():
    studio(28,17,5.45,(0,0,.12),5)
    case = group()
    roundbox(case,(0,.22,0),(3.06,3.6,1.93),CREAM,.3,.13,FRONT)
    roundbox(case,(0,-.75,0),(3,3.48,.065),RUBBER,.25,.019,FRONT)
    panel = group((0,-1.05,0),FRONT)
    roundbox(panel,ZERO,(3.08,3.65,.57),CREAM,.27,.125)
    roundbox(panel,(0,.25,.27),(2.7,2.46,.126),RUBBER,.32,.05)
    roundbox(panel,(0,.25,.301),(2.56,2.32,.177),(BLACK,.2,.27),.305,.08)
    badge(panel,(0,.69,.396),'hop',.54)
    ink(panel,(0,-.028,.396),'a desktop',1.88)
    ink(panel,(0,-.477,.396),'of its own.',1.97)
    ink(panel,(-.777,-1.326,.288),'dusk bot',.87,INK)
    for x,col in [(.2,MINT),(.43,RUBBER)]:
        disc(panel,(x,-1.317,.289),.068,.022,BLACK)
        disc(panel,(x,-1.317,.304),.049,.021,col)
    disc(panel,(.956,-1.329,.286),.314,.042,RUBBER)
    disc(panel,(.956,-1.329,.37),.281,.18,ORANGE,.035)
    roundbox(panel,(.996,-1.197,.461),(.023,.176,.008),CREAM,.008,.002,(0,0,-18))
    vent = group((1.529,0,.468),(90,0,90))
    for i in range(13):
        roundbox(vent,(-.43+i*.11,0,0),(.057,.94,.012),RUBBER,.024,.004)
    roundbox(case,(0,-.05,-1.82),(2.58,1.99,.26),RUBBER,.28,.072)
    desk = group((0,-2.13,-1.855),(9,0,0))
    roundbox(desk,ZERO,(2.9,1.01,.183),CREAM,.125,.046)
    roundbox(desk,(0,0,.078),(2.78,.882,.062),RUBBER,.08,.022)
    for i in range(4):
        for j in range(14):
            if not i and 3<j<10:
                if j==4:
                    roundbox(desk,(0,-.301,.162),(1.13,.183,.117),BLUE,.034,.021,taper=.91)
                continue
            roundbox(desk,((j-6.5)*.193,(i-1.5)*.2,.162),(.18,.183,.117),BONE if i<3 else SILVER,.034,.025,taper=.81)
    return BLUE, []


def text():
    studio(-17,53,5.5,(.443,-.27,.24),-2)
    board = group()
    roundbox(board,(0,0,-.8),(9.4,5.87,1.34),RUBBER,.36,.16)
    roundbox(board,(0,0,-.12),(8.95,5.52,.092),BLACK,.24,.027)
    def cap(x,y,w,col):
        key = group((x,y,0))
        roundbox(key,(0,0,.203),(w,1.19,.502),col,.178,.084,taper=.91 if w>2 else .826)
        return key
    rows = [['egg','boo','puff','sprout','loaf','ribbit','kit'],
            ['hoot','cheep','pip','hop','starry','goo','kit'],
            ['loaf','hop','mochi','pip','loaf','boo','starry']]
    for i,row in enumerate(rows):
        for j,bot in enumerate(row):
            key = cap((j-3)*1.275+(.558 if i==1 else 0),(1.5-i)*1.283,1.186,CREAM)
            badge(key,(0,0,.458),bot,.57)
    for x in (-3.16,3.16):
        cap(x,-1.924,1.186,BONE)
    key = cap(0,-1.924,4.924,INK)
    ink(key,(0,0,.458),'text your bots.',3.31)
    face = group((1.044,-2.939,-.55),FRONT)
    ink(face,ZERO,'dusk bot',1.016,WHITE)
    return WHITE, []


def plan():
    studio(12,41,6.3,(0,0,.63),-12)
    dock = group((0,-.1,-.11))
    roundbox(dock,(0,-.43,0),(4.37,2.12,1.34),BONE,.32,.155)
    roundbox(dock,(0,-.43,.648),(4.11,1.83,.086),RUBBER,.291,.04)
    models = [('Claude',ORANGE,.85,1.12), ('ChatGPT',MINT,1.24,1.41),
              ('Gemini',BLUE,.68,1.135), ('Grok',INK,1.06,.843)]
    for i,(name,col,h,width) in enumerate(models):
        x = (i-1.5)*1.005
        roundbox(dock,(x,-.43,.699),(.913,1.64,.049),BLACK,.135,.022)
        cart = group((x,-.43,.76+h),(90,0,0))
        roundbox(cart,ZERO,(.882,1.792,1.546),col,.121,.09)
        ink(cart,(0,0,.779),name,width,WHITE,90)
        for j in range(8):
            roundbox(cart,((j-3.5)*.088,.9,.022),(.036,1.15,.026),RUBBER,.017,.008,(90,0,0))
    front = group((0,-1.495,0),FRONT,dock)
    ink(front,ZERO,'keep your AI plan.',3.8,INK)
    return WHITE, []


def grok():
    studio(-13,48,6.51,(0,.1,.53),-4)
    folder = group((0,-.24,0))
    outline = [(-2,-1.35),(2,-1.35),(2,1.35),(-.3,1.35),(-.67,1.69),(-2,1.69)]
    prism(outline,.16,ORANGE,folder,(0,.13,-.81),.063)
    for i,(label,col,ang) in enumerate([('skills',INK,-3),('memory',CORAL,2),('routines',CREAM,6)]):
        card = group((.03,.17-i*.162,1.351-i*.769),(0,0,ang),folder)
        roundbox(card,ZERO,(3.68,2.36,.186),col,.145,.042)
        edge = INK if col==CREAM else WHITE
        ink(card,(-.89,-.841,.097),label,.999,edge)
        for j in range(9):
            roundbox(card,(-1.411+.142*j,.7,.096),(.074,.32,.005),edge,.037,.002)
        if i==0:
            badge(card,(.942,.075,.099),'loaf',.921)
    flap = group((.0,-.62,-.63),(13,0,0),folder)
    roundbox(flap,ZERO,(4.02,1.96,.132),ORANGE,.12,.055)
    ink(flap,(.981,-.683,.071),'dusk bot',1.215)
    return INK, [(55,48,168,'bring your Grok Bot.')]


def wire(points, color, gauge):
    data = bpy.data.curves.new('Cord','CURVE')
    data.dimensions = '3D'
    data.bevel_depth = gauge
    data.bevel_resolution = 13
    data.resolution_u = 48
    spline = data.splines.new('BEZIER')
    spline.resolution_u = 48
    spline.bezier_points.add(len(points)-1)
    for p,(co,a,b) in zip(spline.bezier_points,points):
        p.co = co
        p.handle_left = a
        p.handle_right = b
    return place(bpy.data.objects.new('Cord',data),ZERO,color=color)


def claw():
    studio(0,68,6.54,ZERO,-12)
    for i,(name,col) in enumerate([('OpenClaw',CORAL),('dusk bot',MINT)]):
        f = 1 if i==0 else -1
        wire([((-f*4.7,f*.34,0),(-f*6,f*(-.3),0),(-f*3.1,f*.83,0)),
              ((-f*2,f*2,0),(-f*2,f*1.4,0),(-f*2,f*2.89,0)),
              ((-f*.39,f*3.12,0),(-f*1.57,f*3.12,0),(f*.801,f*3.12,0)),
              ((f*1.36,f*2.32,0),(f*1.36,f*2.909,0),(f*1.36,f*1.745,0))],(col,0,.52),.152)
        plug = group((f*1.36,f*1.408,0),(0,0,0 if i==0 else 180))
        for j in range(6):
            disc(plug,(0,.596+.069*j,0),.225-.008*j,.066,col,.009,FRONT)
        roundbox(plug,(0,-.056,0),(.963,1.392,.65),col,.156,.11)
        ink(plug,(0,-.052,.331),name,.98,WHITE,90 if i==0 else -90)
        roundbox(plug,(0,-1.028,0),(.771,.66,.368),(SILVER,.93,.25),.074,.035)
        roundbox(plug,(0,-1.153,.181),(.664,.346,.026),BLACK,.042,.011)
        for j in range(9):
            roundbox(plug,((j-4)*.067,-1.15,.201),(.04,.299,.018),(LEMON,.63,.3),.012,.005)
    return INK, [(56,809,162,'keep your'),(1539,1015,159,'Discord bot.')]


def layout(page, slug, bg, lines, image):
    def uri(path,kind):
        return 'data:'+kind+';base64,'+base64.b64encode(path.read_bytes()).decode()
    f = uri(LANDING / 'fonts/general-sans.woff2','font/woff2')
    mark = uri(LANDING / 'art/logo-96.webp','image/webp')
    pic = uri(image,'image/png')
    labels = ''
    for x,y,sz,s in lines:
        align = 'right' if x>800 else 'left'
        labels += f'<div style="{align}:{min(x,1600-x)}px;top:{y}px;font-size:{sz}px">{s}</div>'
    color = INK if bg==WHITE else WHITE
    show_mark = "none" if slug in ("computer","text","claw","grok") else "flex"
    html = f"""<style>
    @font-face {{font-family:g;src:url({f});font-weight:200 700}}
    body {{margin:0;background:#{bg};color:#{color};font:450 48px/.94 g;letter-spacing:-.054em;}}
    div,aside {{position:absolute;white-space:nowrap;letter-spacing:-.054em;}}
    aside {{display:{show_mark};gap:12px;align-items:center;letter-spacing:-.02em;font-weight:550;}}
    </style>{labels}<img src="{pic}" width="1600" height="2000">
    <aside style="left:52px;bottom:53px"><img src="{mark}" width="66">dusk bot</aside>"""
    (Path(tmp)/f'{slug}.html').write_text(html)
    page.set_content(html)
    page.evaluate('document.fonts.ready')
    png = page.screenshot()
    name = f'{slug}.draft.webp' if DRAFT else f'{slug}.webp'
    Image.open(io.BytesIO(png)).convert('RGB').save(OUT/name, quality=94, method=6)


POSTERS = {scene.__name__: scene for scene in (laptop, plan, computer, text, grok, claw)}


def make(slugs):
    with sync_playwright() as pw:
        cache = Path.home() / 'Library/Caches/ms-playwright'
        local = sorted(cache.glob('chromium_headless_shell-*/*/chrome-headless-shell'))
        browser = pw.chromium.launch(headless=True, executable_path=local[-1] if local else None)
        page = browser.new_page(viewport={'width':1600,'height':2000},device_scale_factor=.35 if DRAFT else 1)
        for slug in slugs:
            bg, lines = POSTERS[slug]()
            path = Path(tmp)/f'{slug}.png'
            bpy.context.scene.render.filepath = str(path)
            bpy.ops.render.render(write_still=True)
            layout(page,slug,bg,lines,path)
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--draft', action='store_true')
    parser.add_argument('posters', nargs='*', metavar='poster')
    args = parser.parse_args()
    if set(args.posters).difference(POSTERS):
        parser.error('choose from ' + ', '.join(POSTERS))
    DRAFT = args.draft
    with tempfile.TemporaryDirectory(dir=OUT) as tmp:
        make(args.posters or POSTERS)
