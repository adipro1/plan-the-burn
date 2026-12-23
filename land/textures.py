"""Makes small pictures the game draws many times: puffs of smoke, leaves, grass and noise.

python3 textures.py <out folder>
"""
import sys

sys.path[:0] = ['/tmp/film/py']
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, zoom

OUT = sys.argv[1]
rng = np.random.default_rng(4)


def noise(shape, cells, octaves=5, fade=0.55):
    out = np.zeros(shape, np.float32)
    strength = 1.0
    for _ in range(octaves):
        grid = rng.random([cells + 3] * len(shape)).astype(np.float32)
        out += strength * zoom(grid, [n / cells for n in shape], order=3)[tuple(slice(0, n) for n in shape)]
        strength *= fade
        cells *= 2
        if cells > min(shape):
            break
    return (out - out.min()) / (out.max() - out.min())


def puff(n):
    """One ball of smoke as a cloud in a box, and how it looks when light comes from six sides.

    This way the game can light it from any direction without working out the smoke itself.
    """
    c = np.linspace(-1, 1, n, dtype=np.float32)
    x, y, z = np.meshgrid(c, c, c, indexing='ij')
    body = np.full((n, n, n), -9.0, np.float32)
    # A heap of small balls: the outline of a cauliflower.
    for k in range(46):
        v = rng.normal(size=3)
        v /= np.linalg.norm(v)
        far = 0.46 * rng.random() ** 0.4
        size = rng.uniform(0.17, 0.36) * (1.1 - far)
        a = v * far
        d = 1 - np.sqrt((x - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2) / size
        body = np.maximum(body, d)
    wild = noise((n, n, n), 7, 4, 0.62)
    density = np.clip((body + (wild - 0.5) * 1.5) * 1.6, 0, 1) * np.clip((0.96 - np.sqrt(x * x + y * y + z * z)) * 6, 0, 1)
    step = 2 / n
    thick = density * step * 13
    def lit(axis, back):
        """Light that arrives through the smoke, with a softer part that has bounced around."""
        t = np.flip(thick, axis) if back else thick
        before = np.cumsum(t, axis) - t * 0.5
        light = 0.62 * np.exp(-before) + 0.38 * np.exp(-before * 0.22)
        return np.flip(light, axis) if back else light
    # x runs to the right, y up, z towards the eye.
    seen = np.exp(-(np.cumsum(thick[:, :, ::-1], 2)[:, :, ::-1] - thick * 0.5)) * (1 - np.exp(-thick))
    cover = 1 - np.exp(-thick.sum(2))
    total = np.maximum(seen.sum(2), 1e-4)
    sides = [(seen * lit(a, b)).sum(2) / total for a, b in ((0, True), (0, False), (1, True), (1, False), (2, True), (2, False))]
    turn = lambda p: np.flipud(p.T)
    return [turn(p) for p in sides], turn(cover)


def smoke():
    n, sheet_a, sheet_b = 200, [], []
    for _ in range(4):
        (right, left, top, low, front, back), cover = puff(n)
        up = lambda p: np.clip(zoom(p, 256 / n, order=1), 0, 1)
        # Colours fade out at the edge, so that nothing dark shows there when it is drawn small.
        sheet_a.append(np.dstack([up(right), up(left), up(top), up(cover)]))
        sheet_b.append(np.dstack([up(low), up(front), up(back)]))
    join = lambda s: np.vstack([np.hstack(s[:2]), np.hstack(s[2:])])
    Image.fromarray((join(sheet_a) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/smoke-a.webp', quality=88, exact=True)
    Image.fromarray((join(sheet_b) * 255).astype(np.uint8), 'RGB').save(f'{OUT}/smoke-b.webp', quality=88)


def leaf(draw, x, y, long, wide, turn, color):
    pts = []
    for t in np.linspace(0, 2 * np.pi, 12, endpoint=False):
        a, b = np.cos(t) * long / 2, np.sin(t) * wide / 2 * (1 - 0.35 * np.cos(t))
        pts.append((x + a * np.cos(turn) - b * np.sin(turn), y + a * np.sin(turn) + b * np.cos(turn)))
    draw.polygon(pts, fill=color)


def plants():
    """Four squares: a spray of leaves, a conifer branch, a flowering spray, tall grass."""
    S = 1024
    sheet = Image.new('RGBA', (S * 2, S * 2))
    def square(paint, base):
        image = Image.new('RGBA', (S, S), (*base, 0))
        paint(ImageDraw.Draw(image))
        return image
    def tone(c, spread=26):
        k = rng.normal(0, spread)
        return tuple(int(np.clip(v + k * s, 0, 255)) for v, s in zip(c, (1, 1, 0.6))) + (255,)

    def spray(d, colors=((84, 104, 52), (70, 90, 44), (100, 116, 62)), count=820, flowers=0):
        for _ in range(26):
            a = rng.uniform(0, 2 * np.pi)
            r = rng.uniform(0.2, 0.42) * S
            d.line([(S / 2, S / 2), (S / 2 + r * np.cos(a), S / 2 + r * np.sin(a))], fill=(82, 66, 46, 255), width=7)
        for k in range(count):
            a, r = rng.uniform(0, 2 * np.pi), S * 0.46 * rng.random() ** 0.62
            r *= 0.8 + 0.2 * np.sin(a * 5 + 1)
            shade = 0.62 + 0.38 * k / count
            c = tone(tuple(v * shade for v in colors[rng.integers(len(colors))]))
            leaf(d, S / 2 + r * np.cos(a), S / 2 + r * np.sin(a), rng.uniform(40, 62), rng.uniform(20, 31), rng.uniform(0, 6.3), c)
        for _ in range(flowers):
            a, r = rng.uniform(0, 2 * np.pi), S * 0.40 * rng.random() ** 0.6
            x, y, size = S / 2 + r * np.cos(a), S / 2 + r * np.sin(a), rng.uniform(42, 66)
            hue = ((92, 122, 214), (120, 138, 226), (150, 116, 204), (178, 186, 236))[rng.integers(4)]
            for _ in range(46):
                b, q = rng.uniform(0, 6.3), size * rng.random() ** 0.5
                e = 9
                px, py = x + q * np.cos(b), y + q * np.sin(b)
                d.ellipse([px - e, py - e, px + e, py + e], fill=tone(tuple(v * (0.72 + 0.35 * (1 - (py - y + size) / (2 * size))) for v in hue), 12))

    def branch(d):
        # The branch hangs from the left edge to the right one, with needles on twigs.
        for k in range(44):
            t = k / 43
            x, y = S * (0.03 + 0.93 * t), S * (0.5 + 0.03 * np.sin(t * 9))
            long = S * 0.42 * (1 - t) ** 0.7 + 34
            for s in (-1, 1):
                a = s * rng.uniform(0.75, 1.1)
                ex, ey = x + long * np.cos(a) * 0.8, y + long * np.sin(a)
                d.line([(x, y), (ex, ey)], fill=(70, 58, 42, 255), width=5)
                for q in np.linspace(0.05, 1, max(5, int(long / 11))):
                    for w in (-1, 1):
                        nx, ny = x + (ex - x) * q, y + (ey - y) * q
                        b = a + w * rng.uniform(0.4, 0.9)
                        l = rng.uniform(22, 38)
                        d.line([(nx, ny), (nx + l * np.cos(b), ny + l * np.sin(b))], fill=tone((58, 82, 48), 16), width=6)
        d.line([(0, S * 0.5), (S * 0.95, S * 0.5)], fill=(76, 60, 44, 255), width=9)

    def grass(d):
        for k in range(330):
            x, h = rng.uniform(0.06, 0.94) * S, S * rng.uniform(0.35, 0.97) * (1 - 0.3 * rng.random())
            lean = rng.normal(0, 0.16) * h
            w = rng.uniform(5, 11)
            c = tone(((104, 116, 58), (124, 126, 72), (88, 104, 50), (146, 138, 92))[rng.integers(4)], 14)
            d.polygon([(x - w, S), (x + w, S), (x + lean * 0.35 + w * 0.6, S - h * 0.55), (x + lean, S - h), (x + lean * 0.35 - w * 0.6, S - h * 0.55)], fill=c)

    for k, (paint, base) in enumerate(((spray, (80, 102, 46)), (branch, (56, 76, 44)), (lambda d: spray(d, ((70, 100, 48), (86, 116, 56)), 430, 26), (84, 108, 80)), (grass, (126, 128, 72)))):
        image = square(paint, base)
        sheet.paste(image, ((k % 2) * S, (k // 2) * S))
    small = sheet.resize((1024, 1024), Image.LANCZOS)
    # Pillow blends towards transparent black at edges; put the plant's own colour back there.
    data = np.asarray(small).copy()
    for k, base in enumerate(((80, 102, 46), (56, 76, 44), (84, 108, 80), (126, 128, 72))):
        part = data[(k // 2) * 512:(k // 2 + 1) * 512, (k % 2) * 512:(k % 2 + 1) * 512]
        part[part[..., 3] < 20, :3] = base
    Image.fromarray(data, 'RGBA').save(f'{OUT}/plants.webp', quality=88, exact=True)


def fractal(size, first, slope, last):
    f = np.hypot(np.fft.rfftfreq(size)[None, :], np.fft.fftfreq(size)[:, None]) * size
    f[0, 0] = 1
    shape = np.where(f < first, 0, f ** -slope) * np.exp(-((f / last) ** 2))
    out = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((size, size))) * shape, (size, size))
    out -= out.mean()
    return np.clip(0.5 + out / (5.2 * out.std()), 0, 1)


def details():
    """Fine structure that repeats: red for grass, green for stone and tar. Blue and the clear
    part hold the slopes of small waves on the sea."""
    n = 512
    blades = fractal(n, 6, 0.9, 170)
    tufts = fractal(n, 5, 1.6, 50)
    grain = fractal(n, 14, 0.55, 220)
    sea = fractal(n, 5, 2.0, 60)
    dx, dy = np.roll(sea, -1, 1) - np.roll(sea, 1, 1), np.roll(sea, -1, 0) - np.roll(sea, 1, 0)
    flat = lambda v: np.clip(0.5 + v / (6 * v.std()), 0, 1)
    out = np.dstack([0.55 * blades + 0.45 * tufts, grain, flat(dx), flat(dy)])
    Image.fromarray((out * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/detail.png')
    Image.open(f'{OUT}/detail.png').save(f'{OUT}/detail.webp', quality=90, exact=True)
    import os
    os.remove(f'{OUT}/detail.png')


for name in sys.argv[2:] or ['smoke', 'plants', 'details']:
    globals()[name]()
    print(name, flush=True)
