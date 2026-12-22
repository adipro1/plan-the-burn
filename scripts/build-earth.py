"""Makes the small Earth pictures in public/earth from the large NASA originals.

Needs Python with Pillow. Download the three originals first:

  day     https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x5400x2700.jpg
  night   https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_3km_gray.jpg
  clouds  https://assets.science.nasa.gov/content/dam/science/esd/eo/content-feature/bluemarble/images/cloud_combined_2048.jpg

Usage: python3 scripts/build-earth.py <day> <night> <clouds>
"""

import sys
from pathlib import Path

from PIL import Image

Image.MAX_IMAGE_PIXELS = None
OUT = Path(__file__).resolve().parent.parent / 'public' / 'earth'


def save(image, name, width, quality):
    small = image.resize((width, width // 2), Image.LANCZOS)
    file = OUT / f'{name}-{width}.webp'
    small.save(file, quality=quality, method=6)
    print(file.name, file.stat().st_size // 1024, 'KB')


day, night, clouds = (Image.open(path) for path in sys.argv[1:4])
OUT.mkdir(parents=True, exist_ok=True)
save(day.convert('RGB'), 'day', 2048, 76)
save(day.convert('RGB'), 'day', 4096, 78)
# Small cities get lost when the picture shrinks, so faint light is lifted first.
night = night.convert('L').resize((4096, 2048), Image.BOX)
lifted = night.point([min(255, round(255 * (v / 255) ** 0.6)) for v in range(256)])
save(lifted, 'night', 2048, 74)
save(lifted, 'night', 4096, 70)
save(clouds.convert('L'), 'clouds', 2048, 78)
