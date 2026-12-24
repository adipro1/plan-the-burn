"""The last step: loudness, true peak, clean ends, files."""

import os
import subprocess

import numpy as np
import pyloudnorm
import soundfile as sf
import soxr
from scipy.ndimage import maximum_filter1d, uniform_filter1d

from sampler import SR, bell, cut, mono_safe, shelf


def peak(x):
    """True peak in dB: the highest point between the samples too."""
    return 20 * np.log10(max(1e-9, np.abs(soxr.resample(x, SR, SR * 4, "HQ")).max()))


def loudness(x):
    if len(x) < SR * 0.45:
        x = np.vstack([x, np.zeros((int(SR * 0.45) - len(x) + 1, x.shape[1]))])
    return pyloudnorm.Meter(SR).integrated_loudness(x)


def glue(x, threshold=-24.0, ratio=1.6):
    """A slow, gentle compressor for the whole band."""
    power = uniform_filter1d((x**2).mean(1), int(0.18 * SR))
    db = 10 * np.log10(power + 1e-10)
    over = np.clip(db - threshold, 0, None) * (1 - 1 / ratio)
    return x * 10 ** (-uniform_filter1d(over, int(0.12 * SR)) / 20)[:, None]


def limit(x, ceiling=-1.5):
    """Catches peaks two milliseconds ahead."""
    top = 10 ** (ceiling / 20)
    n = int(0.002 * SR)
    high = maximum_filter1d(np.abs(x).max(1), 2 * n + 1)
    gain = np.minimum(1, top / np.maximum(high, 1e-9))
    slow = -maximum_filter1d(-gain, 2 * n + 1)
    slow = uniform_filter1d(slow, 2 * n + 1)
    return x * slow[:, None]


def finish(x, lufs, ceiling=-1.5, fade=1.2, warm=True, start=0.004):
    """Balances, warms and levels a mix."""
    x = cut(x, 26, None)
    if warm:
        x = glue(x)
        x = np.tanh(x * 0.9) / 0.9
    x = mono_safe(x - x.mean(0))
    x = x * 10 ** ((lufs - loudness(x)) / 20)
    x = limit(x, ceiling - 0.4)
    n = int(fade * SR)
    if n:
        x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) * 0.5 + 0.5)[:, None]
    n = int(start * SR)
    if n:
        x[:n] *= np.linspace(0, 1, n)[:, None]
    return x


def save(x, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sf.write(path, np.clip(x, -1, 1), SR, subtype="PCM_24")


def encode(wav, out, rate, channels=2):
    """Opus for nearly everybody, AAC for older Safari."""
    kind = os.path.splitext(out)[1]
    codec = ["-c:a", "libopus", "-b:a", rate, "-vbr", "on", "-application", "audio"] if kind == ".ogg" else ["-c:a", "aac", "-b:a", rate, "-movflags", "+faststart"]
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", wav, "-ac", str(channels), *codec, "-map_metadata", "-1", out], check=True)


__all__ = ["bell", "cut", "encode", "finish", "glue", "limit", "loudness", "peak", "save", "shelf"]
