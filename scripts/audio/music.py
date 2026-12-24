"""The music of the game, written out and played.

Everything grows from one motif: a step up from the ground, a second one, a leap, and a soft landing
(the fifth, the root, the second, the high fifth, the third). It is the tune of the day, the riff
of the workshop, the count, the party and every short sting.

    python3 scripts/audio/music.py [name ...]     renders into /tmp/sound/music/<name>.wav
"""

import sys

import numpy as np

from band import SR, Drum, Instrument, Piece, bell, cut, felt, low_mono, shelf, width
from master import finish, loudness, peak, save

OUT = "/tmp/sound/music"
SWIRLY = "karoryfer.swirly-drums/Samples/"


def dark(f, db=-6):
    return lambda x: shelf(x, f, db, high=True)


def brushes(piece, gain=1.0):
    """A drummer with brushes who does not want to wake anybody."""
    rng = piece.rng
    soft = lambda x: cut(x, 90, 9000, 1)
    return dict(
        tap=Drum(rng, SWIRLY + "snare_main/*_top.wav", 1.0 * gain, soft),
        stir=Drum(rng, SWIRLY + "snare_stir/stir_dl1_rr*.wav", 1.0 * gain, soft),
        foot=Drum(rng, SWIRLY + "hat_foot/*.wav", 1.0 * gain, soft),
        kick=Drum(rng, SWIRLY + "cajon_kick/*.wav", 1.0 * gain, lambda x: cut(x, 40, 1800, 1)),
        ride=Drum(rng, SWIRLY + "ride/*.wav", 1.0 * gain, soft),
    )


def day():
    """Field: a clear morning. Felt piano, hollow guitar, double bass, brushes, a few strings."""
    p = Piece("day", 78, 192, 11, slows=[(14, 16, 0.10), (77, 80, 0.06), (110, 112, 0.09), (139, 144, 0.12), (182, 192, 0.24)])
    r = p.rng
    piano = Instrument("piano", r, layers=[2, 3], release=0.35, bright=(1870, 8320))
    low = Instrument("piano", r, layers=[2], release=0.35, bright=(1530, 5760))
    guitar = Instrument("guitar", r, layers=[1, 2], release=0.3, bright=(2550, 9600))
    bass = Instrument("bass", r, layers=[1, 2, 3], release=0.16, bright=(1190, 6720))
    harp = Instrument("harp", r, release=0.9, bright=(3060, 11200))
    bay = Instrument("harp", r, release=2.2, bright=(3060, 11200))
    vibes = Instrument("vibes", r, release=0.7, bright=(2550, 9600))
    violas = Instrument("violas", r, layers=[1], release=0.6, bright=(2380, 7200))
    cellos = Instrument("cellos", r, layers=[1], release=0.6, bright=(2040, 6720))
    p.pedal(range(0, 185, 4))

    # The left hand: a wide, calm swing between root, fifth and tenth.
    hands = [
        "D2:1 A2:1 E3+F#3:1.5 A3:.5", "F#2:1 D3:1 A3+E3:2",
        "G2:1 D3:1 F#3+B3:1.5 D3:.5", "A2:1 E3:1 G3+B3:2",
        "B1:1 F#2:1 D3+A3:1.5 C#4:.5", "G#2:1 D3:1 F#3+B3:2",
        "G2:1 D3:1 A3+B3:1.5 F#3:.5", "A2:1 G3:1 B3+E3:2",
    ]
    ends = "D2:1 A2:1 E3+F#3:2"
    other = [
        "D2:1 A2:.5 E3:.5 F#3+A3:2", "F#2:1.5 D3:.5 E3+A3:2",
        "G2:1 D3:.5 F#3:.5 B3+D3:2", "A2:1.5 E3:.5 G3+D4:1 B3:1",
        "B1:1 F#2:.5 D3:.5 A3+C#4:2", "G#2:1.5 E3:.5 F#3+B3:2",
        "G2:1 D3:.5 A3:.5 B3+F#3:2", "A2:1.5 E3:.5 G3+B3:2",
    ]
    tune = """A4:.5 D5:.5 E5:1! A5:2 | F#5:3 r:1 | E5:.5 F#5:.5 D5:1 B4:2 | B4:.5 D5:.5 E5:3
              A4:.5 D5:.5 E5:1! B5:2 | G#5:2.5 F#5:.5 E5:1 | D5:.5 E5:.5 F#5:1 B4:2 | E5:1.5 D5:.5 E5:2"""
    home = """A4:.5 D5:.5 E5:1! A5:2 | F#5:2.5 E5:.5 D5:1 | E5:.5 F#5:.5 D5:1 B4:2 | B4:.5 D5:.5 E5:2.5 r:.5
              A4:.5 D5:.5 E5:1! B5:2 | G#5:1.5 A5:.5 F#5:1 E5:1 | D5:.5 E5:.5 F#5:1 A5:1 G5:1~ | E5:1 D5:3"""

    # Four bars that only ask the question.
    p.play("left", low, "D2+A2:4 | G2+D3:4 | D2+A2:4 | A2+E3:4", 0, 0.24, pedal=True)
    p.play("piano", piano, "r:1 A4:.5 D5:.5 E5:2 | r:2 F#4+B4:2~ | r:1 A4:.5 D5:.5 E5:1 F#5:1 | E5:4~", 0, 0.32, pedal=True)
    p.play("vibes", vibes, "r:12 r:2 B5:1 A5:1", 0, 0.2, pan=0.3)

    for i, bar in enumerate(hands[:7] + ["A2:1 G3:1 B3+E3:2"]):
        p.play("left", low, bar, 16 + i * 4, 0.27, pedal=True)
    p.play("piano", piano, tune, 16, 0.42, pedal=True, late=0.012)

    # The band comes in underneath.
    for i, bar in enumerate(other[:7] + [ends]):
        p.play("left", low, bar, 48 + i * 4, 0.27, pedal=True)
    p.play("piano", piano, home, 48, 0.46, pedal=True, late=0.014)
    walk = """D2:2.5 A2:1.5 | F#2:2.5 A2:1 F#2:.5 | G2:2.5 D3:1.5 | A2:2.5 E2:1 G2:.5
              B1:2.5 F#2:1.5 | G#2:2.5 E2:1 F#2:.5 | G2:2.5 D3:1 G2:.5 | {end}"""
    p.play("bass", bass, walk.format(end="A2:2 D2:2"), 48, 0.42, legato=0.92, late=0.006)
    p.play("guitar", guitar, """r:1.5 F#4+A4:.5 r:2 | r:1.5 E4+A4:1 r:1.5 | r:1.5 F#4+B4:.5 r:2 | r:1.5 G4+B4:1 r:1.5
              r:1.5 F#4+A4:.5 r:2 | r:1.5 F#4+B4:1 r:1.5 | r:1.5 A4+D5:.5 r:2 | r:2 F#4+A4:2""", 48, 0.3, pan=-0.35, roll=0.02)
    p.play("harp", harp, "r:14 A5:.5 B5:.5 D6:1 | r:14 F#5:.5 A5:.5 E6:1", 48, 0.3, pan=0.42)

    # The middle: the guitar sings, the strings breathe.
    middle = ["G2:1 D3:1 F#3+B3:2", "F#2:1 C#3:1 E3+A3:2", "E2:1 B2:1 G3+F#3:2", "A2:1 E3:1 G3+D4:2",
              "G2:1 D3:.5 F#3:.5 B3:2", "F#2:1 C#3:1 E3+A3:2", "E2:1 B2:.5 F#3:.5 G3+B3:2", "A2:1 E3:1 G3+B3:2"]
    for i, bar in enumerate(middle):
        p.play("left", low, bar, 80 + i * 4, 0.25, pedal=True)
    p.play("guitar", guitar, """B4:2 A4:1 F#4:1 | A4:1 E4:3 | G4:2 F#4:1 D4:1 | E4:4
              B4:1.5 C#5:.5 D5:2 | C#5:1 A4:1 F#4:2 | G4:.5 A4:.5 B4:1 G4:1 F#4:1 | E4:4""", 80, 0.5, pan=-0.22, late=0.01, legato=1.04)
    p.play("bass", bass, """G2:3 D2:1 | F#2:3 C#2:1 | E2:3 B1:1 | A2:2.5 E2:1.5
              G2:3 D2:1 | F#2:3 C#2:1 | E2:2.5 B2:1.5 | A2:2 E2:1 A1:1""", 80, 0.4, legato=0.92, late=0.006)
    p.play("strings", violas, "B3:4 | A3:4 | B3:4 | D4:4 | B3:4 | A3:4 | B3:4 | D4:2 C#4:2", 80, 0.35, legato=1.05, attack=0.3, pan=-0.2, loose=0.02)
    p.play("strings", cellos, "D3:4 | C#3:4 | G3:4 | G3:4 | D3:4 | C#3:4 | F#3:4 | G3:4", 80, 0.35, legato=1.05, attack=0.35, pan=0.28, loose=0.02)
    p.play("piano", piano, "r:2 r:1 F#5:.5 A5:.5 | r:4 | r:2 r:1 B5:.5 G5:.5 | r:4 | r:2 r:1 A5:.5 F#5:.5 | r:4 | r:4 | r:2 B5:1~ A5:1~", 80, 0.26, pedal=True)

    # A long look over the bay: one bass note, a harp, and a chord from somewhere else.
    space = ["D2+A2:4", "D2+B2:4", "D2+Bb2:4", "D2+A2:4"]
    for i, bar in enumerate(space * 2):
        p.play("left", low, bar, 112 + i * 4, 0.24, pedal=True)
    arps = ["A3:.5 D4:.5 E4:.5 A4:.5 C#5:.5 E5:.5 A4:1", "B3:.5 E4:.5 G#4:.5 B4:.5 E5:.5 G#5:.5 B4:1",
            "Bb3:.5 D4:.5 G4:.5 Bb4:.5 D5:.5 G5:.5 Bb4:1", "A3:.5 D4:.5 F#4:.5 A4:.5 E5:.5 A5:.5 F#5:1"]
    for i, bar in enumerate(arps * 2):
        p.play("harp", bay, bar, 112 + i * 4, 0.34, pan=0.3, ring=3.4)
    p.play("vibes", vibes, "A4:2 D5:2 | E5:4 | r:4 | r:4 | A4:2 D5:2 | E5:2 B5:2 | Bb5:2 G5:2 | F#5:4", 112, 0.36, pan=-0.3, ring=3.6)
    p.play("strings", violas, "F#4:4 | G#4:4 | G4:4 | F#4:4 | F#4:4 | G#4:4 | G4:4 | F#4:4", 112, 0.3, legato=1.06, attack=0.45, pan=-0.2, loose=0.02)
    p.play("strings", cellos, "A3:4 | B3:4 | Bb3:4 | A3:4 | C#4:4 | B3:4 | Bb3:4 | A3:4", 112, 0.32, legato=1.06, attack=0.45, pan=0.28, loose=0.02)

    # Home again, with everybody.
    for i, bar in enumerate(hands[:7] + [ends]):
        p.play("left", low, bar, 144 + i * 4, 0.28, pedal=True)
    p.play("piano", piano, home, 144, 0.48, pedal=True, late=0.014)
    p.play("bass", bass, walk.format(end="A2:2 D2:2"), 144, 0.42, legato=0.92, late=0.006)
    p.play("guitar", guitar, """r:1.5 F#4+A4:.5 r:2 | r:1.5 E4+A4:1 r:1.5 | r:1.5 F#4+B4:.5 r:2 | r:1.5 G4+B4:1 r:1.5
              r:1.5 F#4+A4:.5 r:2 | r:1.5 F#4+B4:1 r:1.5 | r:1.5 A4+D5:.5 r:2 | r:2 F#4+A4:2""", 144, 0.3, pan=-0.35, roll=0.02)
    p.play("strings", violas, "F#4:4 | E4:4 | D4:4 | E4:4 | F#4:4 | E4:4 | D4:4 | E4:1 F#4:3", 144, 0.3, legato=1.05, attack=0.35, pan=-0.2, loose=0.02)
    p.play("strings", cellos, "A3:4 | A3:4 | B3:4 | G3:4 | D4:4 | B3:4 | B3:4 | G3:1 A3:3", 144, 0.3, legato=1.05, attack=0.35, pan=0.28, loose=0.02)
    p.play("harp", harp, "r:14 A5:.5 B5:.5 D6:1", 144, 0.3, pan=0.42)
    # The question once more, and this time it may stay open.
    p.play("left", low, "G2:1 D3:1 B3:2 | A2:1 E3:1 G3+B3:2 | D2+A2:1 E3+F#3:3 | r:4", 176, 0.24, pedal=True)
    p.play("piano", piano, "r:1 A4:.5 D5:.5 E5:2 | r:4 | r:1 A4:.5 D5:.5 E5:1 A5:1 | F#5:4~", 176, 0.33, pedal=True)
    p.play("vibes", vibes, "r:4 r:2 B5:1 A5:1 | r:8", 176, 0.22, pan=0.3)

    kit = brushes(p)
    for start, bars in ((48, 16), (144, 8)):
        for bar in range(bars):
            if bar % 4 == 0 and start + bar * 4 < 112 + 200:
                p.hit("stir", kit["stir"], [0], 0.3, 0.15, start=start + bar * 4)
            on = start + bar * 4
            p.hit("brush", kit["tap"], [(1, 0.02), (3, 0.05)] + ([(3.5, -0.12)] if r.random() < 0.35 else []) + ([(2.5, -0.13)] if r.random() < 0.3 else []), 0.2, 0.12, start=on)
            p.hit("brush", kit["foot"], [1, 3], 0.25, -0.12, start=on, gain=0.6)
            p.hit("kick", kit["kick"], [(0, 0.04)] + ([(2.5, -0.06)] if bar % 2 == 0 else [(2, -0.08)]), 0.3, start=on)
    # Over the bay the vibraphone has the tune.
    p.ride("vibes", 112, 142, 3)
    p.ride("left", 112, 142, -2)
    p.ride("harp", 112, 142, -1)
    x = p.mix({
        "piano": (0, 0.20, felt), "left": (-5, 0.16, felt),
        "guitar": (-4, 0.22, lambda x: bell(cut(x, 110, 5000, 1), 300, 0.8, -2)),
        "bass": (-5, 0.06, lambda x: bell(cut(x, 38, 3000, 1), 90, 0.8, 1.5)),
        "harp": (-7, 0.34, dark(3500, -4)),
        "vibes": (-9, 0.4, dark(3000, -4)),
        "strings": (-9, 0.42, lambda x: shelf(cut(x, 120, 6500, 1), 2600, -4, True)),
        "stir": (-15, 0.12, None), "brush": (-11, 0.14, None), "kick": (-9, 0.08, None),
    })
    return finish(x, -20, fade=3.0)


def night():
    """Night shift: a slow waltz for an electric piano, a clarinet and a few lit windows."""
    p = Piece("night", 80, 216, 23, bar=3, slows=[(45, 48, 0.08), (93, 96, 0.08), (141, 144, 0.1), (200, 216, 0.25)], breath=0.016, tail=6)
    r = p.rng
    rhodes = Instrument("rhodes", r, layers=[1, 2, 3], release=0.4, bright=(1530, 6720))
    left = Instrument("rhodes", r, layers=[1, 2], release=0.4, bright=(1190, 4160))
    clarinet = Instrument("clarinet", r, layers=[1, 2], release=0.22, bright=(2040, 8000))
    bass = Instrument("bass", r, layers=[1, 2], release=0.2, bright=(1020, 4800))
    vibes = Instrument("vibes", r, layers=[1], release=0.9, bright=(2210, 8000))
    violins = Instrument("violins", r, layers=[1], release=0.8, bright=(2210, 6720))
    violas = Instrument("violas", r, layers=[1], release=0.8, bright=(2210, 6400))
    cellos = Instrument("cellos", r, layers=[1], release=0.8, bright=(1870, 5760))
    p.pedal(range(0, 199, 3))
    chords = ["F2:1 A3+C4:2", "F2:1 C4+G3:2", "D2:1 F3+C4:2", "D2:1 E3+A3:2", "Bb1:1 A3+D4:2", "Bb1:1 F3+C4:2", "C2:1 Bb3+D4:2", "C2:1 G3+Bb3:2",
              "F2:1 A3+C4:2", "F2:1 C4+G3:2", "Eb2:1 G3+D4:2", "Eb2:1 A3+Bb3:2", "Bb1:1 A3+D4:2", "C2:1 Bb3+D4:2", "F2:1 A3+C4:2", "F2:1 G3+C4:2"]
    tune = """C4:1 F4:1 G4:1 | C5:3 | A4:3 | r:3 | G4:1 A4:1 F4:1 | D4:3 | D4:1 F4:1 G4:1 | G4:3
              C4:1 F4:1 G4:1 | D5:3 | Bb4:2 A4:1 | G4:3 | F4:1 G4:1 A4:1 | D5:1.5 C5:.5 G4:1 | A4:3 | r:3"""
    p.play("left", left, "F2:3 | F2:1 C4+G3:2 | Bb1:3 | C2:1 G3+Bb3:2", 0, 0.32, pedal=True)
    p.play("keys", rhodes, "r:1 A4:1 G4:1 | r:3 | r:1 F4:1 D4:1 | r:3", 0, 0.3, pedal=True)
    for i, bar in enumerate(chords):
        p.play("left", left, bar, 12 + i * 3, 0.33, pedal=True, roll=0.016)
    p.play("keys", rhodes, tune, 12, 0.48, pedal=True, late=0.015, shift=12)

    # The clarinet has something to tell.
    song = ["Bb1:1 F3+D4:2", "Bb1:1 A3+D4:2", "A1:1 E3+C4:2", "A1:1 G3+C4:2", "G2:1 F3+Bb3:2", "G2:1 A3+D4:2", "C2:1 E3+Bb3:2", "C2:1 G3+D4:2",
            "Bb1:1 F3+D4:2", "Bb1:1 A3+D4:2", "A1:1 G3+C4:2", "D2:1 F#3+C4:2", "G2:1 F3+Bb3:2", "C2:1 E3+D4:2", "F2:1 A3+E4:2", "F2:1 G3+C4:2"]
    for i, bar in enumerate(song):
        p.play("left", left, bar, 60 + i * 3, 0.3, pedal=True, roll=0.016)
    p.play("clarinet", clarinet, """D4:2 F4:1 | A4:2.5 r:.5 | G4:1 E4:1 C4:1 | E4:2.5 r:.5 | D4:2 F4:1 | Bb4:2 A4:1 | G4:3 | r:3
              F4:2 A4:1 | D5:2.5 r:.5 | C5:1 G4:1 E4:1 | F#4:2 A4:1 | Bb4:2 A4:1 | G4:1.5 F4:.5 E4:1 | F4:3 | r:3""", 60, 0.42, legato=1.03, attack=0.05, late=0.02, arch=0.12)
    p.play("strings", violas, "D4:6 | C4:6 | Bb3:6 | Bb3:6 | D4:6 | C4:6 | Bb3:3 | Bb3:3 | A3:6", 60, 0.28, legato=1.05, attack=0.6, pan=-0.2, loose=0.03)
    p.play("strings", cellos, "F3:6 | E3:6 | F3:6 | E3:6 | F3:6 | G3:3 F#3:3 | F3:3 | E3:3 | F3:6", 60, 0.3, legato=1.05, attack=0.6, pan=0.28, loose=0.03)

    # Between two rounds: windows go out, stars come on.
    for i, bar in enumerate(["Db2:1 F3+C4:2", "Db2:1 Ab3+Eb4:2", "C2:1 G3+D4:2", "C2:1 E3+Bb3:2"] * 2):
        p.play("left", left, bar, 108 + i * 3, 0.28, pedal=True, roll=0.02)
    p.play("vibes", vibes, "r:1 F5:1 G5:1 | C6:3 | r:1 D5:1 G5:1 | Bb5:3 | r:1 F5:1 G5:1 | Eb6:3 | r:1 G5:1 D6:1 | C6:3", 108, 0.5, pan=0.3, ring=4)
    p.play("strings", violins, "C5:6 | D5:6 | Eb5:6 | D5:3 E5:3", 108, 0.24, legato=1.05, attack=0.7, pan=-0.35, loose=0.03)
    p.play("strings", violas, "Ab4:6 | G4:6 | Ab4:6 | G4:6", 108, 0.24, legato=1.05, attack=0.7, pan=0.1, loose=0.03)

    for i, bar in enumerate(chords):
        p.play("left", left, bar, 132 + i * 3, 0.32, pedal=True, roll=0.016)
    p.play("keys", rhodes, tune, 132, 0.46, pedal=True, late=0.015, shift=12)
    p.play("clarinet", clarinet, """r:3 | r:3 | F4:3 | E4:2.5 r:.5 | r:3 | F4:3 | r:3 | E4:1 F4:1 E4:1
              r:3 | r:3 | r:3 | Bb3:1 D4:1 F4:1 | F4:3 | r:3 | F4:1 E4:2 | C4:3""", 132, 0.3, legato=1.03, attack=0.08, late=0.02, pan=0.2)
    p.play("strings", violins, "A4:6 | A4:6 | A4:6 | Bb4:6 | A4:6 | Bb4:6 | A4:3 | Bb4:3 | A4:6", 132, 0.2, legato=1.05, attack=0.7, pan=-0.35, loose=0.03)
    p.play("strings", cellos, "C4:6 | A3:6 | F3:6 | E3:6 | C4:6 | G3:6 | F3:3 | E3:3 | F3:6", 132, 0.26, legato=1.05, attack=0.7, pan=0.28, loose=0.03)
    lines = "F2:3 | r:3 | D2:3 | r:2 A1:1 | Bb1:3 | r:3 | C2:3 | r:2 C2:1 | F2:3 | r:3 | Eb2:3 | r:2 Eb2:1 | Bb1:3 | C2:3 | F2:3 | r:3"
    p.play("bass", bass, lines, 132, 0.4, legato=0.95)
    p.play("bass", bass, "Bb1:3 | r:3 | A1:3 | r:2 A1:1 | G2:3 | r:3 | C2:3 | r:2 C2:1 | Bb1:3 | r:3 | A1:3 | D2:3 | G2:3 | C2:3 | F2:3 | r:3", 60, 0.38, legato=0.95)
    p.play("left", left, "Bb1:1 A3+D4:2 | Bb1:1 F3+C4:2 | Db2:1 F3+C4:2 | C2:1 Bb3+D4:2 | F2+C3:3 | r:3 | F1:6", 180, 0.28, pedal=True, roll=0.02)
    p.play("keys", rhodes, "C4:1 F4:1 G4:1 | C5:3 | r:3 | r:1 E4:1 G4:1 | A4:6", 180, 0.4, pedal=True, shift=12)
    p.play("vibes", vibes, "r:12 r:2 C5:1 F5:1 G5:1 C6:1 | r:9", 180, 0.34, pan=0.3, ring=5)
    p.play("strings", violas, "D4:6 | Db4:3 | C4:3 | C4:9", 180, 0.24, legato=1.02, attack=0.7, pan=-0.2, loose=0.03)
    p.play("strings", cellos, "F3:6 | F3:3 | E3:3 | F3:9", 180, 0.26, legato=1.02, attack=0.7, pan=0.28, loose=0.03)
    # Whoever has the tune stands a little in front.
    p.ride("clarinet", 60, 106, 2)
    p.ride("vibes", 108, 130, 2)
    p.ride("left", 108, 130, -3)
    x = p.mix({
        "keys": (0, 0.2, lambda x: width(shelf(bell(cut(x, 45, None, 1), 350, 0.8, -2), 1800, 4, True), 0.8)),
        "left": (-4.5, 0.14, lambda x: width(shelf(shelf(bell(cut(x, 45, None, 1), 350, 0.8, -2), 180, -2.5), 1800, 4, True), 0.8)),
        "clarinet": (-6, 0.42, lambda x: shelf(width(cut(x, 130, 6500, 1), 0.6), 2800, -4, True)),
        "bass": (-6, 0.06, lambda x: cut(x, 38, 2200, 1)),
        "vibes": (-8, 0.5, dark(2800, -5)),
        "strings": (-8, 0.5, lambda x: shelf(cut(x, 120, 5500, 1), 2300, -5, True)),
    }, room=dict(seconds=2.1, damp=0.45, seed=9))
    return finish(x, -21.5, fade=4.0)


def bench():
    """Bench work: the motif as a riff. Marimba, plucked strings, bass and brushes."""
    p = Piece("bench", 96, 240, 37, swing=0.10, slows=[(124, 128, 0.05), (232, 240, 0.18)], breath=0.006)
    r = p.rng
    marimba = Instrument("marimba", r, layers=[1, 2], release=0.4, bright=(1870, 8800))
    vpizz = Instrument("vpizz", r, layers=[1, 2], release=0.3, bright=(2550, 10400))
    cpizz = Instrument("cpizz", r, layers=[1, 2], release=0.3, bright=(1870, 8000))
    bass = Instrument("bass", r, layers=[1, 2, 3], release=0.12, bright=(1190, 6400))
    piano = Instrument("piano", r, layers=[2, 3], release=0.3, bright=(2040, 8800))
    guitar = Instrument("guitar", r, layers=[1, 2], release=0.2, bright=(2550, 9600))
    glock = Instrument("glock", r, layers=[1], release=0.8, bright=(4250, 14400))
    clarinet = Instrument("clarinet", r, layers=[1, 2], release=0.15, bright=(2040, 8000))
    p.pedal(range(0, 237, 4))
    riff = {
        "G": "D4:.5 G4:.5 A4:1 D5:.5 B4:1 r:.5", "Em": "D4:.5 G4:.5 A4:1 D5:.5 B4:.5 G4:1",
        "C": "C4:.5 G4:.5 A4:1 D5:.5 B4:1 r:.5", "D": "D4:.5 F#4:.5 A4:1 E5:.5 C5:.5 A4:1",
        "A": "C#4:.5 G4:.5 A4:1 E5:.5 B4:1 r:.5", "Am": "C4:.5 G4:.5 A4:1 E5:.5 C5:1 r:.5", "B": "D#4:.5 A4:.5 B4:1 F#5:.5 D#5:.5 B4:1",
    }
    roots = {
        "G": "G2:1.5 G2:.5 r:.5 D2:1 B1:.5", "Em": "E2:1.5 E2:.5 r:.5 B1:1 D2:.5", "C": "C2:1.5 C2:.5 r:.5 G2:1 E2:.5",
        "D": "D2:1.5 D2:.5 r:.5 A2:1 F#2:.5", "A": "A2:1.5 A2:.5 r:.5 E2:1 C#2:.5", "Am": "A2:1.5 A2:.5 r:.5 E2:1 C2:.5", "B": "B1:1.5 B1:.5 r:.5 F#2:1 D#2:.5",
    }
    pads = {"G": "B3+D4", "Em": "B3+D4", "C": "B3+E4", "D": "C4+F#4", "A": "C#4+G4", "Am": "C4+G4", "B": "A3+D#4"}
    line = ["G", "G", "Em", "Em", "C", "C", "A", "D"]
    other = ["C", "C", "B", "Em", "Am", "Am", "D", "D"]
    form = [("riff", ["G", "G", "G", "G"]), ("low", line), ("tune", line), ("air", other), ("riff2", ["G", "G", "G", "G"]), ("low2", line), ("tune2", line), ("air2", other), ("end", ["G", "C", "G", "G"])]
    at = 0
    kit = brushes(p)
    for part, chords in form:
        for i, chord in enumerate(chords):
            on = at + i * 4
            last = part == "end" and i >= 2
            # The tune gets the first half of its second round for itself, the middle all of it.
            if part not in ("air", "air2") and not (part == "tune2" and i < 4) and not last:
                p.play("marimba", marimba, riff[chord], on, {"riff": 0.34, "end": 0.32}.get(part, 0.36), pan=-0.25, arch=0.03, loose=0.005)
            if part not in ("riff",) and not last:
                p.play("bass", bass, roots[chord], on, 0.44 if "tune" in part or "air" in part else 0.4, legato=0.72, loose=0.005)
                pad = pads[chord]
                p.play("pizz", vpizz, f"r:1 {pad}:1 r:1 {pad}:.5 r:.5", on, 0.3, pan=0.32, roll=0.012)
            if part in ("low", "low2", "tune2"):
                p.play("pizz", cpizz, "r:3 " + {"G": "D3:.5 B3:.5", "Em": "B2:.5 D3:.5", "C": "E3:.5 G3:.5", "A": "C#3:.5 E3:.5", "D": "F#3:.5 A3:.5"}[chord], on, 0.3, pan=0.1)
            if part not in ("riff", "riff2") and not last:
                p.hit("brush", kit["tap"], [(1, 0), (3, 0.03)] + [(b, -0.12) for b in (0.5, 1.5, 2.5, 3.5) if r.random() < 0.5], 0.2, 0.1, start=on)
                p.hit("kick", kit["kick"], [0, (2.5, -0.06)], 0.28, start=on)
                p.hit("brush", kit["foot"], [1, 3], 0.2, -0.1, start=on, gain=0.5)
            elif part == "riff2":
                p.hit("brush", kit["foot"], [1, 3], 0.2, -0.1, start=on, gain=0.6)
        if part == "tune":
            p.play("piano", piano, """D5:1.5 G5:.5 A5:2 | r:1 B5:.5 A5:.5 G5:1 D5:1 | E5:3 r:1 | r:2 D5:.5 E5:.5 G5:1
                      A5:1.5 G5:.5 E5:2 | r:1 G5:.5 E5:.5 D5:1 B4:1 | C#5:3 r:1 | D5:1 E5:1 F#5:1 r:1""", at, 0.44, late=0.012)
        if part == "tune2":
            p.play("clarinet", clarinet, """D4:1.5 G4:.5 A4:2 | r:1 B4:.5 A4:.5 G4:1 D4:1 | E4:3 r:1 | r:2 D4:.5 E4:.5 G4:1
                      A4:1.5 G4:.5 E4:2 | r:1 G4:.5 E4:.5 D4:1 B3:1 | C#4:3 r:1 | D4:1 E4:1 F#4:1 r:1""", at, 0.42, late=0.014, legato=0.95, attack=0.03, pan=0.15)
            p.play("glock", glock, "r:6 D6:.5 G6:.5 r:1 | r:14 A5:.5 D6:.5 r:1", at, 0.3, pan=0.35)
        if part in ("air", "air2"):
            p.play("guitar", guitar, """G4:2 E4:1 D4:1 | E4:3 r:1 | F#4:2 D#4:1 B3:1 | G4:3 r:1
                      E4:1 G4:1 C5:2 | B4:1 A4:1 G4:1 E4:1 | A4:3 r:1 | r:1 F#4:1 A4:1 C5:1""", at, 0.46, pan=-0.1, late=0.012)
        if part == "air2":
            p.play("glock", glock, "r:8 r:2 F#6:.5 B6:.5 r:1 | r:12 r:2 C6:.5 E6:.5 r:1", at, 0.24, pan=0.35)
        if part == "end":
            p.play("piano", piano, "r:8 D5:.5 G5:.5 A5:1 D6:2 | B5+G4:4~", at, 0.36, pedal=True)
            p.play("bass", bass, "r:8 r:4 G1+D2:4", at, 0.36)
        at += len(chords) * 4
    # Whoever has the tune stands a little in front: piano, guitar, clarinet, guitar.
    p.ride("piano", 48, 78, 2)
    p.ride("clarinet", 160, 191, 3)
    p.ride("marimba", 176, 190, -3.5)
    for start, end in ((80, 111), (160, 191), (192, 223)):
        p.ride("bass", start, end, -2, 0.5)
    x = p.mix({
        "marimba": (-3, 0.2, lambda x: shelf(cut(x, 90, 7000, 1), 3000, -3, True)),
        "pizz": (-7, 0.32, dark(3500, -3)),
        "bass": (-4.5, 0.05, lambda x: bell(cut(x, 38, 2600, 1), 85, 0.8, 1.5)),
        "piano": (-3, 0.24, felt),
        "guitar": (-4, 0.24, lambda x: cut(x, 110, 5000, 1)),
        "clarinet": (-7, 0.34, lambda x: shelf(width(cut(x, 130, 7000, 1), 0.6), 2800, -3, True)),
        "glock": (-17, 0.5, dark(5000, -5)),
        "brush": (-11, 0.12, None), "kick": (-8, 0.06, None),
    }, room=dict(seconds=0.9, size=(8.0, 6.5, 3.2), seed=4))
    return finish(x, -20.5, fade=2.5)


def tide():
    """Low tide: guitar and harp by the water, a cello line, and the motif from far away."""
    p = Piece("tide", 69, 160, 51, swing=0.12, slows=[(29, 32, 0.08), (61, 64, 0.08), (94, 96, 0.08), (150, 160, 0.24)], breath=0.018, tail=6)
    r = p.rng
    guitar = Instrument("guitar", r, layers=[1, 2], release=0.5, bright=(2380, 8800))
    lead = Instrument("guitar", r, layers=[1, 2, 3], release=0.4, bright=(2550, 9600))
    harp = Instrument("harp", r, release=1.0, bright=(2550, 10400))
    cellos = Instrument("cellos", r, layers=[1, 3], release=0.6, bright=(2040, 7680))
    violas = Instrument("violas", r, layers=[1], release=0.7, bright=(2210, 6880))
    bass = Instrument("bass", r, layers=[1, 2], release=0.2, bright=(1020, 5120))
    piano = Instrument("piano", r, layers=[2], release=0.4, bright=(1700, 6400))
    p.pedal(range(0, 157, 4))
    pick = {
        "A": "A2:.5 E3:.5 B3:.5 C#4:.5 E4:.5 C#4:.5 B3:.5 E3:.5", "A2": "A2:.5 E3:.5 G#3:.5 C#4:.5 E4:1 B3:1",
        "D": "D3:.5 A3:.5 E4:.5 F#4:.5 A3:.5 F#4:.5 E4:.5 A3:.5", "Dl": "D3:.5 A3:.5 C#4:.5 G#4:.5 E4:1 A3:1",
        "F#m": "F#2:.5 C#3:.5 A3:.5 E4:.5 C#4:.5 A3:.5 E3:.5 C#3:.5", "E": "E2:.5 B2:.5 F#3:.5 A3:.5 B3:.5 A3:.5 F#3:.5 B2:.5",
        "Bm": "B2:.5 F#3:.5 A3:.5 D4:.5 C#4:.5 A3:.5 F#3:.5 D3:.5", "C#m": "C#3:.5 G#3:.5 B3:.5 E4:.5 G#3:1 B3:1", "Dm": "D3:.5 A3:.5 F4:.5 E4:.5 A3:1 F3:1",
    }
    one = ["A", "A2", "D", "Dl", "F#m", "Bm", "D", "E"]
    two = ["D", "C#m", "Bm", "E", "D", "C#m", "Dm", "E"]
    form = ["A", "A2", "D", "E"] + one + two + ["A", "Dl", "A", "Dl"] + one + two[:0] + ["D", "Dm", "A", "A", "D", "Dm", "A", "A"][:8]
    for i, chord in enumerate(form):
        text = pick[chord]
        if i == len(form) - 1:
            text = "A2+E3+B3+C#4+E4:4"
        p.play("guitar", guitar, text, i * 4, 0.34, pan=-0.28, ring=2.4 if i < len(form) - 1 else 5, arch=0.05, roll=0.05)
    p.play("harp", harp, """E4:.5 A4:.5 B4:1 E5:2 | C#5:3 r:1 | B4:.5 C#5:.5 A4:1 F#4:2 | G#4:3 r:1
              E4:.5 A4:.5 B4:1 F#5:2 | D5:1.5 C#5:.5 B4:2 | A4:.5 B4:.5 C#5:1 F#4:2 | B4:4""", 16, 0.52, pan=0.22, ring=3.5, late=0.01)
    p.play("cello", cellos, """F#3:2 A3:2 | E3:3 r:1 | D3:1 F#3:1 A3:2 | G#3:3 r:1
              F#3:1.5 G#3:.5 A3:2 | B3:2 G#3:2 | A3:2 F3:2 | E3:4""", 48, 0.46, pan=0.12, legato=1.03, attack=0.14, arch=0.14, loose=0.015, shift=0)
    p.play("harp", harp, "r:6 A5:.5 F#5:.5 E5:1 | r:6 F#5:.5 D5:.5 C#5:1 | r:6 A5:.5 F#5:.5 E5:1 | r:8", 48, 0.34, pan=0.35, ring=3)
    p.play("strings", violas, "A3:4 | G#3:4 | D4:4 | B3:4 | A3:4 | G#3:4 | A3:4 | G#3:4", 48, 0.26, legato=1.06, attack=0.5, pan=-0.2, loose=0.03)
    p.play("piano", piano, "E5:2 A5:2 | B5:3 r:1 | E5:2 A5:2 | G#5:3 r:1", 80, 0.4, pedal=True)
    p.play("strings", violas, "C#4:4 | E4:4 | C#4:4 | E4:4", 80, 0.24, legato=1.06, attack=0.6, pan=-0.2, loose=0.03)
    p.play("strings", cellos, "E3:4 | G#3:4 | E3:4 | G#3:4", 80, 0.26, legato=1.06, attack=0.6, pan=0.25, loose=0.03)
    p.play("harp", harp, """E4:.5 A4:.5 B4:1 E5:2 | C#5:2.5 B4:.5 A4:1 | B4:.5 C#5:.5 A4:1 F#4:2 | G#4:3 r:1
              E4:.5 A4:.5 B4:1 F#5:2 | D5:1.5 E5:.5 C#5:1 B4:1 | A4:.5 B4:.5 C#5:1 E5:1 D5:1 | B4:4""", 96, 0.54, pan=0.22, ring=3.5, late=0.01)
    p.play("strings", cellos, "C#4:4 | B3:4 | A3:4 | G#3:4 | A3:4 | F#3:4 | F#3:4 | G#3:4 | F#3:4 | F3:4 | E3:8 | F#3:4 | F3:4 | E3:8", 96, 0.28, legato=1.05, attack=0.5, pan=0.25, loose=0.03)
    p.play("bass", bass, "A1:4 | A1:3 E2:1 | D2:4 | D2:3 A1:1 | F#2:4 | B1:3 F#2:1 | D2:4 | E2:4", 16, 0.36, legato=0.95)
    p.play("bass", bass, "D2:4 | C#2:4 | B1:4 | E2:4 | D2:4 | C#2:4 | D2:4 | E2:4", 48, 0.36, legato=0.95)
    p.play("bass", bass, "A1:4 | A1:3 E2:1 | D2:4 | D2:3 A1:1 | F#2:4 | B1:3 F#2:1 | D2:4 | E2:4 | D2:4 | D2:4 | A1:8 | D2:4 | D2:4 | A1:8", 96, 0.36, legato=0.95)
    p.play("harp", harp, "r:2 A4:1 D5:1 | F5:3 E5:1 | C#5:4 | r:4 | r:2 A5:1 D5:1 | F5:3 E5:1 | r:1 E4:.5 A4:.5 B4:1 E5:1 | C#5:4", 128, 0.42, pan=0.25, ring=4.5)
    # While the cello speaks, everybody else steps back.
    for name in ("guitar", "harp", "bass", "strings", "piano"):
        p.ride(name, 48, 78, -3.5, 3)
    p.ride("harp", 130, 160, 1.5)
    p.ride("guitar", 130, 160, -1.5)
    x = p.mix({
        "guitar": (-5, 0.2, lambda x: bell(cut(x, 80, 5500, 1), 280, 0.8, -1.5)),
        "harp": (-3, 0.32, dark(3800, -3)),
        "cello": (-6, 0.36, lambda x: cut(x, 70, 6000, 1)),
        "strings": (-9, 0.45, lambda x: shelf(cut(x, 110, 6000, 1), 2500, -4, True)),
        "piano": (-3, 0.36, felt),
        "bass": (-6, 0.06, lambda x: cut(x, 38, 2400, 1)),
    }, room=dict(seconds=1.8, damp=0.5, seed=7))
    return finish(x, -21, fade=3.5)


def orbit():
    """Above the air: the motif in slow motion, with a raised fourth, and a long way to look down."""
    p = Piece("orbit", 60, 66, 61, breath=0.01, tail=8)
    r = p.rng
    violins = Instrument("violins", r, layers=[1, 2], release=1.2, bright=(2550, 8000))
    violas = Instrument("violas", r, layers=[1], release=1.2, bright=(2210, 7200))
    cellos = Instrument("cellos", r, layers=[1], release=1.2, bright=(2040, 6720))
    vibes = Instrument("vibes", r, layers=[1, 2], release=1.5, bright=(2550, 9600))
    piano = Instrument("piano", r, layers=[2], release=1.0, bright=(1700, 6720))
    horn = Instrument("horn", r, layers=[1], release=0.5, bright=(1360, 3840))
    p.pedal(range(0, 65, 4))
    p.play("strings", cellos, "D3+A3:8 | D3+B3:8 | D3+Bb3:8 | D3+A3:8 | G2+D3:4 | A2+E3:4 | B2+F#3:8 | G2+D3:8 | D3+A3:8", 0, 0.3, legato=1.08, attack=1.4, pan=0.25, loose=0.05, last=3)
    p.play("strings", violas, "E4+F#4:8 | E4+G#4:8 | D4+G4:8 | E4+F#4:8 | B3+F#4:4 | D4+G4:4 | C#4+F#4:8 | B3+F#4:8 | E4+F#4:8", 0, 0.28, legato=1.08, attack=1.6, pan=-0.1, loose=0.05, last=3)
    p.play("strings", violins, "r:8 | B4+E5:8 | Bb4+D5:8 | A4+E5:8 | D5+A5:4 | B4+E5:4 | A4+D5:8 | B4+D5:8 | A4+E5:8", 0, 0.24, legato=1.08, attack=1.8, pan=-0.4, loose=0.05, last=3)
    p.play("piano", piano, """r:2 A4:1 D5:1 | E5:4 | r:2 A5:2 | G#5:4 | r:2 Bb4:1 D5:1 | G5:4 | r:1 A4:1 D5:1 E5:1 | A5:4 | F#5:4 | E5:4
              r:2 F#5:1 E5:1 | D5:4 | r:2 D5:1 B4:1 | A5:4~ | r:1 A4:1 D5:1 E5:1 | A5:4~""", 0, 0.42, pedal=True, loose=0.015)
    p.play("vibes", vibes, "r:6 A5:1 C#6:1 | r:6 B5:1 E6:1 | r:6 Bb5:1 D6:1 | r:6 A5:1 E6:1 | r:12 | r:2 A5:1 C#6:1 | r:6 B5:1 F#5:1 | r:6 E6:2", 0, 0.34, pan=0.35, ring=6)
    p.play("horn", horn, "r:24 A3:2 D4:2 | E4:4 | A4:4 | G4:2 E4:2 | F#4:4 | D4:4 | r:4 B3:4 | A3:6", 0, 0.4, legato=1.02, attack=0.25, pan=0.1, last=3)
    x = p.mix({
        "strings": (-3, 0.55, lambda x: low_mono(shelf(cut(x, 90, 7000, 1), 2600, -3, True))),
        "piano": (-1, 0.5, felt), "vibes": (-8, 0.6, dark(3500, -4)),
        "horn": (-9, 0.65, lambda x: width(cut(x, 100, 3500, 1), 0.5)),
    }, room=dict(seconds=2.9, size=(22.0, 14.0, 8.0), damp=0.5, seed=12))
    return finish(low_mono(x), -21, fade=4)


def path():
    """The way down to the water: a walk in three, picked on a guitar, sung by a piano and a clarinet."""
    p = Piece("path", 98, 210, 211, bar=3, slows=[(57, 60, 0.07), (105, 108, 0.12), (129, 132, 0.12), (177, 180, 0.1), (195, 210, 0.28)], breath=0.016, tail=6)
    r = p.rng
    guitar = Instrument("guitar", r, layers=[1, 2], release=0.4, bright=(2380, 9000))
    piano = Instrument("piano", r, layers=[2, 3], release=0.35, bright=(1870, 8320))
    low = Instrument("piano", r, layers=[2], release=0.4, bright=(1530, 5760))
    clarinet = Instrument("clarinet", r, layers=[1, 2], release=0.2, bright=(2040, 8000))
    harp = Instrument("harp", r, release=1.6, bright=(2550, 10400))
    bass = Instrument("bass", r, layers=[1, 2, 3], release=0.18, bright=(1190, 6000))
    violas = Instrument("violas", r, layers=[1], release=0.7, bright=(2210, 6880))
    cellos = Instrument("cellos", r, layers=[1], release=0.7, bright=(2040, 6720))
    p.pedal(range(0, 207, 3))
    pick = {
        "G": "G2 D3 B3 D4 B3 D3", "G/B": "B2 D3 G3 D4 G3 D3", "C": "C3 G3 B3 E4 B3 G3", "D": "D3 A3 C4 E4 C4 A3",
        "Em": "E2 B2 G3 D4 G3 B2", "Bm": "B2 F#3 A3 D4 A3 F#3", "Am": "A2 E3 G3 C4 G3 E3", "A7": "C#3 G3 A3 E4 A3 G3",
        "Cm": "C3 G3 C4 Eb4 C4 G3", "G/D": "D3 G3 B3 D4 B3 G3",
    }
    roots = {"G": "G2:2 D2:1", "G/B": "B1:2 D2:1", "C": "C2:2 G2:1", "D": "D2:2 A2:1", "Em": "E2:2 B1:1", "Bm": "B1:2 F#2:1", "Am": "A2:2 E2:1", "A7": "C#2:2 E2:1", "Cm": "C2:2 G2:1", "G/D": "D2:2 G2:1"}
    walk = ["G", "G/B", "C", "D", "Em", "Bm", "C", "D", "G", "G/B", "C", "D", "Em", "Am", "D", "G"]
    turn = ["Em", "Em", "A7", "A7", "C", "G/B", "Am", "D", "Em", "Bm", "C", "Cm", "G/D", "D", "G", "G"]

    def picked(chords, at, loud):
        for i, chord in enumerate(chords):
            p.play("guitar", guitar, " ".join(f"{n}:.5" for n in pick[chord].split()), at + i * 3, loud, pan=-0.3, ring=1.2, arch=0.05)

    def below(chords, at, loud):
        for i, chord in enumerate(chords):
            p.play("bass", bass, roots[chord], at + i * 3, loud, legato=0.93, late=0.006)

    tune = """B4:1.5 A4:.5 G4:1 | D4:2 G4:1 | E5:1.5 D5:.5 B4:1 | A4:3 | G4:1 A4:1 B4:1 | D5:2 F#4:1 | E4:1 G4:1 B4:1 | A4:2.5 r:.5
              B4:1.5 A4:.5 G4:1 | D4:2 G4:1 | E5:1.5 F#5:.5 G5:1! | F#5:1 E5:2 | D5:1 B4:1 G4:1 | A4:1 B4:1 E4:1 | C5:1 A4:1 F#4:1 | G4:3"""
    # The first steps: only the guitar.
    picked(["G", "C", "G", "D"], 0, 0.33)
    p.play("harp", harp, "r:3 | r:1 G5:1 B5:1 | r:3 | r:1 A5:1 E5:1", 0, 0.28, pan=0.35, ring=3)
    picked(walk, 12, 0.34)
    p.play("piano", piano, tune, 12, 0.42, pedal=True, late=0.012, arch=0.1)
    below(walk[8:], 36, 0.36)
    p.play("strings", violas, "D4:6 | E4:3 | C4:3 | B3:3 | C4:3 | C4:3 | B3:3", 36, 0.24, legato=1.05, attack=0.5, pan=-0.15, loose=0.03)

    # The path turns, and somebody walks along.
    picked(turn, 60, 0.32)
    below(turn, 60, 0.38)
    p.play("clarinet", clarinet, """E4:2 G4:1 | B4:2.5 r:.5 | A4:1 C#5:1 E5:1 | A4:2.5 r:.5 | G4:1 E4:1 G4:1 | D5:2 B4:1 | C5:1 B4:1 G4:1 | A4:2.5 r:.5
              E5:2 D5:1 | B4:1 F#4:2 | E4:1 G4:1 B4:1 | Eb5:1.5 D5:.5 C5:1 | B4:1 D5:1 G4:1 | A4:1.5 G4:.5 F#4:1 | G4:3 | r:3""", 60, 0.42, legato=1.02, attack=0.04, late=0.016, arch=0.13, pan=0.12)
    p.play("strings", violas, "G3:6 | G3:6 | G3:3 | G3:3 | E3:3 | A3:3 | B3:3 | A3:3 | G3:3 | G3:3 | B3:3 | A3:3 | B3:6", 60, 0.24, legato=1.05, attack=0.5, pan=-0.2, loose=0.03)
    p.play("strings", cellos, "E3:6 | E3:6 | C3:3 | D3:3 | C3:3 | D3:3 | G3:3 | F#3:3 | E3:3 | Eb3:3 | D3:6 | D3:6", 60, 0.27, legato=1.05, attack=0.5, pan=0.28, loose=0.03)
    p.play("harp", harp, "r:42 | r:1 B4:.5 D5:.5 G5:1 | r:3", 60, 0.34, pan=0.35, ring=3)

    # A bench with a view. The guitar rests, the tune of the agency goes by once.
    p.play("left", low, "C3+G3:3 | B2+G3:3 | A2+E3:3 | E2+B2:3 | C3+G3:3 | B2+F#3:3 | A2+E3:3 | D2+A2:3", 108, 0.28, pedal=True, roll=0.02)
    p.play("piano", piano, "r:1 E4+B4:2 | r:1 D4+B4:2~ | D5:1 G5:1 A5:1 | D6:3 | B5:1.5 A5:.5 E5:1 | D5+A4:3~ | C5:1 B4:1 G4:1 | A4+E4:3~", 108, 0.36, pedal=True, late=0.01, arch=0.1)
    p.play("strings", violas, "E4:3 | D4:3 | C4:3 | D4:3 | E4:3 | D4:3 | C4:3 | C4:3", 108, 0.24, legato=1.06, attack=0.7, pan=-0.15, loose=0.03)
    p.play("strings", cellos, "G3:3 | G3:3 | G3:3 | G3:3 | G3:3 | F#3:3 | E3:3 | F#3:3", 108, 0.24, legato=1.06, attack=0.7, pan=0.28, loose=0.03)

    # Back the same way, in company.
    picked(walk, 132, 0.36)
    below(walk, 132, 0.4)
    p.play("piano", piano, tune, 132, 0.46, pedal=True, late=0.014, arch=0.1)
    p.play("clarinet", clarinet, """r:3 | r:3 | G4:3 | F#4:2.5 r:.5 | r:3 | r:3 | G4:1 E4:1 D4:1 | E4:1 F#4:1.5 r:.5
              r:3 | B3:1 D4:1 E4:1 | G4:3 | A4:2.5 r:.5 | G4:1 D4:1 E4:1 | C4:2.5 r:.5 | r:3 | r:3""", 132, 0.32, legato=1.02, attack=0.06, late=0.02, pan=0.15)
    p.play("strings", violas, "D4:6 | E4:3 | E4:3 | D4:6 | E4:3 | C4:3 | D4:6 | E4:3 | C4:3 | D4:3 | C4:3 | C4:3 | B3:3", 132, 0.25, legato=1.05, attack=0.45, pan=-0.2, loose=0.03)
    p.play("strings", cellos, "B3:3 | G3:3 | G3:3 | A3:3 | G3:3 | F#3:3 | G3:3 | A3:3 | B3:3 | G3:3 | G3:3 | A3:3 | G3:3 | G3:3 | F#3:3 | G3:3", 132, 0.27, legato=1.05, attack=0.45, pan=0.28, loose=0.03)
    p.play("harp", harp, "r:9 | r:1 A5:.5 C6:.5 E6:1 | r:9 | r:1 E5:.5 A5:.5 C6:1", 132, 0.3, pan=0.35, ring=3)
    # The last bend.
    picked(["C", "Cm", "G", "C", "Cm"], 180, 0.29)
    p.play("piano", piano, "r:1 E5:1 G5:1 | Eb5:3 | D5:1 B4:1 G4:1 | r:1 E4:1 G4:1 | Eb4:2 D4:1", 180, 0.33, pedal=True)
    p.play("strings", cellos, "G3:3 | Eb3:3 | D3:3 | G3:3 | Eb3:3 | D3:9", 180, 0.24, legato=1.04, attack=0.7, pan=0.28, loose=0.03, last=2)
    p.play("guitar", guitar, "G2+D3+B3+D4+A4:3", 195, 0.33, pan=-0.3, ring=6, roll=0.09)
    p.play("harp", harp, "r:2 D5:1 | G5:1 B5:1 D6:1", 195, 0.28, pan=0.35, ring=5)
    p.ride("clarinet", 60, 104, 3)
    p.ride("guitar", 60, 104, -1.5)
    x = p.mix({
        "guitar": (-1.5, 0.2, lambda x: bell(cut(x, 80, 5600, 1), 280, 0.8, -2)),
        "piano": (0, 0.22, felt), "left": (-5, 0.2, felt),
        "clarinet": (-4.5, 0.36, lambda x: shelf(width(cut(x, 130, 6800, 1), 0.6), 2800, -3.5, True)),
        "harp": (-7, 0.38, dark(3800, -4)),
        "bass": (-5, 0.06, lambda x: bell(cut(x, 38, 2600, 1), 90, 0.8, 1.5)),
        "strings": (-9, 0.44, lambda x: low_mono(shelf(cut(x, 115, 6300, 1), 2500, -4, True))),
    }, room=dict(seconds=1.6, damp=0.5, seed=17))
    return finish(x, -20.5, fade=3.5)


def lamps():
    """The last lamps along the quay: a felt piano, a cello, and vibes for the lights on the water."""
    p = Piece("lamps", 66, 152, 223, slows=[(38, 40, 0.1), (70, 72, 0.1), (102, 104, 0.14), (132, 152, 0.28)], breath=0.02, tail=7)
    r = p.rng
    piano = Instrument("piano", r, layers=[2], release=0.4, bright=(1700, 6900))
    low = Instrument("piano", r, layers=[2], release=0.45, bright=(1450, 5200))
    cello = Instrument("cellos", r, layers=[1, 3], release=0.6, bright=(1900, 6200))
    vibes = Instrument("vibes", r, layers=[1, 2], release=1.2, bright=(2200, 8000))
    violas = Instrument("violas", r, layers=[1], release=0.9, bright=(2100, 6000))
    violins = Instrument("violins", r, layers=[1], release=0.9, bright=(2100, 6200))
    bass = Instrument("bass", r, layers=[1, 2], release=0.25, bright=(1020, 4600))
    p.pedal(range(0, 149, 4))
    one = ["Eb2:1 Bb2:1 G3+D4:2", "C2:1 G2:1 Eb3+Bb3:2", "Ab2:1 Eb3:1 G3+C4:2", "Bb1:1 F2:1 Eb3+Ab3:2", "G2:1 D3:1 F3+Bb3:2", "C2:1 G2:1 Eb3+Bb3:2", "F2:1 C3:1 Eb3+Ab3:2", "Bb1:1 F2:1 D3+Ab3:2"]
    two = ["Eb2:1 Bb2:1 G3+D4:2", "C2:1 G2:1 Eb3+Bb3:2", "Ab2:1 Eb3:1 G3+C4:2", "Bb1:1 F2:1 D3+Ab3:2", "G2:1 Eb3:1 Bb3:2", "F2:1 C3:1 Eb3+Ab3:2", "Bb1:1 F2:1 D3+Ab3:2", "Eb2:1 Bb2:1 G3:2"]
    first = "Bb4:1.5 G4:.5 F4:2 | Eb5:1 D5:1 Bb4:2 | C5:1.5 Bb4:.5 G4:2 | F4:3 r:1 | D5:1 F5:1 D5:1 Bb4:1 | G4:1 Bb4:1 Eb5:2 | C5:1 Ab4:1 G4:2 | F4:3 r:1"
    second = "Bb4:1.5 G4:.5 F4:2 | Eb5:1 D5:1 G5:2! | F5:1 Eb5:1 C5:2 | D5:1 C5:1 Bb4:2 | Eb5:1 Bb4:1 G4:2 | C5:1 Bb4:1 Ab4:2~ | G4:1 F4:1 D4:2 | Eb4:4"

    def hand(chords, at, loud):
        for i, bar in enumerate(chords):
            p.play("left", low, bar, at + i * 4, loud, pedal=True, roll=0.018)

    p.play("left", low, "Eb2+Bb2:4 | Ab2+Eb3:4", 0, 0.26, pedal=True, roll=0.03)
    p.play("vibes", vibes, "r:2 D5:1 G5:1 | r:2 G5:1 C5:1", 0, 0.3, pan=0.3, ring=4)
    hand(one, 8, 0.28)
    p.play("piano", piano, first, 8, 0.4, pedal=True, late=0.014, arch=0.1)
    hand(two, 40, 0.29)
    p.play("piano", piano, second, 40, 0.43, pedal=True, late=0.014, arch=0.12)
    p.play("bass", bass, "Eb2:4 | C2:4 | Ab2:4 | Bb1:4 | G2:4 | F2:4 | Bb1:4 | Eb2:4", 40, 0.34, legato=0.95)
    p.play("strings", violas, "G3:4 | G3:4 | Eb4:4 | D4:4 | Bb3:4 | C4:4 | Ab3:4 | G3:4", 40, 0.22, legato=1.06, attack=0.7, pan=-0.2, loose=0.03)
    p.play("vibes", vibes, "r:14 F5:1 Ab5:1 | r:14 Bb4:1 G5:1", 40, 0.26, pan=0.3, ring=4)

    # The cello tells what the day was like. For two bars it gets warmer than anybody expects.
    hand(["C2:1 G2:1 Eb3+Bb3:2", "Bb1:1 G2:1 Eb3+G3:2", "Ab2:1 Eb3:1 C3+G3:2", "G2:1 Bb2:1 Eb3+Bb3:2", "F2:1 C3:1 Eb3+Ab3:2", "Db2:1 Ab2:1 F3+C4:2", "Bb1:1 F2:1 Eb3+Ab3:2", "Bb1:1 F2:1 D3+Ab3:2"], 72, 0.27)
    p.play("cello", cello, "G3:2 C4:1 D4:1 | Eb4:3 D4:1 | C4:2 Eb4:1 G4:1 | F4:1 Eb4:2.5 r:.5 | C4:1.5 Bb3:.5 C4:2 | F4:2 Eb4:1 C4:1 | Bb3:2 C4:1 Eb4:1 | D4:3.5 r:.5", 72, 0.44, pan=0.1, legato=1.03, attack=0.14, arch=0.15, loose=0.015)
    p.play("vibes", vibes, "r:6 Bb5:1 G5:1 | r:6 G5:1 Bb5:1 | r:4 Ab5:1 F5:1 C6:2 | r:6 F5:1 Bb5:1", 72, 0.28, pan=0.35, ring=4.5)
    p.play("bass", bass, "C2:4 | Bb1:4 | Ab2:4 | G2:4 | F2:4 | Db2:4 | Bb1:4 | Bb1:4", 72, 0.34, legato=0.95)
    p.play("strings", violins, "r:20 | Ab4:4 | Ab4:4 | F4:4", 72, 0.2, legato=1.06, attack=0.9, pan=-0.35, loose=0.03)

    hand(two, 104, 0.28)
    p.play("piano", piano, second, 104, 0.4, pedal=True, late=0.014, arch=0.1)
    p.play("vibes", vibes, "r:3 Bb5:1 | r:4 | r:4 | r:3 F5:1 | r:4 | r:3 F5:1 | r:8", 104, 0.24, pan=0.35, ring=4)
    p.play("cello", cello, "Bb3:4 | G3:3 Bb3:1 | C4:4 | Bb3:4 | Bb3:4 | C4:3 Ab3:1 | F3:4 | G3:3.5 r:.5", 104, 0.3, pan=0.12, legato=1.04, attack=0.35, arch=0.08, loose=0.02)
    p.play("bass", bass, "Eb2:4 | C2:4 | Ab2:4 | Bb1:4 | G2:4 | F2:4 | Bb1:4 | Eb2:4", 104, 0.34, legato=0.95)
    # One lamp stays on.
    p.play("left", low, "Ab2+Eb3:2 G3+C4:2 | Db2+Ab2:2 F3+C4:2 | Eb2+Bb2:8", 136, 0.25, pedal=True, roll=0.03)
    p.play("piano", piano, "r:2 Eb5:1 C5:1 | r:2 Ab4:1 F4:1 | G4:2 D5:1 F5:1 | Bb5:4~", 136, 0.3, pedal=True)
    p.play("strings", violas, "C4:4 | C4:4 | Bb3:8", 136, 0.2, legato=1.04, attack=0.9, pan=-0.2, loose=0.03, last=2.5)
    p.ride("left", 72, 102, -2)
    p.ride("bass", 72, 102, -1)
    x = p.mix({
        "piano": (0, 0.26, felt), "left": (-4.5, 0.2, felt),
        "cello": (-4.5, 0.4, lambda x: width(cut(x, 70, 5200, 1), 0.7)),
        "vibes": (-9, 0.5, dark(2700, -5)),
        "strings": (-10, 0.5, lambda x: low_mono(shelf(cut(x, 120, 5400, 1), 2300, -5, True))),
        "bass": (-7, 0.06, lambda x: cut(x, 38, 2000, 1)),
    }, room=dict(seconds=2.2, damp=0.45, seed=19))
    return finish(x, -21.5, fade=4)


def sketch():
    """An idea on the back of an envelope: electric piano, bass and brushes, nobody in a hurry."""
    p = Piece("sketch", 84, 176, 227, swing=0.16, slows=[(46, 48, 0.04), (110, 112, 0.06), (168, 176, 0.2)], breath=0.007, tail=5)
    r = p.rng
    rhodes = Instrument("rhodes", r, layers=[1, 2, 3], release=0.3, bright=(1700, 7200))
    comp = Instrument("rhodes", r, layers=[1, 2], release=0.18, bright=(1360, 5200))
    bass = Instrument("bass", r, layers=[1, 2, 3], release=0.13, bright=(1190, 6200))
    guitar = Instrument("guitar", r, layers=[1, 2], release=0.25, bright=(2380, 8800))
    vibes = Instrument("vibes", r, layers=[1], release=0.9, bright=(2300, 8400))
    kit = brushes(p)
    chords = {"Em": "G3+B3+D4", "A": "G3+C#4", "C": "G3+B3+E4", "Bm": "F#3+A3+D4", "Am": "G3+C4", "B": "F#3+A3+E4", "D": "F#3+B3"}
    lines = {
        "Em": "E2:1.5 E2:.5~ r:.5 B1:.5 D2:1", "A": "A1:1.5 A1:.5~ r:.5 E2:.5 G2:1", "C": "C2:1.5 C2:.5~ r:.5 G2:.5 E2:1", "Bm": "B1:1.5 B1:.5~ r:.5 F#2:.5 D2:1",
        "Am": "A1:1.5 A1:.5~ r:.5 E2:.5 C2:1", "B": "B1:1.5 B1:.5~ r:.5 F#2:.5 A2:1", "D": "D2:1.5 D2:.5~ r:.5 A2:.5 F#2:1",
    }
    # Two ways to lay the chords, so that no bar is the copy of the one before it.
    strokes = ["r:.5 {c}:1 r:1 {c}:.5~ r:1", "{c}:1.5 r:1 {c}:1~ r:.5", "r:.5 {c}:2 r:1.5", "{c}:.5~ r:1 {c}:1 r:1.5"]
    line = ["Em", "A", "Em", "A", "C", "Bm", "Am", "B"]
    bridge = ["C", "D", "Bm", "Em", "Am", "Bm", "C", "D"]
    tune = """r:.5 F#4:.5 G4:.5 B4:1.5 A4:1 | C#5:1 B4:.5 G4:1.5 r:1 | r:.5 F#4:.5 G4:.5 B4:1 D5:1 B4:.5 | A4:2.5 r:1.5
              r:.5 G4:.5 B4:.5 E5:1.5 D5:1 | B4:1 A4:.5 F#4:1.5 r:1 | r:.5 E4:.5 G4:.5 C5:1 B4:1 G4:.5 | A4:1 F#4:2 r:1"""
    again = """r:.5 F#4:.5 G4:.5 B4:1.5 E5:1 | C#5:1.5 B4:.5 A4:1 r:1 | r:.5 F#4:.5 G4:.5 B4:1 D5:1 F#5:.5 | E5:2.5 r:1.5
              r:.5 G4:.5 B4:.5 E5:1 F#5:1 E5:.5 | D5:1 B4:.5 F#4:1.5 r:1 | r:.5 E4:.5 G4:.5 C5:1 B4:1 G4:.5 | F#4:3 r:1"""
    form = [("in", ["Em", "A", "Em", "A"]), ("one", line), ("two", line), ("bridge", bridge), ("rest", ["Em", "A", "C", "B"]), ("three", line), ("out", ["Em", "A", "Em", "Em"])]
    at = 0
    for part, bars in form:
        for i, chord in enumerate(bars):
            on = at + i * 4
            last = part == "out" and i == 3
            if last:
                p.play("comp", comp, "E2+B2+G3+D4+F#4:4", on, 0.3, legato=1.3, roll=0.03, pan=-0.12)
                continue
            p.play("comp", comp, strokes[(i * 3 + len(part)) % 4].format(c=chords[chord]), on, 0.34, pan=-0.12, legato=0.95, loose=0.008, arch=0.03)
            if part not in ("in", "rest"):
                p.play("bass", bass, lines[chord], on, 0.44, legato=0.85, loose=0.006, late=0.008)
            if part == "rest":
                p.play("bass", bass, lines[chord].split()[0].split(":")[0] + ":3.5", on, 0.4, legato=0.95, late=0.008)
            if part in ("one", "two", "bridge", "three"):
                p.hit("brush", kit["tap"], [(1, 0), (3, 0.03)] + [(b, -0.13) for b in (1.5, 2.5, 3.5) if r.random() < 0.4], 0.2, 0.12, start=on)
                p.hit("kick", kit["kick"], [0, (2.5, -0.06)], 0.26, start=on)
            if part != "in":
                p.hit("brush", kit["foot"], [1, 3], 0.2, -0.12, start=on, gain=0.5)
            if part in ("bridge", "three") and i % 2 == 0:
                p.hit("stir", kit["stir"], [0], 0.28, 0.15, start=on)
        if part == "two":
            p.play("lead", rhodes, tune, at, 0.46, late=0.016, legato=0.97, arch=0.08, pan=0.08)
        if part == "three":
            p.play("lead", rhodes, again, at, 0.48, late=0.016, legato=0.97, arch=0.08, pan=0.08)
            p.play("vibes", vibes, "r:15 B5:1 | r:15 E5:1", at, 0.3, pan=0.35, ring=3)
        if part == "one":
            p.play("lead", rhodes, "r:14 B4:.5 D5:1.5 | r:14 E4:.5 F#4:1.5", at, 0.36, late=0.016, pan=0.08)
        if part == "bridge":
            p.play("guitar", guitar, """E4:2 G4:1 B4:1 | A4:3 r:1 | D4:1 F#4:1 A4:2 | G4:3 r:1
                      E4:1 C5:1 B4:2 | F#4:1.5 A4:.5 D4:2 | E4:1 G4:1 E4:2 | F#4:3 r:1""", at, 0.46, pan=-0.24, late=0.014, legato=1.02)
        if part == "rest":
            p.play("vibes", vibes, "r:2 F#5:1 B5:1 | r:4 | r:2 G5:1 D5:1 | r:2 E5:1 F#5:1", at, 0.34, pan=0.35, ring=3.5)
        if part == "out":
            p.play("lead", rhodes, "r:.5 F#4:.5 G4:.5 B4:2.5 | r:4 | r:.5 F#4:.5 G4:.5 D5:2.5 | r:1 B4:3~", at, 0.36, late=0.016, pan=0.08)
        at += len(bars) * 4
    keys = lambda x: width(shelf(bell(cut(x, 60, None, 1), 350, 0.8, -2.5), 1800, 3, True), 0.8)
    p.ride("bass", 80, 111, -2, 0.5)
    x = p.mix({
        "lead": (0, 0.2, keys), "comp": (-4.5, 0.16, keys),
        "bass": (-3.5, 0.05, lambda x: bell(cut(x, 38, 2600, 1), 85, 0.8, 1.5)),
        "guitar": (-2.5, 0.24, lambda x: cut(x, 110, 5000, 1)),
        "vibes": (-9, 0.42, dark(3000, -4)),
        "stir": (-15, 0.12, None), "brush": (-11, 0.12, None), "kick": (-9, 0.06, None),
    }, room=dict(seconds=1.0, size=(8.0, 6.5, 3.2), seed=4))
    return finish(x, -20.5, fade=2.5)


def still():
    """After a flight: a few notes on a piano in the next room, and much time between them."""
    p = Piece("still", 58, 72, 229, slows=[(60, 72, 0.2)], breath=0.02, tail=8)
    r = p.rng
    piano = Instrument("piano", r, layers=[2], release=0.7, bright=(1500, 5600))
    vibes = Instrument("vibes", r, layers=[1], release=1.4, bright=(1900, 6400))
    p.pedal(range(0, 69, 4))
    p.play("left", piano, "D2+A2:4 | r:4 | G2+D3:4 | r:4 | B1+F#2:4 | r:4 | G2+D3:4 | A2+E3:4 | D2+A2:4 | r:4 | G2+D3:4 | r:4 | E2+B2:4 | r:4 | A2+E3:4 | r:4 | D2+A2:8", 0, 0.22, pedal=True, roll=0.04)
    p.play("piano", piano, """r:2 E4+F#4:2~ | r:2 A4:2 | r:2 F#4+B4:2~ | r:4 | r:1 D5:1 C#5:2~ | F#4:4 | r:2 B4:2 | G4:4
              r:2 E4+F#4:2~ | r:1 A4:1 E5:2 | r:2 D5:2 | B4:4 | r:2 F#4:1 G4:1 | D5:4 | r:2 B4:2 | G4:4 | r:2 E4+F#4:2~ | A4:4~""", 0, 0.3, pedal=True, loose=0.02)
    p.play("vibes", vibes, "r:15 D5:1 | r:15 E5:1 | r:15 D5:1 | r:14 E5:2", 0, 0.26, pan=0.3, ring=6)
    # So soft that it is noticed only when it stops.
    violas = Instrument("violas", r, layers=[1], release=1.6, bright=(1700, 4800))
    cellos = Instrument("cellos", r, layers=[1], release=1.6, bright=(1500, 4400))
    p.play("strings", cellos, "D3+A3:8 | D3+B3:8 | F#3:8 | D3+B3:4 | E3+B3:4 | D3+A3:8 | D3+B3:8 | E3+B3:8 | E3+G3:8 | D3+A3:12", 0, 0.24, legato=1.12, attack=2.2, pan=0.2, loose=0.05, last=4)
    p.play("strings", violas, "F#4:8 | F#4:8 | D4:8 | D4:8 | F#4:8 | F#4:8 | D4:8 | D4:8 | E4:12", 0, 0.22, legato=1.12, attack=2.6, pan=-0.2, loose=0.05, last=4)
    x = p.mix({"strings": (-10, 0.6, lambda x: low_mono(shelf(cut(x, 110, 4200, 1), 2000, -5, True))), "piano": (0, 0.5, felt), "left": (-3.5, 0.4, felt), "vibes": (-10, 0.7, dark(2200, -6))}, room=dict(seconds=2.6, size=(16.0, 11.0, 6.0), damp=0.4, seed=29))
    return finish(cut(x, None, 5200, 1), -22, fade=5)


def hold():
    """On the pad: a quiet clock, one second a step, and a low string that will not settle. A loop."""
    p = Piece("hold", 60, 32, 71, breath=0, tail=8)
    r = p.rng
    trem = Instrument("cellotrem", r, layers=[1], release=0.9, bright=(1530, 5120))
    cellos = Instrument("cellos", r, layers=[1], release=0.9, bright=(1530, 5120))
    bass = Instrument("bass", r, layers=[1, 2], release=0.2, bright=(1020, 4160))
    piano = Instrument("piano", r, layers=[2], release=0.5, bright=(1530, 6400))
    guitar = Instrument("guitar", r, layers=[1], release=0.05, bright=(2040, 8000))
    vibes = Instrument("vibes", r, layers=[1], release=1.0, bright=(2550, 8000))
    p.pedal(range(0, 90, 8))
    for turn in (0,):
        p.play("strings", trem, "D3:8 | D3:8 | Eb3:8 | D3:8", turn, 0.34, legato=1.07, attack=1.3, pan=0.2, loose=0.02)
        p.play("strings", cellos, "A2:8 | Bb2:8 | Bb2:8 | A2:8", turn, 0.3, legato=1.07, attack=1.5, pan=-0.2, loose=0.02)
        p.play("bass", bass, "D2:1 D2:1~ r:1 D2:1~", turn, 0.4, legato=0.6, repeat=8)
        p.play("tick", guitar, "A4:.5~ r:.5 D5:.5 r:.5", turn, 0.26, legato=0.16, repeat=16, pan=0.35, loose=0.003)
        p.play("piano", piano, "r:8 | r:4 A4:1 D5:1 E5:2 | r:8 | r:4 A4:1 D5:1 Eb5:2", turn, 0.34, pedal=True)
        p.play("vibes", vibes, "r:15 A5:1 | r:15 Bb5:1", turn, 0.25, pan=-0.35, ring=4)
    x = p.mix({
        "strings": (-1, 0.4, lambda x: cut(x, 60, 3500, 1)), "bass": (-3, 0.12, lambda x: cut(x, 38, 1800, 1)),
        "tick": (-13, 0.3, lambda x: cut(x, 400, 6000, 1)), "piano": (-3, 0.45, felt), "vibes": (-9, 0.5, None),
    }, room=dict(seconds=1.9, seed=3))
    return loop_finish(x, 32 * SR, -24)


def trouble():
    """Something is wrong: the same clock, twice as fast, with less air. A loop of 16 seconds."""
    p = Piece("trouble", 120, 32, 73, breath=0, tail=5)
    r = p.rng
    trem = Instrument("violintrem", r, layers=[1, 2], release=0.6, bright=(1870, 7200))
    low = Instrument("cellotrem", r, layers=[1, 2], release=0.6, bright=(1530, 5760))
    cpizz = Instrument("cpizz", r, layers=[1, 2], release=0.2, bright=(1530, 7200))
    bass = Instrument("bass", r, layers=[2, 3], release=0.1, bright=(1190, 5120))
    timpani = Instrument("timpani", r, layers=[2, 3], release=0.8, bright=(510, 2880))
    horn = Instrument("horn", r, layers=[1, 2], release=0.3, bright=(1190, 4160))
    for turn in (0,):
        p.play("strings", low, "D3:8 | Eb3:8 | D3:8 | C#3:8", turn, 0.45, legato=1.05, attack=0.5, pan=0.2, loose=0.01)
        p.play("strings", trem, "A4:16 | Bb4:8 | A4:8", turn, 0.35, legato=1.03, attack=0.9, pan=-0.3, loose=0.01)
        p.play("pizz", cpizz, "D3:.5! D3:.5~ A2:.5 D3:.5~ D3:.5 D3:.5~ Bb2:.5 A2:.5", turn, 0.4, legato=0.7, repeat=8, pan=0.1, loose=0.004)
        p.play("bass", bass, "D2:1.5 D2:2.5 | D2:1.5 Eb2:2.5", turn, 0.5, legato=0.6, repeat=4, loose=0.004)
        p.play("timpani", timpani, "D3:8 | r:8 | D3:8 | r:6 A2:2", turn, 0.5, loose=0.004)
        p.play("horn", horn, "r:8 | A3:1 D4:1 E4:2 r:4 | r:8 | A3:1 D4:1 Eb4:4 r:2", turn, 0.4, legato=0.95, attack=0.05, pan=0.05)
    x = p.mix({
        "strings": (-3, 0.35, lambda x: cut(x, 70, 5500, 1)), "pizz": (-2, 0.25, None), "bass": (-2, 0.08, lambda x: cut(x, 38, 2200, 1)),
        "timpani": (-8, 0.3, lambda x: cut(x, 40, 1200, 1)), "horn": (-8, 0.5, lambda x: cut(x, 90, 3500, 1)),
    }, room=dict(seconds=1.4, seed=3))
    return loop_finish(x, 16 * SR, -21.5)


def bonfire():
    """The party: the tune with its sleeves rolled up. A loop."""
    p = Piece("bonfire", 116, 128, 83, swing=0.22, breath=0, tail=4)
    r = p.rng
    guitar = Instrument("guitar", r, layers=[1, 2, 3], release=0.08, bright=(2550, 12000))
    bass = Instrument("bass", r, layers=[2, 3], release=0.1, bright=(1360, 6400))
    clarinet = Instrument("clarinet", r, layers=[2, 3], release=0.12, bright=(2550, 12000))
    marimba = Instrument("marimba", r, layers=[2, 3], release=0.3, bright=(2550, 12800))
    upright = Instrument("upright", r, layers=[1, 2], release=0.12, bright=(2550, 12800))
    chords = ["D", "D", "G", "A", "D", "E", "G", "A", "D", "D", "G", "A", "Bm", "E", "GA", "D"]
    second = ["G", "G", "F#m", "Bm", "Em", "A", "D", "D", "G", "G", "F#m", "Bm", "Em", "A", "A", "A"]
    strum = {"D": "F#4+A4+D5", "G": "G4+B4+D5", "A": "G4+A4+C#5", "E": "G#4+B4+E5", "Bm": "F#4+B4+D5", "F#m": "F#4+A4+C#5", "Em": "G4+B4+E5"}
    low = {"D": "D2:1 r:1 A2:1 r:1", "G": "G2:1 r:1 D2:1 r:1", "A": "A2:1 r:1 E2:1 G2:1", "E": "E2:1 r:1 B1:1 r:1", "Bm": "B1:1 r:1 F#2:1 r:1", "F#m": "F#2:1 r:1 C#2:1 r:1", "Em": "E2:1 r:1 B1:1 r:1"}
    kit = brushes(p, 1.2)
    clap = Drum(r, "vcsl/Idiophones/Struck Idiophones/Claps/*.wav")
    shaker = Drum(r, "vcsl/Idiophones/Struck Idiophones/Shaker, Small/*.wav")
    for turn in (0,):
        for i, chord in enumerate(chords + second):
            on = turn + i * 4
            halves = [("G", 2), ("A", 2)] if chord == "GA" else [(chord, 4)]
            at = on
            for name, long in halves:
                p.play("guitar", guitar, f"r:1 {strum[name]}:.5 r:.5 " * (long // 2), at, 0.5, pan=-0.3, legato=0.5, roll=0.008)
                p.play("bass", bass, " ".join(low[name].split()[: long]), at, 0.6, legato=0.8)
                if i >= 16:
                    p.play("upright", upright, f"r:.5 {strum[name]}:.5 " * long, at, 0.35, pan=0.3, legato=0.45, shift=0)
                at += long
            p.hit("kick", kit["kick"], [(0, 0.1), 2, (3.5, -0.1)], 0.5, start=on)
            p.hit("drum", kit["tap"], [1, 3, (3.5, -0.15)], 0.42, 0.1, start=on)
            p.hit("shaker", shaker, [0, (0.5, -0.1), 1, (1.5, -0.1), 2, (2.5, -0.1), 3, (3.5, -0.1)], 0.4, 0.3, start=on)
            if i >= 16 or i % 16 >= 12:
                p.hit("clap", clap, [1, 3], 0.5, -0.2, start=on, loose=0.012)
        p.play("clarinet", clarinet, """A4:.5 D5:.5 E5:1! A5:2 | F#5:2 r:1 F#5:1 | E5:.5 F#5:.5 D5:1 B4:1 D5:1 | E5:3 r:1
                  A4:.5 D5:.5 E5:1! B5:2 | G#5:1.5 F#5:.5 E5:2 | D5:.5 E5:.5 F#5:1 B4:1 D5:1 | E5:3 r:1
                  A4:.5 D5:.5 E5:1! A5:2 | F#5:1 A5:1 F#5:1 D5:1 | E5:.5 F#5:.5 D5:1 B4:1 D5:1 | E5:3 r:1
                  A4:.5 D5:.5 E5:1! B5:2 | G#5:1.5 A5:.5 F#5:1 E5:1 | D5:.5 E5:.5 F#5:1 E5:1 C#5:1 | D5:3 r:1""", turn, 0.55, attack=0.012, legato=0.9, pan=0.12, late=0.012)
        p.play("marimba", marimba, """B4:1 D5:1 G5:1.5 F#5:.5 | D5:2 r:2 | A4:1 C#5:1 F#5:1.5 E5:.5 | D5:2 r:2 | G4:1 B4:1 E5:1.5 D5:.5 | C#5:2 A4:1 G4:1 | F#4:1 A4:1 D5:1 E5:1 | F#5:2 r:2
                  B4:1 D5:1 G5:1.5 A5:.5 | B5:2 r:2 | A4:1 C#5:1 F#5:1.5 E5:.5 | D5:2 r:2 | G4:1 B4:1 E5:1.5 D5:.5 | C#5:1 E5:1 G5:1 E5:1 | A5:1 G5:1 E5:1 C#5:1 | A4:1 r:1 A4:1 r:1""", turn + 64, 0.6, pan=0.2, late=0.008)
    x = p.mix({
        "guitar": (-4, 0.16, None), "bass": (0, 0.05, lambda x: cut(x, 40, 3500, 1)), "clarinet": (-6, 0.2, None), "marimba": (-4, 0.16, None),
        "upright": (-9, 0.16, None), "kick": (-4, 0.06, None), "drum": (-8, 0.12, None), "shaker": (-17, 0.1, None), "clap": (-12, 0.2, None),
    }, room=dict(seconds=0.7, size=(9.0, 7.0, 3.0), seed=8))
    return loop_finish(x, int(p.at(128) * SR), -20)


def loop_finish(x, length, lufs):
    """One round of a loop. What still sounds after its end is laid over its start, so nobody hears the joint."""
    tail = x[length : 2 * length]
    x = x[:length].copy()
    x[: len(tail)] += tail
    three = finish(np.vstack([x, x, x]), lufs, fade=0, start=0)
    return three[len(x) : 2 * len(x)]


def sting(name, bpm, beats, seed, tail=3.0, slows=()):
    p = Piece(name, bpm, beats, seed, breath=0, tail=tail, slows=slows)
    r = p.rng
    make = lambda kit, layers=None, **kw: Instrument(kit, r, layers=layers, **{"release": 0.5, "bright": (1500, 7000), **kw})
    p.pedal([])
    return p, make


HALL = dict(seconds=2.0, size=(18.0, 12.0, 7.0), damp=0.6, seed=14)
STINGS = {
    "piano": (-2, 0.4, felt), "harp": (-4, 0.45, None), "vibes": (-8, 0.5, None), "glock": (-15, 0.5, dark(5000, -4)),
    "strings": (-5, 0.45, lambda x: cut(x, 80, 8000, 1)), "horn": (-6, 0.5, lambda x: width(cut(x, 90, 5000, 1), 0.6)),
    "clarinet": (-6, 0.4, lambda x: width(cut(x, 120, 7500, 1), 0.6)), "bass": (-2, 0.1, lambda x: cut(x, 38, 3000, 1)),
    "timpani": (-7, 0.35, lambda x: cut(x, 38, 2500, 1)), "cymbal": (-14, 0.4, lambda x: cut(x, 250, 11000, 1)), "guitar": (-5, 0.3, None),
    "pizz": (-5, 0.35, None), "marimba": (-4, 0.3, None),
}


def tail_off(x, lufs, fade=1.5):
    return finish(x, lufs, fade=fade)


def win():
    """It flies: the whole motif, and a chord with all the windows open."""
    p, make = sting("win", 92, 10, 101, tail=5, slows=[(3.4, 4.2, 0.12)])
    p.pedal([2, 4, 5, 6])
    piano, harp, glock = make("piano", [2, 3]), make("harp"), make("glock", [1, 2])
    violins, violas, cellos = make("violins"), make("violas"), make("cellos")
    horn, timpani, bass = make("horn", [2, 3], bright=(2040, 8000)), make("timpani", bright=(1020, 4800)), make("bass")
    p.play("piano", piano, "A4+A3:.5 D5+D4:.5 E5+E4:1 A5+A4:2 | F#5+F#4:1 G5+G4:1 A5+D5:4", 0, 0.6, pedal=True)
    p.play("piano", piano, "D3+A3:2 G2+D3:2 | A2+E3:2 D2+A2+F#3:4", 0, 0.5, pedal=True)
    p.play("strings", violins, "A4:.5 D5:.5 E5:1 A5:2 | F#5:1 G5:1 A5+F#5:3.5", 0, 0.62, legato=1.04, attack=0.06, pan=-0.35, last=1.6)
    p.play("strings", violas, "F#4:2 G4+D4:2 | E4:2 F#4+D4:3.5", 0, 0.55, legato=1.04, attack=0.1, pan=-0.1, last=1.6)
    p.play("strings", cellos, "D3:2 G2:2 | A2:2 D3+A3:3.5", 0, 0.55, legato=1.04, attack=0.08, pan=0.25, last=1.6)
    p.play("horn", horn, "r:1 A3:1 D4:2 | C#4:1 E4:1 D4+A4:3.5", 0, 0.55, legato=1.0, attack=0.04, pan=0.15, last=1.6)
    p.play("harp", harp, "r:3 D4:.125 F#4:.125 A4:.125 D5:.125 F#5:.125 A5:.125 D6:.25 | r:2 D5:.25 A5:.25 D6:.25 F#6:2", 0, 0.5, pan=0.4, ring=3)
    p.play("glock", glock, "r:2 A6:2 | r:2 D7+A6:3", 0, 0.4, pan=0.3, ring=3)
    p.play("timpani", timpani, "D3:2 G2:2 | A2:2 D3:3", 0, 0.55)
    p.play("bass", bass, "D2:2 G2:2 | A2:2 D2:3", 0, 0.6, last=1.6)
    p.hit("cymbal", Drum(p.rng, "vcsl/Idiophones/Struck Idiophones/Suspended Cymbal 1/*oll*.wav", 0.6), [(5.0, 0)], 0.4)
    return tail_off(p.mix(STINGS, HALL), -17, 2.5)


def half():
    """Half a success: the same tune shrugs."""
    p, make = sting("half", 84, 6, 103, tail=4)
    p.pedal([2, 4])
    piano, clarinet, bass, cpizz = make("piano", [2, 3]), make("clarinet", [1, 2]), make("bass"), make("cpizz")
    p.play("piano", piano, "D3+A3:2 E3+G#3+D4:2 | G3+B3+F#4:3", 0, 0.42, pedal=True)
    p.play("clarinet", clarinet, "A4:.5 D5:.5 E5:1 G#5:1.5 F#5:.5 | E5:.5 D5:2.5", 0, 0.45, legato=0.98, attack=0.03, last=0.9)
    p.play("bass", bass, "D2:2 E2:2 | G2:3", 0, 0.45, last=0.9)
    p.play("pizz", cpizz, "r:4 r:1 D3:.5 G3:1", 0, 0.4)
    return tail_off(p.mix(STINGS, dict(seconds=1.4, seed=6)), -19)


def loss():
    """It does not fly: the motif upside down, and a bass that clears its throat."""
    p, make = sting("loss", 76, 8, 107, tail=4.5, slows=[(3, 4, 0.12), (5, 6.5, 0.15)])
    p.pedal([2, 4])
    piano, clarinet, bass, cellos = make("piano", [2, 3]), make("clarinet", [1, 2]), make("bass"), make("cellos", [1])
    p.play("clarinet", clarinet, "E5:.5 B4:.5 A4:1 E4:1.5 r:.5 | F4:1.5 D4:1.5", 0, 0.42, legato=0.98, attack=0.035, last=0.9)
    p.play("piano", piano, "G3+B3+F#4:2 Bb2+F3+D4:2 | A2+D3+G3:2 D2+A2:3", 0, 0.38, pedal=True, roll=0.03)
    p.play("strings", cellos, "D3:2 F3:2 | D3:2 D3:3", 0, 0.32, legato=1.04, attack=0.2, pan=0.2, last=0.9)
    p.play("bass", bass, "r:6 r:.5 D2:.5 r:.5 D2:1.5", 0, 0.55, legato=0.7, last=0.9)
    return tail_off(p.mix(STINGS, dict(seconds=1.5, seed=6)), -19)


def mission():
    """A new job: the first three steps of the motif."""
    p, make = sting("mission", 104, 3, 109, tail=2.6)
    harp, vibes, vpizz, bass = make("harp"), make("vibes"), make("vpizz"), make("bass")
    p.play("harp", harp, "A4:.5 D5:.5 E5+A5:2", 0, 0.62, ring=2.4, pan=0.15)
    p.play("vibes", vibes, "r:.5 D5:.5 A5+E5:2", 0, 0.5, ring=2.4, pan=-0.2)
    p.play("pizz", vpizz, "A4:.5 D5:.5 F#4+E5:1", 0, 0.5, legato=0.8)
    p.play("bass", bass, "r:1 D2:2", 0, 0.5)
    return tail_off(p.mix(STINGS, dict(seconds=1.2, seed=6)), -19, 1.0)


def built():
    """The works are done: two warm chords on wood."""
    p, make = sting("built", 112, 3, 113, tail=2.4)
    marimba, guitar, bass = make("marimba", [2, 3]), make("guitar", [2]), make("bass")
    p.play("marimba", marimba, "D4+A4:.5 E4+B4:.5 F#4+D5:2", 0, 0.55, pan=-0.1)
    p.play("guitar", guitar, "r:1 D3+A3+F#4+E5:2", 0, 0.5, roll=0.022, pan=0.15)
    p.play("bass", bass, "G2:.5 A2:.5 D2:2", 0, 0.5, legato=0.85, last=0.9)
    return tail_off(p.mix(STINGS, dict(seconds=1.0, seed=6)), -19, 0.8)


def hired():
    """Somebody joins: a friendly nod."""
    p, make = sting("hired", 108, 2.5, 117, tail=2)
    clarinet, vpizz, bass = make("clarinet", [1, 2]), make("vpizz"), make("bass")
    p.play("clarinet", clarinet, "E4:.5 A4:.5 F#4:1", 0, 0.5, legato=0.8, attack=0.02, last=0.9)
    p.play("pizz", vpizz, "r:.5 A3+D4:.5 D4+F#4:.5", 0, 0.5)
    p.play("bass", bass, "A1:.5 r:.5 D2:1", 0, 0.5, last=0.9)
    return tail_off(p.mix(STINGS, dict(seconds=1.0, seed=6)), -20, 0.8)


def title():
    """The first page: the motif from a single felt piano, and the room around it."""
    p, make = sting("title", 72, 10, 127, tail=6, slows=[(6, 10, 0.12)])
    p.pedal([4, 8])
    piano, violas, cellos, vibes = make("piano", [2, 3], bright=(1870, 8000)), make("violas", [1]), make("cellos", [1]), make("vibes", [1])
    p.play("piano", piano, "A4:.5 D5:.5 E5:1! A5:2 | F#5:2 E5:1 D5:1 | E5+A4:4~", 0, 0.45, pedal=True, loose=0.012)
    p.play("piano", piano, "D2+A2:1 E3+F#3:3 | G2+D3:1 B3:3 | D2+A2:1 F#3:3", 0, 0.32, pedal=True)
    p.play("strings", violas, "r:2 F#4:2 | G4:4 | F#4:4", 0, 0.3, legato=1.05, attack=0.8, pan=-0.2, last=2)
    p.play("strings", cellos, "r:2 A3:2 | B3:4 | A3:4", 0, 0.3, legato=1.05, attack=0.8, pan=0.25, last=2)
    p.play("vibes", vibes, "r:8 r:1 A5:1 D6:1 E6:1", 0, 0.32, pan=0.3, ring=4)
    return tail_off(p.mix(STINGS, HALL), -20, 3)


def chapter():
    """The end of a chapter: the tune for everybody who was there."""
    p, make = sting("chapter", 84, 40, 131, tail=7, slows=[(15, 16, 0.06), (31, 40, 0.18)])
    piano, harp, glock, vibes = make("piano", [2, 3]), make("harp"), make("glock", [1]), make("vibes")
    violins, violas, cellos = make("violins"), make("violas"), make("cellos")
    horn, timpani, bass = make("horn", [2, 3], bright=(1700, 6720)), make("timpani", bright=(850, 4160)), make("bass")
    p.pedal(range(0, 33, 4))
    p.play("piano", piano, "A4:.5 D5:.5 E5:1! A5:2 | F#5:3 r:1 | E5:.5 F#5:.5 D5:1 B4:2 | B4:.5 D5:.5 E5:3", 0, 0.45, pedal=True)
    p.play("piano", piano, "D2:1 A2:1 E3+F#3:2 | F#2:1 D3:1 A3:2 | G2:1 D3:1 F#3+B3:2 | A2:1 E3:1 G3+B3:2", 0, 0.32, pedal=True)
    p.play("strings", cellos, "A3:4 | A3:4 | B3:4 | G3:4", 0, 0.32, legato=1.05, attack=0.5, pan=0.25, last=2.2)
    p.play("strings", violas, "F#4:4 | E4:4 | D4:4 | D4:2 E4:2", 0, 0.32, legato=1.05, attack=0.5, pan=-0.15, last=2.2)
    big = "A4:.5 D5:.5 E5:1! B5:2 | G#5:1.5 A5:.5 F#5:1 E5:1 | D5:.5 E5:.5 F#5:1 A5:1 G5:1 | F#5:1 E5:3 | D5:6"
    p.play("strings", violins, big, 16, 0.62, legato=1.04, attack=0.07, pan=-0.35, arch=0.1, last=2.2)
    p.play("strings", violins, big, 16, 0.42, legato=1.04, attack=0.07, pan=-0.25, shift=-12, last=2.2)
    p.play("strings", violas, "D4+F#4:4 | E4+B4:4 | D4+B3:4 | D4+G4:2 C#4+G4:2 | D4+F#4:6", 16, 0.5, legato=1.04, attack=0.1, pan=0.0, last=2.2)
    p.play("strings", cellos, "B2:4 | G#2:4 | G2:4 | A2:4 | D3+A3:6", 16, 0.55, legato=1.04, attack=0.09, pan=0.28, last=2.2)
    p.play("horn", horn, "r:2 F#3:1 B3:1 | B3:4 | r:1 D4:1 B3:2 | A3:1 D4:1 E4:2 | F#4:6", 16, 0.55, legato=1.02, attack=0.05, pan=0.12, last=2.2)
    p.play("piano", piano, "B1+B2:1 F#3+D4:3 | G#2+E3:1 B3+F#4:3 | G2+D3:1 B3+F#4:3 | A2+E3:1 G3+D4:3 | D2+A2:1 F#3+D4+A4:5", 16, 0.46, pedal=True)
    p.play("bass", bass, "B1:4 | G#2:4 | G2:4 | A2:2 A1:2 | D2:6", 16, 0.55, last=2.2)
    p.play("timpani", timpani, "r:12 A2:2 A2:1 A2:1 | D3:4", 16, 0.5)
    p.play("harp", harp, "r:15 A4:.25 C#5:.25 E5:.25 A5:.25 | D5:.25 F#5:.25 A5:.25 D6:.25 F#6:3", 16, 0.5, pan=0.4, ring=3.5)
    p.play("vibes", vibes, "r:18 A5:1 D6:1 E6:1 A6:3", 16, 0.4, pan=0.3, ring=5)
    p.play("glock", glock, "r:16 D7:2", 16, 0.3, pan=0.3, ring=3)
    p.hit("cymbal", Drum(p.rng, "vcsl/Idiophones/Struck Idiophones/Suspended Cymbal 1/*oll*.wav", 0.5), [(29.5, 0)], 0.3)
    return tail_off(p.mix(STINGS, HALL), -18, 4)


def count():
    """The last seconds: the motif climbs, the drum rolls, and the engines take over."""
    p, make = sting("count", 60, 7, 137, tail=0.8)
    trem, high, cellos, horn = make("cellotrem"), make("violintrem"), make("cellos"), make("horn", [1, 2, 3], bright=(1360, 7200))
    roll, timpani, bass = make("roll", bright=(510, 4160)), make("timpani", bright=(850, 4160)), make("bass")
    p.play("strings", trem, "D3+A2:3 | D3+A3:3.3", 0, 0.55, legato=1.05, attack=0.6, pan=0.2)
    p.play("strings", high, "A4:3 | E5+A4:3.3", 0, 0.5, legato=1.05, attack=0.9, pan=-0.3)
    p.play("horn", horn, "A3:1 D4:1 E4:2 A4:2.3", 0, 0.6, legato=1.02, attack=0.08, arch=0.25)
    p.play("bass", bass, "D2:1 D2:1 D2:1 D2:1 D2:.5 D2:.5 D2:1", 0, 0.5, legato=0.6)
    p.play("timpani", roll, "D3:6.3", 0, 0.6, attack=3.5)
    x = p.mix(STINGS, dict(seconds=1.4, seed=6))
    n = int(6.3 * SR)
    swell = np.interp(np.arange(len(x)) / SR, [0, 1, 5.8, 6.2, 6.6, 8], [0.3, 0.38, 1.0, 1.0, 0.12, 0])
    x = (x * swell[:, None])[: n + int(0.7 * SR)]
    return finish(x, -19, fade=0.4, start=0.05)


PIECES = {f.__name__: f for f in (day, path, night, lamps, bench, sketch, tide, orbit, still, hold, trouble, bonfire, win, half, loss, mission, built, hired, title, chapter, count)}

LOOPS = {"hold", "trouble", "bonfire"}

if __name__ == "__main__":
    for name in sys.argv[1:] or PIECES:
        x = PIECES[name]()
        if name not in LOOPS:
            quiet = np.nonzero(np.abs(x).max(1) > 0.0012)[0][-1] + SR // 10
            x = x[:quiet]
            x[-SR // 2 :] *= np.linspace(1, 0, SR // 2)[:, None]
        save(x, f"{OUT}/{name}.wav")
        print(f"{name}: {len(x) / SR:.1f} s, {loudness(x):.1f} LUFS, peak {peak(x):.1f} dBTP", flush=True)
