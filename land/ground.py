"""Makes the ground of the player's land and the island around it.

python3 ground.py <scratch folder> <out folder>

Lengths are metres. x points east, z points south, as in the game; the land lies around (0, 0).
Everything comes from random numbers and simple shapes, so there is nothing to credit.
"""
import sys

sys.path[:0] = ['/tmp/film/py']
import numpy as np
from PIL import Image

SCRATCH, OUT = sys.argv[1], sys.argv[2]
NEAR = 512.0  # width of the detailed square around the land
FAR = 14336.0  # width of the hilly part and the grid
FAR_AT = (-1000.0, -1600.0)  # its middle
# The picture of the island: west and north edge, width and depth. Also in Ground.ts.
ISLAND = (-7050.0, -5150.0, 12544.0, 7840.0)
PAD = (-420.0, -3050.0)  # the launch pad of the neighbouring spaceport
LEVEL = 24.0  # height of the land above the sea
PAD_LEVEL = 9.0


def fractal(size, seed, first, slope=1.0, last=None):
    """Seamless noise, 0 mean and about -1 to 1. `first` is the number of waves across."""
    rng = np.random.default_rng(seed)
    white = np.fft.rfft2(rng.standard_normal((size, size), np.float32))
    fy = np.fft.fftfreq(size)[:, None] * size
    fx = np.fft.rfftfreq(size)[None, :] * size
    f = np.hypot(fx, fy)
    f[0, 0] = 1
    shape = np.where(f < first, (f / first) ** 2, (f / first) ** -slope) / f
    if last:
        shape *= np.exp(-((f / last) ** 2))
    shape[0, 0] = 0
    out = np.fft.irfft2(white * shape, (size, size)).astype(np.float32)
    return out / (2.2 * out.std())


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def look_up(grid, u, v):
    """Reads a seamless grid at places u, v that count its cells."""
    n = grid.shape[0]
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = (u - i).astype(np.float32), (v - j).astype(np.float32)
    at = lambda q, p: grid[q % n, p % n]
    return (at(j, i) * (1 - a) + at(j, i + 1) * a) * (1 - b) + (at(j + 1, i) * (1 - a) + at(j + 1, i + 1) * a) * b


HILLS = fractal(1024, 1, 5, 1.15, 160)
COAST = fractal(1024, 2, 7, 0.75, 300)
CELL = FAR / 1024


def end(x, z):
    """How far it is to the south coast and the two ends of the island."""
    return -rect(x, z + 90 * np.sin(x / 700) + 50 * np.sin(x / 260 + 2), -800, -400, 11100, 5300, 1500)


def shore(x, z, whole=True):
    """About how far a place is from the sea, m. Negative in the water."""
    u, v = (x - FAR_AT[0]) / CELL + 512, (z - FAR_AT[1]) / CELL + 512
    # The main island in the south, the long arm in the west and the cape with the launch pad.
    south = z + 215 + 0.05 * np.abs(x) + 130 * np.sin(x / 800 + 0.6) - 75
    west = 1900 - np.hypot((x + 4300) * 0.8, (z + 2100) * 0.72)
    cape = 330 - np.hypot(np.maximum(np.abs(x + 1500) - 1300, 0), (z + 3080) * (1 + 0 * x))
    isle = 90 - np.hypot(x - 1750, (z + 2400) * 1.5)
    if whole:
        south = np.minimum(south, end(x, z))
    d = np.maximum(np.maximum(south, west), np.maximum(cape, isle))
    rough = look_up(COAST, u, v) * 60 + look_up(COAST, u * 5.3, v * 5.3) * 26
    near_land = np.exp(-((np.hypot(x, z + 60) / 300) ** 4))
    return d + rough * (1 - 0.75 * near_land)


def height(x, z):
    u, v = (x - FAR_AT[0]) / CELL + 512, (z - FAR_AT[1]) / CELL + 512
    d = shore(x, z)
    hills = look_up(HILLS, u, v)
    west = 1900 - np.hypot((x + 4300) * 0.8, (z + 2100) * 0.72)
    inland = smooth(150, 2600, shore(x, z, False)) * smooth(-100, 850, np.maximum(end(x, z), west))
    h = 3 + 19 * smooth(0, 26, d) + inland * (70 + 90 * hills) + 5 * hills * smooth(40, 300, d)
    # Valleys stay above the sea, or it would show through the land.
    h = np.where((h < 14) & (d > 60), 14 * np.exp(np.minimum(h - 14, 0) / 14), h)
    # The old volcano in the north-west.
    r = np.hypot(x + 4500, z + 3000)
    cone = 1150 * np.exp(-r / 900) * smooth(0, 700, d)
    ridges = look_up(HILLS, u * 3.1 + 80, v * 3.1)
    h = h + cone * (1 + 0.16 * ridges * smooth(150, 1200, r))
    # Flat ground where people build.
    flat = smooth(210, 95, np.maximum(np.abs(x) * 0.93, np.abs(z)))
    h = h * (1 - flat) + LEVEL * flat
    r = np.maximum(np.abs(x - PAD[0]) * 0.55, np.abs(z - PAD[1]))
    flat = smooth(210, 120, r)
    h = h * (1 - flat) + PAD_LEVEL * flat
    return np.where(d > 0, h, np.maximum(-14, 3 + d * 0.22)).astype(np.float32)


def rect(x, z, cx, cz, w, d, r=0.0):
    """Distance to a rectangle with round corners. Negative inside."""
    a, b = np.abs(x - cx) - w / 2 + r, np.abs(z - cz) - d / 2 + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


def line(x, z, points):
    """Distance to a chain of straight pieces."""
    best = np.full_like(x, 1e9)
    for (ax, az), (bx, bz) in zip(points, points[1:]):
        dx, dz = bx - ax, bz - az
        t = np.clip(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - t * dx, z - az - t * dz))
    return best


def curve(points, steps=12):
    """A smooth line through the points."""
    p = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(steps):
            t = i / steps
            out.append(tuple(0.5 * (2 * q + (r - o) * t + (2 * o - 5 * q + 4 * r - s) * t * t + (3 * q - o - 3 * r + s) * t**3) for o, q, r, s in zip(a, b, c, d)))
    return [*out, points[-1]]


# The land. The same numbers are in src/data/land.ts.
PLOTS = [(-44, -30), (44, -30), (-44, 28), (44, 28)]
PLOT = (60, 42)
LANE = curve([(0, 80), (0, 55), (0, 20), (0, -20), (0, -52)])
BEND = [79.6336, -1.8737, 5.0439, 0.4349, -0.3002, -0.0012, 0.0101]  # the same curve is in Ground.ts
ROAD = [(a, sum(k * (a / 100) ** i for i, k in enumerate(BEND))) for a in range(-330, 331, 6)]
FENCE = (-86, -62, 86, 66)

C = lambda r, g, b: np.array([r, g, b], np.float32) / 255


def lay(color, new, share):
    share = share[..., None] if share.ndim == 2 else share
    return color * (1 - share) + new * share


def near():
    """Tint of the land. Blades, stones, tar, concrete and paint are added by the shader. The clear
    part says how much grass grows; on tar and concrete it holds tyre marks and stains instead."""
    n = 2048
    step = NEAR / n
    at = (np.arange(n, dtype=np.float32) + 0.5) * step - NEAR / 2
    x, z = np.meshgrid(at, at)
    big, mid = fractal(n, 11, 4, 0.9), fractal(n, 12, 28, 0.7)
    fine, grit = fractal(n, 13, 200, 0.35), fractal(n, 14, 520, 0.1)
    wx, wz = x + mid * 0.8, z + np.roll(mid, 777, 0) * 0.8

    # Meadow: fresh and dry patches, clover, bare spots.
    color = lay(np.broadcast_to(C(88, 98, 48), (n, n, 3)).copy(), C(114, 116, 62), smooth(-0.3, 0.7, big + mid * 0.5 + fine * 0.2))
    color = lay(color, C(66, 82, 38), smooth(0.05, 0.6, np.roll(big, 750, 1) + mid * 0.6 + fine * 0.2) * 0.75)
    color = lay(color, C(150, 139, 86), smooth(0.4, 0.8, np.roll(big, 450, 0) + np.roll(mid, 150, 1) * 0.7 + fine * 0.3) * 0.6)
    grass = np.ones((n, n), np.float32)
    bare = smooth(0.8, 1.05, np.roll(mid, 600, 0) + fine * 0.5)
    color = lay(color, C(128, 108, 78), bare * 0.6)
    grass -= bare * 0.6

    # The neighbours' fields, each with its own colour and rows.
    outside = smooth(2, 5, rect(x, z, 0, 2, 176, 132))
    names = [((-256, -256, -92, -40), C(104, 119, 52), 0.3, 0.25, 5.2), ((-256, -40, -92, 84), C(140, 131, 74), 1.2, 0.5, 4.4), ((92, -256, 256, -30), C(82, 104, 44), 0.6, 0.3, 6.0), ((92, -30, 256, 86), C(98, 112, 50), -0.4, 0.4, 3.0), ((-256, 100, 20, 256), C(133, 110, 78), 0.12, 0.9, 1.7), ((20, 100, 256, 256), C(92, 110, 46), 0.9, 0.35, 5.6)]
    for i, ((x0, z0, x1, z1), tint, turn, rows, gap) in enumerate(names):
        inside = smooth(0, 1.5, np.minimum(np.minimum(wx - x0, x1 - wx), np.minimum(wz - z0, z1 - wz))) * outside
        along = x * np.cos(turn) + z * np.sin(turn) + mid * 0.5 + big * 1.5
        # Mown in lanes: the grass lies one way, then the other.
        row = np.tanh(3 * np.sin(along * 2 * np.pi / gap)) * 0.5 + 0.5 if gap > 2 else 0.5 + 0.5 * np.sin(along * 2 * np.pi / gap)
        swath = np.exp(-(((np.mod(along, gap * 4) - gap) / 0.45) ** 2))
        color = lay(color, tint * (1 + 0.14 * (big + mid * 0.6)[..., None] + 0.08 * fine[..., None]) * (1 - rows * 0.24 * row - 0.10 * swath)[..., None], inside * 0.9)
        if i == 4:
            sprout = smooth(0.1, 0.8, np.roll(mid, 300, 1) + big)
            color = lay(color, C(96, 108, 50), inside * row * sprout * 0.6)
            grass = grass * (1 - inside) + inside * (0.18 + 0.55 * row * sprout)

    # Worn ground around everything that is used.
    lane, road = line(x, z, LANE), line(x, z, ROAD)
    plots = np.min([rect(x, z, *p, *PLOT, 1.5) for p in PLOTS], axis=0)
    used = np.minimum(np.minimum(lane - 3.1, road - 3.6), plots)
    worn = smooth(1.9, -0.2, used + mid * 1.5 + fine * 1.3 + grit * 0.3)
    color = lay(color, C(146, 128, 97), worn * 0.75)
    grass = np.minimum(grass, 1 - worn * 0.75)

    # Gravel yards on the four plots, with grass that creeps in from the edges.
    creep = 1.6 * smooth(-0.2, 0.9, mid) + 1.2 * np.abs(fine) + 0.4 * grit
    gravel = smooth(0.5, -0.5, plots + creep)
    stone = lay(np.broadcast_to(C(160, 151, 133), (n, n, 3)), C(136, 124, 104), smooth(-0.3, 0.6, mid + big * 0.5 + fine * 0.4))
    stone = lay(stone, C(178, 169, 150), smooth(0.45, 0.8, np.roll(mid, 320, 0) + fine * 0.5) * 0.7)
    stone = stone * (1 + 0.05 * grit + 0.08 * fine)[..., None]
    color = lay(color, stone, gravel)
    grass = np.minimum(grass, 1 - gravel)
    # Where cars turn, wheels have pressed the gravel flat and pushed the loose stones aside.
    ruts = [curve([(0, 38), (-14, 30), (-26, 33), (-34, 38)]), curve([(4, -6), (18, -14), (30, -22), (27, -40), (22, -48)]), curve([(57, -8), (68, -14), (70, -30), (66, -46)]), curve([(-6, 39), (-22, 36), (-46, 36), (-62, 34), (-70, 22), (-70, 10)]), curve([(4, 20), (20, 24), (36, 18), (58, 26), (66, 42)]), curve([(-4, -18), (-20, -22), (-40, -16), (-64, -30)])]
    for i, way in enumerate(ruts):
        d = line(x + mid * 0.4, z + fine * 0.15, way)
        track = np.exp(-(((d - 0.85) / 0.26) ** 2))
        pushed = np.exp(-((d / 0.32) ** 2)) + np.exp(-(((d - 1.45) / 0.22) ** 2))
        yard = smooth(0.5, -1, plots)
        power = 0.55 if i < 4 else 0.35
        color = lay(color, C(118, 106, 88), track * yard * power)
        color = lay(color, C(186, 178, 160), pushed * yard * power * 0.5)
        grass = lay(grass[..., None], np.zeros((n, n, 1), np.float32), track * yard * power)[..., 0] if i < 4 else grass
    # Weeds come back on the yards nobody uses.
    for i in (0, 3):
        deep = -rect(x, z, *PLOTS[i], *PLOT)
        inside = smooth(-0.5, 2, deep)
        lone = np.min([line(x, z, w) for w in ruts[4:]], axis=0)
        weeds = inside * smooth(0.25, 0.6, fine * 0.7 + np.roll(mid, 250, 1) * 1.0 + grit * 0.15 + smooth(9, 0, deep) * 0.4 - 0.5 * np.exp(-(((lone - 0.85) / 0.5) ** 2)))
        color = lay(color, C(100, 107, 56), weeds * 0.8)
        grass = np.maximum(grass, weeds * 0.85)

    # The path people made by walking from the office to the hall.
    path = line(wx, wz, curve([(-36, 16), (-20, 6), (-4, -3), (10, -6), (20, -7)]))
    walked = smooth(1.0, 0.3, path + fine * 0.4 + grit * 0.1)
    color = lay(color, C(154, 136, 105), walked * 0.8 * grass)
    grass *= 1 - walked * 0.85

    rock = smooth(0.55, 1.0, slope_of(x, z, step) + 0.1 * fine)
    ledge = 0.5 + 0.5 * np.sin(height(x, z) * 1.3 + 3 * mid + fine)
    color = lay(color, C(96, 86, 74) * (0.8 + 0.4 * ledge + 0.2 * mid + 0.2 * fine)[..., None], rock)
    grass *= 1 - rock

    # Tar and concrete: how clean they are.
    clean = np.ones((n, n), np.float32)
    for d, half in ((road, 1.65), (lane, 1.45)):
        clean -= 0.22 * np.exp(-(((np.abs(d - half) - 0.85) / 0.3) ** 2)) * (0.8 + 0.4 * mid) * (d < 4)
    turns = [curve([(1, 14), (4, -1), (16, -7), (30, -7.5), (41, -11), (43, -16)]), curve([(-1, 20), (1, 0), (12, -5), (28, -5), (46, -4), (54, -6)]), curve([(-1, 52), (-3, 42), (-12, 40), (-30, 38.5), (-42, 40)]), curve([(1, 78), (4, 81), (16, 82), (40, 82)]), curve([(-1, 70), (-3, 79), (-14, 82), (-40, 83)])]
    for i, way in enumerate(turns):
        d = line(x, z, way)
        clean -= (0.42 if i < 2 else 0.24) * np.exp(-(((d - 0.9) / 0.19) ** 2)) * smooth(-0.9, 0.7, mid + fine * 0.6 + 0.3)
    # Oil under the parked cars and by the great door.
    rng = np.random.default_rng(12)
    for bay in range(10):
        ox, oz = -47.5 + 1.35 + 2.7 * bay + rng.normal(0, 0.25), 44 + rng.normal(-0.6, 0.3)
        clean -= rng.uniform(0.15, 0.55) * np.exp(-(((x - ox) ** 2 + (z - oz) ** 2) / rng.uniform(0.05, 0.3)))
    for _ in range(16):
        ox, oz = rng.uniform(33, 56), rng.uniform(-14, -2)
        clean -= rng.uniform(0.1, 0.4) * np.exp(-(((x - ox) ** 2 + (z - oz) ** 2) / rng.uniform(0.04, 0.5)))
    slabs = np.min([rect(x, z, *s) for s in ((44, -7, 26, 13), (44, -32, 27, 37), (-52, 24, 31, 17), (23, -7, 18, 6), (-34, 41.5, 27, 11), (-11, 40, 20, 5.6))], axis=0)
    paved = np.minimum(np.minimum(road - 3.3, lane - 2.9), slabs) < 0.05
    grass = np.where(paved, np.clip(clean, 0.15, 1), grass)
    save(np.dstack([color, grass]), f'{OUT}/ground.webp', 90)


def slope_of(x, z, step):
    h = height(x, z)
    a, b = np.gradient(h, step)
    return np.hypot(a, b)


def stamp_trees(color, x, y, r, tint):
    """Draws crowns of trees from above, lit from the south, each with its shadow."""
    from numba import njit

    @njit(cache=False)
    def run(color, x, y, r, tint):
        h, w = color.shape[:2]
        for step in (0, 1):
            for k in range(len(x)):
                cx, cy, s = x[k], y[k], r[k]
                if step == 0:
                    cx, cy = cx - s * 0.35, cy - s * 0.8
                for j in range(max(0, int(cy - s - 1)), min(h, int(cy + s + 2))):
                    for i in range(max(0, int(cx - s - 1)), min(w, int(cx + s + 2))):
                        dx, dy = i + 0.5 - cx, j + 0.5 - cy
                        cover = min(1.0, max(0.0, s - (dx * dx + dy * dy) ** 0.5 + 0.5))
                        if cover <= 0:
                            continue
                        light = 1.0 + 0.55 * (dy * 0.9 + dx * 0.35) / (s + 0.5)
                        for c in range(3):
                            new = color[j, i, c] * 0.55 if step == 0 else tint[k, c] * light
                            color[j, i, c] += (new - color[j, i, c]) * cover * (0.8 if step == 0 else 0.95)

    run(color, *(v.astype(np.float32) for v in (x, y, r, tint)))


def stamp_houses(color, x, y, long, wide, turn, roof):
    """Draws houses from above: shadow, white wall towards the south, two sides of a red roof."""
    from numba import njit

    @njit(cache=False)
    def run(color, x, y, long, wide, turn, roof):
        h, w = color.shape[:2]
        for step in (0, 1, 2):
            for k in range(len(x)):
                c, s = np.cos(turn[k]), np.sin(turn[k])
                cx, cy = x[k], y[k]
                if step == 0:
                    cx, cy = cx - 0.6, cy - 1.3
                if step == 1:
                    cy += 0.75
                reach = int(long[k] + wide[k] + 2)
                for j in range(max(0, int(cy) - reach), min(h, int(cy) + reach + 1)):
                    for i in range(max(0, int(cx) - reach), min(w, int(cx) + reach + 1)):
                        dx, dy = i + 0.5 - cx, j + 0.5 - cy
                        a, b = dx * c + dy * s, -dx * s + dy * c
                        cover = min(1.0, max(0.0, long[k] - abs(a) + 0.5)) * min(1.0, max(0.0, wide[k] - abs(b) + 0.5))
                        for q in range(3):
                            if step == 0:
                                new = color[j, i, q] * 0.4
                            elif step == 1:
                                new = (0.90, 0.88, 0.83)[q]
                            else:
                                new = roof[k, q] * (1.12 if b * c > 0 else 0.80)
                            color[j, i, q] += (new - color[j, i, q]) * cover

    run(color, *(v.astype(np.float32) for v in (x, y, long, wide, turn, roof)))


def far():
    from scipy.ndimage import gaussian_filter
    from scipy.spatial import cKDTree

    w, tall = 3584, 2240
    step = ISLAND[2] / w
    x, z = np.meshgrid((np.arange(w, dtype=np.float32) + 0.5) * step + ISLAND[0], (np.arange(tall, dtype=np.float32) + 0.5) * step + ISLAND[1])
    d, h = shore(x, z), height(x, z)
    a, b = np.gradient(h, step)
    slope = np.hypot(a, b)
    big, mid, fine = (fractal(w, seed, first, s)[:tall] for seed, first, s in ((21, 9, 0.8), (22, 80, 0.6), (23, 600, 0.3)))
    rng = np.random.default_rng(5)

    ways = [curve([(PAD[0], PAD[1] + 40), (PAD[0] - 120, PAD[1] + 45), (PAD[0] - 420, PAD[1] + 20), (-1500, -3060), (-2600, -2900), (-3300, -2300)]), curve([(PAD[0] - 80, PAD[1] - 90), (PAD[0] + 80, PAD[1] - 90), (PAD[0] + 90, PAD[1] + 40), (PAD[0], PAD[1] + 42)]), curve([(-3300, -2300), (-2750, -1300), (-2750, -420), (-2300, 60), (-1500, 160), (-600, 150), (-330, 104)]), curve([(330, 120), (900, 260), (1700, 300), (2600, 700), (3500, 760), (4100, 1100)]), curve([(-2750, -420), (-3700, 150), (-4600, 300), (-5400, 900), (-4900, 1500), (-3600, 1650), (-2300, 1420), (-1000, 1600), (300, 1500), (1500, 1650), (2700, 1500), (3500, 760)]), curve([(-600, 150), (-820, 700), (-1000, 1600)]), curve([(1700, 300), (1600, 900), (1500, 1650)]), curve([(-4600, 300), (-5600, -400), (-6050, -1600)])]
    roads = np.min([line(x, z, w_) for w_ in ways], axis=0)
    villages = [(-2740, -420, 260), (-2350, 1420, 200), (-5150, 1320, 210), (330 + 620, 275, 110), (2600, 690, 230), (1500, 1620, 190), (-900, 1570, 150), (3950, 1010, 130), (-5250, -80, 130)]
    town = np.min([np.hypot(x - vx, z - vz) / r for vx, vz, r in villages], axis=0) + 0.35 * mid

    # Farmland: blocks of long narrow fields. Each block follows the slope and has its own size.
    cells = 340.0
    gx, gz = np.meshgrid(np.arange(ISLAND[0] - 700, ISLAND[0] + ISLAND[2] + 700, cells), np.arange(ISLAND[1] - 700, ISLAND[1] + ISLAND[3] + 700, cells))
    px, pz = gx.ravel() + rng.uniform(-0.42, 0.42, gx.size) * cells, gz.ravel() + rng.uniform(-0.42, 0.42, gx.size) * cells
    broad = gaussian_filter(h, 70)
    sa, sb = np.gradient(broad)
    pi, pj = np.clip((px - ISLAND[0]) / step, 0, w - 1).astype(int), np.clip((pz - ISLAND[1]) / step, 0, tall - 1).astype(int)
    angle = np.arctan2(sa[pj, pi], sb[pj, pi]) + rng.normal(0, 0.12, len(px)) + rng.choice([0, np.pi / 2], len(px), p=[0.7, 0.3])
    long, narrow = rng.uniform(110, 230, len(px)), rng.uniform(34, 78, len(px))
    bx, bz = x + big * 60 + mid * 7, z + np.roll(big, 700, 1) * 60 + np.roll(mid, 500, 0) * 7
    gap, who = cKDTree(np.c_[px, pz]).query(np.c_[bx.ravel(), bz.ravel()], k=2, workers=-1)
    block, edge = who[:, 0].reshape(tall, w), ((gap[:, 1] - gap[:, 0]) * 0.5).reshape(tall, w).astype(np.float32)
    c, s = np.cos(angle[block]), np.sin(angle[block])
    ox, oz = bx - px[block], bz - pz[block]
    along, across = (ox * c + oz * s).astype(np.float32), (-ox * s + oz * c).astype(np.float32)
    row = np.floor(across / narrow[block]).astype(int)
    chance = lambda *v: np.mod(np.sin(sum(q * k for q, k in zip(v, (12.9898, 78.233, 37.719)))) * 43758.5453, 1).astype(np.float32)
    along = along + chance(block, row, 1) * long[block]
    col = np.floor(along / long[block]).astype(int)
    one = chance(block, row, col + 50)
    two, three = chance(block, row + 9, col + 7), chance(block + 3, row, col + 90)
    # Mostly pasture in many greens; some hay, maize and ploughed earth.
    tints = np.array([[94, 114, 50], [84, 106, 45], [106, 121, 57], [100, 118, 52], [78, 99, 43], [90, 110, 48], [116, 124, 64], [72, 92, 40], [124, 125, 70], [98, 116, 54], [140, 132, 84], [88, 108, 47], [116, 104, 68], [110, 122, 60]], np.float32) / 255
    color = tints[(one * len(tints)).astype(int)] * (0.92 + 0.16 * two)[..., None]
    crop = ((one > 0.55) * 0.05 + 0.025) * np.sin(across * 2 * np.pi / (11 + 8 * three)) + 0.02 * np.sin(across * 2 * np.pi / 7.3)
    color = color * (1 + 0.10 * mid + 0.09 * fine + 0.06 * big + crop)[..., None]
    # Cattle and tractors wear the grass at one end of a field.
    ends = np.minimum(np.mod(along, long[block]), long[block] - np.mod(along, long[block]))
    sides = np.minimum(np.mod(across, narrow[block]), narrow[block] - np.mod(across, narrow[block]))
    color = lay(color, C(132, 120, 80), smooth(16, 3, ends + 8 * mid) * (two > 0.6) * 0.4)
    # Stone walls and hedges between them, thick or thin, some missing.
    inner = np.minimum(ends, sides)
    thick = 1.3 + 2.6 * chance(block, row + 31, 5) * smooth(-0.6, 0.6, mid)
    color = lay(color, C(56, 68, 36) * (1 + 0.3 * fine)[..., None], smooth(thick + 1.7, thick - 1.2, inner) * smooth(-0.7, -0.2, fine + mid) * 0.8)
    # Farm tracks between the blocks.
    track = smooth(4.2, 1.6, edge)
    color = lay(color, C(60, 72, 38) * (1 + 0.3 * fine)[..., None], smooth(9, 6, edge) * smooth(-0.5, 0.1, np.roll(mid, 90, 0)) * 0.75)
    color = lay(color, C(150, 137, 106), track * smooth(-0.9, -0.2, np.roll(mid, 300, 1)) * 0.75)

    # Woods on the slopes and in the valleys, heath and bare rock higher up.
    wild = big * 0.8 + mid * 0.30 + smooth(0.10, 0.36, slope) * 0.9 - 0.36
    away = smooth(300, 420, np.hypot(x, z)) * smooth(1.0, 1.4, town) * smooth(9, 14, roads)
    wood = smooth(0.12, 0.2, wild) * smooth(25, 60, d) * away
    color = lay(color, C(50, 62, 33) * (1 + 0.2 * fine)[..., None], wood * 0.9)
    heath = smooth(330, 480, h + 70 * mid)
    color = lay(color, C(92, 90, 56) * (1 + 0.25 * mid + 0.18 * fine)[..., None], heath)
    gullies = np.abs(fractal(w, 27, 46, 0.7)[:tall])
    color = lay(color, C(66, 68, 40), heath * smooth(0.16, 0.03, gullies) * 0.6)
    rock = np.maximum(smooth(640, 860, h + 120 * mid), smooth(0.75, 1.2, slope + 0.2 * fine + 0.1 * mid))
    color = lay(color, C(86, 75, 66) * (1 + 0.3 * mid + 0.28 * fine)[..., None], rock)
    # Black lava along the sea, grey sand in some bays, salt-burnt grass above.
    color = lay(color, C(122, 118, 74) * (1 + 0.15 * fine)[..., None], smooth(75, 30, d + mid * 16) * 0.55)
    coast = smooth(27, 17, d + mid * 9 + fine * 4)
    color = lay(color, C(72, 65, 59) * (1 + 0.35 * mid + 0.4 * fine)[..., None], coast)
    sandy = smooth(0.35, 0.5, np.roll(big, 1111, 1))
    beach = sandy * smooth(36, 28, d + mid * 7)
    color = lay(color, C(172, 155, 124) * (1 + 0.05 * fine)[..., None], beach * 0.9)
    color = lay(color, C(104, 91, 73), beach * smooth(13, 6, d + 3 * mid) * 0.8)
    grassy = 1 - np.maximum(np.maximum(rock, coast), np.maximum(beach, wood * 0.4))

    # The spaceport: sandy ground, roads, the pad.
    r = np.maximum(np.abs(x - PAD[0]) * 0.6, np.abs(z - PAD[1]))
    sand = smooth(215, 150, r + mid * 28 + fine * 10) * (d > 4)
    color = lay(color, C(136, 128, 94) * (1 + 0.16 * mid + 0.14 * fine)[..., None], sand * 0.85)
    dry = smooth(0.1, 0.5, mid + 0.5 * fine)
    color = lay(color, C(100, 108, 62), sand * dry * 0.5)
    # Roads with a pale verge.
    color = lay(color, C(140, 130, 98), smooth(9, 5, roads) * (d > 0) * 0.5)
    color = lay(color, C(112, 110, 106), smooth(5.2, 2.6, roads) * (d > 0))
    apron = rect(x, z, *PAD, 128, 84)
    slabs = np.minimum(np.abs(np.mod(x - PAD[0], 16) - 8), np.abs(np.mod(z - PAD[1], 16) - 8))
    color = lay(color, C(164, 159, 148) * (1 + 0.08 * fine - 0.10 * smooth(2.5, 0.5, slabs))[..., None], smooth(2, -2, apron))
    color = lay(color, C(116, 124, 66) * (1 + 0.12 * fine)[..., None], smooth(1.1, 0.7, town) * (roads > 6) * (d > 30) * 0.6)

    # Houses along the streets of the villages, and lone farms.
    houses = []

    def street(sx, sz, turn, length, keep):
        for side in (-1, 1):
            t = -length / 2
            while t < length / 2:
                t += rng.uniform(15, 27)
                off = side * rng.uniform(12, 17)
                if rng.random() < keep:
                    houses.append((sx + np.cos(turn) * t - np.sin(turn) * off, sz + np.sin(turn) * t + np.cos(turn) * off, turn + rng.normal(0, 0.08) + rng.choice([0, np.pi / 2]), rng.uniform(5.2, 8.5), rng.uniform(3.9, 5.2)))

    streets = np.full_like(x, 1e9)
    for vx, vz, r in villages:
        near_way = min(((np.hypot(p[0] - vx, p[1] - vz), i, k) for i, way in enumerate(ways) for k, p in enumerate(way[:-1])))
        p, q = ways[near_way[1]][near_way[2]], ways[near_way[1]][near_way[2] + 1]
        turn = np.arctan2(q[1] - p[1], q[0] - p[0])
        street(p[0], p[1], turn, r * 1.8, 0.9)
        for k in range(-int(r / 62), int(r / 62) + 1):
            if k == 0:
                continue
            for cross in (0, 1):
                bend = turn + cross * np.pi / 2 + rng.normal(0, 0.06)
                length = r * rng.uniform(0.9, 1.5) * (1 - 0.5 * abs(k) * 62 / r)
                sx, sz = (p[0] - np.sin(turn) * k * 62, p[1] + np.cos(turn) * k * 62) if cross == 0 else (p[0] + np.cos(turn) * k * 62, p[1] + np.sin(turn) * k * 62)
                e = (np.cos(bend) * length / 2, np.sin(bend) * length / 2)
                streets = np.minimum(streets, line(x, z, [(sx - e[0], sz - e[1]), (sx + e[0], sz + e[1])]))
                street(sx, sz, bend, length, 0.75)
    color = lay(color, C(146, 139, 126), smooth(4.2, 2.0, streets) * (d > 12) * 0.9)
    for _ in range(420):
        fx, fz = rng.uniform(ISLAND[0], ISLAND[0] + ISLAND[2]), rng.uniform(ISLAND[1], ISLAND[1] + ISLAND[3])
        for _ in range(rng.integers(1, 4)):
            houses.append((fx + rng.normal(0, 14), fz + rng.normal(0, 14), rng.uniform(0, 3.14), rng.uniform(5.5, 11), rng.uniform(4, 5.5)))
    houses = np.array(houses)
    look = lambda grid, qx, qz: grid[np.clip((qz - ISLAND[1]) / step, 0, tall - 1).astype(int), np.clip((qx - ISLAND[0]) / step, 0, w - 1).astype(int)]
    inside = (houses[:, 0] > ISLAND[0]) & (houses[:, 1] > ISLAND[1])
    ok = inside & (look(d, houses[:, 0], houses[:, 1]) > 45) & (look(h, houses[:, 0], houses[:, 1]) < 260) & (look(wood, houses[:, 0], houses[:, 1]) < 0.3) & (np.hypot(houses[:, 0], houses[:, 1]) > 420) & (np.hypot(houses[:, 0] - PAD[0], houses[:, 1] - PAD[1]) > 700) & (look(roads, houses[:, 0], houses[:, 1]) > 8)
    houses = houses[ok]

    # Trees: dense in the woods, some in the hedges and gardens.
    n = 900000
    tx, tz = rng.uniform(ISLAND[0], ISLAND[0] + ISLAND[2], n), rng.uniform(ISLAND[1], ISLAND[1] + ISLAND[3], n)
    hedge = np.maximum((inner < 4.5) * smooth(-0.1, 0.5, mid + 0.5 * big) * 0.22, (edge < 8) * smooth(-0.2, 0.5, np.roll(mid, 90, 0)) * 0.35)
    share = np.maximum(np.maximum(wood * 0.95 * (wild > 0.14), hedge * (town > 1)), smooth(1.5, 0.8, town) * 0.07) * (1 - heath) * (1 - rock) * (1 - beach) * (1 - coast) * (roads > 9) * (streets > 7) * (apron > 60) * (np.hypot(x, z) > 330)
    ok = rng.random(n) < look(share, tx, tz)
    tx, tz = tx[ok], tz[ok]
    if len(houses):
        ok = cKDTree(houses[:, :2]).query(np.c_[tx, tz])[0] > 11
        tx, tz = tx[ok], tz[ok]
    order = np.argsort(tz)
    tx, tz = tx[order], tz[order]
    greens = np.array([[62, 78, 38], [54, 70, 35], [72, 86, 42], [48, 64, 36], [80, 90, 46]], np.float32) / 255
    tint = greens[rng.integers(0, 5, len(tx))] * rng.uniform(0.8, 1.2, (len(tx), 1))
    color = color.astype(np.float32)
    stamp_trees(color, (tx - ISLAND[0]) / step, (tz - ISLAND[1]) / step, rng.uniform(3.2, 6.6, len(tx)) / step, tint)
    roofs = np.array([[166, 92, 66], [178, 104, 74], [150, 84, 64], [186, 118, 88], [140, 92, 76]], np.float32) / 255
    stamp_houses(color, (houses[:, 0] - ISLAND[0]) / step, (houses[:, 1] - ISLAND[1]) / step, houses[:, 3] / step, houses[:, 4] / step, houses[:, 2], roofs[rng.integers(0, 5, len(houses))])
    print('trees', len(tx), 'houses', len(houses))

    # At sea the picture carries how deep the water is instead of how much grass grows.
    color = lay(color, C(60, 66, 60), smooth(-25, -60, d))
    alpha = np.where(d > 0, 0.5 + 0.5 * grassy, 0.5 * np.exp(d / 90))
    save(np.dstack([color, alpha]), f'{OUT}/island.webp', 82)


def save(picture, path, quality):
    image = Image.fromarray((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    image.save(path, quality=quality, method=4, exact=True, alpha_quality=80)
    image.convert('RGB').resize((1600, round(1600 * image.height / image.width)), Image.LANCZOS).save(f"{SCRATCH}/{path.split('/')[-1]}.jpg")
    print(path, len(open(path, 'rb').read()) // 1024, 'KB')


def spread():
    """Places for the grid lines: 4 m apart on the land, wider and wider towards the edge."""
    out = [0.0]
    step = 4.0
    while out[-1] < FAR / 2 + 1100:
        if out[-1] >= 220:
            step = min(step * 1.05, 130)
        out.append(out[-1] + step)
    line_ = np.array(out)
    return np.concatenate([-line_[:0:-1], line_])


def mesh():
    s = spread()
    x, z = np.meshgrid(s + 0.0, s + 0.0)
    # The far lines are shifted so that the whole map is covered.
    pull = np.clip((np.abs(s) - 220) / 6000, 0, 1)
    gx, gz = s + pull * FAR_AT[0], s + pull * FAR_AT[1]
    x, z = np.meshgrid(gx, gz)
    h = height(x, z)
    e = 2.0
    nx, nz = (height(x - e, z) - height(x + e, z)) / (2 * e), (height(x, z - e) - height(x, z + e)) / (2 * e)
    n = len(s)
    head = np.array([n], np.uint32).tobytes()
    data = np.dstack([x, h, z]).astype(np.float32).tobytes()
    size = np.sqrt(nx * nx + nz * nz + 1)
    normals = (np.dstack([nx / size, 1 / size, nz / size]) * 127).round().astype(np.int8)
    normals = np.dstack([normals, np.zeros((n, n), np.int8)]).tobytes()
    open(f'{OUT}/ground.bin', 'wb').write(head + data + normals)
    print('grid', n, 'x', n)


def plants():
    """x, height, z, size, turn and kind for each plant. Kinds: 0 leafy tree, 1 conifer, 2 bush, 3 flowering bush, 4 grass."""
    rng = np.random.default_rng(8)
    rows = []

    def put(x, z, kind, size):
        x, z = np.atleast_1d(np.asarray(x, np.float64)), np.atleast_1d(np.asarray(z, np.float64))
        ok = shore(x, z) > 14
        for px, pz, s, y in zip(x[ok], z[ok], np.broadcast_to(size, x.shape)[ok], height(x[ok], z[ok])):
            rows.append((px, y, pz, s, rng.uniform(0, 6.283), kind))

    def along(points, gap, wide, kind, low, high, skip=0.0):
        for (ax, az), (bx, bz) in zip(points, points[1:]):
            count = max(1, int(np.hypot(bx - ax, bz - az) / gap))
            t = (np.arange(count) + rng.uniform(0.2, 0.8, count)) / count
            keep = rng.random(count) > skip
            put((ax + (bx - ax) * t + rng.normal(0, wide, count))[keep], (az + (bz - az) * t + rng.normal(0, wide, count))[keep], kind, rng.uniform(low, high, count)[keep])

    # Hedges between the fields: green bushes, and hydrangeas along the road.
    hedges = [[(-92, -256), (-92, 72)], [(92, -256), (92, 72)], [(-256, -40), (-92, -40)], [(92, -30), (256, -30)], [(20, 100), (20, 256)], [(-256, 98), (-100, 89)], [(-256, 180), (20, 190)], [(120, 100), (256, 114)], [(190, -30), (190, 90)], [(-180, -40), (-180, 88)]]
    for hedge in hedges:
        along(hedge, 1.15, 0.35, 2, 0.75, 1.35, 0.06)
        along(hedge, 9, 0.8, 0, 0.45, 0.9, 0.35)
    along([(-92, 72), (-12, 73)], 1.3, 0.25, 3, 0.7, 1.05, 0.1)
    along([(12, 73), (92, 73)], 1.3, 0.25, 3, 0.7, 1.05, 0.1)
    along([(-240, 104), (-60, 88), (-14, 86.5)], 1.6, 0.4, 3, 0.7, 1.1, 0.25)
    # Conifers as a wind break behind the land, and groups of trees.
    along([(-84, -70), (-14, -74)], 4.6, 0.7, 1, 0.75, 1.15, 0.12)
    along([(58, -72), (88, -69)], 4.6, 0.7, 1, 0.7, 1.05, 0.15)
    for cx, cz, r, kind, count in ((-128, -84, 22, 1, 40), (150, -96, 30, 0, 34), (-150, 34, 16, 0, 14), (138, 40, 18, 0, 16), (-60, 150, 34, 0, 30), (110, 160, 30, 1, 40), (-6, -110, 16, 0, 9), (205, 20, 14, 1, 14), (-215, -130, 28, 0, 30)):
        put(cx + rng.normal(0, r * 0.6, count), cz + rng.normal(0, r * 0.6, count), kind, rng.uniform(0.7, 1.35, count))
    # Single trees and shrubs on the land itself.
    put([-79, -76, 78, 80, -14, 13, -80, 78, -8, 12], [44, -8, 54, 0, 54, 56, 20, -56, -66, 44], 0, rng.uniform(0.55, 0.95, 10))
    put([-68, -64, -60, -37.5, -36, 13, 14.5, 72, 74], [14, 13.6, 14.2, 14, 13.4, 28, 31, -9, -12], 3, rng.uniform(0.5, 0.8, 9))
    # Farther woods and lone trees, so that the hills are not bare.
    count = 5200
    x, z = rng.uniform(-1700, 1500, count), rng.uniform(-250, 1100, count)
    group = look_up(COAST, x / 3.0 + 200, z / 3.0) + rng.normal(0, 0.18, count)
    keep = (group > 0.42) & (np.hypot(x, z) > 270)
    put(x[keep], z[keep], 0, rng.uniform(0.9, 1.7, keep.sum()))
    # Tall grass where nobody mows: along the fence, on the unused plots, at the edges.
    count = 60000
    x, z = rng.uniform(-125, 125, count), rng.uniform(-105, 100, count)
    group = look_up(COAST, x * 1.9, z * 1.9) + 0.5 * look_up(COAST, x * 7.7, z * 7.7)
    lane, road = line(x, z, LANE), line(x, z, ROAD)
    plots = np.min([rect(x, z, *p, *PLOT, 1.5) for p in PLOTS], axis=0)
    park = np.minimum(rect(x, z, -34, 41.5, 28, 12), rect(x, z, -11, 40, 21, 7))
    park = np.minimum(park, np.minimum(rect(x, z, 44, -7, 28, 15), rect(x, z, 23, -7, 20, 8)))
    free = np.minimum(np.minimum(np.minimum(lane - 3.8, road - 4.4), plots - 0.8), park)
    fence = np.abs(rect(x, z, 0, 2, 172, 128))
    keep = (free > 0) & (group + 0.9 * np.exp(-fence / 1.5) + 0.5 * np.exp(-free / 1.2) > 0.55)
    put(x[keep], z[keep], 4, rng.uniform(0.4, 0.95, keep.sum()))
    data = np.array(rows, np.float32)
    data = data[np.argsort(data[:, 5], kind='stable')]
    open(f'{SCRATCH}/plants.bin', 'wb').write(data.tobytes())
    print('plants', [int((data[:, 5] == k).sum()) for k in range(5)])


if __name__ == '__main__':
    what = sys.argv[3:] or ['near', 'far', 'mesh', 'plants']
    for name in what:
        globals()[name]()
