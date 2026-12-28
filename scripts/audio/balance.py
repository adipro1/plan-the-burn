"""Is the tune louder than the players around it? Measured from the single tracks of a piece, room included.

    python3 scripts/audio/balance.py [piece ...]

Per section: how much louder the tune is than the loudest of the others, dB (K-weighted, while each plays).
"""

import sys

import numpy as np

import band
import music
from measure import momentary

# piece: (first beat, last beat, who has the tune)
SECTIONS = {
    "day": [(16, 48, "piano"), (48, 80, "piano"), (80, 112, "guitar"), (112, 144, "vibes"), (144, 176, "piano")],
    "tide": [(16, 48, "harp"), (48, 80, "cello"), (80, 96, "piano"), (96, 128, "harp"), (128, 160, "harp")],
    "path": [(12, 60, "piano"), (60, 105, "clarinet"), (108, 132, "piano"), (132, 180, "piano")],
    "night": [(12, 60, "keys"), (60, 108, "clarinet"), (108, 132, "vibes"), (132, 180, "keys")],
    "lamps": [(8, 40, "piano"), (40, 72, "piano"), (72, 104, "cello"), (104, 136, "piano")],
    "bench": [(48, 80, "piano"), (80, 112, "guitar"), (160, 192, "clarinet"), (192, 224, "guitar")],
    "sketch": [(48, 80, "lead"), (80, 112, "guitar"), (128, 160, "lead")],
}


def heard(x):
    """Loudness while somebody plays."""
    m = momentary(x)
    m = m[m > max(m.max() - 12, -60)]
    return 10 * np.log10((10 ** (m / 10)).mean()) if len(m) else -99.0


def report(name):
    kept = {}
    mix = band.Piece.mix

    def keep(self, *args, **kw):
        kept["piece"], out = self, mix(self, *args, **kw)
        return out

    band.Piece.mix = keep
    music.PIECES[name]()
    band.Piece.mix = mix
    p = kept["piece"]
    for a, b, tune in SECTIONS[name]:
        level = {n: heard(x[int(p.at(a) * band.SR) : int(p.at(b) * band.SR)]) for n, x in p.stems.items()}
        rest = {n: v - level[tune] for n, v in level.items() if n != tune and v > -60}
        print(f"{name} {a}-{b} {tune}: {-max(rest.values()):+.1f} dB   " + " ".join(f"{n} {v:+.1f}" for n, v in sorted(rest.items(), key=lambda r: -r[1])))


if __name__ == "__main__":
    for one in sys.argv[1:] or SECTIONS:
        report(one)
