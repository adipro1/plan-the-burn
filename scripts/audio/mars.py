"""The sounds of the landing on Mars: public/audio/mars.mp3 and its part of src/ui/audio/sounds.ts.

    python3 scripts/audio/mars.py        MARS=/folder with sol4.wav and drive.wav

The wind and the wheels were recorded on Mars by the rover Perseverance (docs/SOUND.md says where).
Fire, engines and knocks come from the finished files of the game, so the 5 GB of recordings are not
needed. A microphone on board hears them through metal and very thin air: low, soft, never sharp.
"""

import json
import os
import re

import numpy as np
from scipy.ndimage import uniform_filter1d

import measure
from master import limit, loudness, peak, save
from sampler import SR, cut, mono_safe, reverb

HERE = os.path.dirname(os.path.abspath(__file__)) + "/../../"
MARS = os.environ.get("MARS", "/tmp/snd") + "/"
WORK = "/tmp/sound/mars/"
rng = np.random.default_rng(4)
TABLE = open(HERE + "src/ui/audio/sounds.ts").read()
_files = {}


def old(group, name, take=0):
    """A finished sound of the game."""
    part = TABLE[TABLE.index(f"\n  {group}: {{") :]
    part = part[re.search(rf"\n    '?{re.escape(name)}'?: ", part).start() :]
    takes = re.findall(r"\[(\d+\.?\d*), (\d+\.?\d*)\]", part[: part.index("\n    }") if "\n    }" in part[:900] else 200])
    at, length = map(float, takes[take])
    if group not in _files:
        x = measure.load(f"{HERE}public/audio/{group}.mp3")
        _files[group] = (x, np.argmax(np.abs(x[: int(0.14 * SR)]).max(1)) / SR - 0.05)
    x, shift = _files[group]
    return x[int((at + shift) * SR) : int((at + shift + length) * SR)].copy()


def slower(x, semis):
    n = int(len(x) * 2 ** (semis / 12))
    at = np.linspace(0, len(x) - 1, n)
    return np.stack([np.interp(at, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)


def fades(x, first, last):
    x = x.copy()
    a, b = int(first * SR), min(len(x), int(last * SR))
    x[:a] *= np.linspace(0, 1, a)[:, None]
    x[-b:] *= (np.cos(np.linspace(0, np.pi, b)) * 0.5 + 0.5)[:, None]
    return x


def loop(x, seconds, blend=1.5):
    n, b = int(seconds * SR), int(blend * SR)
    while len(x) < n + b:
        k = int(1.0 * SR)
        w = np.linspace(0, np.pi / 2, k)[:, None]
        x = np.vstack([x[:-k], x[-k:] * np.cos(w) + x[:k] * np.sin(w), x[k:]])
    x = x[: n + b].copy()
    w = np.linspace(0, np.pi / 2, b)[:, None]
    x[:b] = x[:b] * np.sin(w) + x[n:] * np.cos(w)
    return x[:n]


def waves(n, slowest, fastest, deep):
    """Swells that never repeat inside a loop and meet at its seam: a gain around 1, in dB."""
    f = np.fft.rfftfreq(n, 1 / SR)
    power = np.where((f >= slowest) & (f <= fastest), 1 / np.maximum(f, slowest) ** 0.7, 0)
    x = np.fft.irfft(power * np.exp(2j * np.pi * rng.random(len(f))), n)
    return 10 ** (deep * x / np.std(x) / 20)[:, None]


def even(x, seconds=0.4):
    """Takes jumps of loudness out, so that a loop has no clock in it."""
    level = np.sqrt(uniform_filter1d((x**2).mean(1), int(seconds * SR), mode="wrap") + 1e-9)
    return x * (np.median(level) / np.maximum(level, np.median(level) * 0.25))[:, None]


unit = lambda x: x / np.std(x)


def on_mars(name, a, b):
    x = measure.load(MARS + name)[int(a * SR) : int(b * SR)]
    return limit(x / np.abs(x).max(), -9)


def mix(*parts):
    n = max(int(at * SR) + len(x) for at, x in parts)
    out = np.zeros((n, 2))
    for at, x in parts:
        out[int(at * SR) : int(at * SR) + len(x)] += x
    return out


def hull(x, wet=0.25):
    """Inside a small shell of metal."""
    x = np.vstack([x, np.zeros((int(0.5 * SR), 2))])
    return x + reverb(x, wet, ahead=0.004, seconds=0.6, size=(3.2, 2.6, 2.4), damp=0.75, seed=9)


def sounds():
    s = {}
    top = lambda x: x / np.abs(x).max()
    # The wind of 22 February 2021 in Jezero crater. The clicks of the instrument are taken down.
    # Its deepest part is left out: a laptop could not play it, and would only rattle.
    wind = even(on_mars("sol4.wav", 15, 34.5), 1.2)
    n = int(16 * SR)
    wide = np.stack([wind[:, 0], np.roll(wind[:, 0], int(0.021 * SR))], 1) * 0.6 + wind * 0.4
    s["mars-wind"] = (-33, True, loop(cut(cut(wide, 170, 1500, 2), 150, None, 2), 16, 2.5))
    # The fire on the way in: a deep shaking that swells, and little of the hiss.
    n = int(14 * SR)
    fire = unit(loop(cut(even(slower(old("launch", "flame"), 5)), 45, 520, 1), 14))
    deep = unit(loop(even(old("launch", "deep")), 14))
    air = unit(loop(cut(wide, 200, 900, 1), 14))
    s["mars-fire"] = (-22, True, fire * waves(n, 0.4, 5, 2.4) + 0.8 * deep * waves(n, 0.2, 2, 2.0) + 0.16 * air * waves(n, 0.2, 1.2, 4))
    # Small engines that push with every breath of their valves: a soft low blow.
    n = int(13 * SR)
    blow = unit(loop(cut(even(slower(old("launch", "roar"), 4)), 70, 900, 2), 13))
    low = unit(loop(even(slower(old("launch", "far"), 2)), 13))
    s["mars-engine"] = (-25, True, cut(blow * waves(n, 0.5, 7, 1.3) + 0.5 * low * waves(n, 0.2, 2, 1.6), 60, 1000, 1))
    # The rover on its ropes: its own wheels and joints, as they creaked on Mars.
    drive = even(on_mars("drive.wav", 26, 44), 0.8)
    s["mars-creak"] = (-37, True, loop(cut(drive, 150, 2200, 1), 12, 2))
    # The parachute: a dull shot, the lines get tight, and the cloth fills.
    shot = fades(cut(old("launch", "blast-far")[: int(1.7 * SR)], 35, 260, 1), 0.002, 1.3)
    cloth = lambda k: fades(cut(slower(old("workshop", "snap-foil", k), 9), 90, 1300, 1), 0.004, 0.3)
    s["mars-chute"] = (-22, False, hull(mix((0, top(shot)), (0.32, 0.5 * top(cloth(0))), (0.62, 0.75 * top(cloth(1))), (0.7, 0.6 * top(shot))), 0.2))
    # Bolts let go of the shield, and later of the crane.
    part = lambda k, semis: fades(cut(slower(old("workshop", "back", k), semis), 80, 900, 2), 0.001, 0.25)
    s["mars-lets-go"] = (-27, False, hull(mix((0, top(part(0, 4))), (0.055, 0.7 * top(part(1, 7))), (0.13, 0.35 * top(part(2, 2)))), 0.35))
    # Six wheels on sand, and its springs give way.
    creak = fades(cut(on_mars("drive.wav", 20.2, 21.8), 200, 2600, 1), 0.05, 0.9)
    s["mars-stands"] = (-25, False, mix((0, top(part(1, 9))), (0.07, 0.8 * top(part(0, 11))), (0.16, 0.5 * top(part(2, 8))), (0.2, 0.22 * top(creak))))
    # It has failed: far, deep, and soon quiet. The air carries almost nothing.
    s["mars-lost"] = (-19, False, fades(cut(old("launch", "blast-far")[: int(6 * SR)], 28, 380, 1), 0.002, 4.5))
    return s


def build():
    tape, at, table = [np.zeros((int(0.15 * SR), 2))], 0.15, []
    tape[0][int(0.05 * SR)] = 0.9
    for name, (level, looped, x) in sounds().items():
        x = mono_safe(np.vstack([x, x, x]))[len(x) : 2 * len(x)] if looped else mono_safe(x)
        pad = np.zeros((int(0.4 * SR), 2))
        now = loudness(x) if looped else measure.momentary(np.vstack([pad, x, pad])).max()
        x = x * 10 ** ((level - now) / 20)
        # Nothing jumps out.
        if peak(x) > level + 13:
            x = limit(x, level + 13)
        save(x, f"{WORK}{name}.wav")
        edge = int(0.12 * SR)
        piece = np.vstack([x[-edge:], x, x[:edge]]) if looped else np.vstack([x, np.zeros((edge // 2, 2))])
        table.append((name, looped, round(at + (0.12 if looped else 0), 5), round(len(x) / SR, 5)))
        tape.append(piece)
        at += len(piece) / SR
        m = measure.measure(x)
        print(f"{name:13} {m['seconds']:5.1f} s {m['lufs']:6.1f} LUFS, range {m['lra']:4.1f}, peak {m['peak']:5.1f} |", " ".join(f"{b:5.0f}" for b in m["bands"]))
    save(np.vstack(tape), WORK + "mars.wav")
    from subprocess import run

    run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", WORK + "mars.wav", "-c:a", "libmp3lame", "-q:a", "5", "-map_metadata", "-1", HERE + "public/audio/mars.mp3"], check=True)
    lines = ["  // Written by scripts/audio/mars.py.", "  mars: {"]
    lines += [f"    '{n}': {{ loop: {json.dumps(l)}, takes: [[{a}, {b}]] }}," for n, l, a, b in table]
    text = re.sub(r"  // Written by scripts/audio/mars.py.\n  mars: \{.*?\n  \},\n", "", TABLE, flags=re.S)
    open(HERE + "src/ui/audio/sounds.ts", "w").write(text.replace("} as const;", "\n".join(lines) + "\n  },\n} as const;"))
    print(os.path.getsize(HERE + "public/audio/mars.mp3") // 1024, "KB")


if __name__ == "__main__":
    build()
