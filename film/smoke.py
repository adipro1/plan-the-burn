"""Simulates the launch smoke on a grid and writes one OpenVDB file per film frame.

Usage: python3 smoke.py <cell size in m> <output folder> <frames>

Frame 1 is the ignition. The flames hit the deflector under the pad, and the smoke leaves the
trench on both sides (along x). The method is the usual one for smoke in films: carry the
smoke along the flow, add lift and swirl, then make the flow free of sources with a
Poisson solve.
"""
import sys
import time
from pathlib import Path

import numpy as np
from numba import njit, prange
from scipy.fft import dctn, idctn, set_workers

sys.path[:0] = ['/tmp/film/py', '/tmp/film/py/bpy/5.3/python/lib/python3.13/site-packages']
import bpy  # noqa: F401  brings the openvdb module
import openvdb as vdb

DX = float(sys.argv[1])
OUT = Path(sys.argv[2])
FRAMES = int(sys.argv[3])
OUT.mkdir(parents=True, exist_ok=True)
# 'close' simulates only the space around the engines, in much finer cells, for shot 1.
CLOSE = len(sys.argv) > 4 and sys.argv[4] == 'close'
SIZE = np.array([34.0, 34.0, 15.0] if CLOSE else [230.0, 116.0, 84.0])
N = tuple(int(round(s / DX / 8) * 8) for s in SIZE)
LOW = np.array([-N[0] * DX / 2, -N[1] * DX / 2, 0.0])
STEPS = 2
DT = 1 / 24 / STEPS
AMBIENT = 0.0


@njit(inline='always')
def sample(f, x, y, z):
    nx, ny, nz = f.shape
    x = min(max(x, 0.0), nx - 1.001)
    y = min(max(y, 0.0), ny - 1.001)
    z = min(max(z, 0.0), nz - 1.001)
    i, j, k = int(x), int(y), int(z)
    a, b, c = x - i, y - j, z - k
    return (
        ((f[i, j, k] * (1 - a) + f[i + 1, j, k] * a) * (1 - b) + (f[i, j + 1, k] * (1 - a) + f[i + 1, j + 1, k] * a) * b) * (1 - c)
        + ((f[i, j, k + 1] * (1 - a) + f[i + 1, j, k + 1] * a) * (1 - b) + (f[i, j + 1, k + 1] * (1 - a) + f[i + 1, j + 1, k + 1] * a) * b) * c
    )


@njit(parallel=True, fastmath=True)
def middle(u, v, w, a, b, c):
    """Speeds live on the walls between cells. This gives them in the middle of each cell."""
    nx, ny, nz = u.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                a[i, j, k] = 0.5 * (u[i, j, k] + u[min(i + 1, nx - 1), j, k])
                b[i, j, k] = 0.5 * (v[i, j, k] + v[i, min(j + 1, ny - 1), k])
                c[i, j, k] = 0.5 * (w[i, j, k] + w[i, j, min(k + 1, nz - 1)])


@njit(parallel=True, fastmath=True)
def trace(f, a, b, c, s, o, out):
    """`o` is where in its cell the value lives: (0, 0, 0) in the middle, (-0.5, 0, 0) on a wall."""
    nx, ny, nz = f.shape
    ox, oy, oz = o
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                x, y, z = i + ox, j + oy, k + oz
                mx, my, mz = x - 0.5 * s * sample(a, x, y, z), y - 0.5 * s * sample(b, x, y, z), z - 0.5 * s * sample(c, x, y, z)
                out[i, j, k] = sample(f, i - s * sample(a, mx, my, mz), j - s * sample(b, mx, my, mz), k - s * sample(c, mx, my, mz))


@njit(parallel=True, fastmath=True)
def correct(f, forth, back, a, b, c, s, o, out):
    nx, ny, nz = f.shape
    ox, oy, oz = o
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                value = forth[i, j, k] + 0.5 * (f[i, j, k] - back[i, j, k])
                x, y, z = i + ox, j + oy, k + oz
                x = min(max(i - s * sample(a, x, y, z), 0.0), nx - 1.001)
                y = min(max(j - s * sample(b, i + ox, y, z), 0.0), ny - 1.001)
                z = min(max(k - s * sample(c, i + ox, j + oy, z), 0.0), nz - 1.001)
                g, h, l = int(x), int(y), int(z)
                low = high = f[g, h, l]
                for p in range(8):
                    q = f[g + (p & 1), h + ((p >> 1) & 1), l + (p >> 2)]
                    low, high = min(low, q), max(high, q)
                out[i, j, k] = min(max(value, low), high)


def carry(f, speeds, offset, buffers):
    forth, back, out = buffers
    s = DT / DX
    trace(f, *speeds, s, offset, forth)
    trace(forth, *speeds, -s, offset, back)
    correct(f, forth, back, *speeds, s, offset, out)
    f[...] = out


@njit(parallel=True, fastmath=True)
def forces(u, v, w, a_, b_, c_, rho, heat, swirl, dt, dx):
    nx, ny, nz = u.shape
    cx, cy, cz, size = np.zeros_like(u), np.zeros_like(u), np.zeros_like(u), np.zeros_like(u)
    h = 0.5 / dx
    for i in prange(1, nx - 1):
        for j in range(1, ny - 1):
            for k in range(1, nz - 1):
                a = (c_[i, j + 1, k] - c_[i, j - 1, k] - b_[i, j, k + 1] + b_[i, j, k - 1]) * h
                b = (a_[i, j, k + 1] - a_[i, j, k - 1] - c_[i + 1, j, k] + c_[i - 1, j, k]) * h
                c = (b_[i + 1, j, k] - b_[i - 1, j, k] - a_[i, j + 1, k] + a_[i, j - 1, k]) * h
                cx[i, j, k], cy[i, j, k], cz[i, j, k] = a, b, c
                size[i, j, k] = (a * a + b * b + c * c) ** 0.5
    for i in prange(1, nx - 1):
        for j in range(1, ny - 1):
            for k in range(1, nz - 1):
                gx = size[i + 1, j, k] - size[i - 1, j, k]
                gy = size[i, j + 1, k] - size[i, j - 1, k]
                gz = size[i, j, k + 1] - size[i, j, k - 1]
                n = (gx * gx + gy * gy + gz * gz) ** 0.5 + 1e-5
                gx, gy, gz = gx / n, gy / n, gz / n
                e = swirl * dx * dt * min(1.0, rho[i, j, k] * 4)
                u[i, j, k] += e * (gy * cz[i, j, k] - gz * cy[i, j, k])
                v[i, j, k] += e * (gz * cx[i, j, k] - gx * cz[i, j, k])
                w[i, j, k] += e * (gx * cy[i, j, k] - gy * cx[i, j, k]) + dt * (17.0 * heat[i, j, k] - 1.2 * rho[i, j, k])


@njit(parallel=True, fastmath=True)
def divergence(u, v, w, out, dx):
    nx, ny, nz = u.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                r = u[i + 1, j, k] if i + 1 < nx else u[i, j, k]
                b = v[i, j + 1, k] if j + 1 < ny else v[i, j, k]
                t = w[i, j, k + 1] if k + 1 < nz else w[i, j, k]
                low = w[i, j, k] if k > 0 else 0.0
                out[i, j, k] = (r - u[i, j, k] + b - v[i, j, k] + t - low) / dx


@njit(parallel=True, fastmath=True)
def subtract(u, v, w, p, dx):
    nx, ny, nz = u.shape
    for i in prange(nx):
        for j in range(ny):
            for k in range(nz):
                if i > 0:
                    u[i, j, k] -= (p[i, j, k] - p[i - 1, j, k]) / dx
                if j > 0:
                    v[i, j, k] -= (p[i, j, k] - p[i, j - 1, k]) / dx
                if k > 0:
                    w[i, j, k] -= (p[i, j, k] - p[i, j, k - 1]) / dx
                else:
                    w[i, j, k] = max(w[i, j, k], 0.0)


eigen = sum(
    np.reshape((2 * np.cos(np.pi * np.arange(n) / n) - 2) / DX**2, [-1 if a == axis else 1 for a in range(3)])
    for axis, n in enumerate(N)
).astype(np.float32)
eigen[0, 0, 0] = 1


def project(u, v, w, d, extra):
    divergence(u, v, w, d, DX)
    d -= extra  # hot gas expands: smoke swells where it enters
    with set_workers(4):
        q = dctn(d, type=2, norm='ortho')
        q /= eigen
        q[0, 0, 0] = 0
        p = idctn(q, type=2, norm='ortho')
    subtract(u, v, w, p.astype(np.float32), DX)


zero = lambda: np.zeros(N, np.float32)
u, v, w, rho, heat, div = (zero() for _ in range(6))
buffers = [zero() for _ in range(3)]
speeds = [zero() for _ in range(3)]
WHERE = [(-0.5, 0.0, 0.0), (0.0, -0.5, 0.0), (0.0, 0.0, -0.5), (0.0, 0.0, 0.0), (0.0, 0.0, 0.0)]
X = (LOW[0] + (np.arange(N[0]) + 0.5) * DX)[:, None, None].astype(np.float32)
Y = (LOW[1] + (np.arange(N[1]) + 0.5) * DX)[None, :, None].astype(np.float32)
Z = (LOW[2] + (np.arange(N[2]) + 0.5) * DX)[None, None, :].astype(np.float32)
soft = lambda d, r: np.clip((r - d) / (2 * DX) + 0.5, 0, 1).astype(np.float32)
box = lambda c, s: soft(np.maximum(np.maximum(np.abs(X - c[0]) - s[0], np.abs(Y - c[1]) - s[1]), np.abs(Z - c[2]) - s[2]), 0)
deck = 0 * box((0, 0, 0), (1, 1, 1)) if CLOSE else box((0, 0, 2.4), (12.5, 8.0, 2.8))
air = 1 - deck

rng = np.random.default_rng(3)
WAVES = [(rng.normal(size=3), rng.uniform(0, 6.28), rng.uniform(4, 13)) for _ in range(9)]


def lumps(t):
    """Uneven flow, so the smoke comes out in balls."""
    s = 0
    for d, phase, rate in WAVES:
        d = d / np.linalg.norm(d) * 0.55
        d = d * (5 if CLOSE else 1)
        s = s + np.sin(d[0] * X + d[1] * Y + d[2] * Z + phase + rate * t)
    return 1 + 0.32 * s


wind = np.minimum(1, Z / 20) * 2.2
sources = [  # centre, half size, speed, smoke, heat, when it starts, s
    ((-15.5, 0, 2.6), (2.6, 4.2, 2.4), (-52, 0, 7), 1.0, 1.0, 0.0),
    ((15.5, 0, 2.6), (2.6, 4.2, 2.4), (52, 0, 7), 1.0, 1.0, 0.04),
    ((0, -9.3, 1.6), (9, 1.2, 1.6), (0, -17, 8), 0.7, 0.55, 0.22),
    ((0, 9.3, 1.6), (9, 1.2, 1.6), (0, 17, 8), 0.7, 0.55, 0.22),
]
if CLOSE:  # z = 0 is the top of the pad; smoke wells up round the edge of the opening
    sources = []
    for k in range(10):
        a = k * np.pi / 5 + 0.2
        c, d = np.cos(a), np.sin(a)
        sources.append(((3.1 * c, 3.1 * d, 0.35), (0.55, 0.55, 0.5), (24 * c, 24 * d, 9 + 3 * np.sin(5 * a)), 1.0, 1.0, 0.03 * (k % 3)))
    for k in range(6):  # cold vapour that hangs about before the engines light
        a = k * np.pi / 3
        sources.append(((2.2 * np.cos(a), 2.2 * np.sin(a), 2.6), (0.3, 0.3, 0.15), (0.6, 0.4, -1.6), 0.10, -0.06, -1.0))
start = time.time()
for frame in range(1, FRAMES + 1):
    for step in range(STEPS):
        t = (frame - (14 if CLOSE else 1) + step / STEPS) / 24
        swell = np.zeros(N, np.float32)
        wobble = lumps(t).astype(np.float32)
        for c, half, speed, smoke, warm, begins in sources:
            # The rocket leaves, so its flame reaches the pad less and less.
            power = np.clip((t - begins) / 0.25, 0, 1) * np.clip(1 - (t - 3.0) / 1.8, 0.15, 1)
            if power <= 0:
                continue
            m = box(c, half) * air
            rho += m * (np.maximum(rho, smoke * np.clip(wobble, 0.2, 1.6)) - rho)
            heat += m * (np.maximum(heat, warm) - heat)
            for f, s in zip((u, v, w), speed):
                f += m * (s * power * wobble - f) * 0.8
            swell += m * 9.0 * float(power)
        middle(u, v, w, *speeds)
        forces(u, v, w, *speeds, rho, heat, 2.2, DT, DX)
        u += (wind - u) * (0.3 * DT)
        for f in (u, v, w):
            f *= air
        project(u, v, w, div, swell)
        for f in (u, v, w):
            f *= air
        middle(u, v, w, *speeds)
        for f, offset in zip((u, v, w, rho, heat), WHERE):
            carry(f, speeds, offset, buffers)
        heat *= 1 - 0.55 * DT
        rho *= 1 - 0.05 * DT
        rho *= air
        rho[rho < 0.004] = 0
    grid = {}
    transform = vdb.createLinearTransform([[DX, 0, 0, 0], [0, DX, 0, 0], [0, 0, DX, 0], [*(LOW + DX / 2), 1]])
    grids = []
    for name, f in (('density', rho), ('temperature', heat)):
        g = vdb.FloatGrid()
        g.copyFromArray(np.where(rho > 0, f, 0), tolerance=0.004)
        g.transform, g.name, g.gridClass, g.saveFloatAsHalf = transform, name, vdb.GridClass.FOG_VOLUME, True
        grids.append(g)
    vdb.write(str(OUT / f'smoke_{frame:04d}.vdb'), grids=grids)
    if frame % 10 == 0 or frame == 1:
        np.save(OUT / 'side.npy', rho.sum(1))
        print(frame, round(time.time() - start), 's, fastest', round(float(np.abs(u).max())), 'm/s', flush=True)
