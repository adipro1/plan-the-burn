"""Packs finished pictures as AVIF: `python land/pictures.py folder`.

The scripts that make the land write WebP. AVIF holds the same pictures in about half the room,
above all those with a fourth channel for heights, depths or grass. Every browser since 2023 reads
it. The WebP files are removed, because the game does not ask for them any more.
"""

import sys
from pathlib import Path

from PIL import Image

# The higher, the closer to the first picture. Leaves and blades hide what a wall would show.
QUALITY = {
    'trees': 43,
    'trees-color': 62,
    'ground': 62,
    'island': 60,
    'ground-grass': 52,
    'ground-meadow': 52,
    'ground-gravel': 55,
    'ground-asphalt': 55,
    'detail': 70,
}
USUAL = 68

for path in sorted(Path(sys.argv[1]).glob('*.webp')):
    out = path.with_suffix('.avif')
    with Image.open(path) as picture:
        picture.save(
            out,
            quality=QUALITY.get(path.stem, USUAL),
            speed=3,
            range='full',
            # Fine colours stay apart in what is no picture but a table of values.
            subsampling='4:4:4' if picture.mode == 'RGBA' else '4:2:0',
        )
    print(f'{path.name}: {path.stat().st_size // 1024} KB, now {out.stat().st_size // 1024} KB')
    path.unlink()
