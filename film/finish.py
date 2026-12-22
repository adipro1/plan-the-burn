"""Turns the rendered frames into the film: glow, cloud at the start of the climb, vignette, grain.

python3 finish.py <folder with s1_001.png ...> <out folder> [frames...]
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

SHOTS = ((1, 1, 34), (2, 35, 101), (3, 102, 148), (4, 149, 216))
# How much of the brightest light spreads: the fire shots more than the ones in space.
GLOW = {1: 0.34, 2: 0.30, 3: 0.26, 4: 0.20}


def blur(img, r):
    return np.asarray(Image.fromarray(img).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255


def clouds(width, height, seed):
    """Soft cloud texture, 0 to 1."""
    rng = np.random.default_rng(seed)
    total = np.zeros((height, width), np.float32)
    for k, cells in enumerate((3, 6, 12, 24)):
        small = Image.fromarray((rng.random((cells, cells * 2)) * 255).astype(np.uint8))
        total += np.asarray(small.resize((width, height), Image.BICUBIC), np.float32) / 255 / 2**k
    return (total - total.min()) / np.ptp(total)


def finish(source, frame):
    shot = next(s for s, a, b in SHOTS if a <= frame <= b)
    img = Image.open(f'{source}/s{shot}_{frame:03d}.png').convert('RGB')
    w, h = img.size
    pic = np.asarray(img, np.float32) / 255
    # Glow, worked out at a quarter of the size.
    small = np.asarray(img.resize((w // 4, h // 4), Image.BOX), np.float32) / 255
    light = small.min(axis=2, keepdims=True)
    hot = (small * np.clip((light - 0.86) / 0.12, 0, 1) * 255).astype(np.uint8) if shot != 4 else (small * np.clip((light - 0.95) / 0.05, 0, 1) * 255).astype(np.uint8)
    unit = w / 1280
    glow = blur(hot, 3 * unit) * 0.5 + blur(hot, 11 * unit) * 0.6 + blur(hot, 34 * unit) * 0.9
    glow *= np.array([1.0, 0.74, 0.5], np.float32) if shot != 4 else 1.0
    big = np.asarray(Image.fromarray((np.clip(glow, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    pic = 1 - (1 - pic) * (1 - np.clip(big * GLOW[shot] * 2, 0, 1))
    if shot == 3 and frame < 113:
        # The rocket leaves the cloud layer: white that tears open.
        t = (frame - 102) / 11
        fog = np.clip(clouds(w, h, 4) * 1.4 + 1.1 - 2.6 * t, 0, 1)[..., None] ** 0.8
        pic = pic * (1 - fog) + np.array([0.80, 0.82, 0.86], np.float32) * fog
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j].astype(np.float32)
    pic *= (1 - 0.16 * np.clip(x * x * 0.6 + y * y * 0.6, 0, 1.2) ** 1.5)[..., None]
    rng = np.random.default_rng(frame)
    pic += (rng.normal(0, 0.008, (h, w, 1))).astype(np.float32)
    return Image.fromarray((np.clip(pic, 0, 1) * 255 + 0.5).astype(np.uint8))


if __name__ == '__main__':
    source, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for frame in map(int, sys.argv[3:]) if len(sys.argv) > 3 else range(1, 217):
        finish(source, frame).save(f'{out}/{frame:03d}.png')
