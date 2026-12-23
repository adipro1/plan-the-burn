"""Makes every part of the workshop: python3 parts.py <out.glb>

Each part is one named group with one mesh per material. The game stacks the groups and makes
the materials. Heights: engines hang from z = 0. Bodies start there too. Rings start at the
height `RING[tank]`, payloads and guidance stand on the deck of the ring, `DECK` above it.
"""
import random

from lib import *
import lib
import rocket
from mathutils.bvhtree import BVHTree

full = lib.lathe


def light(name, profile, mat, parent=None, segments=128, smooth=True, angle=2 * math.pi, start=0.0):
    fewer = segments if segments <= 12 else max(14, round(segments * (0.62 if segments > 90 else 0.5)))
    if len(profile) > 24 and 'bottle' not in name:
        profile = profile[::2] + ([profile[-1]] if len(profile) % 2 == 0 else [])
    return full(name, profile, mat, parent, fewer, smooth, angle, start)


rocket.lathe = light
lathe = light
reset(64, 64, 1)

M = {name: material(name, lambda n: principled(n, (0.5, 0.5, 0.5))) for name in (
    'gold foil', 'silver foil', 'craft paint', 'carbon', 'steel', 'bell', 'bell inside', 'solar cells', 'stand', 'old skin')}
gold, silver, white, dark, metal, bell, inner, cells, grey, old = M.values()

# Radius, height of the straight part, height of the round ends.
TANKS = {'s': (1.34, 0.78, 1.0, gold), 'm': (1.34, 1.75, 1.0, gold), 'l': (1.72, 2.0, 1.2, silver), 'xl': (1.95, 3.7, 1.35, white)}
BOTTOM = 0.27  # the lowest point of a tank
DECK = 1.02
SEEN = {'s': 0, 'm': 0, 'l': 1, 'xl': 1}


def straight(tank):
    r, h, end, _ = TANKS[tank]
    return BOTTOM + end, BOTTOM + end + h


def ring_at(tank):
    r, h, end, _ = TANKS[tank]
    return straight(tank)[1] + (0.58 if r < 1.5 else 0.86)


def spin(a):
    return Matrix.Rotation(a, 3, 'Z')


def around(a, r, z, side=0.0):
    return spin(a) @ Vector((r, side, z))


def bolts(name, r, z, count, parent, size=0.035):
    boxes(name, [(around(i / count * 2 * math.pi, r, z), (size, size, size), spin(i / count * 2 * math.pi)) for i in range(count)], metal, parent)


# --- Engines -----------------------------------------------------------------------------------
def engine_a(g):
    rocket.nozzle('main engine', 0.62, g, (0, 0, -0.34), bell, inner)
    for i in range(2):
        a = i * math.pi + 0.6
        pipe(f'feed {i}', [around(a, 0.62, 0.35), around(a, 0.5, 0.05), around(a, 0.24, -0.1)], 0.04, metal, g, 5)
        boxes(f'valve {i}', [(around(a, 0.52, 0.08), (0.16, 0.14, 0.18), spin(a))], dark, g, 0.02)


def engine_b(g):
    size = 1.02
    rocket.nozzle('main engine', size, g, (0, 0, -0.62), bell, inner)
    # A strong engine needs pumps, thick pipes and arms that steer it.
    for i in range(2):
        a = i * math.pi + 0.35
        lathe(f'pump {i}', rounded([(0.0, -0.42), (0.17, -0.4), (0.2, -0.2), (0.15, -0.06), (0.21, 0.06), (0.2, 0.24), (0.0, 0.3)], 5), metal, g, 40).location = around(a, 0.66, -0.3)
        pipe(f'line {i}', [around(a, 0.66, -0.05), around(a, 0.62, 0.3), around(a, 0.4, 0.45)], 0.085, metal, g, 6)
        pipe(f'cross {i}', [around(a, 0.62, -0.62), around(a + 0.5, 0.64, -0.8), around(a + 1.0, 0.5, -0.72)], 0.06, metal, g, 6)
        pipe(f'exhaust {i}', [around(a, 0.7, -0.66), around(a + 0.1, 0.86, -1.1), around(a + 0.14, 1.02, -1.75)], 0.075, dark, g, 6)
        b = a + math.pi / 2
        beams(f'arm {i}', [(around(b, 0.95, 0.4), around(b, 0.46, -0.72))], 0.09, metal, g, 10)
        beams(f'rod {i}', [(around(b, 0.75, 0.02), around(b, 0.46, -0.72))], 0.055, bell, g, 10)
    lathe('collar', [(0.34, -0.72), (0.5, -0.7), (0.5, -0.6), (0.34, -0.58)], metal, g, 64)


def engine_c(g):
    # Small and hot at the top, then a very long, thin bell: it turns more of the heat into speed.
    size = 0.5
    top = -0.3
    lathe('chamber', rounded([(0.15, top), (0.13, top + 0.06), (0.24, top + 0.2), (0.25, top + 0.42), (0.17, top + 0.52), (0, top + 0.56)], 6), metal, g, 48)
    outside, inside = [], []
    for i in range(33):
        s = i / 32
        r = 0.15 + 0.82 * (1 - (1 - s) ** 1.75)
        outside.append((r, top - s * 2.65))
        inside.append((r - 0.022, top - s * 2.65))
    lathe('throat', outside[:12], bell, g, 96)
    lathe('long bell', outside[11:] + [(0.985, top - 2.65), (0.985, top - 2.68), (0.945, top - 2.68)], dark, g, 128)
    lathe('inside', inside + [(0.945, top - 2.68)], inner, g, 96)
    for i in (11, 17, 24):
        r, z = outside[i]
        lathe(f'hoop {i}', [(r - 0.01, z + 0.035), (r + 0.035, z + 0.03), (r + 0.04, z - 0.02), (r + 0.01, z - 0.03)], metal, g, 96)
    for i in range(3):
        a = i * 2 * math.pi / 3 + 0.4
        pipe(f'feed {i}', [around(a, 0.55, 0.38), around(a, 0.42, 0.0), around(a, 0.3, -0.42), around(a, 0.24, -0.6)], 0.032, metal, g, 5)
        beams(f'rod {i}', [(around(a + 0.5, 0.75, 0.34), around(a + 0.5, 0.36, -0.75))], 0.04, dark, g, 8)


# --- Tanks -------------------------------------------------------------------------------------
def tank(g, name):
    r, h, end, mat = TANKS[name]
    low, high = straight(name)
    half = math.pi / 2
    bottom = [(r * math.sin(a), low - end * math.cos(a)) for a in (i / 14 * half for i in range(15))]
    top = [(r * math.cos(a), high + end * 0.98 * math.sin(a)) for a in (i / 11 * half for i in range(12))]
    if name == 'xl':
        lathe('lower end', bottom[::1], gold, g, 160)
        lathe('upper end', top, gold, g, 160)
        lathe('wall', [(r, low), (r + 0.012, low + 0.01), (r + 0.012, high - 0.01), (r, high)], white, g, 160)
        # Dark roll marks, so that the size can be read.
        for i in range(4):
            lathe(f'mark {i}', [(r + 0.016, low + 1.05), (r + 0.016, low + 1.65)], dark, g, 24, True, math.pi / 4, i * math.pi / 2 + 0.3)
        for z in (low + 0.92, low + 1.85, low + 2.78):
            lathe(f'seam {z}', [(r + 0.01, z), (r + 0.028, z + 0.006), (r + 0.028, z + 0.034), (r + 0.01, z + 0.04)], metal, g, 128)
    else:
        lathe('tank', bottom + top, mat, g, 160)
    hoops = {'s': (low, high + 0.05), 'm': (low, (low + high) / 2, high + 0.02), 'l': (low, low + 0.66, low + 1.33, high), 'xl': (low, high)}[name]
    for z in hoops:
        lathe(f'hoop {z}', [(r - 0.01, z), (r + 0.045, z + 0.01), (r + 0.045, z + 0.07), (r - 0.01, z + 0.08)], metal, g, 128)
    if name in ('l', 'xl'):
        a = 2.05
        m = spin(a)
        boxes('duct', [(m @ Vector((r + 0.09, 0, (low + high) / 2)), (0.14, 0.24, high - low + 0.5), m)], dark if name == 'l' else metal, g, 0.03)
    else:
        for i in range(4):
            a = i * math.pi / 2 + 0.2
            pipe(f'tube {i}', [around(a, 0.95, BOTTOM + 0.13), around(a + 0.2, r + 0.08, low - 0.2), around(a + 0.2, r + 0.06, high + 0.2), around(a + 0.2, 1.22, ring_at(name) + 0.14)], 0.022, metal, g, 4)


# --- Frames ------------------------------------------------------------------------------------
def body(g, frame, name):
    r, h, end, _ = TANKS[name]
    low, high = straight(name)
    ring = ring_at(name)
    lathe('thrust cone', rounded([(0.28, 0.0), (0.5, 0.27), (1.0, 0.6)]), dark if frame == 'composite' else metal, g, 64)
    if frame == 'light':
        # Thin struts, and nothing more than it needs.
        w = r - 0.04
        beams('struts', [(around(k * math.pi / 4, w, ring + 0.08), around(k * math.pi / 4 + 0.16, w + 0.09, high + 0.1)) for k in range(8)], 0.04, dark, g, 8)
        beams('lower struts', [(around(k * math.pi / 4 + s, 0.98, 0.55), around(k * math.pi / 4, r + 0.03, low + 0.02)) for k in range(8) for s in (0.3, -0.3)], 0.042, dark, g, 8)
        for i in range(4):
            a = i * math.pi / 2 + 0.2
            lathe(f'bottle {i}', [(0.27 * math.sin(t * math.pi / 14), -0.27 * math.cos(t * math.pi / 14)) for t in range(15)], silver, g, 36).location = around(a, 0.95, 0.17)
        if r > 1.5:
            beams('upper struts', [(around(k * math.pi / 4 + s, 1.3, ring + 0.1), around(k * math.pi / 4, r + 0.03, high + 0.02)) for k in range(8) for s in (0.2, -0.2)], 0.042, dark, g, 8)
    if frame == 'standard':
        # A cage of strong beams that carries the load past the tank.
        out = r + 0.13
        for k in range(8):
            a = (k + 0.5) * math.pi / 4
            m = spin(a)
            boxes(f'beam {k}', [(m @ Vector((out, 0, (low + high) / 2)), (0.05, 0.17, high - low + 0.32), m), (m @ Vector((out + 0.05, 0, (low + high) / 2)), (0.07, 0.05, high - low + 0.32), m)], white, g, 0.008)
            beams(f'foot {k}', [(around(a, 0.95, 0.52), around(a, out, low - 0.13)), (around(a, 1.36, ring + 0.06), around(a, out, high + 0.13))], 0.085, white, g, 4)
        for z in (low - 0.12, high + 0.12):
            lathe(f'girdle {z}', [(out - 0.07, z - 0.055), (out + 0.07, z - 0.055), (out + 0.07, z + 0.055), (out - 0.07, z + 0.055), (out - 0.07, z - 0.055)], metal, g, 96, False)
            bolts(f'bolts {z}', out + 0.075, z, 32, g)
        rows = max(1, round((high - low) / 1.1))
        cross = []
        for k in range(8):
            a, b = (k + 0.5) * math.pi / 4, (k + 1.5) * math.pi / 4
            for i in range(rows):
                z0, z1 = low + (high - low) * i / rows, low + (high - low) * (i + 1) / rows
                if k % 2:
                    cross += [(around(a, out, z0), around(b, out, z1)), (around(a, out, z1), around(b, out, z0))]
        beams('cross', cross, 0.028, metal, g, 6)
    if frame == 'composite':
        # One smooth black shell around the lower half, as light as the open frame.
        out = r + 0.05
        edge = low + (high - low) * 0.45
        lathe('shell', [(0.92, 0.42), (1.02, 0.44), (out - 0.02, low - 0.22), (out, low - 0.1), (out, edge), (out - 0.045, edge + 0.01), (out - 0.045, low)], dark, g, 160)
        lathe('trim', [(out - 0.002, edge - 0.09), (out + 0.012, edge - 0.085), (out + 0.012, edge - 0.055), (out - 0.002, edge - 0.05)], metal, g, 128)
        lathe('collar', [(out - 0.02, high - 0.12), (out, high - 0.1), (out, high + 0.02), (1.44, ring + 0.05), (1.36, ring + 0.06)], dark, g, 160)
        ribs = [(around(k * math.pi / 6, out + 0.01, edge), around(k * math.pi / 6, out + 0.01, high - 0.08)) for k in range(12)]
        beams('ribs', ribs, 0.05, dark, g, 6)


def ring(g, frame):
    """The equipment ring. Its lower edge is at z = 0."""
    random.seed(9)
    skin = dark if frame == 'composite' else white
    lathe('equipment ring', [(1.05, 0), (1.42, 0.08), (1.42, 0.97), (1.36, DECK), (0.0, DECK)], skin, g, 8, False)
    panels = []
    for i in range(8):
        a = (i + 0.5) * math.pi / 4
        m = spin(a)
        r = 1.42 * math.cos(math.pi / 8)
        panels.append((m @ Vector((r + 0.012, 0, 0.52)), (0.03, 0.92, 0.72), m))
        if i in (1, 3, 5, 7):
            boxes(f'radiator {i}', [(m @ Vector((r + 0.04, -0.4 + k * 0.1, 0.52)), (0.03, 0.05, 0.62), m) for k in range(9)], silver, g)
    boxes('panels', panels, skin, g, 0.012)
    if frame == 'standard':
        lathe('band', [(1.43, 0.0), (1.5, 0.01), (1.5, 0.1), (1.43, 0.11)], metal, g, 8, False)
        bolts('bolts', 1.42, 0.98, 24, g)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4 + 0.39
        m = spin(a)
        c = m @ Vector((1.44, 0, 0.9))
        boxes(f'thruster block {i}', [(c, (0.22, 0.2, 0.2), m)], metal, g, 0.02)
        for d in ((0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            v = m @ Vector(d)
            cone = lathe(f'thruster {i} {d}', [(0.02, 0.08), (0.03, 0.12), (0.07, 0.25)], bell, g, 24)
            cone.location = c
            cone.rotation_mode = 'QUATERNION'
            cone.rotation_quaternion = v.to_track_quat('Z', 'Y')


# --- Guidance and power, on the ring ---------------------------------------------------------------
def tracker(g, name, at, tilt=(0, 0, 0), size=1.0):
    o = lathe(name, [(0.0, 0.0), (0.09 * size, 0), (0.09 * size, 0.2 * size), (0.13 * size, 0.36 * size), (0.11 * size, 0.36 * size), (0.075 * size, 0.2 * size), (0, 0.19 * size)], dark, g, 32)
    o.location, o.rotation_euler = at, tilt


def dish(g, name, at, tilt, r=0.42):
    o = lathe(name, [(0.05 + r * k / 12, 0.45 * r * (k / 12) ** 2) for k in range(13)] + [(0.05 + r - r * k / 12, 0.45 * r * ((12 - k) / 12) ** 2 - 0.02) for k in range(13)], white, g, 56)
    o.location, o.rotation_euler = at, tilt
    m = o.rotation_euler.to_matrix()
    base = Vector(at)
    beams(name + ' feed', [(base + m @ Vector((r * 0.9 * math.cos(a), r * 0.9 * math.sin(a), 0.38 * r)), base + m @ Vector((0, 0, r * 0.95))) for a in (0, 2.1, 4.2)], 0.018, metal, g, 5)
    lathe(name + ' horn', [(0.0, -0.05), (0.05, -0.05), (0.06, 0.06), (0.0, 0.07)], dark, g, 20).location = base + m @ Vector((0, 0, r * 0.95))


def guidance(g, kind):
    """z = 0 is the deck of the ring."""
    front = -math.pi / 2 + math.pi / 8
    if kind == 'basic':
        at = around(front, 1.14, 0)
        boxes('box', [(at + Vector((0, 0, 0.09)), (0.3, 0.42, 0.18), spin(front))], silver, g, 0.02)
        tracker(g, 'tracker', at + Vector((0, 0, 0.17)), (0.45, 0, 0.3))
    if kind == 'mid':
        at = around(front, 1.14, 0)
        boxes('box', [(at + Vector((0, 0, 0.12)), (0.34, 0.62, 0.24), spin(front))], silver, g, 0.02)
        for s in (-1, 1):
            tracker(g, f'tracker {s}', at + spin(front) @ Vector((0, 0.17 * s, 0.22)), (0.5, 0.35 * s, 0.3))
        post = around(front + 0.62, 1.22, 0)
        beams('post', [(post, post + Vector((0, 0, 0.42)))], 0.06, metal, g, 10)
        dish(g, 'dish', post + Vector((0, 0, 0.44)), (0.75, 0.1, 0.0), 0.3)
    if kind == 'advanced':
        at = around(front, 1.14, 0)
        boxes('box', [(at + Vector((0, 0, 0.17)), (0.38, 0.8, 0.34), spin(front))], gold, g, 0.02)
        boxes('lid', [(at + Vector((0, 0, 0.36)), (0.34, 0.74, 0.04), spin(front))], dark, g, 0.01)
        for s in (-1, 0, 1):
            tracker(g, f'tracker {s}', at + spin(front) @ Vector((0.02, 0.25 * s, 0.36)), (0.55, 0.5 * s, 0.3), 1.15)
        # An arm holds the big aerial clear of everything else.
        elbow = around(front + 0.75, 1.75, 0.35)
        beams('arm', [(around(front + 0.75, 1.2, 0), elbow), (elbow, elbow + Vector((0, 0, 0.45)))], 0.07, metal, g, 10)
        dish(g, 'dish', elbow + Vector((0, 0, 0.47)), (0.8, 0.35, 0.0), 0.55)
        for s in (0.0, math.pi):
            lathe(f'gyro {s}', [(0, -0.09), (0.17, -0.08), (0.2, 0), (0.17, 0.08), (0, 0.09)], metal, g, 40).location = around(front + 2.2 + s * 0.5, 1.12, 0.1)


def power(g, kind):
    """z = 0 is the lower edge of the ring. The wings stand out to the left and the right."""
    r = 1.42 * math.cos(math.pi / 8)
    if kind == 'battery':
        for i in (0, 2, 4, 6):
            a = (i + 0.5) * math.pi / 4
            m = spin(a)
            boxes(f'cell {i}', [(m @ Vector((r + 0.11, s * 0.2, 0.5)), (0.2, 0.34, 0.5), m) for s in (-1, 1)], dark, g, 0.02)
            boxes(f'clip {i}', [(m @ Vector((r + 0.12, 0, z)), (0.22, 0.8, 0.045), m) for z in (0.36, 0.64)], metal, g)
            pipe(f'cable {i}', [m @ Vector((r + 0.12, 0.2, 0.76)), m @ Vector((r + 0.14, 0.05, 0.88)), m @ Vector((r + 0.12, -0.2, 0.76))], 0.018, gold, g, 4)


def wing(g):
    """One solar wing along +x, from its hinge at the origin."""
    beams('yoke', [((0, 0, 0), (0.45, 0, 0)), ((0.45, 0, 0), (0.95, 0, 0.62)), ((0.45, 0, 0), (0.95, 0, -0.62))], 0.055, metal, g, 8)
    panels, frames, rows = [], [], []
    for i in range(3):
        x = 0.98 + i * 1.62 + 0.78
        panels.append(((x, -0.02, 0), (1.54, 0.022, 1.7)))
        for z in (-0.85, 0.85):
            frames.append(((x, 0, z), (1.56, 0.05, 0.035)))
        for s in (-0.78, 0.78):
            frames.append(((x + s, 0, 0), (0.035, 0.05, 1.7)))
        if i < 2:
            for z in (-0.5, 0.5):
                frames.append(((x + 0.81, 0.0, z), (0.1, 0.06, 0.12)))
    boxes('back', [((x, 0.012, z), (sx, 0.03, sz)) for (x, _, z), (sx, _, sz) in panels], dark, g)
    boxes('cells', panels, cells, g)
    boxes('frames', frames, metal, g)


# --- Payloads, on the deck of the ring ---------------------------------------------------------------
def adapter(g, r=0.95, top=0.32):
    lathe('payload cone', [(r, 0.0), (0.7, top - 0.07), (0.7, top)], dark, g, 64)


def payload(g, kind):
    if kind == 'first-orbit':
        adapter(g)
        boxes('payload', [((0, 0, 0.9), (1.12, 1.12, 1.1))], silver, g, 0.03)
        boxes('payload edges', [((sx * 0.56, sy * 0.56, 0.9), (0.05, 0.05, 1.14)) for sx in (-1, 1) for sy in (-1, 1)], metal, g)
        dish(g, 'dish', (0.12, -0.1, 1.58), (0.5, 0.3, 0), 0.42)
        beams('whips', [((-0.45, -0.45, 1.45), (-1.0, -0.75, 2.4)), ((0.45, 0.45, 1.45), (0.95, 0.85, 2.3))], 0.028, metal, g, 6)
    if kind == 'higher-ground':
        # A relay satellite: a white six-sided body with aerials for both directions.
        adapter(g)
        lathe('bus', [(0.0, 0.32), (0.98, 0.32), (0.98, 1.95), (0.9, 2.02), (0, 2.02)], white, g, 6, False)
        for i in range(6):
            m = spin((i + 0.5) * math.pi / 3)
            r = 0.98 * math.cos(math.pi / 6)
            boxes(f'side {i}', [(m @ Vector((r + 0.01, 0, 1.14)), (0.03, 0.8, 1.35), m)], cells if i % 2 else silver, g, 0.01)
        dish(g, 'large dish', (0.0, -0.1, 2.2), (0.35, 0.2, 0), 0.72)
        for i in range(4):
            a = i * math.pi / 2 + 0.6
            at = around(a, 0.66, 2.02)
            lathe(f'helix {i}', [(0, 0), (0.08, 0), (0.075, 0.42), (0.03, 0.5), (0, 0.5)], gold, g, 24).location = at
    if kind == 'clean-sweep':
        # The old satellite, held by three clamps. Its cells are dull and one aerial is bent.
        adapter(g, 0.95, 0.24)
        lathe('old body', [(0, 0.3), (0.95, 0.3), (1.0, 0.36), (1.0, 2.2), (0.94, 2.28), (0, 2.3)], old, g, 18, False)
        for z in (0.36, 1.27, 2.17):
            lathe(f'belt {z}', [(1.0, z - 0.03), (1.035, z - 0.03), (1.035, z + 0.03), (1.0, z + 0.03)], metal, g, 18, False)
        boxes('tiles', [(around(k * math.pi / 9 + math.pi / 18, 0.995, z), (0.025, 0.29, 0.75), spin(k * math.pi / 9 + math.pi / 18)) for k in range(18) for z in (0.82, 1.72) if (k * 7 + int(z * 10)) % 5], cells, g)
        for i in range(3):
            a = i * 2 * math.pi / 3 - 0.9
            m = spin(a)
            boxes(f'clamp {i}', [(m @ Vector((1.12, 0, 0.42)), (0.12, 0.24, 0.8), m), (m @ Vector((1.05, 0, 0.8)), (0.24, 0.24, 0.12), m)], dark, g, 0.02)
        lathe('old mast', [(0, 2.28), (0.16, 2.28), (0.12, 2.6), (0.05, 2.66), (0, 2.66)], silver, g, 32)
        beams('aerials', [((0.1, 0, 2.5), (1.0, 0.3, 3.0)), ((-0.1, 0, 2.5), (-0.7, -0.3, 2.9)), ((-0.7, -0.3, 2.9), (-1.0, -0.5, 2.7))], 0.03, metal, g, 6)
    if kind == 'long-look':
        adapter(g)
        boxes('base', [((0, 0, 0.55), (1.25, 1.25, 0.46))], white, g, 0.03)
        lathe('tube', [(0.0, 0.78), (0.66, 0.78), (0.68, 0.86), (0.68, 2.75), (0.72, 2.78), (0.72, 2.9), (0.64, 2.9), (0.6, 2.7), (0.55, 1.4), (0, 1.3)], silver, g, 96)
        lathe('baffle', [(0.638, 2.86), (0.6, 2.7), (0.56, 1.42), (0, 1.36)], dark, g, 80)
        for z in (1.35, 2.05):
            lathe(f'belt {z}', [(0.67, z - 0.03), (0.71, z - 0.03), (0.71, z + 0.03), (0.67, z + 0.03)], metal, g, 80)
        lid = lathe('lid', [(0, 0), (0.72, 0), (0.72, 0.04), (0, 0.06)], silver, g, 72)
        lid.location, lid.rotation_euler = (-0.72, 0, 3.0), (0, -1.15, 0)
        lid.location = Vector((-0.74, 0, 2.86)) + lid.rotation_euler.to_matrix() @ Vector((-0.72, 0, 0))
        tracker(g, 'tracker', (0.5, -0.5, 0.78), (0.5, 0.3, 0))
        boxes('electronics', [((0.66, 0.2, 0.55), (0.1, 0.5, 0.34)), ((0.1, -0.66, 0.55), (0.6, 0.1, 0.34))], dark, g, 0.015)
    if kind == 'weather-eye':
        adapter(g)
        boxes('bus', [((0, 0, 0.95), (1.3, 1.1, 1.24))], gold, g, 0.03)
        boxes('edges', [((sx * 0.65, sy * 0.55, 0.95), (0.05, 0.05, 1.28)) for sx in (-1, 1) for sy in (-1, 1)], metal, g)
        # A wide mirror that would sweep over the ground, on a tilted arm.
        lathe('drum', [(0, 1.57), (0.42, 1.57), (0.42, 1.92), (0.36, 1.98), (0, 1.98)], white, g, 64)
        beams('arm', [((0.2, 0.1, 1.95), (0.62, 0.3, 2.45)), ((-0.1, 0.25, 1.95), (0.5, 0.45, 2.5))], 0.05, dark, g, 8)
        dish(g, 'mirror', (0.5, 0.42, 2.5), (0.95, 0.25, 0.4), 0.72)
        for i, x in enumerate((-0.36, 0.02, 0.38)):
            o = lathe(f'eye {i}', [(0, 0), (0.13, 0), (0.13, 0.26), (0.1, 0.27), (0.09, 0.1), (0, 0.08)], dark, g, 36)
            o.location, o.rotation_euler = (x, -0.55, 1.25), (math.pi / 2, 0, 0)
        boxes('radiator', [((0.665, -0.25 + k * 0.1, 0.9), (0.03, 0.05, 0.9)) for k in range(6)], silver, g)
    if kind == 'fixed-star':
        adapter(g)
        boxes('bus', [((0, 0, 1.12), (1.15, 1.15, 1.56))], silver, g, 0.03)
        boxes('sides', [((0, s * 0.585, 1.12), (0.95, 0.03, 1.36)) for s in (-1, 1)], white, g, 0.01)
        # Two wide dishes that will stay above one place for good.
        for s in (-1, 1):
            beams(f'arm {s}', [((s * 0.5, 0, 1.7), (s * 0.98, 0, 1.45)), ((s * 0.5, 0, 0.7), (s * 0.98, 0, 1.3))], 0.045, metal, g, 8)
            dish(g, f'dish {s}', (s * 1.0, 0, 1.4), (0, s * 0.62, 0), 0.62)
        beams('tower', [((sx * 0.22, sy * 0.22, 1.9), (sx * 0.1, sy * 0.1, 2.62)) for sx in (-1, 1) for sy in (-1, 1)], 0.035, metal, g, 6)
        for i, (x, y) in enumerate(((0.12, 0.12), (-0.12, 0.12), (0, -0.14))):
            lathe(f'horn {i}', [(0, 0), (0.05, 0), (0.06, 0.12), (0.13, 0.34), (0.11, 0.34), (0.04, 0.12)], gold, g, 28).location = (x, y, 2.6)


def stand(g):
    """Holds the thrust cone while the craft is being built. The floor is at z = -3.75."""
    floor = -3.75
    lathe('cradle', [(0.98, 0.36), (1.12, 0.36), (1.12, 0.5), (1.02, 0.52), (0.98, 0.5), (0.98, 0.36)], grey, g, 96, False)
    feet = [around(i * math.pi / 2 + math.pi / 4 + 0.39, 2.15, floor + 0.17) for i in range(4)]
    legs = [(around(i * math.pi / 2 + math.pi / 4 + 0.39, 1.08, 0.42), feet[i]) for i in range(4)]
    beams('legs', legs, 0.13, grey, g, 4)
    beams('base', [(feet[i], feet[(i + 1) % 4]) for i in range(4)], 0.11, grey, g, 4)
    beams('stays', [(legs[i][0].lerp(legs[i][1], 0.55), feet[(i + 1) % 4].lerp(feet[i], 0.5)) for i in range(4)] + [(legs[i][0].lerp(legs[i][1], 0.55), feet[i - 1].lerp(feet[i], 0.5)) for i in range(4)], 0.05, metal, g, 8)
    for i, at in enumerate(feet):
        o = lathe(f'wheel {i}', [(0, -0.05), (0.12, -0.05), (0.13, -0.03), (0.13, 0.03), (0.12, 0.05), (0, 0.05)], dark, g, 36)
        o.location, o.rotation_euler = (at.x, at.y, floor + 0.13), (math.pi / 2, 0, 0.6 + i)


# --- Building, shading and export -----------------------------------------------------------------
groups = {}


def make(name, build, *rest, near=()):
    before = set(bpy.data.objects)
    g = empty(name)
    build(g, *rest)
    groups[name] = (g, [o for o in bpy.data.objects if o not in before and o.type in ('MESH', 'CURVE')], near)


make('engine-a', engine_a, near=(('body-light-s', 0),))
make('engine-b', engine_b, near=(('body-light-s', 0),))
make('engine-c', engine_c, near=(('body-light-s', 0),))
for t in TANKS:
    make(f'tank-{t}', tank, t, near=((f'body-light-{t}', 0), ('ring-light', ring_at(t))))
    for f in ('light', 'standard', 'composite'):
        make(f'body-{f}-{t}', body, f, t, near=((f'tank-{t}', 0), (f'ring-{f}', ring_at(t))))
for f in ('light', 'standard', 'composite'):
    make(f'ring-{f}', ring, f, near=(('tank-s', -ring_at('s')),))
for k in ('basic', 'mid', 'advanced'):
    make(f'guidance-{k}', guidance, k, near=(('ring-light', -DECK),))
make('power-battery', power, 'battery', near=(('ring-light', 0),))
make('wing', wing)
for k in ('first-orbit', 'higher-ground', 'clean-sweep', 'long-look', 'weather-eye', 'fixed-star'):
    make(f'payload-{k}', payload, k, near=(('ring-light', -DECK),))
make('stand', stand)

bpy.context.view_layer.update()
random.seed(1)
rays = []
while len(rays) < 64:
    v = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
    if 0.1 < v.length < 1:
        rays.append(v.normalized())

joined, trees = {}, {}
for name, (g, parts, near) in groups.items():
    by = {}
    for obj in parts:
        if obj.type == 'CURVE':
            obj.data.bevel_resolution, obj.data.resolution_u = 1, 4
        by.setdefault(obj.material_slots[0].material.name, []).append(obj)
    joined[name] = []
    for mat, some in by.items():
        bpy.ops.object.select_all(action='DESELECT')
        for obj in some:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = some[0]
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        if len(some) > 1:
            bpy.ops.object.join()
        one = bpy.context.view_layer.objects.active
        one.name = one.data.name = f'{name} {mat}'
        while one.data.uv_layers:
            one.data.uv_layers.remove(one.data.uv_layers[0])
        one.parent = g
        joined[name].append(one)
    verts, faces = [], []
    for obj in joined[name]:
        start = len(verts)
        verts += [v.co.copy() for v in obj.data.vertices]
        faces += [tuple(i + start for i in p.vertices) for p in obj.data.polygons]
    trees[name] = BVHTree.FromPolygons(verts, faces)

# How much of the open sky each corner sees, so that gaps between parts are dark.
for name, (g, _, near) in groups.items():
    others = [(trees[name], 0.0)] + [(trees[n], z) for n, z in near]
    total_faces = 0
    for obj in joined[name]:
        mesh = obj.data
        total_faces += len(mesh.polygons)
        layer = mesh.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
        known = {}
        for loop, normal in zip(mesh.loops, mesh.corner_normals):
            n = normal.vector
            key = (loop.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key not in known:
                at = mesh.vertices[loop.vertex_index].co + n * 0.012
                seen = total = 0
                for r in rays:
                    up = r.dot(n)
                    if up > 0.05:
                        total += up
                        seen += up * all(tree.ray_cast(at - Vector((0, 0, z)), r, 1.6)[0] is None for tree, z in others)
                known[key] = seen / total if total else 1
            layer.data[loop.index].color = (known[key],) * 3 + (1,)
        mesh.color_attributes.active_color = layer
    print(name, total_faces)
# Plain materials: only their names matter.
for name, mat in M.items():
    mat.use_nodes = False
bpy.ops.export_scene.gltf(filepath=sys.argv[1], export_format='GLB', export_materials='EXPORT', export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_cameras=False, export_lights=False, export_apply=True)
print('RING', {t: round(ring_at(t), 3) for t in TANKS})
