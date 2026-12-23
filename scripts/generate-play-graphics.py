"""Generate Farmer + Shop Play Store graphics from existing brand assets.

Outputs (docs/play-store/assets/):
  farmer-icon-512.png / shop-icon-512.png            512x512 store icons
  farmer-feature-graphic-1024x500.png                1024x500 feature graphic
  shop-feature-graphic-1024x500.png                  1024x500 feature graphic

Source marks are the shipped app icons (apps/<app>/assets/icon.png, generated
by scripts/generate-icons.py); colours match each app's splash/adaptive-icon
background in app.json. Text is English only (Telugu listing copy still needs
native review, issue #23) and makes no price/rating/sales claims.

Run from repo root: python3 scripts/generate-play-graphics.py
Requires Pillow and a bold sans font (Noto Sans / DejaVu Sans).
"""
import os

from PIL import Image, ImageDraw, ImageFont

APPS = {
    "farmer": {
        "top": (11, 93, 46),       # #0B5D2E
        "bottom": (23, 163, 74),
        "title": "RythuLink Farmer",
        "lines": ["Order fertiliser from", "local licensed shops"],
        "sub": "Suryapet · English / Telugu",
    },
    "shop": {
        "top": (6, 95, 86),        # #065F56
        "bottom": (10, 155, 132),
        "title": "RythuLink Shop",
        "lines": ["Claim your shop.", "Receive farmer orders."],
        "sub": "Suryapet · English / Telugu",
    },
}
AMBER = (255, 176, 32)
CREAM = (255, 251, 243)
FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
FONT_REGULAR_CANDIDATES = [
    "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]


def font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def gradient(width, height, top, bottom):
    img = Image.new("RGB", (width, height))
    d = ImageDraw.Draw(img)
    for y in range(height):
        t = y / max(height - 1, 1)
        d.line([(0, y), (width, y)],
               fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return img


def feature_graphic(app, cfg):
    """1024x500: brand gradient, app icon right, title + two lines + sub left."""
    W, H, SS = 1024, 500, 2
    img = gradient(W * SS, H * SS, cfg["top"], cfg["bottom"])
    d = ImageDraw.Draw(img, "RGBA")

    # Field-rows motif along the bottom, matching the app icons.
    import math
    for i in range(3):
        y = H * SS * (0.88 + i * 0.045)
        pts = [(x, y + math.sin(x / (W * SS) * math.pi * 2) * 8 * SS)
               for x in range(-20, W * SS + 20, 24)]
        d.line(pts, fill=(255, 255, 255, 60), width=5 * SS)

    # Existing app icon, rounded, on the right.
    icon = Image.open(os.path.join("apps", app, "assets", "icon.png")).convert("RGB")
    side = 360 * SS
    icon = icon.resize((side, side), Image.LANCZOS)
    mask = Image.new("L", (side, side), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, side, side], radius=64 * SS, fill=255)
    img.paste(icon, (W * SS - side - 64 * SS, (H * SS - side) // 2), mask)

    x = 64 * SS
    title_f = font(FONT_CANDIDATES, 62 * SS)
    line_f = font(FONT_CANDIDATES, 46 * SS)
    sub_f = font(FONT_REGULAR_CANDIDATES, 32 * SS)
    d.text((x, 78 * SS), cfg["title"], font=title_f, fill=CREAM)
    d.rectangle([x + 2 * SS, 162 * SS, x + 120 * SS, 172 * SS], fill=AMBER)
    y = 196 * SS
    for line in cfg["lines"]:
        d.text((x, y), line, font=line_f, fill=(255, 255, 255))
        y += 62 * SS
    d.text((x, y + 14 * SS), cfg["sub"], font=sub_f, fill=(255, 240, 214))

    return img.resize((W, H), Image.LANCZOS)


def main():
    out_dir = os.path.join("docs", "play-store", "assets")
    os.makedirs(out_dir, exist_ok=True)
    for app, cfg in APPS.items():
        icon = Image.open(os.path.join("apps", app, "assets", "icon.png")).convert("RGB")
        icon.resize((512, 512), Image.LANCZOS).save(
            os.path.join(out_dir, f"{app}-icon-512.png"))
        feature_graphic(app, cfg).save(
            os.path.join(out_dir, f"{app}-feature-graphic-1024x500.png"))
        print(app, "icon 512x512 + feature graphic 1024x500 written")


if __name__ == "__main__":
    main()
