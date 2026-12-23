"""Makes the fair weather clouds: four clouds, each seen from the side and from above.

Every cloud is a real block of mist in a box, and the light through it is worked out for six
directions, so the game can light it from anywhere without doing that work itself.

python3 clouds.py <out folder>
"""
import sys

sys.path[:0] = ['/tmp/film/py']
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

OUT = sys.argv[1]
rng = np.random.default_rng(11)
# Across, up, deep. The box is twice as wide as it is high.
NX, NY, NZ = 384, 192, 256


def noise(cells, octaves, fade=0.55):
    out = np.zeros((NX, NY, NZ), np.float32)
    strength = 1.0
    for _ in range(octaves):
        shape = [max(2, int(np.ceil(cells * n / NY))) for n in (NX, NY, NZ)]
        grid = rng.random([s + 3 for s in shape]).astype(np.float32)
        big = zoom(grid, [n / s for n, s in zip((NX, NY, NZ), shape)], order=1 if cells > 40 else 3)
        out += strength * big[:NX, :NY, :NZ]
        strength *= fade
        cells *= 2.03
    lo, hi = np.percentile(out[::4, ::4, ::4], (1, 99))
    return np.clip((out - lo) / (hi - lo), 0, 1)


def cloud(k):
    x = np.linspace(-2, 2, NX, dtype=np.float32)[:, None, None]
    y = np.linspace(0, 2, NY, dtype=np.float32)[None, :, None]
    z = np.linspace(-1.33, 1.33, NZ, dtype=np.float32)[None, None, :]
    foot = 0.26
    body = np.full((NX, NY, NZ), -3.0, np.float32)
    # Towers of warm air: a few large ones, with smaller heads that grow out of them.
    towers = [(rng.uniform(-1.05, 1.05), rng.uniform(-0.42, 0.42), rng.uniform(0.34, 0.6)) for _ in range(5 + k % 3)]
    for tx, tz, size in towers:
        tall = size * rng.uniform(0.75, 1.5) * (1.15 - 0.45 * abs(tx))
        for i in range(11):
            up = rng.random() ** 0.8
            r = size * (0.78 - 0.42 * up) * rng.uniform(0.7, 1.1)
            cx = tx + rng.normal(0, 0.26) * size * 1.5
            cz = tz + rng.normal(0, 0.24) * size * 1.4
            cy = foot + 0.10 + up * tall
            d = 1 - np.sqrt((x - cx) ** 2 + ((y - cy) * 1.12) ** 2 + (z - cz) ** 2) / r
            body = np.maximum(body, d)
    curls = 1 - np.abs(noise(5, 5, 0.58) * 2 - 1)
    wisps = noise(9, 5, 0.66)
    shape = body + (curls - 0.62) * 0.75 + (wisps - 0.5) * 0.62
    # The foot is nearly flat: there the mist begins, at one height for the whole cloud.
    ripple = foot + (noise(4, 2)[:, :1, :] - 0.5) * 0.09
    shape = shape * 2.6
    density = np.clip(shape, 0, 1) * np.clip((y - ripple) / 0.10, 0, 1)
    away = np.sqrt((x / 1.95) ** 2 + (z / 1.3) ** 2)
    density *= np.clip((1.0 - away) * 7, 0, 1) * np.clip((1.97 - y) * 8, 0, 1)
    return density.astype(np.float32)


def through(thick, axis, back):
    """Light that arrives from one side. The second part has bounced around in the mist."""
    t = np.flip(thick, axis) if back else thick
    before = np.cumsum(t, axis) - t * 0.5
    light = 0.50 * np.exp(-before) + 0.32 * np.exp(-before * 0.28) + 0.18 * np.exp(-before * 0.07)
    return np.flip(light, axis) if back else light


def seen(thick, axis, sides):
    """What the eye sees looking along an axis from its far end, lit from each side."""
    flip = np.flip(thick, axis)
    left = np.flip(np.exp(-(np.cumsum(flip, axis) - flip * 0.5)), axis) * (1 - np.exp(-thick))
    total = left.sum(axis)
    cover = 1 - np.exp(-thick.sum(axis))
    out = []
    for s in sides:
        p = (left * s).sum(axis) / np.maximum(total, 1e-4)
        # Nothing dark may show at the rim, so the light spreads out past it.
        w = gaussian_filter((total > 0.02).astype(np.float32), 5)
        soft = gaussian_filter(np.where(total > 0.02, p, 0), 5) / np.maximum(w, 1e-3)
        out.append(np.where(total > 0.02, p, soft))
    return out, cover


def picture(p, size):
    p = np.flipud(p.T)
    return np.clip(zoom(p, (size[1] / p.shape[0], size[0] / p.shape[1]), order=1), 0, 1)


def main():
    a, b = [], []
    for k in range(4):
        step = 2 / NY
        thick = cloud(k) * step * 15
        # Towards +x, -x, +y, -y, +z, -z: light from there.
        light = [through(thick, ax, back) for ax in (0, 1, 2) for back in (True, False)]
        rows = []
        for axis in (2, 1):
            sides, cover = seen(thick, axis, light)
            right, left, top, low, front, back = sides
            if axis == 1:
                # From above: up in the picture is north (-z), and the eye is at the top.
                top, low, front, back = back, front, top, low
                sides = [right, left, top, low, front, back]
                pics = [picture(np.flip(p, 1), (512, 256)) for p in (*sides, cover)]
            else:
                pics = [picture(p, (512, 256)) for p in (right, left, top, low, front, back, cover)]
            rows.append(pics)
        a.append(np.vstack([np.dstack([r[0], r[1], r[2], r[6]]) for r in rows]))
        b.append(np.vstack([np.dstack([r[3], r[4], r[5]]) for r in rows]))
        print('cloud', k, flush=True)
    # Two clouds side by side, each with its view from above under it.
    join = lambda s: np.vstack([np.hstack(s[:2]), np.hstack(s[2:])])
    Image.fromarray((join(a) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/clouds-a.webp', quality=88, exact=True)
    Image.fromarray((join(b) * 255).astype(np.uint8), 'RGB').save(f'{OUT}/clouds-b.webp', quality=86)


main()
