#!/usr/bin/env python3
"""Generate PNG icons for PWA manifest, Apple touch icon, Play Store and Android mipmaps.

Pure Python stdlib (zlib + struct + math) - works without Pillow or Node.js.
Design matches assets/icon.svg: green felt, gold ring, two tilted cards with cream faces,
black spade and red heart pips, and a gold crown accent on top.
"""
import math
import os
import struct
import zlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

BG_TOP = (42, 138, 74)       # #2a8a4a
BG_BOT = (15, 63, 31)        # #0f3f1f
GOLD = (242, 193, 78)        # #f2c14e
GOLD_LIGHT = (255, 224, 138)
GOLD_DARK = (212, 154, 24)
CREAM = (246, 240, 224)      # #f6f0e0
CREAM_BORDER = (216, 204, 176)
SHADOW = (8, 38, 20)
RED = (216, 56, 42)          # #d8382a
BLACK = (26, 26, 26)


def write_png(path, width, height, pixels, channels=3):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    color_type = 2 if channels == 3 else 6
    stride = width * channels
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        raw.extend(pixels[y * stride:(y + 1) * stride])

    def chunk(tag, data):
        return (
            struct.pack('>I', len(data))
            + tag
            + data
            + struct.pack('>I', zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack('>IIBBBBB', width, height, 8, color_type, 0, 0, 0)
    png = (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', ihdr)
        + chunk(b'IDAT', zlib.compress(bytes(raw), 6))
        + chunk(b'IEND', b'')
    )
    with open(path, 'wb') as f:
        f.write(png)


def make_buf(size, transparent=False):
    if transparent:
        return bytearray(size * size * 4), 4
    buf = bytearray(size * size * 3)
    for y in range(size):
        row_off = y * size * 3
        for x in range(size):
            k = (x * 0.4 + y * 0.6) / size
            i = row_off + x * 3
            buf[i] = int(BG_TOP[0] + (BG_BOT[0] - BG_TOP[0]) * k)
            buf[i + 1] = int(BG_TOP[1] + (BG_BOT[1] - BG_TOP[1]) * k)
            buf[i + 2] = int(BG_TOP[2] + (BG_BOT[2] - BG_TOP[2]) * k)
    return buf, 3


def round_rect_pts(x, y, w, h, r, seg=10):
    pts = []
    corners = [
        (x + w - r, y + r, -90, 0),
        (x + w - r, y + h - r, 0, 90),
        (x + r, y + h - r, 90, 180),
        (x + r, y + r, 180, 270),
    ]
    for ccx, ccy, a0, a1 in corners:
        for i in range(seg + 1):
            a = math.radians(a0 + (a1 - a0) * i / seg)
            pts.append((ccx + r * math.cos(a), ccy + r * math.sin(a)))
    return pts


def circle_pts(cx, cy, r, n=96):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def heart_pts(cx, cy, size, n=72):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        x = 16 * (math.sin(t) ** 3)
        y = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
        pts.append((cx + x * size / 32.0, cy + y * size / 32.0))
    return pts


def spade_pts(cx, cy, size):
    h = heart_pts(cx, cy - size * 0.04, size * 0.92)
    # invert heart vertically to make spade top lobe
    h = [(px, cy - size * 0.04 - (py - (cy - size * 0.04))) for (px, py) in h]
    stem = [
        (cx - size * 0.07, cy + size * 0.10),
        (cx + size * 0.07, cy + size * 0.10),
        (cx + size * 0.24, cy + size * 0.48),
        (cx - size * 0.24, cy + size * 0.48),
    ]
    return [h, stem]


def crown_pts(cx, cy, w, h):
    return [[
        (cx - w * 0.5, cy + h * 0.5),
        (cx - w * 0.56, cy - h * 0.35),
        (cx - w * 0.24, cy + h * 0.02),
        (cx, cy - h * 0.5),
        (cx + w * 0.24, cy + h * 0.02),
        (cx + w * 0.56, cy - h * 0.35),
        (cx + w * 0.5, cy + h * 0.5),
    ]]


def rotate_pts(pts, cx, cy, deg):
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    out = []
    for px, py in pts:
        dx, dy = px - cx, py - cy
        out.append((cx + dx * ca - dy * sa, cy + dx * sa + dy * ca))
    return out


def draw_poly(buf, ch, size, rings_512, scale, color, alpha=1.0):
    rings = [[((x - 256) * scale + 256, (y - 256) * scale + 256) for (x, y) in ring] for ring in rings_512]
    k = size / 512.0
    min_x = max(0, int(math.floor(min(p[0] for r in rings for p in r) * k)) - 1)
    max_x = min(size - 1, int(math.ceil(max(p[0] for r in rings for p in r) * k)) + 1)
    min_y = max(0, int(math.floor(min(p[1] for r in rings for p in r) * k)) - 1)
    max_y = min(size - 1, int(math.ceil(max(p[1] for r in rings for p in r) * k)) + 1)

    cr, cg, cb = color
    for y in range(min_y, max_y + 1):
        cov = {}
        for s in range(4):
            sy = y + (s + 0.5) / 4.0
            xs = []
            for ring in rings:
                n = len(ring)
                for i in range(n):
                    x1, y1 = ring[i]
                    x2, y2 = ring[(i + 1) % n]
                    if (y1 <= sy < y2) or (y2 <= sy < y1):
                        xi = x1 + (sy - y1) * (x2 - x1) / (y2 - y1)
                        xs.append(xi * k)
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                xa, xb = max(xs[i], min_x), min(xs[i + 1], max_x + 1)
                if xb <= xa:
                    continue
                l = int(math.floor(xa))
                r = int(math.floor(xb))
                if l == r:
                    cov[l] = cov.get(l, 0.0) + (xb - xa) * 0.25
                else:
                    cov[l] = cov.get(l, 0.0) + (l + 1 - xa) * 0.25
                    for xi in range(l + 1, r):
                        cov[xi] = cov.get(xi, 0.0) + 0.25
                    if r <= max_x:
                        cov[r] = cov.get(r, 0.0) + (xb - r) * 0.25

        row_base = y * size * ch
        for x, c in cov.items():
            a = min(1.0, c) * alpha
            if a <= 0:
                continue
            i = row_base + x * ch
            if ch == 3:
                buf[i] = int(buf[i] * (1 - a) + cr * a)
                buf[i + 1] = int(buf[i + 1] * (1 - a) + cg * a)
                buf[i + 2] = int(buf[i + 2] * (1 - a) + cb * a)
            else:
                da = buf[i + 3] / 255.0
                oa = a + da * (1 - a)
                if oa > 0:
                    buf[i] = int((cr * a + buf[i] * da * (1 - a)) / oa)
                    buf[i + 1] = int((cg * a + buf[i + 1] * da * (1 - a)) / oa)
                    buf[i + 2] = int((cb * a + buf[i + 2] * da * (1 - a)) / oa)
                buf[i + 3] = int(oa * 255)


def draw_card(buf, ch, size, scale, cx, cy, deg, pip_kind):
    bw, bh = 150, 210

    def tf(pts):
        return rotate_pts(pts, cx, cy, deg)

    def fill(pts, color, alpha=1.0):
        draw_poly(buf, ch, size, [tf(pts)], scale, color, alpha)

    fill(round_rect_pts(cx - bw / 2 + 5, cy - bh / 2 + 11, bw, bh, 14), SHADOW, 0.38)
    fill(round_rect_pts(cx - bw / 2, cy - bh / 2, bw, bh, 14), CREAM_BORDER)
    fill(round_rect_pts(cx - bw / 2 + 3, cy - bh / 2 + 3, bw - 6, bh - 6, 11), CREAM)

    color = RED if pip_kind == 'heart' else BLACK
    pip_sets = (
        [heart_pts(cx + 4, cy + 8, 96), heart_pts(cx - bw / 2 + 23, cy - bh / 2 + 25, 30)]
        if pip_kind == 'heart'
        else [p for p in spade_pts(cx + 6, cy + 4, 92)] + [p for p in spade_pts(cx - bw / 2 + 22, cy - bh / 2 + 24, 28)]
    )
    for p in pip_sets:
        fill(p, color)


def render(size, scale, transparent=False):
    buf, ch = make_buf(size, transparent)
    if not transparent:
        draw_poly(
            buf, ch, size,
            [circle_pts(256, 252, 196), list(reversed(circle_pts(256, 252, 188)))],
            scale, GOLD, 0.35,
        )
    draw_card(buf, ch, size, scale, 225, 225, -12, 'spade')
    draw_card(buf, ch, size, scale, 296, 276, 14, 'heart')

    # Gold crown on top
    crown = crown_pts(256, 92, 122, 66)
    draw_poly(buf, ch, size, crown, scale, GOLD_DARK)
    draw_poly(buf, ch, size, [[(x, y - 3) for (x, y) in crown[0]]], scale, GOLD_LIGHT, 0.85)
    draw_poly(buf, ch, size, [[(194, 117), (318, 117), (315, 130), (197, 130)]], scale, GOLD_DARK)
    draw_poly(buf, ch, size, [round_rect_pts(199, 119, 114, 6, 3)], scale, GOLD_LIGHT, 0.8)

    if not transparent:
        draw_poly(buf, ch, size, [round_rect_pts(156, 446, 200, 26, 13)], scale, GOLD, 0.95)
        draw_poly(buf, ch, size, [round_rect_pts(174, 453, 164, 12, 6)], scale, GOLD_LIGHT, 0.85)
    return bytes(buf), ch


def main():
    web_targets = [
        ('assets/icon-192.png', 192, 0.92, False),
        ('assets/icon-512.png', 512, 0.92, False),
        ('assets/icon-1024.png', 1024, 0.92, False),
        ('assets/icon-maskable-192.png', 192, 0.72, False),
        ('assets/icon-maskable-512.png', 512, 0.72, False),
    ]
    for rel, size, scale, trans in web_targets:
        px, ch = render(size, scale, trans)
        write_png(os.path.join(ROOT, rel), size, size, px, ch)
        print(f'Wrote {rel} ({size}x{size})')

    densities = {
        'mdpi': (48, 108),
        'hdpi': (72, 162),
        'xhdpi': (96, 216),
        'xxhdpi': (144, 324),
        'xxxhdpi': (192, 432),
    }
    for name, (launcher_sz, fg_sz) in densities.items():
        d = os.path.join(ROOT, 'scripts/android-res', f'mipmap-{name}')
        px, ch = render(launcher_sz, 0.92, False)
        write_png(os.path.join(d, 'ic_launcher.png'), launcher_sz, launcher_sz, px, ch)
        px, ch = render(launcher_sz, 0.80, False)
        write_png(os.path.join(d, 'ic_launcher_round.png'), launcher_sz, launcher_sz, px, ch)
        px, ch = render(fg_sz, 0.62, True)
        write_png(os.path.join(d, 'ic_launcher_foreground.png'), fg_sz, fg_sz, px, ch)

    bg_xml = os.path.join(ROOT, 'scripts/android-res/values/ic_launcher_background.xml')
    os.makedirs(os.path.dirname(bg_xml), exist_ok=True)
    with open(bg_xml, 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#145226</color>\n</resources>\n')
    print('Wrote Android mipmap icons and ic_launcher_background.xml')


if __name__ == '__main__':
    main()
