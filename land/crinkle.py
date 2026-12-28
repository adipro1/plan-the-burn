"""Makes public/crinkle.webp: insulating foil as a normal map that repeats. Red and green are the
slope, blue is how close a point lies to a crease.

Real foil hangs loosely: long creases with a sharp back that fade out softly to both sides, and
between them wide calm bulges. Many small patches of the same size would look like stone.

    python3 land/crinkle.py
"""

import numpy as np
from PIL import Image

SIZE = 512
SMOOTH = 2  # Drawn larger and made smaller, for soft edges.
N = SIZE * SMOOTH
random = np.random.default_rng(21)
y, x = np.mgrid[0:N, 0:N] / N
wrap = lambda d: d - np.round(d)


def bulges(high, count):
    """Slow waves that repeat, about -1 to 1."""
    total = np.zeros((N, N))
    for _ in range(count):
        a, b = random.integers(-high, high + 1, 2)
        total += np.sin(2 * np.pi * (a * x + b * y + random.random())) / max(1, np.hypot(a, b))
    return total


height = 0.011 * bulges(3, 26)
near = np.zeros((N, N))
# How many creases, their half length, their width and how high they stand.
for count, long_, wide, high in (
    (17, 0.46, 0.06, 0.0135),
    (44, 0.26, 0.03, 0.0066),
    (150, 0.13, 0.013, 0.0024),
):
    for k in range(count):
        # Most creases hang down or run from corner to corner.
        turn = random.choice([0.5, 0.25, 0.8, 0.02]) * np.pi + random.normal(0, 0.22)
        u, v = wrap(x - random.random()), wrap(y - random.random())
        half = long_ * random.uniform(0.55, 1)
        along = (u * np.cos(turn) + v * np.sin(turn)) / half
        # A crease bends a little, and it gets wider towards its end.
        across = v * np.cos(turn) - u * np.sin(turn) + half * random.normal(0, 0.16) * along**2
        fade = np.clip(1 - along**2, 0, 1) ** 1.5
        width = wide * random.uniform(0.6, 1.3) * (0.55 + 0.6 * np.abs(along).clip(0, 1))
        ridge = np.exp(-np.sqrt((across / width) ** 2 + 0.012))
        height += (1 if random.random() < 0.7 else -1) * high * fade * ridge
        near = np.maximum(near, fade * np.exp(-np.abs(across) / (0.14 * width + 0.002)) * high / 0.0135)

slope = np.stack([np.roll(height, -1, a) - np.roll(height, 1, a) for a in (1, 0)], -1) * N / 2
print("steepness", np.abs(slope).mean(), np.percentile(np.abs(slope), 99))
slope = np.tanh(slope / 0.42) * 0.5
picture = np.dstack([slope + 0.5, near]).clip(0, 1)
picture = picture.reshape(SIZE, SMOOTH, SIZE, SMOOTH, 3).mean((1, 3))
Image.fromarray((picture * 255).round().astype("uint8")).save(
    "public/crinkle.webp", quality=92, method=6
)
