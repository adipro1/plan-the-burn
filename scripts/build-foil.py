"""Makes public/foil.webp: the creases of crumpled foil as a small seamless normal map.

Red and green hold the slope. Foil breaks into flat facets with sharp folds, so the picture is
made of cells that are each tilted their own way, in four sizes.

Usage: python3 -I scripts/build-foil.py <out file>
"""

import sys

import numpy as np
from PIL import Image

SIZE = 512
rng = np.random.default_rng(5)
y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
slope = np.zeros((SIZE, SIZE, 2))
for cells, strength in ((9, 0.55), (19, 0.5), (41, 0.36), (90, 0.2)):
    # One random point and one random tilt in every field of a grid that repeats.
    points, tilts = rng.random((cells, cells, 2)), rng.normal(0, 1, (cells, cells, 2))
    bend = 0.35 / cells
    u = x + bend * np.sin(2 * np.pi * (y * cells // 3 + rng.random()))
    v = y + bend * np.sin(2 * np.pi * (x * cells // 4 + rng.random()))
    i, j = np.floor(u * cells).astype(int), np.floor(v * cells).astype(int)
    near, tilt = np.full((SIZE, SIZE), 9.0), np.zeros((SIZE, SIZE, 2))
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            p = points[(j + dj) % cells, (i + di) % cells]
            d = np.hypot((i + di + p[..., 0]) - u * cells, ((j + dj + p[..., 1]) - v * cells) * 1.0)
            closer = d < near
            near = np.where(closer, d, near)
            # A facet is not quite flat: it bulges away from its middle.
            own = tilts[(j + dj) % cells, (i + di) % cells] + 0.9 * np.stack([(i + di + p[..., 0]) - u * cells, (j + dj + p[..., 1]) - v * cells], -1)
            tilt = np.where(closer[..., None], own, tilt)
    slope += tilt * strength
slope = np.tanh(slope * 0.62)
picture = np.dstack([slope * 0.5 + 0.5, np.full((SIZE, SIZE), 0.5)])
Image.fromarray((picture * 255).astype(np.uint8)).save(sys.argv[1], quality=82, method=6)
