"""Makes the sharp maps of the places the first flight passes: europe.webp, atlantic.webp and storm.webp.

Needs Python with Pillow and numpy, and four NASA originals:
  west, east  Blue Marble Next Generation, July, 500 m per pixel, tiles B1 and C1
  photo       https://science.nasa.gov/earth/earth-observatory/complex-clouds-off-ireland-8333

  storm       https://science.nasa.gov/earth/earth-observatory/low-pressure-system-off-iceland-13292/

Usage: python3 -I scripts/build-regions.py <west> <east> <photo> <storm> <out folder>
"""

import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
west, east, photo, storm = (Image.open(path) for path in sys.argv[1:5])
out = sys.argv[5]
TILE = 240  # pixels per degree

# Europe, from the ocean to the Urals: the ground that lies ahead of the burn.
WEST, EAST, SOUTH, NORTH = -12, 40, 44, 72
SCALE = 60
map_ = Image.new('RGB', ((EAST - WEST) * SCALE, (NORTH - SOUTH) * SCALE))
for tile, first in ((west, -90), (east, 0)):
    a, b = max(WEST, first), min(EAST, first + 90)
    part = tile.crop(((a - first) * TILE, (90 - NORTH) * TILE, (b - first) * TILE, (90 - SOUTH) * TILE))
    map_.paste(part.resize(((b - a) * SCALE, map_.height), Image.BOX), ((a - WEST) * SCALE, 0))
map_.save(f'{out}/europe.webp', quality=84, method=6)

# The photo of clouds off Ireland, bent onto the same kind of map. Known capes tie it down.
# x and y in the photo at a quarter of its size, then longitude and latitude.
CAPES = np.array([
    (545, 178, -7.35, 55.38), (345, 302, -10.0, 54.28), (613, 528, -6.36, 52.17), (375, 605, -9.82, 51.45),
    (705, 733, -5.71, 50.07), (735, 940, -4.78, 48.40), (668, 180, -5.77, 55.30), (633, 375, -6.05, 53.38),
    (322, 528, -10.47, 52.10), (735, 455, -4.77, 52.80), (695, 558, -5.32, 51.88),
])  # fmt: skip


def terms(lon, lat):
    x, y = (lon + 8) / 5, (lat - 52) / 5
    return np.stack([np.ones_like(x), x, y, x * y, y * y], axis=-1)


fit, *_ = np.linalg.lstsq(terms(CAPES[:, 2], CAPES[:, 3]), CAPES[:, :2], rcond=None)
print('largest miss, km:', np.abs(terms(CAPES[:, 2], CAPES[:, 3]) @ fit - CAPES[:, :2]).max())
P_WEST, P_EAST, P_SOUTH, P_NORTH = -16, -3.2, 47.4, 57.4
W, H = 1690, 2000
lon, lat = np.meshgrid(P_WEST + (np.arange(W) + 0.5) / W * (P_EAST - P_WEST), P_NORTH - (np.arange(H) + 0.5) / H * (P_NORTH - P_SOUTH))
place = terms(lon, lat) @ fit * 4
print('photo is used from', place.min(axis=(0, 1)), 'to', place.max(axis=(0, 1)), 'of', photo.size)
source = np.asarray(photo.convert('RGB').resize((photo.width // 2, photo.height // 2), Image.BOX))
x = np.clip(place[..., 0] / 2, 0, source.shape[1] - 1.001)
y = np.clip(place[..., 1] / 2, 0, source.shape[0] - 1.001)
xi, yi = x.astype(int), y.astype(int)
fx, fy = (x - xi)[..., None], (y - yi)[..., None]
bent = (source[yi, xi] * (1 - fx) + source[yi, xi + 1] * fx) * (1 - fy) + (source[yi + 1, xi] * (1 - fx) + source[yi + 1, xi + 1] * fx) * fy
# Soft edges, so it melts into the big map.
inside = np.minimum.reduce([place[..., 0], photo.width - place[..., 0], place[..., 1], photo.height - place[..., 1]])
# The outermost part of the photo has fine stripes from the camera, so it is left out.
inside = (inside - 150) / 420
edge = np.minimum.reduce([lon - P_WEST, P_EAST - lon, (lat - P_SOUTH) * 1.4, (P_NORTH - lat) * 1.4]) / 0.9
alpha = np.clip(np.minimum(inside, edge), 0, 1)
alpha = alpha * alpha * (3 - 2 * alpha) * 255
Image.fromarray(np.dstack([bent, alpha]).astype(np.uint8)).save(f'{out}/atlantic.webp', quality=66, alpha_quality=60, method=6)

# The storm, as a picture of cloud only: black is clear sky. Its edges fade out.
SIZE = 1500
grey = np.asarray(storm.convert('L').resize((SIZE, SIZE), Image.LANCZOS), np.float32) / 255
cloud = np.clip((grey - 0.10) / 0.86, 0, 1) ** 1.15
y, x = np.mgrid[-1 : 1 : SIZE * 1j, -1 : 1 : SIZE * 1j]
# The storm sits a little left of the middle of the photo.
far = np.hypot((x + 0.07) / 0.93, (y - 0.12) / 0.88)
torn = far + (0.5 - cloud) * 0.25
cloud *= np.clip((1.0 - torn) / 0.38, 0, 1)
Image.fromarray((cloud * 255).astype(np.uint8)).save(f'{out}/storm.webp', quality=62, method=6)
