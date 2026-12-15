# Holiday Heist country videos (Build Queue 917, her words: "use visuals, videos, images"). Makes one short silent
# clip per quest country from the quest's own pixel art: the sleigh flies over the world map, the flag waves, then
# Yoga and Azalea say hello next to a landmark with one real Christmas fact. Run from the repo root:
#   python3 scripts/heist-videos.py        (needs Pillow, numpy and ffmpeg; writes public/heist/video/<code>.mp4 and .jpg)
import json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 854, 480, 24
ROOT = os.getcwd()
P = lambda *a: os.path.join(ROOT, 'public', 'heist', *a)
OUT = P('video'); os.makedirs(OUT, exist_ok=True)
FONT = P('fonts', 'Fredoka-600.ttf')
f = lambda n: ImageFont.truetype(FONT, n)

V = {  # code: name, capital, hello, landmark sprite, fact, sky top, sky bottom, ground, snow
  'ca': ('Canada', 'Ottawa', 'Hello! Bonjour!', 'lm_maple', "Santa's postal code in Canada is H0H 0H0.", (20, 40, 90), (90, 140, 200), (240, 246, 255), True),
  'mx': ('Mexico', 'Mexico City', '¡Hola!', 'lm_taco', 'Las Posadas ends with a piñata party.', (40, 30, 90), (240, 150, 90), (214, 170, 110), False),
  'fr': ('France', 'Paris', 'Bonjour!', 'lm_eiffel', 'Children leave their shoes by the fireplace for Père Noël.', (25, 30, 80), (110, 120, 190), (230, 236, 250), True),
  'de': ('Germany', 'Berlin', 'Hallo!', 'lm_shop', 'Christmas markets fill the towns with lights and gingerbread.', (20, 25, 60), (80, 90, 150), (236, 240, 252), True),
  'is': ('Iceland', 'Reykjavík', 'Halló!', 'lm_iceberg', 'On Christmas Eve, everyone gets a book and reads all night.', (8, 14, 40), (30, 60, 110), (236, 244, 255), True),
  'it': ('Italy', 'Rome', 'Ciao!', 'lm_pizza', 'La Befana fills stockings with candy on January 6.', (40, 40, 100), (240, 180, 130), (222, 200, 160), False),
  'et': ('Ethiopia', 'Addis Ababa', 'Selam!', 'lm_acacia', 'Christmas, called Genna, is on January 7.', (60, 120, 200), (250, 210, 140), (200, 150, 90), False),
  'ph': ('The Philippines', 'Manila', 'Kumusta!', 'lm_lantern', 'Giant star lanterns called parols glow everywhere.', (20, 20, 70), (120, 70, 140), (90, 160, 110), False),
  'jp': ('Japan', 'Tokyo', 'Konnichiwa!', 'lm_torii', 'Many families eat strawberry shortcake at Christmas.', (30, 30, 80), (150, 120, 190), (236, 240, 252), True),
  'au': ('Australia', 'Canberra', "G'day!", 'lm_beachumbrella', 'Christmas is in summer, so families go to the beach!', (60, 150, 230), (170, 220, 250), (240, 214, 150), False),
}
INK = (42, 15, 15)

def spr(name, scale):
    im = Image.open(P('chars', name + '.png')).convert('RGBA')
    return im.resize((im.width * scale, im.height * scale), Image.NEAREST)

mask = json.load(open(P('map', 'mask.json')))
EXTRA = {'de': (426, 212), 'is': (362, 168), 'et': (502, 315), 'ph': (712, 295)}
def dot(c):
    if c in mask['dots']: x, y = mask['dots'][c]; return x / 2, y / 2
    return EXTRA[c]
WORLD = Image.open(P('map', 'world.png')).convert('RGB')
NP = (300, 14)
rng = np.random.default_rng(7)
FLAKES = rng.random((70, 3))

def snow(d, t, color=(255, 255, 255)):
    for fx, fy, fs in FLAKES:
        x = (fx * W + math.sin(t * 1.5 + fy * 9) * 14) % W
        y = (fy * H + t * (30 + fs * 50)) % H
        r = 1.5 + fs * 2.5
        d.ellipse((x - r, y - r, x + r, y + r), fill=color)

def caption(im, text, size=34, y=None, box=True):
    d = ImageDraw.Draw(im)
    font = f(size)
    words, lines, cur = text.split(), [], ''
    for w in words:
        test = (cur + ' ' + w).strip()
        if d.textlength(test, font=font) > W - 120: lines.append(cur); cur = w
        else: cur = test
    lines.append(cur)
    lh = size + 8
    top = (H - 24 - lh * len(lines) - 16) if y is None else y
    if box:
        wmax = max(d.textlength(l, font=font) for l in lines)
        d.rounded_rectangle(((W - wmax) / 2 - 20, top - 10, (W + wmax) / 2 + 20, top + lh * len(lines) + 6), 18, fill=(247, 234, 208), outline=INK, width=4)
    for i, l in enumerate(lines):
        d.text((W / 2, top + i * lh + lh / 2), l, font=font, fill=INK, anchor='mm')

def ease(x): x = max(0.0, min(1.0, x)); return x * x * (3 - 2 * x)

def grad(top, bot):
    a = np.linspace(0, 1, H)[:, None, None]
    g = (np.array(top)[None, None, :] * (1 - a) + np.array(bot)[None, None, :] * a)
    return np.repeat(g, W, axis=1).astype(np.uint8)

def make(code):
    name, cap, hello, lm, fact, top, bot, ground, snowy = V[code]
    sky = Image.fromarray(grad(top, bot))
    flag = Image.open(P('flags', code + '.png')).convert('RGB')
    fw = 390; fl = np.array(flag.resize((fw, int(fw * flag.height / flag.width)), Image.NEAREST))
    dx, dy = dot(code)
    # map view: scale the map so the whole flight fits, centered on the path
    ys = min(NP[1], dy) - 40; ye = max(NP[1], dy) + 60
    sc = max(W / WORLD.width, H / max(ye - ys, 1) if ye - ys > H else 1.0)
    sc = max(W / WORLD.width, min(1.6, H / (ye - ys)))
    big = WORLD.resize((int(WORLD.width * sc), int(WORLD.height * sc)), Image.NEAREST)
    cx = (NP[0] + dx) / 2 * sc; cy = (NP[1] + dy) / 2 * sc
    ox = int(min(max(cx - W / 2, 0), big.width - W)); oy = int(min(max(cy - H / 2, 0), max(big.height - H, 0)))
    yoga, az, deer, land = spr('yoga', 5), spr('azalea', 5), spr('reindeer', 3), spr(lm, 9)
    yoga_s, star = spr('yoga', 2), Image.open(P('deco', 'decor_11_star.png')).convert('RGBA').resize((40, 40), Image.NEAREST)
    extra = spr('kangaroo', 5) if code == 'au' else None
    frames, T = [], 11.0
    n = int(T * FPS)
    proc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                             '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'medium', '-movflags', '+faststart', os.path.join(OUT, code + '.mp4')], stdin=subprocess.PIPE)
    poster = None
    for i in range(n):
        t = i / FPS
        if t < 4.0:  # the flight
            im = big.crop((ox, oy, ox + W, oy + H)).copy()
            d = ImageDraw.Draw(im)
            ax, ay = NP[0] * sc - ox, NP[1] * sc - oy; bx, by = dx * sc - ox, dy * sc - oy
            mx, my = (ax + bx) / 2, min(ay, by) - 80
            k = ease((t - 0.4) / 3.0)
            pt = lambda u: ((1 - u) ** 2 * ax + 2 * (1 - u) * u * mx + u * u * bx, (1 - u) ** 2 * ay + 2 * (1 - u) * u * my + u * u * by)
            for j in range(0, int(k * 40)):
                px, py = pt(j / 40); d.ellipse((px - 3, py - 3, px + 3, py + 3), fill=(232, 176, 74))
            im.paste(star, (int(ax - 20), int(ay - 20)), star)
            pulse = 10 + 4 * math.sin(t * 6)
            d.ellipse((bx - pulse, by - pulse, bx + pulse, by + pulse), outline=(200, 16, 46), width=4)
            px, py = pt(k)
            im.paste(deer, (int(px - deer.width - 6), int(py - deer.height / 2)), deer)
            im.paste(yoga_s, (int(px - 2), int(py - yoga_s.height / 2)), yoga_s)
            caption(im, f'Next stop: {name}!', 40)
        elif t < 7.0:  # the flag
            u = t - 4.0
            arr = np.array(sky).copy()
            fh = fl.shape[0]; x0 = (W - fw) // 2; y0 = 90
            for c in range(fw):
                off = int(math.sin(c / 38 - u * 5) * 10 * (c / fw))
                arr[y0 + off:y0 + off + fh, x0 + c] = fl[:, c]
            im = Image.fromarray(arr); d = ImageDraw.Draw(im)
            d.rectangle((x0 - 14, y0 - 10, x0 - 4, H - 40), fill=(120, 90, 60), outline=INK)
            s = ease(u / 0.6)
            d.text((W / 2, 50), name, font=f(int(30 + 22 * s)), fill=(255, 255, 255), anchor='mm', stroke_width=4, stroke_fill=INK)
            caption(im, f'Capital city: {cap}', 36)
            if poster is None and u > 1.0: poster = im.copy()
        else:  # hello and a fact
            u = t - 7.0
            im = sky.copy(); d = ImageDraw.Draw(im)
            if code == 'is':
                for b in range(3):
                    pts = [(x, 80 + b * 26 + math.sin(x / 70 + u * 2 + b) * 22) for x in range(0, W + 20, 20)]
                    d.line(pts, fill=(90, 230, 150) if b != 1 else (120, 200, 230), width=10)
            if code in ('au', 'et'):
                d.ellipse((W - 150, 30, W - 70, 110), fill=(255, 214, 90))
            d.rectangle((0, H - 130, W, H), fill=ground)
            rise = ease(u / 0.7)
            lx = W - 140 - land.width; ly = int(H - 120 - land.height + (1 - rise) * 200)
            im.paste(land, (lx, ly), land)
            hop = lambda ph: int(abs(math.sin(u * 5 + ph)) * 18)
            im.paste(yoga, (120, H - 120 - yoga.height - hop(0)), yoga)
            im.paste(az, (130 + yoga.width, H - 120 - az.height - hop(1.4)), az)
            if extra is not None: im.paste(extra, (lx - extra.width - 20, H - 120 - extra.height - hop(2.2)), extra)
            if snowy: snow(d, u)
            hs = ease((u - 0.3) / 0.5)
            if hs > 0:
                font = f(int(20 + 38 * hs))
                tw = d.textlength(hello, font=font)
                d.rounded_rectangle((120, 40, 140 + tw + 20, 40 + 70), 20, fill=(255, 255, 255), outline=INK, width=4)
                d.polygon([(170, 108), (200, 108), (165, 140)], fill=(255, 255, 255), outline=INK)
                d.text((140 + 10, 75), hello, font=font, fill=INK, anchor='lm')
            if u > 1.0: caption(im, fact, 30)
        if t < 4.0 and snowy and code != 'au': pass
        fade = min(1.0, min(abs(t - 4.0), abs(t - 7.0)) / 0.25) if 3.75 < t < 7.25 and (abs(t - 4.0) < 0.25 or abs(t - 7.0) < 0.25) else 1.0
        fade = min(fade, ease(t / 0.4), ease((T - t) / 0.4))
        a = np.array(im.convert('RGB'), dtype=np.uint8)
        if fade < 1.0: a = (a.astype(np.uint16) * int(fade * 255) // 255).astype(np.uint8)
        proc.stdin.write(a.tobytes())
    proc.stdin.close(); proc.wait()
    (poster or im).convert('RGB').save(os.path.join(OUT, code + '.jpg'), quality=80)

codes = sys.argv[1:] or list(V)
for c in codes:
    make(c); print(c, os.path.getsize(os.path.join(OUT, c + '.mp4')) // 1024, 'KB')
