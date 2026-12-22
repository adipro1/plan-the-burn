"""Makes public/foil.webp: the dents of crumpled foil as a small seamless normal map.

Red and green hold the slope. The recipe is the one of the foil in the launch film: soft dents
around scattered points, with finer creases over them.

Usage: python3 -I scripts/build-foil.py <out file>
"""

import sys

import numpy as np
from PIL import Image

SIZE = 512
DENTS = 14
rng = np.random.default_rng(5)
y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE


def noise(cells):
    """Soft noise that repeats, 0 to 1."""
    grid = rng.random((cells, cells))
    u, v = x * cells, y * cells
    i, j = u.astype(int), v.astype(int)
    fu, fv = u - i, v - j
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    at = lambda a, b: grid[(j + b) % cells, (i + a) % cells]
    return (at(0, 0) * (1 - fu) + at(1, 0) * fu) * (1 - fv) + (at(0, 1) * (1 - fu) + at(1, 1) * fu) * fv


def layers(first):
    return sum(noise(first * 2**k) * 0.6**k for k in range(4))


# The distance to the nearest of many points, on a warped sheet.
u, v = (x + 0.05 * layers(5)) * DENTS, (y + 0.05 * layers(5)) * DENTS
points = rng.random((DENTS, DENTS, 2))
i, j = np.floor(u).astype(int), np.floor(v).astype(int)
near = np.full((SIZE, SIZE), 9.0)
for a in (-1, 0, 1):
    for b in (-1, 0, 1):
        p = points[(j + b) % DENTS, (i + a) % DENTS]
        near = np.minimum(near, np.hypot(i + a + p[..., 0] - u, j + b + p[..., 1] - v))
height = near + 0.5 * layers(28)

for axis in (0, 1, 0, 1):
    # A little blur, over the seams too.
    height = (np.roll(height, 1, axis) + 2 * height + np.roll(height, -1, axis)) / 4
slope = np.stack([np.roll(height, -1, axis) - np.roll(height, 1, axis) for axis in (1, 0)], -1)
slope = np.tanh(slope / slope.std() * 0.42)
picture = np.dstack([slope * 0.5 + 0.5, np.full((SIZE, SIZE), 0.5)])
Image.fromarray((picture * 255).astype(np.uint8)).save(sys.argv[1], quality=80, method=6)
