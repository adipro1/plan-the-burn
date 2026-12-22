"""Makes the small Earth pictures in public/earth from the large NASA originals.

Needs Python with Pillow. Usage:
  python3 scripts/build-earth.py <blue marble> <black marble> <clouds>

The night and cloud pictures only need brightness, so they are saved without colour.
"""
import sys
from pathlib import Path
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None
day, night, clouds = (Image.open(path) for path in sys.argv[1:4])
out = Path(__file__).resolve().parent.parent / 'public' / 'earth'


def save(image, name, width, quality):
    small = image.resize((width, width // 2), Image.LANCZOS)
    small.save(out / f'{name}-{width}.webp', quality=quality, method=6)
    print(f'{name}-{width}.webp', (out / f'{name}-{width}.webp').stat().st_size // 1024, 'KB')


day = day.convert('RGB')
save(day, 'day', 2048, 74)
save(day, 'day', 4096, 74)

# Moonlit ground is bluish and city lights are yellow, so red minus some blue leaves the cities.
red, _, blue = night.convert('RGB').split()
lights = Image.eval(red, lambda v: min(255, int(max(0, v - 30) * 1.6)))
save(lights, 'night', 2048, 70)

if clouds.mode in ('P', 'RGBA', 'LA'):
    clouds = Image.composite(clouds.convert('RGBA').convert('L'), Image.new('L', clouds.size), clouds.convert('RGBA').getchannel('A'))
save(clouds.convert('L'), 'clouds', 2048, 62)
save(clouds.convert('L'), 'clouds', 4096, 55)
