"""Build labelled contact sheets from screenshots/ (360px screens).
Run after scripts/screenshots.mjs:  python3 scripts/contact-sheets.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'screenshots')
OUT = os.path.join(BASE, 'contact-sheets')
os.makedirs(OUT, exist_ok=True)


def font(sz):
    for p in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']:
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


def sheet(name, title, items, cols=4):
    tw, th, lab, pad = 360, 800, 44, 16
    rows = (len(items) + cols - 1) // cols
    W = cols * (tw + pad) + pad
    H = 70 + rows * (th + lab + pad) + pad
    img = Image.new('RGB', (W, H), (255, 251, 243))
    d = ImageDraw.Draw(img)
    d.text((pad, 18), title, fill=(20, 60, 35), font=font(34))
    for i, (path, label) in enumerate(items):
        x = pad + (i % cols) * (tw + pad)
        y = 70 + (i // cols) * (th + lab + pad)
        d.text((x, y + 6), label, fill=(30, 30, 30), font=font(26))
        im = Image.open(os.path.join(BASE, path)).convert('RGB')
        if im.size != (tw, th):
            im = im.resize((tw, th))
        img.paste(im, (x, y + lab))
        d.rectangle([x, y + lab, x + tw - 1, y + lab + th - 1], outline=(210, 195, 165), width=2)
    p = os.path.join(OUT, name)
    img.save(p, optimize=True)
    print(p, img.size, os.path.getsize(p))


sheet('farmer-en.png', 'Farmer app - English (360px)', [
    ('farmer/en/index.png', '1 Language + login'), ('farmer/en/home.png', '2 Home'),
    ('farmer/en/product-p2.png', '3 Product / shops'), ('farmer/en/shop-s1.png', '4 Shop page'),
    ('farmer/en/cart.png', '5 Cart'), ('farmer/en/checkout.png', '6 Pickup / delivery'),
    ('farmer/en/order-o1.png', '7 Order tracking'), ('farmer/en/order-o2.png', '8 Order / pickup code'),
])
sheet('farmer-te.png', 'Farmer app - Telugu (360px)', [
    ('farmer/te/index.png', '1 Language + login'), ('farmer/te/home.png', '2 Home'),
    ('farmer/te/product-p1.png', '3 Urea availability'), ('farmer/te/checkout.png', '4 Checkout'),
])
sheet('shop-delivery-en.png', 'Shop + Delivery apps - English (360px)', [
    ('shop/en/home.png', 'Shop: home'), ('shop/en/stock.png', 'Shop: stock'),
    ('shop/en/orders.png', 'Shop: orders'), ('shop/en/order-o3.png', 'Shop: order detail'),
    ('delivery/en/home.png', 'Delivery: home'), ('delivery/en/trip-o1.png', 'Delivery: trip'),
    ('delivery/en/history.png', 'Delivery: earnings'), ('shop/te/stock.png', 'Shop stock: Telugu'),
])
