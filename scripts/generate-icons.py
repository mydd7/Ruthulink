"""Generate RythuLink v3 app icons + splash screens (PIL, no external assets).

Bold simple marks on each app's gradient: farmer = fertiliser bag + leaf,
shop = storefront awning, delivery = truck. Amber sun + field rows motif.
Run: python3 scripts/generate-icons.py
"""
from PIL import Image, ImageDraw
import math, os

APPS = {
    'farmer':   ((11, 93, 46), (23, 163, 74)),
    'shop':     ((6, 95, 86), (10, 155, 132)),
    'delivery': ((185, 58, 10), (240, 100, 20)),
}
AMBER = (255, 176, 32)
WHITE = (255, 255, 255)
CREAM = (255, 251, 243)
INK = (26, 46, 31)


def gradient(size, top, bottom):
    img = Image.new('RGB', (size, size))
    d = ImageDraw.Draw(img)
    for y in range(size):
        t = y / size
        # diagonal-ish blend
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (size, y)], fill=c)
    return img


def field_rows(d, size, alpha_color):
    for i in range(4):
        y = size * (0.80 + i * 0.055)
        pts = [(x, y + math.sin(x / size * math.pi * 2) * size * 0.012) for x in range(-20, size + 20, 24)]
        d.line(pts, fill=alpha_color, width=max(6, size // 90))


def leaf(d, cx, cy, s, color, base=None):
    # two curved leaves (rotated ellipses) + stem
    d.line([(cx, cy + s * 0.55), (cx, cy - s * 0.1)], fill=color, width=max(8, int(s * 0.11)))
    if base is None:
        return
    for sign, ang in ((-1, 38), (1, -38)):
        layer = Image.new('RGBA', (int(s * 2.4), int(s * 2.4)), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        w, h = s * 1.05, s * 0.52
        ld.ellipse([layer.width / 2 - w / 2, layer.height / 2 - h / 2,
                    layer.width / 2 + w / 2, layer.height / 2 + h / 2], fill=color + (255,))
        layer = layer.rotate(ang, resample=Image.BICUBIC, expand=False)
        base.paste(layer, (int(cx + sign * s * 0.42 - layer.width / 2),
                           int(cy - s * 0.42 - layer.height / 2)), layer)


def mark(d, app, size, base=None):
    c = size / 2
    # amber sun
    r = size * 0.085
    d.ellipse([size * 0.76 - r, size * 0.16 - r, size * 0.76 + r, size * 0.16 + r], fill=AMBER)
    if app == 'farmer':
        # fertiliser bag
        x0, y0, x1, y1 = c - size * 0.24, size * 0.30, c + size * 0.24, size * 0.80
        d.rounded_rectangle([x0, y0, x1, y1], radius=size * 0.06, fill=CREAM)
        d.rounded_rectangle([x0, y0, x1, y0 + size * 0.11], radius=size * 0.05, fill=AMBER)
        leaf(d, c, size * 0.60, size * 0.17, (14, 122, 56), base)
    elif app == 'shop':
        # storefront: awning + body + door
        d.polygon([(c - size * 0.30, size * 0.40), (c + size * 0.30, size * 0.40),
                   (c + size * 0.24, size * 0.26), (c - size * 0.24, size * 0.26)], fill=AMBER)
        for i in range(5):
            x = c - size * 0.30 + i * size * 0.12
            d.ellipse([x, size * 0.375, x + size * 0.12, size * 0.455], fill=AMBER)
        d.rounded_rectangle([c - size * 0.24, size * 0.44, c + size * 0.24, size * 0.80],
                            radius=size * 0.04, fill=CREAM)
        d.rounded_rectangle([c - size * 0.09, size * 0.56, c + size * 0.09, size * 0.80],
                            radius=size * 0.04, fill=(6, 95, 86))
        leaf(d, c, size * 0.36, size * 0.07, WHITE, base)
    else:
        # truck
        d.rounded_rectangle([size * 0.16, size * 0.34, size * 0.58, size * 0.68],
                            radius=size * 0.04, fill=CREAM)
        d.polygon([(size * 0.58, size * 0.44), (size * 0.74, size * 0.44),
                   (size * 0.86, size * 0.58), (size * 0.86, size * 0.68), (size * 0.58, size * 0.68)],
                  fill=(255, 229, 214))
        d.rounded_rectangle([size * 0.63, size * 0.48, size * 0.74, size * 0.57],
                            radius=size * 0.02, fill=(185, 58, 10))
        leaf(d, size * 0.37, size * 0.56, size * 0.13, (201, 79, 12), base)
        for x in (size * 0.30, size * 0.72):
            d.ellipse([x - size * 0.075, size * 0.68 - size * 0.075,
                       x + size * 0.075, size * 0.68 + size * 0.075], fill=INK)
            d.ellipse([x - size * 0.032, size * 0.68 - size * 0.032,
                       x + size * 0.032, size * 0.68 + size * 0.032], fill=WHITE)


def render(app, size, splash=False):
    top, bottom = APPS[app]
    SS = 2
    img = gradient(size * SS, top, bottom)
    d = ImageDraw.Draw(img, 'RGBA')
    field_rows(d, size * SS, (255, 255, 255, 70))
    if splash:
        # smaller centred mark on gradient (contain fit)
        sub = Image.new('RGBA', (size * SS, size * SS), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sub)
        mark(sd, app, size * SS, sub)
        sub = sub.resize((int(size * SS * 0.72), int(size * SS * 0.72)), Image.LANCZOS)
        img.paste(sub, (int(size * SS * 0.14), int(size * SS * 0.10)), sub)
    else:
        mark(d, app, size * SS, img)
    return img.resize((size, size), Image.LANCZOS)


for app in APPS:
    out = os.path.join('apps', app, 'assets')
    render(app, 1024).save(os.path.join(out, 'icon.png'))
    render(app, 1242, splash=True).save(os.path.join(out, 'splash.png'))
    print(app, 'icon+splash written')
