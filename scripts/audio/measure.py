"""Measures sounds like a mastering engineer would, and draws them.

    python3 scripts/audio/measure.py [--loop] [--sheet out.png] file ...

Per file: length, loudness (LUFS), loudness range, true peak, share of clipped samples, DC, silence before the
first sound, balance and width of the stereo picture, energy per band, and with --loop the jump at the seam.
"""

import subprocess
import sys

import numpy as np
import pyloudnorm
from scipy import signal

SR = 48000
BANDS = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]


def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def db(v):
    return 20 * np.log10(max(float(v), 1e-7))


def momentary(x, window=0.4, hop=0.1):
    """Loudness over time (K-weighted), one value per hop."""
    meter = pyloudnorm.Meter(SR)
    y = x
    for f in meter._filters.values():
        y = signal.lfilter(f.b, f.a, y, axis=0)
    power = np.concatenate([[0], np.cumsum((y**2).sum(1))])
    n, h = int(window * SR), int(hop * SR)
    starts = np.arange(0, max(1, len(x) - n), h)
    return -0.691 + 10 * np.log10((power[np.minimum(starts + n, len(x))] - power[starts]) / n + 1e-12)


def measure(x):
    padded = x if len(x) > SR * 0.45 else np.vstack([x, np.zeros((int(SR * 0.45) - len(x), 2))])
    loud = pyloudnorm.Meter(SR).integrated_loudness(padded)
    short = momentary(padded, 3.0, 1.0) if len(x) > 6 * SR else momentary(padded)
    heard = short[short > max(loud - 20, -70)]
    lra = np.percentile(heard, 95) - np.percentile(heard, 10) if len(heard) else 0
    top = db(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max())
    level = np.abs(x).max(1)
    start = int(np.argmax(level > level.max() * 0.02)) / SR
    f, p = signal.welch(x.mean(1), SR, nperseg=min(8192, len(x)))
    total = p[(f > 20) & (f < 16000)].sum()
    bands = [10 * np.log10(p[(f >= a) & (f < b)].sum() / total + 1e-9) for a, b in BANDS]
    l, r = x.T
    return dict(
        seconds=len(x) / SR, lufs=loud, lra=lra, peak=top, clipped=float((level > 0.999).mean()), dc=db(np.abs(x.mean(0)).max()),
        start=start * 1000, balance=db(np.sqrt((r**2).mean())) - db(np.sqrt((l**2).mean())),
        together=float((l * r).sum() / np.sqrt((l**2).sum() * (r**2).sum() + 1e-12)), bands=bands,
    )


def seam(x):
    """How much the end-to-start step stands out against ordinary steps, and the level on both sides of it."""
    m = x.mean(1)
    step = np.abs(np.diff(m))
    n = int(0.05 * SR)
    side = lambda y: db(np.sqrt((y**2).mean()))
    return abs(m[0] - m[-1]) / (np.percentile(step, 99) + 1e-9), side(m[:n]) - side(m[-n:])


def line(name, x, loop=False):
    m = measure(x)
    text = (
        f"{name[-26:]:<26} {m['seconds']:7.2f}s {m['lufs']:6.1f} LUFS  range {m['lra']:4.1f}  peak {m['peak']:5.1f}  clip {m['clipped'] * 100:.2f}%  "
        f"dc {m['dc']:4.0f}  start {m['start']:4.0f}ms  R-L {m['balance']:+.1f}  corr {m['together']:+.2f}  bands " + " ".join(f"{b:.0f}" for b in m["bands"])
    )
    if loop:
        text += "  seam %.2f step, %+.1f dB" % seam(x)
    return text


def sheet(items, out):
    """A picture per sound: spectrogram with the loudness curve below."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, axes = plt.subplots(len(items), 2, figsize=(17, 3 * len(items)), gridspec_kw=dict(width_ratios=[3, 1.6]), squeeze=False)
    for (name, x), (a, b) in zip(items, axes):
        m = x.mean(1)
        n = 4096 if len(m) > SR * 3 else 1024
        f, t, s = signal.spectrogram(m, SR, nperseg=n, noverlap=n - max(n // 4, len(m) // 1600), mode="magnitude")
        s = 20 * np.log10(s + 1e-7)
        a.pcolormesh(t, f[1:], s[1:], vmin=s.max() - 80, vmax=s.max(), cmap="magma", rasterized=True)
        a.set_yscale("log")
        a.set_ylim(30, 18000)
        a.set_title(name, fontsize=9, loc="left")
        y = momentary(x if len(x) > SR else np.vstack([x, np.zeros((SR, 2))]), *((0.4, 0.1) if len(x) > 3 * SR else (0.05, 0.01)))
        b.plot(np.arange(len(y)) * (0.1 if len(x) > 3 * SR else 0.01), y, color="#345")
        b.set_ylim(-70, -5)
        b.grid(alpha=0.3)
    fig.tight_layout()
    fig.savefig(out, dpi=60)


if __name__ == "__main__":
    args = sys.argv[1:]
    loop = "--loop" in args and not args.remove("--loop")
    out = None
    if "--sheet" in args:
        i = args.index("--sheet")
        out = args[i + 1]
        del args[i : i + 2]
    items = [(p, load(p)) for p in args]
    for p, x in items:
        print(line(p.split("/")[-1], x, loop))
    if out:
        sheet(items, out)
