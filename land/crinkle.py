"""Makes public/crinkle.webp: crumpled foil as a normal map that repeats. Red and green are the
slope, blue is how deep in a crease a point lies. Foil that was folded many times: long creases
that cross and fade, with almost flat faces between them.

    python3 land/crinkle.py
"""

import numpy as np
from PIL import Image

SIZE = 512
SMOOTH = 2  # Drawn larger and made smaller, for soft edges.
N = SIZE * SMOOTH
TURN = 2 * np.pi
random = np.random.default_rng(12)
y, x = np.mgrid[0:N, 0:N] / N


def soft(low, high, count):
    """Slow waves that repeat, about -1 to 1."""
    total = np.zeros((N, N))
    for _ in range(count):
        a, b = random.integers(-high, high + 1, 2)
        if abs(a) + abs(b) < low:
            a = low
        total += np.sin(TURN * (a * x + b * y + random.random()))
    return total / np.sqrt(count)


slope = np.zeros((N, N, 2))
crease = np.zeros((N, N))
for folds, coarse, fine, strength, sharp in ((9, 1, 3, 0.42, 9), (20, 3, 8, 0.24, 7), (30, 8, 19, 0.12, 4)):
    for _ in range(folds):
        while True:
            a, b = random.integers(-fine, fine + 1, 2)
            size = np.hypot(a, b)
            if coarse <= size <= fine:
                break
        # The fold wanders, and it only runs across a part of the sheet.
        wave = np.sin(TURN * (a * x + b * y + random.random()) + 1.1 * soft(1, 3, 4))
        here = np.clip(0.35 + 0.9 * soft(1, 3, 4), 0, 1.3)
        side = np.tanh(wave * sharp) * here * strength
        slope[..., 0] += side * a / size
        slope[..., 1] += side * b / size
        crease = np.maximum(crease, np.exp(-np.abs(wave) * sharp * 2.2) * here * strength * 1.7)

picture = np.dstack([slope * 0.36 + 0.5, crease]).clip(0, 1)
picture = picture.reshape(SIZE, SMOOTH, SIZE, SMOOTH, 3).mean((1, 3))
Image.fromarray((picture * 255).round().astype("uint8")).save(
    "public/crinkle.webp", quality=88, method=6
)
