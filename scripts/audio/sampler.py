"""A small sampler: plays notes with recorded instruments into a stereo mix.

Only used on a developer's computer to render the music of the game. The recordings are not in the
repository; docs/SOUND.md says where each one comes from and under which licence.
"""

import hashlib
import json
import os
import re
from functools import lru_cache

import numpy as np
import soundfile as sf
import soxr
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

SR = 48000
SAMPLES = os.environ.get("SAMPLES", "/tmp/sound/src")
CACHE = os.environ.get("SAMPLE_CACHE", "/tmp/sound/cache.json")
PITCH = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "b": 11}


def midi(name):
    """'F#4' or 'eb3' to a number, 60 is C4."""
    m = re.fullmatch(r"([A-Ga-g])([#b]?)(-?\d)", name)
    return PITCH[m[1].lower()] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


# folder, pattern of the file name (note, layer, take), layers from soft to loud
KITS = {
    "piano": ("vcsl/Chordophones/Zithers/Grand Piano, Steinway B/Sus", r"_Close_([A-G]#?\d)_vl(\d)_rr(\d)", 0),
    "upright": ("vcsl/Chordophones/Zithers/Upright Piano, Knight/Sustains", r"Player_vl(?P<l>\d)_rr\d_(?P<n>[A-G]#?\d)", 0),
    "harp": ("vcsl/Chordophones/Composite Chordophones/Folk Harp", r"Normal_([A-G]#?\d)_v(\d)_RR(\d)", 0),
    "vibes": ("vcsl/Idiophones/Struck Idiophones/Vibraphone/Soft Mallets", r"soft_([A-G]#?\d)_v(\d)_rr(\d)", 0),
    "glock": ("vcsl/Idiophones/Struck Idiophones/Glockenspiel", r"glock_(?P<l>soft|medium|loud)_(?P<n>[A-G]#?\d)", 0),
    "marimba": ("vcsl/Idiophones/Struck Idiophones/Marimba", r"Outrigger_(?P<n>[A-G]#?\d)_(?P<l>soft|med|loud)", 0),
    "kalimba": ("vcsl/Idiophones/Plucked Idiophones/Kalimba, Tanzania", r"Main_(?P<n>[A-G]#?\d)_k\d+_", 0),
    "bells": ("vcsl/Idiophones/Struck Idiophones/Hand Chimes", r"sus_(?P<n>[A-G]#?\d)_r\d+", 0),
    "tubular": ("vcsl/Idiophones/Struck Idiophones/Tubular Bells 1", r"_(?P<n>[A-G]#?\d)", 0),
    "timpani": ("vcsl/Membranophones/Struck Membranophones/Timpani 1/Hit", r"Timpani(?P<n>\d)_Hit_v(?P<l>\d)", 0),
    "roll": ("vcsl/Membranophones/Struck Membranophones/Timpani 1/Roll", r"Timpani(?P<n>\d)_Roll_v(?P<l>\d)", 0),
    "guitar": ("karoryfer.black-and-green-guitars/Samples/green/ord", r"twang_([a-g]b?\d)_(p|mf|f)_rr(\d)", 0),
    "bass": ("karoryfer.meatbass/Samples/pizz", r"^([a-g]b?\d)_vl(\d)_rr(\d)", 0),
    "rhodes": ("jlearman.jRhodes3d/jRhodes3d-st", r"__(?P<n>[A-G]b?\d)_(?P<l>\d)-", 0),
    "violins": ("vsco/Strings/Violin Section/susVib", r"susVib_([A-G]#?\d)_v(\d)", 0),
    "violas": ("vsco/Strings/Viola Section/susvib", r"susvib_([A-G]#?\d)_v(\d)", 0),
    "cellos": ("vsco/Strings/Cello Section/susvib", r"susvib_([A-G]#?\d)_v(\d)", 0),
    "cellotrem": ("vsco/Strings/Cello Section/trem", r"trem_([A-G]#?\d)_v(\d)", 0),
    "violintrem": ("vsco/Strings/Violin Section/Trem", r"_([A-G]#?\d)_v(\d)", 0),
    "vpizz": ("vsco/Strings/Violin Section/Pizz", r"Pizz_([A-G]#?\d)_v(\d)_rr(\d)", 0),
    "cpizz": ("vsco/Strings/Cello Section/pizzT", r"pizzT_([A-G]#?\d)_v(\d)_RR(\d)", 0),
    "horn": ("vsco/Brass/F Horn/sus", r"sus_([A-G]#?\d)_v(\d)", 0),
    "clarinet": ("vsco/Woodwinds/Clarinet/susLong", r"susLong_([A-G]#?\d)_v(\d)", 0),
}
LAYERS = {"soft": 1, "medium": 2, "med": 2, "loud": 3, "p": 1, "mf": 2, "f": 3}
# jRhodes counts from loud (1) to soft (5).
BACKWARDS = {"rhodes"}


# Players that can hold a note as long as they like.
BOWED = {"violins", "violas", "cellos", "cellotrem", "violintrem", "horn", "clarinet", "roll"}


# Recordings whose two microphones work against each other. In mono half of the sound would be gone.
CROSSED = {"marimba"}


def one_side(x):
    """The louder of two microphones, for both ears. The room makes it wide again."""
    return np.repeat(x[:, [int((x[:, 1] ** 2).sum() > (x[:, 0] ** 2).sum())]], 2, 1)


def low_mono(x, f=250):
    """Low tones come from the middle, so nothing is lost on a small speaker."""
    mid, side = x.mean(1, keepdims=True), (x[:, :1] - x[:, 1:]) / 2
    side = cut(side, f, None)
    return np.hstack([mid + side, mid - side])


def mono_safe(x, most=1.2):
    """On one speaker the sound may lose this many dB and no more: wide enough, but never hollow."""
    x = low_mono(x, 200)
    mid, side = x.mean(1, keepdims=True), (x[:, :1] - x[:, 1:]) / 2
    share = (side**2).sum() / ((mid**2).sum() + 1e-12)
    side = side * min(1, np.sqrt((10 ** (most / 10) - 1) / (share + 1e-12)))
    return np.hstack([mid + side, mid - side])


def longer(x, length):
    """Holds a note: the steady middle of the recording again and again, with long soft joints."""
    if len(x) >= length + SR // 5:
        return x
    level = np.sqrt(np.convolve((x**2).mean(1), np.ones(SR // 10) / (SR // 10), "same"))
    good = np.nonzero(level > np.median(level) * 0.6)[0]
    a, b = int(good[0] + 0.25 * (good[-1] - good[0])), int(good[-1] - 0.12 * (good[-1] - good[0]))
    fade = min(int(0.9 * SR), (b - a) // 2)
    if fade < SR // 10:
        return x
    out = x[:b].copy()
    up = np.sin(np.linspace(0, np.pi / 2, fade))[:, None]
    while len(out) < length + SR // 5:
        body = x[a:b]
        out[-fade:] = out[-fade:] * up[::-1] + body[:fade] * up
        out = np.vstack([out, body[fade:]])
    return out


def read(path):
    x, sr = sf.read(path, dtype="float32", always_2d=True)
    if x.shape[1] == 1:
        x = np.repeat(x, 2, 1)
    x = x[:, :2]
    return x if sr == SR else soxr.resample(x, sr, SR, "VHQ")


def comb(spectrum, step, f, partials):
    """How much of the sound lies on the partials of f."""
    total = 0.0
    for k in range(1, partials + 1):
        i = f * k / step
        if i + 1 < len(spectrum):
            total += spectrum[int(i)] * (1 - i % 1) + spectrum[int(i) + 1] * (i % 1)
    return total


def tune(x, note):
    """The real pitch near `note`, in cents away from it, and how well it fits."""
    m = x.mean(1)[: SR * 3]
    start = int(np.argmax(np.abs(m) > np.abs(m).max() * 0.2))
    m = m[start + SR // 20 : start + SR // 20 + int(SR * 1.2)]
    if len(m) < SR // 8:
        m = x.mean(1)
    size = 1 << 19
    s = np.abs(np.fft.rfft(m * np.hanning(len(m)), size)) ** 0.7
    step = SR / size
    cents = np.arange(-70, 71, 1.0)
    f = 440 * 2 ** ((note - 69) / 12)
    score = np.array([comb(s, step, f * 2 ** (c / 1200), 3) for c in cents])
    return float(cents[score.argmax()]), float(score.max() / (s.sum() * 1e-3 + 1e-9))


def drum(x):
    """The note of a kettledrum: its strongest partial."""
    m = x.mean(1)[SR // 10 : SR * 2]
    s = np.abs(np.fft.rfft(m * np.hanning(len(m)), 1 << 18))
    f = np.fft.rfftfreq(1 << 18, 1 / SR)
    s[(f < 65) | (f > 230)] = 0
    return round(69 + 12 * np.log2(f[s.argmax()] / 440))


def index(kit):
    """All recordings of an instrument with their real pitch, start and loudness."""
    known = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    folder, pattern, _ = KITS[kit]
    key = kit + hashlib.md5(pattern.encode()).hexdigest()[:6]
    if key in known:
        return known[key]
    rows = []
    for name in sorted(os.listdir(os.path.join(SAMPLES, folder))):
        m = re.search(pattern, name)
        if not m or not name.lower().endswith((".wav", ".flac")):
            continue
        d = m.groupdict()
        note = d.get("n") or m[1]
        layer = d.get("l") or (m[2] if not d and m.lastindex >= 2 else "1")
        layer = LAYERS.get(layer) or int(layer)
        if kit in BACKWARDS:
            layer = 6 - layer
        path = os.path.join(folder, name)
        try:
            x = read(os.path.join(SAMPLES, path))
        except sf.LibsndfileError:
            continue
        # A checkout that changes line ends turns recordings into noise (git: "* -text" helps).
        spectrum = np.abs(np.fft.rfft(x[: SR * 2].mean(1))) ** 2 + 1e-15
        if np.exp(np.log(spectrum).mean()) / spectrum.mean() > 0.2:
            raise SystemExit(f"{path} is only noise")
        rows.append([path, drum(x) if note.isdigit() else midi(note), layer, x])
    # Every library counts its octaves in its own way. The sound itself tells.
    votes = {0: 1} if kit in ("timpani", "roll") else {}
    for _, note, _, x in [] if votes else rows[:: max(1, len(rows) // 14)]:
        fits = {o: tune(x, note + o)[1] for o in (-12, 0, 12, 24)}
        # A pitch an octave too low fits every second partial, so it has to be clearly better.
        best = max(fits, key=lambda o: fits[o] * (0.86 if o < 0 else 1))
        votes[best] = votes.get(best, 0) + 1
    shift = max(votes, key=votes.get)
    out = []
    for path, note, layer, x in rows:
        a = np.abs(x).max(1)
        peak = float(a.max())
        start = int(np.argmax(a > peak * 0.06))
        cents, _ = tune(x, note + shift)
        body = x[start : start + int(SR * 0.6)]
        out.append(
            dict(path=path, note=note + shift, layer=layer, cents=cents, start=max(0, start - 48), rms=float(np.sqrt((body**2).mean())))
        )
    print(kit, "octave votes", votes, "samples", len(out))
    known = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    known[key] = out
    json.dump(known, open(CACHE, "w"))
    return out


@lru_cache(maxsize=400)
def pitched(path, start, semis):
    x = read(os.path.join(SAMPLES, path))[start:]
    if abs(semis) < 0.005:
        return x
    return soxr.resample(x, SR * 2 ** (semis / 12), SR, "HQ")


class Instrument:
    """One player with an instrument. The same key is never hit with the same recording twice."""

    def __init__(self, kit, rng, gain=1.0, layers=None, tone=None, release=0.25, level=True, bright=(1500, 9000)):
        self.rows = index(kit)
        self.kit, self.rng, self.gain, self.release = kit, rng, gain, release
        self.layers = layers or sorted({r["layer"] for r in self.rows})
        self.tone, self.level, self.bright = tone, level, bright
        self.last = {}
        self.typical = float(np.median([r["rms"] for r in self.rows if r["layer"] == self.layers[-1]]))

    def note(self, note, seconds, velocity, attack=0.0, release=None):
        """One note. Velocity from 0 to 1."""
        release = release or self.release
        place = min(len(self.layers) - 1, int(velocity * len(self.layers) * 0.999))
        layer = self.layers[place]
        rows = [r for r in self.rows if r["layer"] == layer] or self.rows
        near = min(abs(r["note"] - note) for r in rows)
        rows = [r for r in rows if abs(r["note"] - note) == near]
        fresh = [r for r in rows if r["path"] != self.last.get(note)] or rows
        row = fresh[self.rng.integers(len(fresh))]
        self.last[note] = row["path"]
        semis = note - row["note"] - row["cents"] / 100
        x = pitched(row["path"], row["start"], round(semis, 3))
        if self.kit in CROSSED:
            x = one_side(x)
        length = int((seconds + release * 3) * SR)
        if self.kit in BOWED:
            x = longer(x, length)
        length = min(len(x), length)
        x = x[:length].copy()
        held = int(seconds * SR)
        if held < length:
            tail = np.arange(length - held) / SR
            x[held:] *= np.exp(-tail / (release / 2.2))[:, None]
        n = min(len(x), int(0.02 * SR))
        x[-n:] *= np.linspace(1, 0, n)[:, None]
        if attack > 0:
            n = min(len(x), int(attack * SR))
            x[:n] *= (np.sin(np.linspace(0, np.pi / 2, n)) ** 1.5)[:, None]
        # All recordings of a layer to the same loudness, then the touch of the player.
        if self.level:
            x *= self.typical / max(row["rms"], 1e-5)
        x *= self.gain * (0.12 + 0.88 * velocity**1.5)
        low, high = self.bright
        cut = low * (high / low) ** velocity
        return sosfilt(butter(1, min(cut, 20000), fs=SR, output="sos"), x, axis=0) if cut < 18000 else x


class Track:
    """A stereo track of the mix."""

    def __init__(self, seconds):
        self.x = np.zeros((int(seconds * SR), 2), np.float64)

    def add(self, x, at, gain=1.0, pan=0.0):
        i = int(at * SR)
        if i < 0:
            x, i = x[-i:], 0
        n = min(len(x), len(self.x) - i)
        if n <= 0:
            return
        left, right = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2), np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
        self.x[i : i + n] += x[:n] * gain * np.array([left, right])


def shelf(x, f, db, high=False):
    """A gentle shelf made of a first order band."""
    band = sosfilt(butter(1, f, "high" if high else "low", fs=SR, output="sos"), x, axis=0)
    return x + band * (10 ** (db / 20) - 1)


def cut(x, low=None, high=None, order=2):
    if low:
        x = sosfilt(butter(order, low, "high", fs=SR, output="sos"), x, axis=0)
    if high:
        x = sosfilt(butter(order, high, "low", fs=SR, output="sos"), x, axis=0)
    return x


def bell(x, f, q, db):
    a = 10 ** (db / 40)
    w = 2 * np.pi * f / SR
    alpha = np.sin(w) / (2 * q)
    b = np.array([1 + alpha * a, -2 * np.cos(w), 1 - alpha * a])
    c = np.array([1 + alpha / a, -2 * np.cos(w), 1 - alpha / a])
    return sosfilt(np.r_[b / c[0], c / c[0]][None], x, axis=0)


def width(x, amount):
    mid, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2 * amount
    return np.stack([mid + side, mid - side], 1)


@lru_cache(maxsize=8)
def room(seconds=1.5, size=(13.0, 9.0, 4.8), seed=5, damp=0.55):
    """The answer of a wooden recording room: walls first, then a tail that gets darker."""
    rng = np.random.default_rng(seed)
    n = int(SR * seconds * 1.4)
    out = np.zeros((n, 2))
    source = np.array([5.1, 3.4, 1.4])
    ears = [np.array([6.3, 6.6, 1.7]), np.array([7.1, 6.5, 1.7])]
    dims = np.array(size)
    for e, ear in enumerate(ears):
        for i in range(-3, 4):
            for j in range(-3, 4):
                for k in range(-2, 3):
                    if i == j == k == 0:
                        continue
                    cell = np.array([i, j, k])
                    image = np.where(cell % 2 == 0, cell * dims + source, (cell + 1) * dims - source)
                    d = np.linalg.norm(image - ear)
                    at = int((d - np.linalg.norm(source - ear)) / 343 * SR)
                    if 0 <= at < n:
                        out[at, e] += 0.8 ** (abs(i) + abs(j) + abs(k)) / d * 3
    out = cut(out, high=6500, order=1)
    t = np.arange(n) / SR
    tail = np.zeros((n, 2))
    for low, high, length in [(60, 250, 1.12), (250, 1000, 1.0), (1000, 3500, 0.85 * (1.2 - damp * 0.4)), (3500, 9000, damp)]:
        band = sosfiltfilt(butter(2, [low, high], "band", fs=SR, output="sos"), rng.standard_normal((n, 2)), axis=0)
        tail += band / band.std() * np.exp(-6.91 * t / (seconds * length))[:, None] * (0.7 if low == 3500 else 1)
    grow = np.clip(t / 0.045, 0, 1) ** 1.2
    out += tail * grow[:, None] * 0.05
    return out / np.sqrt((out**2).sum(0).mean())


def reverb(x, amount, ahead=0.016, **kw):
    """Only the room, without the sound itself."""
    ir = room(**kw)
    wet = np.stack([fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in (0, 1)], 1)
    n = int(ahead * SR)
    wet = np.vstack([np.zeros((n, 2)), wet[: len(x) - n]])
    return cut(wet, low=140, order=1) * amount
