"""Mixes the sound of a short video from the game's own recordings and by the game's own rules.

It follows src/ui/audio/flight.ts, home.ts and mix.ts, so a video sounds like the game does.
"""
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, lfilter

ROOT = Path(__file__).resolve().parents[2]
RATE = 48000
FILES: dict[str, tuple[np.ndarray, float]] = {}
PLACES = json.loads(
    subprocess.run(
        ["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e",
         "import { SOUNDS } from './src/ui/audio/sounds.ts';"
         "const all = {};"
         "for (const [group, sounds] of Object.entries(SOUNDS))"
         " for (const [name, { takes }] of Object.entries(sounds)) all[name] = { group, takes };"
         "console.log(JSON.stringify(all));"],
        cwd=ROOT, capture_output=True, text=True, check=True,
    ).stdout
)


def load(name: str) -> tuple[np.ndarray, float]:
    """A file as sound, and how far decoding has shifted it: a knock at 0.05 s shows that."""
    if name not in FILES:
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(ROOT / f"public/audio/{name}.mp3"),
             "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-"],
            capture_output=True, check=True,
        ).stdout
        data = np.frombuffer(raw, np.float32).reshape(-1, 2)
        start = np.abs(data[: int(RATE * 0.14), 0])
        shift = start.argmax() / RATE - 0.05 if start.max() > 0.1 and "/" not in name else 0
        FILES[name] = data, shift
    return FILES[name]


def take(name: str, which: int = 0) -> np.ndarray:
    place = PLACES[name]
    data, shift = load(place["group"])
    start, length = place["takes"][which]
    first = max(0, int((start + shift) * RATE))
    return data[first : first + int(length * RATE)]


class Mix:
    def __init__(self, seconds: float):
        self.seconds = seconds
        self.out = np.zeros((int(seconds * RATE), 2), np.float32)
        self.voice = np.zeros_like(self.out)
        self.quiet = np.ones(len(self.out), np.float32)

    def add(self, sound: np.ndarray, at: float) -> None:
        first = int(at * RATE)
        sound = sound[: max(0, len(self.out) - first)]
        self.out[first : first + len(sound)] += sound

    def shot(self, name: str, at: float, gain: float = 1, which: int = 0, tone: float = 0) -> None:
        sound = take(name, which) * gain
        if tone:
            sound = lfilter(*butter(2, tone, fs=RATE), sound, axis=0).astype(np.float32)
        self.add(sound, at)

    def say(self, file: Path, start: float, end: float, at: float) -> None:
        """A part of a recorded voice, evened out. Everything else turns down while it speaks."""
        clean = "highpass=f=85,acompressor=threshold=-26dB:ratio=3:attack=6:release=120,loudnorm=I=-14:TP=-2:LRA=7"
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-ss", f"{start:.3f}", "-to", f"{end:.3f}", "-i", str(file), "-af", clean,
             "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-"],
            capture_output=True, check=True,
        ).stdout
        sound = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
        soft = int(0.02 * RATE)
        sound[:soft] *= np.linspace(0, 1, soft)[:, None].astype(np.float32)
        sound[-soft:] *= np.linspace(1, 0, soft)[:, None].astype(np.float32)
        first = int(at * RATE)
        self.voice[first : first + len(sound)] += sound[: len(self.voice) - first]
        time = np.arange(len(self.quiet)) / RATE
        inside = np.clip((time - at + 0.15) / 0.15, 0, 1) * np.clip((at + end - start + 0.3 - time) / 0.3, 0, 1)
        self.quiet = np.minimum(self.quiet, 1 - 0.68 * inside).astype(np.float32)

    def music(self, piece: str, at: float, until: float, gain: float, start: float = 0, fade: float = 0.6) -> None:
        """A piece of the game's music, or a recording out of `film` if it has that name."""
        sound = take(piece) if piece in PLACES else load(f"music/{piece}")[0]
        sound = sound[int(start * RATE) :][: int((until - at) * RATE)].copy()
        time = np.arange(len(sound)) / RATE
        level = np.minimum(1, time / 0.05) * np.minimum(1, (time[-1] - time) / fade)
        self.add(sound * (gain * level)[:, None].astype(np.float32), at)

    def loop(self, name: str, gain, tone=lambda _: 20000, start: float = 3) -> None:
        """A recording that goes round. `gain` and `tone` are functions of the time in the video."""
        sound = take(name)
        size = 512
        blocks = math.ceil(len(self.out) / size)
        level = lag = 0.0
        state = np.zeros((2, 2))
        for i in range(blocks):
            now = i * size / RATE
            goal = gain(now)
            lag = level
            level += (goal - level) * (1 - math.exp(-size / RATE / 0.08))
            if level < 1e-5 and lag < 1e-5:
                continue
            index = (int(start * RATE) + i * size + np.arange(size)) % len(sound)
            # The low-pass filter of the browser, a biquad with little resonance.
            w = 2 * math.pi * min(20000, max(60, tone(now))) / RATE
            alpha = math.sin(w) / (2 * 10 ** (0.4 / 20))
            c = math.cos(w)
            b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / (1 + alpha)
            a = np.array([1, -2 * c / (1 + alpha), (1 - alpha) / (1 + alpha)])
            piece, state = lfilter(b, a, sound[index], axis=0, zi=state)
            piece = piece * np.linspace(lag, level, size)[:, None]
            rest = self.out[i * size : (i + 1) * size]
            rest += piece[: len(rest)].astype(np.float32)

    def engines(self, clip_start: float, clip_end: float, mission, cutoff: float = 150, gain: float = 1) -> None:
        """The engines as src/ui/audio/mix.ts mixes them. `mission` turns video time into flight time."""

        def smooth(low: float, high: float, x: float) -> float:
            s = min(1, max(0, (x - low) / (high - low)))
            return s * s * (3 - 2 * s)

        def level(now: float) -> dict[str, float]:
            if not clip_start <= now < clip_end:
                return dict(roar=0, crackle=0, flame=0, deep=0, far=0, tone=500)
            t, lost, air = mission(now)
            power = lambda at: 0 if at < -2.8 or at > lost else min(1, (at + 2.8) / 1.6)
            near = far = 0
            if t < 8.5:
                near = power(t) * (1 - 0.5 * smooth(2, 9, t))
            elif t < 33:
                far = power(t - 9) * (1 - 0.45 * smooth(14, 33, t))
            elif t < cutoff:
                near = power(t) * (0.06 + 0.5 * math.sqrt(air))
            space = air if t >= 33 else 1
            return dict(
                roar=near * 0.9, crackle=near * 1.8 * space + far * 0.18, flame=near * 0.42,
                deep=near * 0.5 + far * 0.5, far=far * 0.95, tone=500 + 11000 * near * math.sqrt(space),
            )

        for name in ("roar", "crackle", "flame", "deep", "far"):
            tone = {
                "crackle": lambda now: min(20000, level(now)["tone"] * 2.5),
                "deep": lambda _: 20000,
                "far": lambda _: 20000,
            }.get(name, lambda now: level(now)["tone"])
            self.loop(name, lambda now, name=name: gain * level(now)[name], tone)

    def save(self, path: str, loud: float = -15) -> None:
        """Brings the whole to the loudness that the apps play at, with a ceiling for the peaks."""
        raw = self.out.astype(np.float32).tobytes()
        read = ["ffmpeg", "-y", "-hide_banner", "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-"]
        told = subprocess.run([*read, "-af", "ebur128", "-f", "null", "-"], input=raw, capture_output=True)
        found = float(told.stderr.decode().rsplit("I:", 1)[1].split("LUFS")[0])
        gain = 10 ** ((loud - found) / 20)
        # The peaks of the game are held first, so that a bang never presses the voice down.
        hold = "alimiter=limit=0.84:level=false:attack=2:release=120"
        held = subprocess.run(
            [*read, "-v", "error", "-af", f"volume={gain:.4f},{hold}", "-f", "f32le", "-"],
            input=raw, capture_output=True, check=True,
        ).stdout
        bed = np.frombuffer(held, np.float32).reshape(-1, 2)
        size = min(len(bed), len(self.voice))
        whole = bed[:size] * self.quiet[:size, None] + self.voice[:size]
        subprocess.run(
            [*read, "-v", "error", "-af", hold, "-c:a", "pcm_s16le", path],
            input=whole.astype(np.float32).tobytes(), check=True,
        )
        print(path, f"was {found} LUFS, gain {gain:.2f}")
