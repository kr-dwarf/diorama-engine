# Draws the desktop app's icon (0.95): a small square of ground with a house and two trees, seen from above at an angle.
# Writes desktop/build/icon.png (1024 x 1024) and desktop/build/icon.ico (16 to 256 px). Needs Pillow:
#   python3 tools/make-icon.py
from pathlib import Path
from PIL import Image, ImageDraw

S = 1024  # drawn at 4x and made smaller, for smooth edges
K = 4
OUT = Path(__file__).resolve().parent.parent / 'desktop' / 'build'
LINE = (29, 32, 38, 255)


def P(u, v, h=0.0):
    """A point on the ground square (u, v from 0 to 1) at height h, in drawing pixels."""
    x = 512 + 440 * u - 440 * v
    y = 300 + 220 * u + 220 * v - h
    return (x * K, y * K)


def poly(d, pts, fill, w=9):
    d.polygon(pts, fill=fill, outline=LINE, width=w * K)


def tree(d, u, v, r, h):
    bx, by = P(u, v)
    tw = 22 * K
    d.rectangle([bx - tw / 2, by - (h + 10) * K, bx + tw / 2, by], fill=(107, 74, 47, 255), outline=LINE, width=8 * K)
    cx, cy = bx, by - h * K
    R = r * K
    d.ellipse([cx - R, cy - R * 1.15, cx + R, cy + R * 0.85], fill=(63, 143, 74, 255), outline=LINE, width=9 * K)
    rr = R * 0.55
    d.ellipse([cx - R * 0.55 - rr * 0.6, cy - R * 0.75 - rr * 0.6, cx - R * 0.55 + rr * 0.6, cy - R * 0.75 + rr * 0.6], fill=(102, 180, 98, 255))


def draw():
    img = Image.new('RGBA', (S * K, S * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    T = 120
    # the ground: soil on two sides, grass on top
    poly(d, [P(0, 1), P(1, 1), P(1, 1, -T), P(0, 1, -T)], (138, 90, 59, 255))
    poly(d, [P(1, 0), P(1, 1), P(1, 1, -T), P(1, 0, -T)], (110, 69, 44, 255))
    poly(d, [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], (124, 191, 90, 255))
    # a road along one edge of the top
    poly(d, [P(0.0, 0.84), P(1.0, 0.84), P(1.0, 0.96), P(0.0, 0.96)], (88, 92, 100, 255), 6)
    # a tree at the back
    tree(d, 0.74, 0.12, 95, 150)
    # the house: walls 130 high, a gable roof whose ridge runs along v
    u0, u1, v0, v1, wall, ridge = 0.16, 0.52, 0.30, 0.66, 150, 260
    um = (u0 + u1) / 2
    poly(d, [P(u0, v0, wall), P(um, v0, ridge), P(um, v1, ridge), P(u0, v1, wall)], (176, 63, 45, 255))
    poly(d, [P(u1, v0), P(u1, v1), P(u1, v1, wall), P(u1, v0, wall)], (217, 205, 182, 255))
    poly(d, [P(u0, v1), P(u1, v1), P(u1, v1, wall), P(um, v1, ridge), P(u0, v1, wall)], (244, 236, 220, 255))
    poly(d, [P(u1, v0, wall), P(um, v0, ridge), P(um, v1, ridge), P(u1, v1, wall)], (214, 86, 64, 255))
    # a door and a window
    poly(d, [P(0.30, v1), P(0.40, v1), P(0.40, v1, 85), P(0.30, v1, 85)], (120, 82, 52, 255), 6)
    poly(d, [P(u1, 0.40, 60), P(u1, 0.54, 60), P(u1, 0.54, 115), P(u1, 0.40, 115)], (143, 196, 222, 255), 6)
    # a tree at the front
    tree(d, 0.9, 0.5, 80, 125)
    return img.resize((S, S), Image.LANCZOS)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    big = draw()
    big.save(OUT / 'icon.png')
    big.save(OUT / 'icon.ico', sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print('ok', OUT / 'icon.png', OUT / 'icon.ico')
