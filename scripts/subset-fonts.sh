#!/bin/sh
# Rebuilds the small font files in src/ui/fonts from the full IBM Plex fonts.
# Needs Python with fonttools and brotli. Only needed when new characters are used.
# Usage: scripts/subset-fonts.sh <plex-sans package folder> <plex-mono package folder>
set -eu
sans="$1/fonts/complete/woff2"
mono="$2/fonts/complete/woff2"
out="$(dirname "$0")/../src/ui/fonts"
# Latin with German, plus the maths, Greek and typographic signs the game uses.
chars='U+0020-007E,U+00A0-00FF,U+0394,U+03A9,U+03B1,U+03B8,U+03BC,U+03C0,U+03C3,U+2013,U+2014,U+2018-201E,U+2026,U+202F,U+2080-2089,U+2190-2193,U+2212,U+2248,U+2264,U+2265'
subset() {
  pyftsubset "$1" --unicodes="$chars" --layout-features='*' --flavor=woff2 --output-file="$out/$2"
}
subset "$sans/IBMPlexSans-Regular.woff2" field-sans-400.woff2
subset "$sans/IBMPlexSans-Medium.woff2" field-sans-500.woff2
subset "$mono/IBMPlexMono-Regular.woff2" field-mono-400.woff2
python3 "$(dirname "$0")/rename-fonts.py" "$out"/field-*.woff2
