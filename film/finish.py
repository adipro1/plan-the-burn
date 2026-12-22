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
        small = Image.fromarray((rng.random((cells, cells * width // height)) * 255).astype(np.uint8))
        total += np.asarray(small.resize((width, height), Image.BICUBIC), np.float32) / 255 / 2**k
    return (total - total.min()) / np.ptp(total)


def rolling(width, height, seed, zoom, centre=(0.5, 0.5), smear=0.05):
    """The cloud texture, seen `zoom` times smaller around `centre`, smeared like a moving camera does."""
    big = clouds(1024, 1024, seed)
    y, x = np.mgrid[0 : height // 2, 0 : width // 2].astype(np.float32) * 2 / max(width, height)
    cx, cy = centre[0] * width / max(width, height), centre[1] * height / max(width, height)
    total = np.zeros_like(x)
    for k in range(8):
        z = zoom * (1 + smear * k / 8)
        # Mirrored where it ends, so that no seam shows.
        u, v = (1022 - np.abs(1022 - ((k_ * z * 700 + 512) % 2044)) for k_ in (x - cx, y - cy))
        total += big[v.astype(int), u.astype(int)] / 8
    small = Image.fromarray((np.clip(total, 0, 1) * 255).astype(np.uint8)).resize((width, height), Image.BICUBIC)
    return np.asarray(small.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255


def tear(t, w, h, seed, strength):
    """Cloud that falls away behind the rocket. t from 0 (all white) to 1 (clear)."""
    centre = (0.47, 0.42)
    near = rolling(w, h, seed, 0.5 + 2.2 * t * t, centre, 0.5)
    far = rolling(w, h, seed + 1, 1.0 + 3.5 * t * t, centre, 0.3)
    return np.clip((near * 0.8 + far * 0.7) * 1.7 + 0.75 - 2.5 * t, 0, 1)[..., None] ** 0.8 * strength


def mist(frame, w, h):
    """Light and shade in the cloud between shots 2 and 3, so that it rushes past."""
    return 0.70 + 0.34 * rolling(w, h, 21, 0.55 * 1.085 ** (frame - 96), (0.47, 0.42), 0.35)[..., None]


def calm(pic, reach, limit):
    """Smooths faint texture and keeps edges: the noise remover draws little worms into thin dust."""
    total, weight = np.zeros_like(pic), np.zeros(pic.shape[:2] + (1,), np.float32)
    light = pic.mean(axis=2, keepdims=True)
    for dy in range(-reach, reach + 1, 2):
        for dx in range(-reach, reach + 1, 2):
            if dx * dx + dy * dy > reach * reach:
                continue
            w = np.exp(-(((np.roll(light, (dy, dx), (0, 1)) - light) / limit) ** 2))
            total += np.roll(pic, (dy, dx), (0, 1)) * w
            weight += w
    return total / weight


def finish(source, frame, width=None):
    shot = next(s for s, a, b in SHOTS if a <= frame <= b)
    img = Image.open(f'{source}/s{shot}_{frame:03d}.png').convert('RGB')
    if width and img.width != width:
        img = img.resize((width, round(img.height * width / img.width / 2) * 2), Image.LANCZOS)
    w, h = img.size
    pic = np.asarray(img, np.float32) / 255
    # Only against bands in soft gradients: video cannot keep more, and shows it on single frames.
    grain = 0.003
    if 27 < frame < 31:
        pic = calm(pic, 11, 0.05)
        if h > w:
            # On the upright version most of it lies on the dark tank at the top.
            top = np.clip((0.29 - np.arange(h) / h) / 0.03, 0, 1).astype(np.float32)[:, None, None]
            pic = pic * (1 - top) + calm(calm(pic, 15, 0.16), 15, 0.12) * top
    # Glow, worked out at a quarter of the size.
    small = np.asarray(img.resize((w // 4, h // 4), Image.BOX), np.float32) / 255
    light = small.min(axis=2, keepdims=True)
    hot = (small * np.clip((light - 0.86) / 0.12, 0, 1) * 255).astype(np.uint8) if shot != 4 else (small * np.clip((light - 0.95) / 0.05, 0, 1) * 255).astype(np.uint8)
    unit = w / 1280
    glow = blur(hot, 3 * unit) * 0.5 + blur(hot, 11 * unit) * 0.6 + blur(hot, 34 * unit) * 0.9
    glow *= np.array([1.0, 0.74, 0.5], np.float32) if shot != 4 else 1.0
    big = np.asarray(Image.fromarray((np.clip(glow, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    pic = 1 - (1 - pic) * (1 - np.clip(big * GLOW[shot] * 2, 0, 1))
    if shot == 1 and frame > 8:
        # Fire is never quite steady.
        flicker = 1 + 0.07 * float(np.random.default_rng(900 + frame).uniform(-1, 1))
        near = np.asarray(Image.fromarray((np.clip(glow * 1.6, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
        pic *= 1 + (flicker - 1) * (0.35 + near)
    if 96 < frame < 102:
        # The low cloud the rocket climbs into rolls in, so the cut is hidden.
        fog = np.clip(rolling(w, h, 4, 0.9, (0.47, 0.42)) * 1.5 - 1.5 + 2.5 * ((frame - 96) / 5) ** 1.3, 0, 1)[..., None]
        pic = pic * (1 - fog) + np.array([0.93, 0.80, 0.71], np.float32) * mist(frame, w, h) * fog
    if shot == 3:
        t = min(1, (frame - 102) / 40)
        t = t * t * (3 - 2 * t)
        # The light turns from the sunset on the ground to the white light of space.
        pic *= np.array([1.08, 0.90, 0.75], np.float32) * (1 - t) + t
        if frame < 116:
            fog = tear((frame - 100.5) / 14.5, w, h, 4, 1.0)
            pic = pic * (1 - fog) + np.array([0.93, 0.80, 0.71], np.float32) * mist(frame, w, h) * fog
    if 25 < frame < 47:
        # Steam shoots past the camera and hides the cut. The cover is full for three frames only.
        there = ((frame - 25) / 9) ** 1.7 if frame < 34 else 1 if frame < 36 else max(0, 1 - ((frame - 35) / 9) ** 0.75)
        rush = 1.10 ** (34 - frame)
        edge = rolling(w, h, 9, 2.0 * rush, (0.42, 0.66), 0.22)
        hard = 1.0 if frame < 35 else 1.9
        fog = np.clip(hard * (edge - 1) + (1 + hard) * there, 0, 1)[..., None] ** 1.1
        body = rolling(w, h, 21, 1.7 * rush, (0.42, 0.66), 0.25)[..., None]
        shade = 0.34 + 0.80 * body
        # The fire still lights the steam from below, and its light dies away behind the cut.
        y, x = np.mgrid[0 : 1 : h * 1j, 0 : 1 : w * 1j].astype(np.float32)
        fire = np.exp(-(((x - 0.42) / 0.45) ** 2 + ((y - 0.95) / 0.6) ** 2))[..., None] * float(np.clip((41 - frame) / 9, 0, 1))
        steam = np.array([1.0, 0.86, 0.70], np.float32) * shade + np.array([0.24, 0.10, 0.02], np.float32) * fire * (0.5 + body)
        pic = pic * (1 - fog) + steam * fog
    if frame > 189:
        # The sea takes on the blue of the game before the two melt together.
        t = min(1, (frame - 189) / 22)
        sea = np.clip((pic[..., 2:] - pic[..., :1] * 1.12) / 0.1, 0, 1) * t
        pic *= 1 + np.array([0.0, 0.08, 0.20], np.float32) * sea
    y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j].astype(np.float32)
    pic *= (1 - 0.16 * np.clip(x * x * 0.6 + y * y * 0.6, 0, 1.2) ** 1.5)[..., None]
    rng = np.random.default_rng(frame)
    pic += (rng.normal(0, grain, (h, w, 1))).astype(np.float32)
    return Image.fromarray((np.clip(pic, 0, 1) * 255 + 0.5).astype(np.uint8))


if __name__ == '__main__':
    source, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    # All frames get the size of shot 2.
    width = next((Image.open(f'{source}/{name}').width for name in sorted(os.listdir(source)) if name.startswith('s2_')), None)
    for frame in map(int, sys.argv[3:]) if len(sys.argv) > 3 else range(1, 217):
        finish(source, frame, width).save(f'{out}/{frame:03d}.png')
