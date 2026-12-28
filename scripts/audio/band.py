"""Players, tempo and phrasing: what turns a written score into something that was played."""

import re

import numpy as np

from sampler import SR, Instrument, Track, bell, cut, low_mono, midi, read, reverb, shelf, width, SAMPLES


def score(text):
    """'A3:.5 D4+F#4:1! r:2' to (beat, length, notes, accent)."""
    beat, out = 0.0, []
    for word in text.replace("|", " ").split():
        m = re.fullmatch(r"(.+?):([\d.]+)([!~]*)", word)
        length = float(m[2])
        if m[1] != "r":
            accent = 0.12 * m[3].count("!") - 0.12 * m[3].count("~")
            out.append((beat, length, [midi(n) for n in m[1].split("+")], accent))
        beat += length
    return out, beat


class Piece:
    """A piece of music with its own tempo, breathing and room."""

    def __init__(self, name, bpm, beats, seed, bar=4, swing=0.0, tail=5.0, breath=0.012, slows=()):
        self.name, self.bpm, self.beats, self.bar, self.swing = name, bpm, beats, bar, swing
        self.rng = np.random.default_rng(seed)
        # The tempo breathes with every four bars and slows down where a phrase ends.
        grid = np.arange(0, beats + 64, 0.25)
        pace = 1 + breath * np.sin(2 * np.pi * grid / (bar * 4) - 0.7)
        for start, end, slow in slows:
            inside = (grid >= start) & (grid < end)
            pace[inside] *= 1 - slow * np.sin(np.linspace(0, np.pi / 2, inside.sum()))
        self.grid, self.clock = grid, np.concatenate([[0], np.cumsum(0.25 * 60 / bpm / pace)[:-1]])
        self.seconds = self.at(beats) + tail
        self.tracks, self.written = {}, []
        self.pedals = [0.0]
        self.rides, self.stems = {}, {}

    def at(self, beat):
        if self.swing:
            whole, part = divmod(beat, 1)
            beat = whole + (part * (1 + self.swing) if part <= 0.5 else 0.5 + self.swing / 2 + (part - 0.5) * (1 - self.swing))
        return float(np.interp(beat, self.grid, self.clock))

    def track(self, name):
        return self.tracks.setdefault(name, Track(self.seconds))

    def pedal(self, beats):
        """The beats on which the right pedal of the piano is changed."""
        self.pedals = sorted({*self.pedals, *beats, self.beats + 32})

    def play(self, track, player, text, start=0.0, loud=0.5, pan=0.0, legato=1.0, loose=0.007, late=0.0,
             arch=0.07, roll=0.011, attack=0.0, pedal=False, shift=0, repeat=1, ring=None, last=None):
        notes, length = score(text) if isinstance(text, str) else text
        length = length or 1
        lane = self.track(track)
        drift = 0.0
        for turn in range(repeat):
            for beat, long, keys, accent in notes:
                on = start + turn * length + beat
                # Neighbouring notes are early or late together, as with a real player.
                drift = 0.6 * drift + self.rng.normal(0, loose)
                rise = arch * np.sin(np.pi * min(1, (beat + 0.5) / length)) - arch * 0.4
                strong = 0.035 if on % self.bar == 0 else 0.012 if on % 1 == 0 else -0.025
                for i, key in enumerate(sorted(keys)):
                    top = 0.05 if len(keys) > 1 and i == len(keys) - 1 else 0
                    velocity = np.clip(loud + rise + strong + accent + top + self.rng.normal(0, 0.028), 0.04, 1)
                    begin = self.at(on) + drift + late + i * roll * self.rng.uniform(0.7, 1.3)
                    if pedal:
                        up = next((p for p in self.pedals if p > on + 0.05), self.beats)
                        end = max(self.at(up) + 0.05, self.at(on + long))
                    else:
                        end = self.at(on) + (self.at(on + long) - self.at(on)) * legato
                    held = ring if ring else max(0.08, end - begin)
                    final = last if last and beat == notes[-1][0] and turn == repeat - 1 else None
                    self.written.append((track, on, on + (held if pedal or ring else long * legato) * (self.bpm / 60 if pedal or ring else 1), key + shift))
                    lane.add(player.note(key + shift, held, velocity, attack, final), max(0, begin), pan=pan + (key - 60) * 0.004)
        return start + repeat * length

    def hit(self, track, drum, beats, loud=0.4, pan=0.0, loose=0.006, start=0.0, repeat=1, length=4.0, gain=1.0):
        lane = self.track(track)
        for turn in range(repeat):
            for beat in beats:
                on, accent = beat if isinstance(beat, tuple) else (beat, 0)
                velocity = np.clip(loud + accent + self.rng.normal(0, 0.04), 0.02, 1)
                when = self.at(start + turn * length + on) + self.rng.normal(0, loose)
                lane.add(drum.hit(velocity), max(0, when), gain=gain, pan=pan)

    def ride(self, track, start, end, db, ease=2.0):
        """A hand on the fader: a track is louder or softer between two beats, and moves there gently."""
        self.rides.setdefault(track, []).append((self.at(max(0, start - ease)), self.at(start), self.at(end), self.at(end + ease), db))

    def mix(self, plan, room=None, master=None):
        """plan: track name to (level in dB, share of reverb, what is done to its sound).

        Every track first gets the same loudness while it plays, so the levels are what an ear compares."""
        dry, wet = np.zeros_like(next(iter(self.tracks.values())).x), 0
        send = np.zeros_like(dry)
        for name, lane in self.tracks.items():
            gain, share, shape = plan[name]
            x = shape(lane.x) if shape else lane.x
            x = x * 10 ** ((gain - 20 - playing(x)) / 20)
            t = np.arange(len(x)) / SR
            for a, b, c, d, db in self.rides.get(name, ()):
                x = x * 10 ** (np.interp(t, [a, b, c, d], [db if b == 0 else 0, db, db, 0]) / 20)[:, None]
            dry += x
            send += x * share
            self.stems[name] = x
        wet = reverb(send, 1.0, **(room or {}))
        return dry + wet


def playing(x):
    """The loudness of a track while it plays, without its pauses."""
    y = shelf(cut(x, 60, None, 1), 1500, 4, high=True)
    n = SR // 5
    power = (y[: len(y) // n * n] ** 2).sum(1).reshape(-1, n).mean(1)
    power = power[power > power.max() * 0.01]
    return 10 * np.log10(power.mean() + 1e-12)


class Drum:
    """Recordings of one drum, sorted from soft to loud."""

    def __init__(self, rng, files, gain=1.0, tone=None):
        import glob
        import os

        self.rng, self.gain = rng, gain
        layers = {}
        for path in sorted(glob.glob(os.path.join(SAMPLES, files))):
            m = re.search(r"vl(\d+)_rr\d+(_[a-z]+)?", path)
            key = int(m[1]) if m else 1
            layers.setdefault(key, []).append(path)
        self.layers = [layers[k] for k in sorted(layers)]
        self.tone = tone
        self.last = None

    def hit(self, velocity):
        takes = self.layers[min(len(self.layers) - 1, int(velocity * len(self.layers)))]
        take = takes[self.rng.integers(len(takes))]
        if take == self.last and len(takes) > 1:
            take = takes[(takes.index(take) + 1) % len(takes)]
        self.last = take
        x = _drum(take)
        x = x * self.gain * (0.15 + 0.85 * velocity)
        return self.tone(x) if self.tone else x


_drums = {}


def _drum(path):
    if path not in _drums:
        x = read(path)
        n = min(len(x), 256)
        x = x.copy()
        x[-n:] *= np.linspace(1, 0, n)[:, None]
        _drums[path] = x
    return _drums[path]


def felt(x):
    """Felt between hammers and strings: no glitter, more wood, a hint of warmth."""
    x = cut(x, 38, 9500, 1)
    x = shelf(x, 2600, -2.5, high=True)
    x = bell(x, 260, 0.7, 1.8)
    return bell(x, 900, 0.8, -1.5)


__all__ = ["SR", "Drum", "Instrument", "Piece", "bell", "cut", "felt", "low_mono", "shelf", "width"]
