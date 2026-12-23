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
FAR = 14336.0  # width of the whole island map
FAR_AT = (-1000.0, -1600.0)  # its middle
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


def shore(x, z):
    """About how far a place is from the sea, m. Negative in the water."""
    u, v = (x - FAR_AT[0]) / CELL + 512, (z - FAR_AT[1]) / CELL + 512
    # The main island in the south, the long arm in the west and the cape with the launch pad.
    south = z + 215 + 0.05 * np.abs(x) + 130 * np.sin(x / 800 + 0.6) - 75
    west = 1900 - np.hypot((x + 4300) * 0.8, (z + 2100) * 0.72)
    cape = 330 - np.hypot(np.maximum(np.abs(x + 1500) - 1300, 0), (z + 3080) * (1 + 0 * x))
    isle = 90 - np.hypot(x - 1750, (z + 2400) * 1.5)
    d = np.maximum(np.maximum(south, west), np.maximum(cape, isle))
    rough = look_up(COAST, u, v) * 60 + look_up(COAST, u * 5.3, v * 5.3) * 26
    near_land = np.exp(-((np.hypot(x, z + 60) / 300) ** 4))
    return d + rough * (1 - 0.75 * near_land)


def height(x, z):
    u, v = (x - FAR_AT[0]) / CELL + 512, (z - FAR_AT[1]) / CELL + 512
    d = shore(x, z)
    hills = look_up(HILLS, u, v)
    inland = smooth(150, 2600, d)
    h = 3 + 19 * smooth(0, 26, d) + inland * (70 + 90 * hills) + 5 * hills * smooth(40, 300, d)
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
ROAD = curve([(-330, 104), (-160, 92), (-60, 82), (0, 80), (90, 82), (190, 94), (330, 120)])
FENCE = (-86, -62, 86, 66)

C = lambda r, g, b: np.array([r, g, b], np.float32) / 255


def lay(color, new, share):
    share = share[..., None] if share.ndim == 2 else share
    return color * (1 - share) + new * share


def near():
    n = 4096
    step = NEAR / n
    at = (np.arange(n, dtype=np.float32) + 0.5) * step - NEAR / 2
    x, z = np.meshgrid(at, at)
    big, mid = fractal(n, 11, 4, 0.9), fractal(n, 12, 28, 0.7)
    fine, grit = fractal(n, 13, 260, 0.35), fractal(n, 14, 900, 0.1)
    wx, wz = x + mid * 0.8, z + np.roll(mid, 777, 0) * 0.8

    # Meadow: fresh and dry patches, clover, bare spots.
    color = lay(np.broadcast_to(C(86, 97, 47), (n, n, 3)).copy(), C(112, 116, 62), smooth(-0.3, 0.7, big + mid * 0.5))
    color = lay(color, C(66, 82, 38), smooth(0.05, 0.75, np.roll(big, 1500, 1) + mid * 0.6) * 0.75)
    color = lay(color, C(146, 137, 86), smooth(0.35, 0.95, np.roll(big, 900, 0) + np.roll(mid, 300, 1) * 0.7) * 0.55)
    color = lay(color, C(120, 101, 72), smooth(0.75, 1.1, np.roll(mid, 1200, 0) + fine * 0.5) * 0.5)
    grass = np.ones((n, n), np.float32)

    # The neighbours' fields, each with its own colour and rows.
    d = rect(x, z, 0, 2, 176, 132)
    outside = smooth(2, 5, d)
    names = [((-256, -256, -92, -40), C(104, 119, 52), 0.3, 0.2), ((-256, -40, -92, 84), C(126, 121, 66), 1.2, 0.5), ((92, -256, 256, -30), C(82, 104, 44), 0.6, 0.25), ((92, -30, 256, 86), C(98, 112, 50), -0.4, 0.3), ((-256, 100, 20, 256), C(133, 112, 76), 0.12, 0.9), ((20, 100, 256, 256), C(92, 110, 46), 0.9, 0.3)]
    for (x0, z0, x1, z1), tint, turn, rows in names:
        inside = smooth(0, 3, np.minimum(np.minimum(wx - x0, x1 - wx), np.minimum(wz - z0, z1 - wz))) * outside
        along = x * np.cos(turn) + z * np.sin(turn) + mid * 0.6
        row = 0.5 + 0.5 * np.sin(along * 2 * np.pi / 2.4)
        color = lay(color, tint * (1 + 0.16 * (big + mid * 0.6)[..., None]) * (1 - rows * 0.22 * row)[..., None], inside * 0.86)

    # Worn ground around everything that is used.
    lane, road = line(x + mid * 0.12, z + mid * 0.12, LANE), line(x, z, ROAD)
    plots = np.min([rect(x, z, *p, *PLOT, 1.5) for p in PLOTS], axis=0)
    used = np.minimum(np.minimum(lane - 3.1, road - 3.6), plots)
    worn = smooth(3.2, -0.2, used + mid * 2.2 + fine * 1.0)
    color = lay(color, C(139, 122, 92), worn * 0.8)
    grass *= 1 - worn * 0.8

    # Compacted gravel on the four plots.
    gravel = smooth(0.5, -0.5, plots + fine * 0.8 + mid * 0.5)
    stone = lay(np.broadcast_to(C(158, 149, 131), (n, n, 3)), C(133, 122, 103), smooth(-0.4, 0.8, mid + big * 0.5))
    stone = stone * (1 + 0.16 * grit + 0.08 * fine)[..., None]
    color = lay(color, stone, gravel)
    grass *= 1 - gravel
    # Weeds come back on the plots nobody uses.
    for i in (0, 3):
        inside = smooth(1, -3, rect(x, z, *PLOTS[i], *PLOT, 1.5))
        weeds = inside * smooth(0.35, 0.75, fine * 0.8 + np.roll(mid, 500, 1) * 0.9 + smooth(9, 0, -rect(x, z, *PLOTS[i], *PLOT)) * 0.35)
        color = lay(color, C(96, 104, 55), weeds * 0.75)
        grass = np.maximum(grass, weeds * 0.7)

    # Asphalt: the public road and the lane.
    asphalt = np.minimum(road - 3.3, lane - 2.9)
    share = smooth(0.12, -0.12, asphalt + fine * 0.16 + np.maximum(mid, 0) * 0.05)
    tar = np.broadcast_to(C(86, 85, 83), (n, n, 3)) * (1 + 0.10 * mid + 0.10 * grit + 0.06 * fine)[..., None]
    # Where wheels run the surface is polished and darker, the edges are dusty.
    for d, half in ((road, 1.65), (lane, 1.45)):
        wheel = np.exp(-(((np.abs(d - half) - 0.85) / 0.35) ** 2)) + np.exp(-(((d - 0.75) / 0.3) ** 2)) * 0.6
        tar = lay(tar, C(68, 67, 66), smooth(0.2, 1, wheel) * 0.4 * smooth(6, 2, d))
    cracks = smooth(0.030, 0.008, np.abs(np.roll(mid, 2000, 0) + 0.25 * fine)) * smooth(0, 0.6, np.roll(big, 700, 0))
    tar = lay(tar, C(38, 37, 36), cracks * 0.65)
    patch = np.min([rect(x, z, a, b, w, h) for a, b, w, h in ((0.9, 31, 2.3, 6), (-1.2, -21, 2.0, 3.4), (60, 82.3, 9, 2.4), (-90, 85, 5, 2.6))], axis=0)
    tar = lay(tar, C(60, 60, 61), smooth(0.05, -0.05, patch) * 0.8)
    tar = lay(tar, C(130, 121, 103), smooth(-0.9, 0, asphalt + mid * 0.4) * 0.5)
    color = lay(color, tar, share)
    grass *= 1 - share
    # Paint: a broken line in the middle of the road, and its edges.
    x_along = np.mod(x + 3, 9.0)
    middle = smooth(0.09, 0.05, road) * smooth(0, 0.1, np.minimum(x_along, 3.0 - x_along)) * (np.abs(x) > 7)
    edge = smooth(0.08, 0.04, np.abs(road - 2.95)) * (np.abs(x) > 6)
    color = lay(color, C(214, 210, 198), np.maximum(middle, edge) * smooth(1.1, 0.1, fine + 0.6 * mid) * 0.85)

    # Concrete: the apron and floor of the hall, the office with its terrace and car park.
    slabs = [((44, -7, 26, 13), 4.33), ((44, -32, 27, 37), 5.0), ((-52, 24, 31, 17), 3.0), ((23, -7, 18, 6), 4.0)]
    for (cx, cz, w, h), size in slabs:
        inside = smooth(0.08, -0.08, rect(x, z, cx, cz, w, h, 0.15) + fine * 0.05)
        joint = np.minimum(np.abs(np.mod(x - cx + size / 2 + w * 5, size) - size / 2), np.abs(np.mod(z - cz + size / 2 + h * 5, size) - size / 2))
        cell = np.floor((x - cx + w * 5) / size + 0.5) * 7.13 + np.floor((z - cz + h * 5) / size + 0.5) * 3.71
        tone = 0.94 + 0.10 * np.mod(np.sin(cell) * 43758.5, 1)
        slab = np.broadcast_to(C(171, 167, 157), (n, n, 3)) * (tone * (1 + 0.07 * mid + 0.05 * fine + 0.05 * grit))[..., None]
        slab = lay(slab, C(88, 85, 79), smooth(0.055, 0.02, joint) * 0.75)
        slab = lay(slab, C(116, 110, 99), smooth(0.1, 0.9, np.roll(mid, 900, 1) + 0.6 * np.roll(big, 300, 0)) * 0.5)
        color = lay(color, slab, inside)
        grass *= 1 - inside
    # Tyre marks from the lane into the hall.
    turn = curve([(1, 14), (4, -1), (16, -7), (30, -7.5), (41, -11), (43, -16)])
    d = line(x, z, turn)
    marks = np.exp(-(((d - 0.95) / 0.17) ** 2)) * smooth(-0.8, 0.8, mid + fine * 0.6 + 0.4)
    color = lay(color, C(58, 56, 53), marks * 0.42)
    # A yellow line where the door of the hall runs, and the bays of the car park.
    yellow = smooth(0.09, 0.05, np.abs(rect(x, z, 44, -6.5, 21, 9.5, 0.3)))
    color = lay(color, C(206, 163, 58), yellow * smooth(1.0, 0.0, fine + 0.5 * mid) * 0.8)
    park = smooth(0.1, -0.1, rect(x, z, -34, 41.5, 27, 11, 0.3) + fine * 0.1)
    color = lay(color, np.broadcast_to(C(98, 96, 93), (n, n, 3)) * (1 + 0.10 * mid + 0.10 * grit)[..., None], park)
    grass *= 1 - park
    link = smooth(0.1, -0.1, rect(x, z, -11, 40, 20, 5.6, 0.2) + fine * 0.1)
    color = lay(color, np.broadcast_to(C(98, 96, 93), (n, n, 3)) * (1 + 0.10 * mid + 0.10 * grit)[..., None], link)
    grass *= 1 - link
    bays = np.abs(np.mod(x + 47.5 + 1.35, 2.7) - 1.35)
    color = lay(color, C(208, 205, 196), smooth(0.075, 0.035, bays) * (np.abs(z - 44) < 2.5) * (np.abs(x + 34) < 13.4) * 0.8)
    # The path people made by walking from the office to the hall.
    path = line(wx, wz, curve([(-36, 16), (-20, 6), (-4, -3), (10, -6), (20, -7)]))
    walked = smooth(0.85, 0.25, path + fine * 0.35) * (1 - share)
    color = lay(color, C(151, 133, 103), walked * 0.7 * grass)
    grass *= 1 - walked * 0.7

    # Grass is never even: small tufts and dead stalks.
    color *= (1 + grass * (0.20 * fine + 0.20 * grit + 0.10 * mid))[..., None]
    rock = smooth(0.55, 1.1, slope_of(x, z, step)) * grass
    color = lay(color, C(92, 82, 70) * (1 + 0.3 * mid + 0.2 * fine)[..., None], rock)
    save(np.dstack([color, grass]), f'{OUT}/ground.webp', 66)


def slope_of(x, z, step):
    h = height(x, z)
    a, b = np.gradient(h, step)
    return np.hypot(a, b)


def far():
    n = 4096
    step = FAR / n
    at = (np.arange(n, dtype=np.float32) + 0.5) * step - FAR / 2
    x, z = np.meshgrid(at + FAR_AT[0], at + FAR_AT[1])
    d, h = shore(x, z), height(x, z)
    a, b = np.gradient(h, step)
    slope = np.hypot(a, b)
    big, mid, fine = fractal(n, 21, 8, 0.8), fractal(n, 22, 70, 0.6), fractal(n, 23, 500, 0.3)

    # Small fields with dark hedges between them, as on the islands of the Azores.
    rng = np.random.default_rng(5)
    count = 9000
    px = rng.uniform(at[0], at[-1], count) + FAR_AT[0]
    pz = rng.uniform(at[0], at[-1], count) + FAR_AT[1]
    from scipy.spatial import cKDTree
    tree = cKDTree(np.c_[px * 0.72 + pz * 0.2, pz])
    wx, wz = x + mid * 9, z + np.roll(mid, 900, 0) * 9
    dist, idx = tree.query(np.c_[(wx * 0.72 + wz * 0.2).ravel(), wz.ravel()], k=2, workers=-1)
    idx = idx[:, 0].reshape(n, n)
    border = (dist[:, 1] - dist[:, 0]).reshape(n, n).astype(np.float32)
    tints = np.array([[98, 116, 52], [86, 108, 46], [118, 125, 66], [104, 121, 55], [76, 100, 44], [134, 128, 78], [92, 113, 50], [139, 119, 84]], np.float32) / 255
    field = tints[rng.integers(0, len(tints), count)] * rng.uniform(0.9, 1.1, (count, 1)).astype(np.float32)
    color = field[idx] * (1 + 0.12 * mid + 0.10 * fine)[..., None]
    hedge = smooth(9, 5, border + fine * 2)
    color = lay(color, C(46, 60, 32) * (1 + 0.3 * fine)[..., None], hedge * 0.85)
    # Woods on the slopes, heath and bare rock higher up.
    wood = smooth(0.1, 0.3, big * 0.8 + mid * 0.35 + smooth(0.12, 0.4, slope) * 0.9 - 0.35) * smooth(20, 60, d)
    color = lay(color, C(44, 59, 32) * (1 + 0.45 * fine + 0.25 * mid)[..., None], wood * 0.95)
    heath = smooth(330, 520, h + 70 * mid)
    color = lay(color, C(92, 88, 58) * (1 + 0.25 * mid + 0.15 * fine)[..., None], heath)
    rock = np.maximum(smooth(640, 860, h + 120 * mid), smooth(0.75, 1.3, slope + 0.2 * fine))
    color = lay(color, C(84, 74, 66) * (1 + 0.3 * mid + 0.25 * fine)[..., None], rock)
    # Dark lava along the sea, with a few lighter beaches.
    coast = smooth(26, 8, d + mid * 9)
    color = lay(color, C(70, 64, 58) * (1 + 0.3 * mid + 0.3 * fine)[..., None], coast)
    beach = smooth(0.25, 0.5, np.roll(big, 1111, 1)) * smooth(34, 20, d + mid * 5)
    color = lay(color, C(168, 150, 118), beach * 0.8)
    # The spaceport: sandy ground, roads, the pad.
    r = np.maximum(np.abs(x - PAD[0]) * 0.6, np.abs(z - PAD[1]))
    sand = smooth(215, 150, r + mid * 28) * (d > 4)
    color = lay(color, C(134, 126, 92) * (1 + 0.16 * mid + 0.12 * fine)[..., None], sand * 0.8)
    ways = [curve([(PAD[0], PAD[1] + 40), (PAD[0] - 120, PAD[1] + 45), (PAD[0] - 420, PAD[1] + 20), (-1500, -3060), (-2600, -2900), (-3300, -2300)]), curve([(PAD[0] - 80, PAD[1] - 90), (PAD[0] + 80, PAD[1] - 90), (PAD[0] + 90, PAD[1] + 40), (PAD[0], PAD[1] + 42)]), curve([(-3300, -2300), (-3200, -1100), (-2600, -200), (-1500, 160), (-600, 150), (-330, 104)]), curve([(330, 120), (900, 260), (1700, 300), (2600, 700)])]
    for way in ways:
        color = lay(color, C(126, 122, 114), smooth(5.5, 2.5, line(x, z, way)) * (d > 0))
    apron = rect(x, z, *PAD, 128, 84)
    color = lay(color, C(160, 155, 144) * (1 + 0.08 * fine)[..., None], smooth(3, -3, apron))
    # A village with white walls and red roofs west of the bay.
    village = np.hypot(x + 2750, z + 420)
    dots = fractal(n, 31, 420, 0.0)
    color = lay(color, C(206, 198, 186), (dots > 0.75) * smooth(330, 200, village + mid * 60) * (d > 25))
    color = lay(color, C(158, 92, 66), (np.roll(dots, 1, 0) > 0.95) * smooth(330, 200, village + mid * 60) * (d > 25))
    # The far map carries how deep the water is instead of how much grass grows.
    color = lay(color, C(60, 66, 60), smooth(-25, -60, d))
    alpha = np.where(d > 0, 0.5 + 0.5 * (1 - np.maximum(rock, coast)), 0.5 * np.exp(d / 90))
    save(np.dstack([color, alpha]), f'{OUT}/island.webp', 62)


def save(picture, path, quality):
    image = Image.fromarray((np.clip(picture, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    image.save(path, quality=quality, method=4, exact=True, alpha_quality=80)
    image.convert('RGB').resize((1400, 1400), Image.LANCZOS).save(f"{SCRATCH}/{path.split('/')[-1]}.jpg")
    print(path)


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
    open(f'{OUT}/plants.bin', 'wb').write(data.tobytes())
    print('plants', [int((data[:, 5] == k).sum()) for k in range(5)])


if __name__ == '__main__':
    what = sys.argv[3:] or ['near', 'far', 'mesh', 'plants']
    for name in what:
        globals()[name]()
