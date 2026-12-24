"""The sounds of things: cut from real recordings, cleaned, put into the same room and levelled.

    python3 scripts/audio/effects.py        writes public/audio/*.mp3 and src/ui/audio/sounds.ts

Every sound names its recordings by their number in the list of docs/SOUND.md. A group is one file, so
the game loads four files instead of two hundred.
"""

import json
import os
import subprocess
import sys

import numpy as np
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.stats import kurtosis

from master import limit, loudness, peak, save
from sampler import SR, bell, cut, mono_safe, one_side, read, reverb, shelf, width

BANK = os.environ.get("SAMPLES", "/tmp/sound/src") + "/rez/packs/"
STS = os.environ.get("SAMPLES", "/tmp/sound/src") + "/launch/STS-132_Liftoff_Space_Shuttle_Atlantis.wav"
MUSIC = "/tmp/sound/music/"
WORK = "/tmp/sound/effects/"
HERE = os.path.dirname(os.path.abspath(__file__)) + "/../../"
USED = set()
_cache = {}
rng = np.random.default_rng(7)

_index = {}
for kind, name in (("field", "field"), ("game", "game")):
    for one in json.load(open(os.environ.get("SAMPLES", "/tmp/sound/src") + f"/meta/{name}.json"))["sounds"]:
        _index[one["id"]] = (f"{BANK}{kind}/{one['file']}", one)


def raw(name):
    """A recording: a freesound number, or the name in the pack of game sounds."""
    if name not in _cache:
        if name == "sts":
            _cache[name] = (read(STS), "sts")
        else:
            key = next(k for k in _index if (k.endswith(f"-{name}") if name.isdigit() else k == f"game-{name}"))
            _cache[name] = (read(_index[key][0]), key)
    x, key = _cache[name]
    USED.add(key)
    return x


def speed(x, semis):
    if not semis:
        return x
    n = int(len(x) / 2 ** (semis / 12))
    at = np.linspace(0, len(x) - 1, n)
    return np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)


def fades(x, first=0.002, last=0.03):
    x = x.copy()
    a, b = max(1, int(first * SR)), max(1, min(len(x), int(last * SR)))
    x[:a] *= np.linspace(0, 1, a)[:, None]
    x[-b:] *= (np.linspace(1, 0, b) ** 2)[:, None]
    return x


def clip(name, a=0.0, b=None, lo=90, hi=None, db=0.0, semis=0, last=0.06, first=0.002, onset=True):
    """A piece of a recording, starting right at its first sound."""
    x = raw(name)[int(a * SR) : None if b is None else int(b * SR)]
    if onset:
        level = np.abs(x).max(1)
        x = x[max(0, np.argmax(level > level.max() * 0.06) - int(0.003 * SR)) :]
    x = speed(x, semis)
    x = cut(x, lo, hi)
    # Two microphones that work against each other would be half gone on one speaker.
    if (x.mean(1) ** 2).mean() < 0.55 * (x**2).mean():
        x = one_side(x)
    x = x / max(1e-6, np.abs(x).max())
    return fades(x, first, last) * 10 ** (db / 20)


def mix(*parts):
    """(seconds, sound) pairs on one tape."""
    n = max(int(at * SR) + len(x) for at, x in parts)
    out = np.zeros((n, 2))
    for at, x in parts:
        s = int(at * SR)
        out[s : s + len(x)] += x
    return out


def late(x, seconds):
    """Leaves out a slow start: the sound itself has to come with the click."""
    return fades(x[int(seconds * SR) :], 0.008, 0.001)


def end(x, seconds, fade=0.4):
    x = x[: int(seconds * SR)]
    return fades(x, 0.001, min(fade, len(x) / SR * 0.7))


def desk(x, wet=0.22):
    """The room of the small sounds: close, warm, never sharp."""
    x = shelf(cut(x, 80, 13000, 1), 5200, -5, True)
    x = np.vstack([x, np.zeros((int(0.25 * SR), 2))])
    return x + reverb(x, wet, ahead=0.004, seconds=0.45, size=(4.2, 3.1, 2.6), damp=0.6, seed=21)


def hall(x, wet=0.35):
    """The workshop: a room with a high roof and hard walls."""
    x = shelf(cut(x, 55, 15000, 1), 6500, -4, True)
    x = np.vstack([x, np.zeros((int(0.7 * SR), 2))])
    return x + reverb(x, wet, ahead=0.012, seconds=1.0, size=(14.0, 10.0, 6.0), damp=0.5, seed=22)


def open_air(x, far=2500, wet=0.0, seconds=2.2):
    """Over the water: the high tones get lost on the way, and the hills answer late."""
    x = cut(cut(x, 30, far, 1), None, far * 1.6, 1)
    if not wet:
        return x
    x = np.vstack([x, np.zeros((int(seconds * SR), 2))])
    return x + reverb(x, wet, ahead=0.09, seconds=seconds, size=(70.0, 55.0, 24.0), damp=0.7, seed=23)


def tone(freqs, length, attack=0.004, release=0.03, shape=0.0):
    t = np.arange(int(length * SR)) / SR
    x = sum(np.sin(2 * np.pi * f * t) + shape * np.sin(6 * np.pi * f * t) / 3 for f in freqs)
    return fades(np.stack([x, x], 1) / len(freqs), attack, release)


def radio_band(x):
    return cut(x, 420, 3000, 2)


def hiss(length):
    n = rng.normal(0, 0.35, int(length * SR))
    return np.stack([n, n], 1)


def loop(x, seconds, blend=0.8):
    """A piece whose end melts into its start, with equal power."""
    n, b = int(seconds * SR), int(blend * SR)
    x = x[: n + b].copy()
    ramp = np.linspace(0, np.pi / 2, b)[:, None]
    head = x[:b] * np.sin(ramp) + x[n : n + b] * np.cos(ramp)
    return np.vstack([head, x[b:n]])


def even(x, seconds=0.4):
    """Takes the slow swells out of a recording that has to go round and round."""
    level = np.sqrt(uniform_filter1d((x**2).mean(1), int(seconds * SR)) + 1e-9)
    return x * (np.median(level) / level)[:, None]


def join(pieces, blend=0.7):
    """Pieces of the same thing one after the other, melted together with equal power."""
    b = int(blend * SR)
    up = np.sin(np.linspace(0, np.pi / 2, b))[:, None]
    out = pieces[0].copy()
    for x in pieces[1:]:
        out[-b:] = out[-b:] * up[::-1] + x[:b] * up
        out = np.vstack([out, x[b:]])
    return out


def unlike_noise(x):
    """No window of a roar may be flatter than noise: that would be a recording that was too loud."""
    m = x.mean(1)
    n = 2 * SR
    worst = min(kurtosis(m[k : k + n]) for k in range(0, max(1, len(m) - n + 1), SR // 2))
    if worst < -0.2:
        raise SystemExit(f"A window has a kurtosis of {worst:.2f}: clipped?")
    return x


def snaps():
    """The first milliseconds of real bangs: what a crackle is made of."""
    out = []
    for name in ("394174", "422079", "212682", "336008", "376662", "268556", "268557", "265623", "353928", "188038", "240228", "21733"):
        x = cut(raw(name).mean(1, keepdims=True), 900, 11000, 2)
        level = np.sqrt(uniform_filter1d((x[:, 0] ** 2), 48))
        for _ in range(4):
            k = int(level.argmax())
            one = x[max(0, k - int(0.004 * SR)) : k + int(0.13 * SR)].copy()
            level[max(0, k - SR // 20) : k + SR // 6] = 0
            if len(one) < int(0.13 * SR):
                continue
            top = np.abs(one).argmax()
            # The shock is a push, never a pull.
            out.append(one / one[top])
    return out


def push(rise, fall):
    """The shock itself: pressure that jumps up within a tenth of a millisecond and leaks away over some more."""
    up = np.linspace(0, 1, max(3, int(rise * SR)), endpoint=False)
    t = np.arange(int(1.6 * fall * SR)) / SR
    # Nearly a straight line down, a little hollow, as in the recordings of the Shuttle.
    down = np.clip(1 - t / (1.6 * fall), 0, None) ** 1.4
    return np.concatenate([up, down])


def crackle(seconds, rate=19.0, weight=1.0):
    """Single snaps, close and far, in a crowd that never falls into a beat. The noise of each one is cut from a
    real bang. Under it lies the push of its pressure, which no microphone of our recordings has caught."""
    kit = snaps()
    n = int(seconds * SR)
    out = np.zeros((n, 2))
    at, last = 0.0, -1
    while at < seconds:
        # They come in bunches: a few at once, then a small hole.
        busy = 1 + 0.55 * np.sin(2 * np.pi * at / seconds * 5) * np.sin(2 * np.pi * at / seconds * 3 + 1)
        at += rng.exponential(1 / (rate * busy))
        k = int(rng.integers(len(kit)))
        k = (k + 1) % len(kit) if k == last else k
        last = k
        x = speed(np.repeat(kit[k], 2, 1), rng.uniform(-5, 2))[:, 0]
        top = int(np.abs(x).argmax())
        t = (np.arange(len(x)) - top) / SR
        slow = np.sqrt(uniform_filter1d(x**2, int(0.006 * SR)) + 1e-6)
        # The bang itself, and behind it its own noise, held up a little longer.
        x = x * np.exp(-np.clip(t, 0, None) / 0.006) + 0.14 * x / slow * np.exp(-np.clip(t, 0, None) / rng.uniform(0.008, 0.025))
        x *= np.clip(1 + t / 0.0006, 0, 1)
        rise = rng.uniform(0.0001, 0.0003)
        wave = push(rise, rng.uniform(0.002, 0.006))
        start = max(0, top - int(rise * SR))
        x = 0.4 * x
        end = min(len(x), start + len(wave))
        x[start:end] += weight * wave[: end - start]
        x *= 10 ** (rng.uniform(-13, 0) / 20)
        pan = rng.uniform(-0.35, 0.35)
        to = (int(at * SR) + np.arange(len(x))) % n
        out[to, 0] += x * (1 - max(0, pan))
        out[to, 1] += x * (1 + min(0, pan))
    x = cut(np.vstack([out, out, out]), 150, 11000, 1)
    # The filter evens out what makes a shock wave a shock wave: steep pushes, shallow pulls.
    x = cut(np.where(x > 0, x, 0.35 * x), 80, None, 1)
    return shelf(x, 4000, -2.5, True)[n : 2 * n]


def spread(x, late=0.011):
    """One microphone becomes a wide place: two ears hear it a little differently."""
    n = int(late * SR)
    a, b = np.roll(x[:, 0], n), np.roll(x[:, 0], -n * 2)
    return np.stack([x[:, 0] * 0.75 + a * 0.45, x[:, 0] * 0.75 + b * 0.45], 1)


def spread_a_little(x, late=0.0007, much=0.35):
    """Two ears a hand apart."""
    n = int(late * SR)
    return np.stack([x[:, 0] + much * np.roll(x[:, 1], n), x[:, 1] + much * np.roll(x[:, 0], n)], 1) / (1 + much)


def a_place(x, much=0.45):
    """A bang from one microphone gets a little width, and stays whole in mono."""
    return x * (1 - much) + spread(x, 0.007) * much


def rattle(names, seconds, beat, shift=0):
    """Loose things on a table that shakes: real knocks of metal, with the beat of the table."""
    out = np.zeros((int((seconds + 1) * SR), 2))
    for i in range(int(seconds * beat)):
        x = clip(names[rng.integers(len(names))], lo=250, semis=rng.uniform(-2, 2) + shift, last=0.03)[: int(rng.uniform(0.05, 0.11) * SR)]
        x = fades(x, 0.001, 0.03) * rng.uniform(0.25, 1.0) * (1 if i % 2 == 0 else 0.55)
        pan = rng.uniform(-0.6, 0.6)
        at = int((i / beat + rng.normal(0, 0.004) + 0.01) * SR)
        out[at : at + len(x)] += x * [1 - max(0, pan), 1 + min(0, pan)]
    n = int(seconds * SR)
    out[: len(out) - n] += out[n:]
    return out[:n]


def music(name, a=0, b=None):
    return read(MUSIC + name + ".wav")[int(a * SR) : None if b is None else int(b * SR)]


def desk_sounds():
    s = {}
    # Small switches of an instrument panel.
    s["tap"] = (-33, [desk(end(speed(mix((0, clip(f"kenney-ui-switch-{n}", hi=5200)), (0, clip("kenney-impact-impact-generic-light-00" + str(i), hi=2400, db=-7))), t), 0.09, 0.05), 0.05) for i, (n, t) in enumerate(((21, 2.7), (22, 1.9), (23, 0), (25, -1.9), (17, -4)))])
    s["tick"] = (-35, [desk(end(clip(n, hi=h, semis=t), 0.05, 0.03), 0.04) for n, h, t in (("kenney-interface-tick-001", 3500, -5), ("kenney-interface-tick-002", 3500, -5), ("kenney-interface-tick-001", 2800, -7))])
    # The one that matters: a heavier key, and two notes of the tune on wood.
    notes = "/vcsl/Idiophones/Struck Idiophones/Marimba"
    s["confirm"] = (-27, [desk(mix((0, end(clip(f"metal-metal-button-press-{k}", hi=4200, db=-5), 0.2, 0.1)), (0.012, bar(a, -4)), (0.085, bar(b, -2))), 0.16) for k, a, b in ((1, "D4", "A4"), (2, "D4", "A4"), (1, "A3", "E4"))])
    s["right"] = (-25, [desk(mix((0, bar("A4", -5)), (0.09, bar("D5", -4)), (0.18, bar("E5", -2)), (0.18, end(clip("metal-metal-button-press-2", hi=4000, db=-10), 0.2))), 0.2)])
    s["wrong"] = (-28, [desk(mix((0, end(clip(f"kenney-impact-impact-soft-medium-00{k}", hi=1500), 0.22, 0.12)), (0.10, end(clip(f"kenney-impact-impact-soft-medium-00{k + 1}", hi=1200, semis=-3, db=-1), 0.25, 0.16)), (0.0, knock(w, -1)), (0.10, knock(w, 0, -3))), 0.12) for k, w in ((0, "hardware-wood-hit-05"), (1, "hardware-wood-hit-08"), (2, "hardware-wood-hit-05"))])
    # Panels slide like good cards on a table.
    s["open"] = (-34, [desk(end(clip(f"kenney-casino-card-slide-{k}", hi=5200, semis=-3, first=0.02), 0.24, 0.16), 0.08) for k in (1, 3, 6)])
    s["close"] = (-36, [desk(end(late(clip(f"kenney-casino-card-slide-{k}", hi=3400, semis=-6), skip), 0.2, 0.14), 0.08) for k, skip in ((4, 0.08), (5, 0.0), (7, 0.0))])
    s["paper"] = (-28, [desk(end(late(clip(n, hi=9000, first=0.01), a), 0.8, 0.3), 0.08) for n, a in (("equipment-book-page-02", 0.03), ("fantasy-book-02", 0.265), ("kenney-rpg-book-flip-1", 0.25))])
    s["sign"] = (-29, [desk(end(late(cut(clip(n, hi=h), None, h), a), 0.6, 0.2), 0.08) for n, h, a in (("household-paper-stationery-04", 5400, 0.43), ("household-paper-stationery-07", 7000, 0.1))])
    # A stamp: wood and rubber on paper on a table.
    s["stamp"] = (-22, [desk(mix((0, clip(w, hi=2600, semis=-3, last=0.1)), (0.004, clip(f"kenney-rpg-book-place-{k}", hi=5000, db=-7)), (0.0, clip(f"kenney-impact-impact-plank-medium-00{k}", hi=900, db=-5, semis=-4))), 0.15) for k, w in ((1, "hardware-wood-hammer-01"), (2, "hardware-wood-hit-05"), (3, "hardware-wood-hit-08"))])
    # Money: a hand full of coins, and for a payment the drawer of a till.
    s["coin"] = (-28, [desk(end(x, 0.7, 0.35), 0.08) for x in (clip("kenney-rpg-handle-coins-2", lo=300, hi=7000), late(clip("187144", 1.8, 2.7, lo=300, hi=9000, first=0.02), 0.11), clip("187144", 3.4, 4.3, lo=300, hi=9000, first=0.02))])
    s["pay"] = (-23, [desk(mix((0, clip("202531", 0.92, 2.3, hi=8000)), (0.62, clip("187145", 0.3, 0.8, lo=300, hi=9000, db=-6)), (0.02, bell_note("typewriter", -13))), 0.1)])
    s["spend"] = (-32, [desk(end(clip(f"kenney-casino-chips-stack-{k}", hi=6000, semis=-4), 0.25, 0.15), 0.08) for k in (1, 3, 5)])
    s["note"] = (-30, [desk(mix((0, bar("E5", -4)), (0.11, bar("A4", -3))), 0.22)])
    # Mission control.
    s["radio"] = (-33, [radio_band(mix((0, hiss(0.05) * np.linspace(0.6, 0.1, int(0.05 * SR))[:, None]), (0.03, tone([2475], 0.11) * 0.5), (0.15, hiss(0.03) * 0.15)))])
    s["over"] = (-36, [radio_band(mix((0, hiss(0.07) * np.linspace(0.1, 0.6, int(0.07 * SR))[:, None] ** 2)))])
    beep = lambda clear: radio_band(mix(*[(k * 0.13, tone([1320 if high else 990], 0.1, 0.006, 0.02) * (0.5 if clear else 0.22)) for k, high in enumerate((1, 0, 1, 1, 0, 1, 0, 0, 1, 1)) if clear or k % 3 != 1], (0, hiss(1.5) * (0.035 if clear else 0.16))))
    s["signal"] = (-28, [beep(True)])
    s["weak"] = (-31, [beep(False)])
    alarm = mix(*[(k * 0.32, mix((0, tone([880, 884], 0.13, 0.008, 0.03, 0.5)), (0.14, tone([659.3, 662], 0.13, 0.008, 0.05, 0.5)))) for k in range(3)])
    s["alarm"] = (-23, [desk(cut(alarm, 300, 3600, 1), 0.14)])
    s["hired"] = (-24, [music("hired")])
    s["mission"] = (-23, [music("mission")])
    s["built"] = (-22, [music("built")])
    return s


def knock(name, db, semis=0):
    """A knuckle on a wooden door with a cloth over it: heard on a small speaker too."""
    return end(cut(clip(name, lo=300, hi=700, semis=semis, last=0.08), 300, 700, 1), 0.16, 0.1) * 10 ** (db / 20) * 1.6


def bar(note, db):
    """One bar of a marimba."""
    from sampler import pitched, index, midi

    n = midi(note)
    kit = _bars or _bars.update(marimba()) or _bars
    near = min(kit, key=lambda one: abs(one - n))
    x = one_side(speed(read(kit[near]), n - near))
    top = np.argmax(np.abs(x).max(1) > np.abs(x).max() * 0.05)
    x = x[max(0, top - 100) : top + int(0.9 * SR)]
    return fades(x / np.abs(x).max(), 0.001, 0.6) * 10 ** (db / 20)


_bars = {}


def marimba():
    import glob
    import re

    from sampler import SAMPLES, midi

    found = {}
    for path in sorted(glob.glob(SAMPLES + "/vcsl/Idiophones/Struck Idiophones/Marimba/*.wav")):
        m = re.search(r"Outrigger_([A-G]#?\d)_(soft|med)", path)
        if m:
            found.setdefault(midi(m[1]), path)
    return found


def tame(x, db):
    """Takes the crack out of a sound: its peaks come down by `db`, the rest stays."""
    if not db:
        return x
    x = limit(x, 20 * np.log10(np.abs(x).max()) - db)
    return x / np.abs(x).max()


def bell_note(_, db):
    return clip("318687", lo=1500, hi=9000, db=db, last=0.5)


def workshop_sounds():
    s = {}
    k = "kenney-impact-impact-"
    # Taking a part from its tray, and letting it lock in, by what it is made of.
    s["grab-metal"] = (-30, [hall(end(clip(n, hi=6500), 0.3, 0.2), 0.08) for n in ("hardware-metal-hit-01", "metal-metal-interaction-1", "hardware-metal-hit-03")])
    s["grab-panel"] = (-31, [hall(end(late(clip(n, hi=7000, semis=t), skip), 0.35, 0.2), 0.08) for n, t, skip in (("household-plastic-02", 0, 0.04), ("household-plastic-05", 0, 0.07), ("household-plastic-11", -4, 0.0))])
    s["grab-foil"] = (-31, [hall(end(tame(late(clip(n, lo=300, hi=7500), skip), 3), 0.5, 0.25), 0.08) for n, skip in (("household-plastic-20", 0.04), ("household-plastic-04", 0.13), ("household-plastic-01", 0.0))])
    bolts = lambda j: [(0.09 + i * 0.062 + rng.normal(0, 0.006), end(clip("hardware-tools-0" + str(1 + (i + j) % 3), lo=700, hi=8000, db=-15 - i, semis=-3 + rng.uniform(-1, 1)), 0.09, 0.05)) for i in range(3)]
    s["snap-metal"] = (-22, [hall(mix((0, clip(a, hi=6000, last=0.12)), (0.002, clip(f"{k}plate-heavy-00{j}", hi=1200, db=-4)), *bolts(j))) for j, a in ((1, "equipment-handcuffs-metal-lock-01"), (3, "equipment-handcuffs-metal-lock-02"), (4, "metal-metal-interaction-2"))])
    s["snap-panel"] = (-23, [hall(mix((0, clip(f"{k}plate-light-00{j}", hi=5000, last=0.15)), (0.03, clip(f"kenney-ui-switch-{n}", hi=6000, db=-5)), *bolts(j))) for j, n in ((0, 15), (2, 16), (3, 18))])
    s["snap-foil"] = (-25, [hall(mix((0, clip(f"household-velcro-0{j}", lo=200, hi=8000, last=0.2, db=-3)), (0.05, clip(f"{k}soft-medium-00{j}", hi=1800, db=-3)))) for j in (1, 2, 3)])
    s["back"] = (-28, [hall(mix((0, clip(f"{k}soft-heavy-00{j}", hi=1800)), (0.0, clip(f"hardware-metal-hit-0{j + 1}", lo=300, hi=3000, db=-14))), 0.1) for j in (0, 1, 2)])
    # The bench: a lever with a heavy spring, a table that shakes, a chamber that heats.
    s["lever"] = (-28, [hall(mix((0, end(clip("props-metal-0" + str(n), hi=3500, last=0.1), 0.2, 0.1)), (0.03, end(clip("hardware-metal-spring-0" + str(1 + n % 2), lo=300, hi=4000, db=-14), 0.3, 0.2)))) for n in (1, 3)])
    s["release"] = (-27, [hall(mix((0, end(clip("props-metal-06", hi=2600, semis=-3), 0.25, 0.14)), (0.02, clip("equipment-compressed-air-spray-01", lo=600, hi=7000, db=-13))))])
    table = even(cut(raw("423267"), 40, 900, 1))
    buzz = np.tile(raw("346711")[int(0.4 * SR) : int(4.9 * SR)], (3, 1))
    s["shake"] = (-24, [("loop", loop(spread(table / np.abs(table).max() + 0.10 * cut(np.pad(buzz, ((0, max(0, len(table) - len(buzz))), (0, 0)))[: len(table)], 60, 700, 1) / np.abs(buzz).max()), 7.0))])
    s["rattle"] = (-24, [("loop", rattle(["equipment-handcuffs-metal-open-01", "props-metal-02", "hardware-tools-05", "hardware-keys-03", "metal-metal-interaction-1", "hardware-misc-14", "hardware-misc-09"], 5.0, 17.0, -4))])
    pump = even(cut(raw("384116")[int(11 * SR) :], 45, 700, 1))
    fire = even(cut(raw("395883")[: int(12.5 * SR)], 90, 3200, 1))
    n = min(len(pump), len(fire))
    s["heat"] = (-27, [("loop", loop(spread(0.5 * pump[:n] / np.std(pump) + fire[:n] / np.std(fire)), 9.0))])
    s["ping"] = (-33, [hall(end(clip(n, lo=lo, hi=hi, semis=t), 0.3, 0.2), 0.25) for n, lo, hi, t in (("workshop-workshop-dull-ping", 500, 7000, -7), ("hardware-metal-hit-02", 350, 4000, -9), ("metal-metal-interaction-1", 350, 4000, -9), ("workshop-workshop-clink-3", 500, 7000, -7))])
    # Something gives way: the crack, the sheet, and small things that run over the floor.
    cracks = (("break-breaking-02", "hardware-metal-sheet-03", "break-metal-falling-01"), ("break-misc-03", "hardware-metal-sheet-06", "hardware-metal-falling-02"), ("break-hit-03", "hardware-metal-slam-01", "break-metal-falling-02"), ("hardware-misc-11", "hardware-metal-sheet-02", "hardware-metal-falling-01"))
    s["crack"] = (-17, [hall(mix((0, clip(a, hi=7500)), (0.015, clip(b, hi=5000, db=-3)), (0.0, clip(f"{k}plate-heavy-004", hi=500, db=-4)), (0.38, clip(c, lo=200, hi=8500, db=-9, last=0.2))), 0.2) for a, b, c in cracks])
    s["works"] = (-31, [hall(end(clip(n, a, a + 2.6, lo=120, hi=5000), 2.4, 0.8), 0.25) for n, a in (("workshop-workshop-ratchet-1", 0.0), ("workshop-workshop-metal-tapping", 0.2), ("workshop-workshop-drill-3", 0.0))])
    return s


def crowd_mix(names, seconds, far=5000):
    parts = []
    for i, (n, a) in enumerate(names):
        x = even(raw(n), 1.2)[int(a * SR) :][: int(seconds * SR)]
        x = x / (np.std(x) + 1e-9) * 0.12
        pan = (-0.5, 0.5, 0.0, 0.3)[i % 4]
        parts.append((0, fades(spread(x, 0.013 + 0.004 * i) * [1 - max(0, pan), 1 + min(0, pan)], 0.05, 0.5)))
    return cut(mix(*parts), 160, far, 1)


def swell(x, up, hold, down):
    t = np.arange(len(x)) / SR
    return x * np.interp(t, [0, up, up + hold, up + hold + down], [0, 1, 0.8, 0])[:, None] ** 1.4


def land_sounds():
    s = {}
    surf = even(cut(raw("276535"), 120, 5000, 1), 9)
    s["surf"] = (-30, [("loop", loop(spread(surf, 0.017), 24.0, 3.0))])
    night = cut(raw("222640"), 1500, 9000, 1)
    other = np.vstack([cut(raw("208836"), 2500, 8000, 1)[: int(8.6 * SR)]] * 2)[: len(night)]
    s["crickets"] = (-32, [("loop", loop(0.5 * spread(night / np.std(night), 0.009) + 0.22 * (other / np.std(other)) * [0.25, 1.0], 12.0, 2.0))])
    s["gull"] = (-31, [open_air(clip(n, a, b, lo=500, hi=6000, first=0.05, last=0.4) * pan, 3800, 0.22, 1.4) for n, a, b, pan in (("318092", 2.85, 4.4, (1, 0.55)), ("318092", 8.55, 10.05, (0.55, 1)), ("75195", 0, 1.0, (0.7, 1)), ("318092", 5.4, 8.2, (1, 0.6)))])
    s["bird"] = (-33, [open_air(clip(n, a, b, lo=1200, hi=9000, first=0.05, last=0.3) * pan, 5200, 0.15, 1.2) for n, a, b, pan in BIRDS])
    # Guests on a meadow, far enough away that nobody understands a word.
    people = even(raw("199340")[: int(25 * SR)], 1.0)
    others = np.roll(even(join([raw("399070"), raw("399070"), raw("399070")])[: len(people)], 1.0), 5 * SR, 0)
    s["murmur"] = (-30, [("loop", loop(cut(spread(people / np.std(people) + 0.7 * others / np.std(others), 0.015), 220, 1500, 1), 22.0, 2.0))])
    s["applause"] = (-21, [open_air(fades(spread(raw("40719")[: int(8.5 * SR)], 0.012), 0.15, 3.5), 5000), open_air(fades(spread(raw("196091")[: int(7.5 * SR)], 0.012), 0.1, 3.0), 5000)])
    s["cheer"] = (-19, [open_air(swell(crowd_mix((("264377", 1.5), ("40719", 1), ("400587", 0)), 5.8), 0.25, 2.0, 3.4), 5200, 0.1), open_air(swell(crowd_mix((("264377", 9), ("196091", 0), ("333405", 0)), 5.0), 0.2, 1.8, 2.9), 5200, 0.1)])
    s["gasp"] = (-23, [open_air(end(clip("264376", GASP[0], GASP[1], lo=180, hi=4500, first=0.03), GASP[1] - GASP[0], 0.7), 4500, 0.1)])
    s["ooh"] = (-24, [open_air(end(clip("324890", a, b, lo=180, hi=4500, first=0.05), b - a, 0.8), 4500, 0.1) for a, b in OOH])
    # Fireworks over the bay: they are seen first. Real shots, far away.
    s["firework"] = (-23, [open_air(end(clip(n, a, b, lo=35), 2.2, 1.4), 2600, 0.3, 2.4) for n, a, b in (("394174", 0, None), ("422079", 0, None), ("212682", 0, None), ("167242", 0, None), ("336008", 0, None), ("376662", 0, 2.4))])
    s["building"] = (-30, [open_air(end(clip(n, a, a + 2.8, lo=120), 2.6, 0.8), 3200, 0.14, 1.0) for n, a in (("workshop-workshop-wood-hammering", 0.4), ("workshop-workshop-more-metal-hammering", 0.0), ("workshop-workshop-drill-1", 0.0))])
    s["splash"] = (-22, [open_air(mix((0, clip("316744", semis=-7, last=0.3)), (0.25, clip("378262", 1.0, 3.2, semis=-5, db=-6, last=0.6))), 4200, 0.15, 1.4)])
    return s


def launch_sounds():
    s = {}
    sts = raw("sts")
    # The Shuttle where the camera was not overdriven and nobody speaks (83.2 to 93.6 s): real shock waves.
    clean = sts[int(83.2 * SR) : int(93.6 * SR)]
    n = int(17.0 * SR)
    level = lambda x: x / np.std(x)
    long = lambda x: join([x, np.roll(x, len(x) // 3, 0), x])[:n]
    shuttle = long(level(even(speed(clean, 3), 0.8)))
    # The first seconds of the torch hiss brighter: in a loop they would come back like a clock.
    roar = (
        1.0 * level(long(cut(even(raw("387924")), 28, 900, 1)))
        + 0.75 * level(long(even(raw("395883"))))
        + 0.32 * level(long(even(raw("249418"), 0.8)))
        + 0.18 * level(long(cut(even(raw("244229")[int(7 * SR) : int(18 * SR)]), 500, 9000, 1)))
        + 0.6 * level(long(cut(even(raw("219466")[int(5 * SR) : int(20 * SR)]), 40, 2500, 1)))
        + 0.7 * shuttle
    )
    roar = unlike_noise(spread(roar, 0.009))
    s["roar"] = (-16, [("loop", loop(roar, 15.8, 1.0))])
    s["crackle"] = (-22, [("loop", spread_a_little(crackle(13.3, 22, 1.8)))])
    furnace = raw("395883")[: int(12.6 * SR)]
    s["flame"] = (-20, [("loop", loop(even(spread(cut(speed(furnace, -4), 40, 2600, 1), 0.013)), 11.3, 1.5))])
    s["deep"] = (-21, [("loop", loop(even(spread(cut(speed(raw("387924"), -4), 26, 130, 2), 0.004), 0.9), 13.1, 1.2))])
    far = sts[int(83.3 * SR) : int(93.4 * SR)]
    s["far"] = (-20, [("loop", loop(even(spread(cut(far, 30, 900, 1), 0.02)), 8.6, 1.4))])
    # Valves, water on the pad, and then all engines within a second.
    s["valves"] = (-27, [open_air(mix((0, clip("equipment-compressed-air-spray-02", lo=300, semis=-5, last=0.8)), (0.5, clip("395042", 0, 0.6, hi=3000, db=-12))), 5000, 0.12, 1.0)])
    s["ignite"] = (-14, [mix((0, fades(cut(clip("392997", hi=5000, semis=-5, last=1.2), 28, None), 0.05, 1.4)), (0.02, clip("343452", lo=26, db=-2, semis=-3, last=0.8)), (0.1, fades(roar[: int(2.6 * SR)] / np.abs(roar).max(), 0.5, 1.2) * 0.8), (0.3, fades(crackle(2.2, 20), 0.6, 1.2) * 0.5))])
    # Close, from the hull: the bang, the tanks, the pieces.
    s["blast"] = (-10, [a_place(mix((0, clip(a, lo=26, semis=-4, last=0.8)), (0.01, clip("343452", lo=24, db=-1, semis=-5, last=0.9)), (0.12, clip(b, lo=30, semis=-3, db=-5, last=1.0)), (1.5, clip("367622", 2.4, 5.0, lo=200, hi=6000, semis=-4, db=-13, last=0.8)))) for a, b in (("268557", "353928"), ("268556", "265623"))])
    s["blast-slow"] = (-14, [cut(mix((0, clip("268557", lo=22, hi=1400, semis=-14, last=2.0, first=0.03)), (0.02, clip("394959", 0.5, 9, lo=22, hi=700, semis=-7, db=-3, last=3.0))), 22, 1800, 1)])
    s["blast-far"] = (-16, [open_air(mix((0, clip("132861", lo=24, last=1.5)), (0.05, clip("264031", lo=26, hi=700, semis=-3, db=-3, last=1.5)), (0.5, clip("394959", 0.5, 8, lo=26, hi=500, db=-8, semis=-4, last=2.5))), 700, 0.25, 3.0)])
    s["parting"] = (-24, [cut(mix((0, clip("props-metal-07", hi=900, semis=-7)), (0.02, clip("kenney-impact-impact-plate-heavy-004", hi=700, semis=-5)), (0.05, clip("equipment-compressed-air-spray-01", lo=200, hi=1500, db=-10, semis=-5))), 40, 1100, 1)])
    s["control"] = (-26, [cut(crowd_mix((("261617", 0.5), ("360620", 0.3)), 5.8, 4200), 250, 4200, 1)])
    return s


BIRDS = (("414710", 0.1, 1.5, (1, 0.5)), ("414710", 1.6, 2.6, (0.45, 1)), ("395831", 0.15, 2.2, (0.8, 1)), ("391277", 6.2, 8.6, (0.6, 1)))
GASP = (0.0, 2.4)
OOH = ((0.2, 4.6), (6.2, 9.8), (11.4, 14.8))


def film_sounds():
    s = {}
    for name, level in (("win", -17), ("half", -19), ("loss", -19), ("count", -19)):
        s[name] = (level, [music(name)])
    for name, level in (("hold", -24), ("trouble", -21)):
        s[name] = (level, [("loop", music(name))])
    return s


GROUPS = {"desk": (desk_sounds, 6), "workshop": (workshop_sounds, 5), "land": (land_sounds, 6), "launch": (launch_sounds, 5), "film": (film_sounds, 5)}

# No click or knock may jump out at someone with headphones: true peak in dB, -1.8 where nothing is said.
CEILING = {"desk": -9, "workshop": -6}


def loudest(x):
    """The loudest 0.4 seconds, which is what a short sound is heard as."""
    from measure import momentary

    pad = np.zeros((int(0.4 * SR), 2))
    return momentary(np.vstack([pad, x, pad])).max()


def build(group):
    make, quality = GROUPS[group]
    tape, at, table = [np.zeros((int(0.15 * SR), 2))], 0.15, {}
    # A short knock at the start tells the game how far a browser shifts the file.
    tape[0][int(0.05 * SR)] = 0.9
    for name, (level, takes) in make().items():
        for k, x in enumerate(takes):
            looped = isinstance(x, tuple)
            x = np.asarray(x[1] if looped else x, float)
            x = mono_safe(np.vstack([x, x, x]))[len(x) : 2 * len(x)] if looped else mono_safe(x)
            now = loudness(x) if looped else loudest(x)
            x = x * 10 ** ((level - now) / 20)
            top = CEILING.get(group, -1.8)
            if peak(x) > top:
                x = limit(x, top)
            save(x, f"{WORK}{group}/{name}-{k + 1}.wav")
            pad = int(0.12 * SR)
            piece = np.vstack([x[-pad:], x, x[:pad]]) if looped else np.vstack([x, np.zeros((pad // 2, 2))])
            start = at + (0.12 if looped else 0)
            table.setdefault(name, {"loop": looped, "takes": []})["takes"].append([round(start, 5), round(len(x) / SR, 5)])
            tape.append(piece)
            at += len(piece) / SR
    x = np.vstack(tape)
    save(x, f"{WORK}{group}.wav")
    out = f"{HERE}public/audio/{group}.mp3"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    encode(f"{WORK}{group}.wav", out, quality)
    print(f"{group}: {len(x) / SR:.1f} s, {os.path.getsize(out) // 1024} KB, {len(table)} sounds")
    return table


def encode(wav, out, quality):
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-q:a", str(quality), "-joint_stereo", "1", "-map_metadata", "-1", out], check=True)


if __name__ == "__main__":
    store = WORK + "table.json"
    os.makedirs(WORK, exist_ok=True)
    tables = json.load(open(store)) if os.path.exists(store) else {}
    used = json.load(open(WORK + "used.json")) if os.path.exists(WORK + "used.json") else {}
    for group in sys.argv[1:] or GROUPS:
        USED.clear()
        tables[group] = build(group)
        used[group] = sorted(USED)
    json.dump(tables, open(store, "w"))
    json.dump(used, open(WORK + "used.json", "w"), indent=1)
    lines = ["/** Where each sound lies in its file, s. Written by scripts/audio/effects.py. */", "export const SOUNDS = {"]
    for group in GROUPS:
        if group not in tables:
            continue
        lines.append(f"  {group}: {{")
        for name, one in tables[group].items():
            lines.append(f"    '{name}': {{ loop: {str(one['loop']).lower()}, takes: {json.dumps(one['takes'])} }},")
        lines.append("  },")
    lines.append("} as const;")
    path = HERE + "src/ui/audio/sounds.ts"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w").write("\n".join(lines) + "\n")
