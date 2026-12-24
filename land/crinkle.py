"""Makes public/crinkle.webp: crumpled foil as a normal map that repeats. Red and green are the
slope, blue is how deep in a crease a point lies. Flat facets with sharp edges, in three sizes.

    python3 land/crinkle.py
"""

import numpy as np
from PIL import Image

SIZE = 512
SMOOTH = 2  # Drawn larger and made smaller, for soft edges.
N = SIZE * SMOOTH
random = np.random.default_rng(7)
y, x = np.mgrid[0:N, 0:N] / N

slope = np.zeros((N, N, 2))
crease = np.zeros((N, N))
for count, strength in ((22, 0.5), (90, 0.38), (380, 0.2)):
    # Lines wander a little, because foil never folds straight.
    wx = x + sum(0.012 / k * np.sin(2 * np.pi * (k * y + random.random())) for k in (1, 3, 5))
    wy = y + sum(0.012 / k * np.sin(2 * np.pi * (k * x + random.random())) for k in (1, 2, 4))
    sites = random.random((count, 2))
    stretch = random.uniform(0.75, 1.35, count)
    first = np.full((N, N), 9.0)
    second = np.full((N, N), 9.0)
    owner = np.zeros((N, N), int)
    for i, (sx, sy) in enumerate(sites):
        dx = (wx - sx + 0.5) % 1 - 0.5
        dy = (wy - sy + 0.5) % 1 - 0.5
        far = np.hypot(dx * stretch[i], dy / stretch[i])
        nearer = far < first
        second = np.where(nearer, first, np.minimum(second, far))
        owner = np.where(nearer, i, owner)
        first = np.where(nearer, far, first)
    tilt = random.normal(0, 1, (count, 2)).clip(-1.6, 1.6) * strength
    # Each facet bends a little towards its edge.
    dx = (wx - sites[owner, 0] + 0.5) % 1 - 0.5
    dy = (wy - sites[owner, 1] + 0.5) % 1 - 0.5
    bend = strength * 1.1 * np.sqrt(count)
    slope[..., 0] += tilt[owner, 0] + dx * bend
    slope[..., 1] += tilt[owner, 1] + dy * bend
    crease = np.maximum(crease, np.exp(-(second - first) * np.sqrt(count) * 16) * strength * 1.8)

picture = np.dstack([slope * 0.36 + 0.5, crease]).clip(0, 1)
picture = picture.reshape(SIZE, SMOOTH, SIZE, SMOOTH, 3).mean((1, 3))
Image.fromarray((picture * 255).round().astype("uint8")).save(
    "public/crinkle.webp", quality=88, method=6
)
