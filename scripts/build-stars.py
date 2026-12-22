"""Packs the real stars that the eye can see (Hipparcos catalogue) into public/stars.bin.

Six bytes a star: x, y, z of its direction (-127 to 127 would be too rough, so two 16-bit
angles are stored instead), brightness and colour.
Source: https://github.com/ofrohn/d3-celestial, data/stars.6.json (BSD licence).

Usage: python3 -I scripts/build-stars.py <stars.6.json> <out file>
"""

import json
import struct
import sys

out = bytearray()
for star in json.load(open(sys.argv[1]))['features']:
    lon, lat = star['geometry']['coordinates']
    mag, color = star['properties']['mag'], float(star['properties']['bv'] or 0.6)
    out += struct.pack(
        '<HhBB',
        round((lon % 360) / 360 * 65535),
        round(lat / 90 * 32767),
        min(255, max(0, round((mag + 1.5) * 32))),
        min(255, max(0, round((color + 0.4) * 100))),
    )
open(sys.argv[2], 'wb').write(out)
print(len(out) // 6, 'stars', len(out) // 1024, 'KB')
