"""Makes the two repeating pictures that all rocket parts wear. The shapes themselves are made in the
browser by src/render/rocket, so that a tank can have any length without stretching.

public/rocket/skin.webp  one ring of tank skin, 1.2 m by 1.2 m: red and green are the slope,
                         blue is how much dirt sits in the seams (255 is clean)
public/rocket/wear.webp  red: fine grain, green: streaks that run down, blue: patches of frost

    python3 land/rocket_parts.py
"""

import numpy as np
from PIL import Image

random = np.random.default_rng(8)


def grid(size):
    y, x = np.mgrid[0:size, 0:size] / size
    return x, y


wrap = lambda d: d - np.round(d)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def noise(size, wide, high, rough=0.5):
    """Repeating noise. wide and high say how coarse it is, rough how strong the fine parts are."""
    f = np.fft.fft2(random.standard_normal((size, size)))
    ky, kx = np.meshgrid(np.fft.fftfreq(size) * size, np.fft.fftfreq(size) * size, indexing="ij")
    k = np.sqrt((kx / wide) ** 2 + (ky / high) ** 2)
    v = np.fft.ifft2(f / (1 + k ** (1 + 2 * (1 - rough)) * 1.0) * (k > 0)).real
    low, top = np.percentile(v, (0.5, 99.5))
    return ((v - low) / (top - low)).clip(0, 1)


def skin():
    size, over = 1024, 2
    n = size * over
    x, y = grid(n)
    metres = 1.2
    height = np.zeros((n, n))  # metres
    dirt = np.zeros((n, n))
    # Thin sheet is never quite flat between its ribs: two plates side by side, each a soft pillow.
    plate = np.abs(wrap(x * 2)) * 2  # 1 at the middle between two upright seams
    ring = np.abs(wrap(y)) * 2
    height += 0.0011 * smooth(0, 0.35, plate) * smooth(0, 0.3, ring)
    height += 0.0016 * (noise(n, 3, 2.2, 0.0) - 0.5)
    # The ring weld: a groove on both sides of a low bead with small scales.
    d = np.abs(wrap(y)) * metres
    scales = 0.5 + 0.5 * np.cos(2 * np.pi * x * 150 + 1.2 * np.cos(np.clip(d / 0.006, 0, 1) * 1.6))
    height += np.where(d < 0.006, 0.0011 * np.sqrt(np.clip(1 - (d / 0.006) ** 2, 0, 1)) * (0.8 + 0.2 * scales), 0)
    height -= 0.0006 * np.exp(-(((d - 0.0085) / 0.0022) ** 2))
    dirt += 0.85 * np.exp(-(((d - 0.0078) / 0.0026) ** 2)) + 0.2 * np.exp(-((d / 0.02) ** 2))
    # Upright seams: a fine gap.
    d = np.abs(wrap(x * 2)) / 2 * metres
    height -= 0.0008 * np.exp(-((d / 0.0022) ** 2))
    dirt += 0.7 * np.exp(-((d / 0.002) ** 2))
    # Two rows of flush rivets above and below the ring, one row beside every upright seam.
    def rivets(u, v, r=0.0042):
        far = np.hypot(u, v)
        rim = np.exp(-(((far - r) / 0.001) ** 2))
        return -0.00028 * rim + 0.0002 * (far < r), 0.42 * rim

    many = 40
    for at in (0.028, 0.052):
        h, s = rivets(wrap(x * many + (at > 0.04) * 0.5) / many * metres, np.abs(wrap(y)) * metres - at)
        height += h
        dirt += s
    h, s = rivets(np.abs(wrap(x * 2)) / 2 * metres - 0.02, wrap(y * many) / many * metres)
    keep = np.abs(wrap(y)) * metres > 0.075
    height += h * keep
    dirt += s * keep
    slope = np.stack([np.roll(height, -1, a) - np.roll(height, 1, a) for a in (1, 0)], -1) * n / 2 / metres
    slope = np.tanh(slope / 0.35) * 0.5 + 0.5
    # +v points up in the game, pictures run down.
    picture = np.dstack([slope[..., 0], 1 - slope[..., 1], 1 - dirt.clip(0, 1)])
    return picture.reshape(size, over, size, over, 3).mean((1, 3))


def wear():
    size = 512
    grain = noise(size, 26, 26, 0.75)
    streaks = 0.65 * noise(size, 34, 1.3, 0.55) + 0.35 * noise(size, 70, 2.5, 0.6)
    streaks = (streaks - streaks.min()) / np.ptp(streaks)
    frost = 0.6 * noise(size, 5, 4, 0.5) + 0.4 * noise(size, 22, 14, 0.75)
    frost = (frost - frost.min()) / np.ptp(frost)
    return np.dstack([grain, streaks, frost])


for name, make, quality in (("skin", skin, 90), ("wear", wear, 84)):
    picture = (make().clip(0, 1) * 255).round().astype("uint8")
    Image.fromarray(picture).save(f"public/rocket/{name}.webp", quality=quality, method=6)
