"""The sound of the launch film, made from noise and sines: python3 sound.py <out.wav>

Four places, four sounds: right under the engines; far away over the water, where the roar
arrives late; on the hull, where the air thins out; and in space, where only the craft itself
carries sound.
"""
import sys
import wave

import numpy as np
from scipy.signal import butter, sosfilt

RATE, LENGTH = 48000, 9.0
N = int(RATE * LENGTH)
T = np.arange(N) / RATE
rng = np.random.default_rng(3)


def noise():
    return rng.normal(0, 1, N)


def band(x, low=None, high=None, order=2):
    if low and high:
        return sosfilt(butter(order, (low, high), 'bandpass', fs=RATE, output='sos'), x)
    return sosfilt(butter(order, low or high, 'highpass' if low else 'lowpass', fs=RATE, output='sos'), x)


def curve(*points):
    """Volume over time from (second, level) pairs."""
    t, v = zip(*points)
    return np.interp(T, t, v)


def level(x, rms=1.0):
    return x / (np.sqrt(np.mean(x**2)) + 1e-9) * rms


def crackle(rate, sharp):
    """The tearing sound of a big rocket: sudden pushes that fall off slowly."""
    hits = np.zeros(N)
    at = rng.random(int(rate * LENGTH)) * (N - 1)
    hits[at.astype(int)] = rng.pareto(2.6, at.size) + 0.3
    k = np.arange(int(0.02 * RATE)) / RATE
    return band(np.convolve(hits, np.exp(-k * sharp) - 0.6 * np.exp(-k * sharp * 0.45))[:N], 60)


def thump(at, start, stop, fall, length):
    t = np.clip(T - at, 0, None)
    pitch = stop + (start - stop) * np.exp(-t / fall)
    return np.sin(2 * np.pi * np.cumsum(pitch) / RATE) * np.exp(-t / length) * (T >= at) * np.clip(t / 0.003, 0, 1)


def stereo(make, *args):
    """The same sound with other random numbers left and right, so it surrounds the listener."""
    middle, left, right = level(make(*args)), level(make(*args)), level(make(*args))
    return np.stack([middle * 0.75 + left * 0.6, middle * 0.75 + right * 0.6])


mix = np.zeros((2, N))
# 1. Under the engines. Valves and igniters, then nine engines one after another.
hiss = stereo(lambda: band(noise(), 2500))
mix += hiss * curve((0, 0.02), (0.28, 0.07), (0.36, 0), (9, 0))
for k in range(9):
    at = 0.33 + 0.046 * k + (0.125 if k > 6 else 0)
    mix += thump(at, 130 - 5 * k, 38, 0.05, 0.16) * 0.30 * np.array([[0.7 + 0.06 * k], [1.24 - 0.06 * k]])
near = stereo(lambda: band(noise(), high=140)) * 0.55 + stereo(lambda: band(noise(), 150, 1100)) * 0.30 + stereo(crackle, 900, 900) * 0.24
mix += near * curve((0, 0), (0.33, 0), (0.75, 0.95), (1.2, 1.2), (1.38, 1.05), (1.46, 0), (9, 0))
# 2. Far away. Sound needs a moment to cross the water: first a tremble in the ground.
far = stereo(lambda: band(noise(), high=75)) * 0.7
mix += far * curve((0, 0), (1.40, 0), (1.46, 0.35), (2.4, 0.5), (4.2, 0.62), (4.27, 0), (9, 0))
roar = stereo(lambda: band(noise(), high=420)) * 0.45 + stereo(crackle, 260, 420) * 0.55 + stereo(crackle, 45, 260) * 0.35
mix += roar * curve((0, 0), (2.25, 0), (2.45, 0.36), (3.4, 0.5), (4.18, 0.56), (4.27, 0), (9, 0))
mix += thump(2.28, 62, 30, 0.12, 0.45) * 0.55
# 3. On the hull. Wind that dies as the air gets thin, and the engines felt through the metal.
wind = stereo(lambda: band(noise(), 500, 3800)) * 0.4 + stereo(lambda: band(noise(), 120, 600)) * 0.5
mix += wind * curve((0, 0), (4.22, 0), (4.28, 0.6), (4.75, 0.42), (5.4, 0.13), (6.1, 0.015), (6.2, 0), (9, 0))
body = stereo(lambda: band(noise(), high=95)) * 0.8 + stereo(lambda: band(noise(), 95, 240)) * 0.16
mix += body * curve((0, 0), (4.22, 0), (4.28, 0.5), (6.1, 0.34), (6.3, 0.03), (6.6, 0), (9, 0))
# 4. Space. A bolt, a push, tiny taps of the thrusters, and a chord that leads into the game.
mix += thump(6.71, 190, 48, 0.035, 0.16) * 0.75
for pitch, volume, length in ((417, 0.09, 0.22), (683, 0.06, 0.16), (1130, 0.035, 0.10), (1871, 0.02, 0.06)):
    mix += np.sin(2 * np.pi * pitch * (T - 6.712)) * np.exp(-np.clip(T - 6.712, 0, None) / length) * (T >= 6.712) * volume
for at in (6.76, 6.95, 7.18):
    mix += stereo(lambda: band(noise(), 300, 1400)) * 0.05 * np.exp(-np.clip(T - at, 0, None) / 0.07) * (T >= at)
swell = curve((0, 0), (6.4, 0), (8.0, 1), (8.55, 0.85), (9, 0)) ** 1.5
for k, pitch in enumerate((73.42, 110.0, 146.83, 220.0, 293.66, 329.63)):
    for side, off in ((0, 0.9985), (1, 1.0015)):
        voice = np.sin(2 * np.pi * pitch * off * T) + 0.28 * np.sin(4 * np.pi * pitch * off * T + k)
        mix[side] += voice * swell * 0.05 * (1 + 0.15 * np.sin(2 * np.pi * (0.21 + 0.05 * k) * T))
mix = np.tanh(mix * 0.95) * 0.89
mix *= curve((0, 0), (0.02, 1), (8.9, 1), (9, 0))
print('loudest', np.abs(mix).max(), 'level each second', [round(float(np.sqrt((mix[:, i * RATE : (i + 1) * RATE] ** 2).mean())), 3) for i in range(9)])
with wave.open(sys.argv[1], 'wb') as f:
    f.setnchannels(2), f.setsampwidth(2), f.setframerate(RATE)
    f.writeframes((mix.T * 32767).astype('<i2').tobytes())
