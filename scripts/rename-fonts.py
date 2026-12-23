"""Gives our cut-down fonts their own names: python3 scripts/rename-fonts.py <font.woff2>...

IBM's licence allows changed versions of Plex, but not under the name "Plex".
"""

import sys

from fontTools.ttLib import TTFont

for path in sys.argv[1:]:
    font = TTFont(path)
    for entry in font['name'].names:
        # Copyright, trademark, maker, designer and licence stay as IBM wrote them.
        if entry.nameID in (1, 3, 4, 6, 16, 18, 20, 21, 25):
            text = entry.toUnicode().replace('IBM Plex', 'Field').replace('IBMPlex', 'Field')
            entry.string = text
    font.flavor = 'woff2'
    font.save(path)
    print(path, font['name'].getDebugName(4))
