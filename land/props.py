"""Things that stand on the land: crates, pallets, barrels, containers, lamps, furniture, bicycles.

Their materials are plain colours kept in the corners of the mesh, so that small things stay
crisp at any distance. Lengths are metres; x east, y north, z up.
"""
from vehicles import *

# Name: colour, roughness, metal, and how much one piece may differ from the next.
PARTS = {
    'metal': ((0.42, 0.43, 0.44), 0.42, 0.55, 0.10),
    'zinc': ((0.36, 0.375, 0.39), 0.5, 0.35, 0.10),
    'white metal': ((0.62, 0.63, 0.62), 0.42, 0.0, 0.05),
    'grey metal': ((0.23, 0.24, 0.25), 0.5, 0.0, 0.08),
    'dark metal': ((0.045, 0.048, 0.052), 0.45, 0.0, 0.10),
    'black': ((0.012, 0.012, 0.013), 0.6, 0.0, 0.10),
    'blue metal': ((0.045, 0.10, 0.17), 0.4, 0.0, 0.08),
    'yellow metal': ((0.68, 0.40, 0.025), 0.45, 0.0, 0.06),
    'red metal': ((0.46, 0.035, 0.022), 0.38, 0.0, 0.08),
    'green metal': ((0.045, 0.13, 0.075), 0.5, 0.0, 0.08),
    'orange cloth': ((0.78, 0.20, 0.03), 0.7, 0.0, 0.05),
    'plank': ((0.44, 0.285, 0.15), 0.8, 0.0, 0.38),
    'old plank': ((0.31, 0.255, 0.19), 0.88, 0.0, 0.40),
    'larch': ((0.47, 0.275, 0.13), 0.68, 0.0, 0.34),
    'card': ((0.40, 0.27, 0.155), 0.9, 0.0, 0.25),
    'oak top': ((0.42, 0.27, 0.15), 0.5, 0.0, 0.08),
    'desk white': ((0.66, 0.66, 0.64), 0.45, 0.0, 0.03),
    'cloth blue': ((0.055, 0.11, 0.19), 0.95, 0.0, 0.15),
    'cloth grey': ((0.16, 0.165, 0.17), 0.95, 0.0, 0.2),
    'cloth sand': ((0.56, 0.50, 0.40), 0.95, 0.0, 0.08),
    'cloth red': ((0.34, 0.06, 0.04), 0.95, 0.0, 0.10),
    'leaf': ((0.055, 0.16, 0.030), 0.6, 0.0, 0.45),
    'pot': ((0.50, 0.48, 0.44), 0.7, 0.0, 0.1),
    'earth pot': ((0.35, 0.13, 0.065), 0.8, 0.0, 0.1),
    'soil': ((0.05, 0.035, 0.022), 0.95, 0.0, 0.1),
    'dark window': ((0.010, 0.014, 0.018), 0.05, 0.0, 0.0),
    'pale window': ((0.30, 0.36, 0.39), 0.10, 0.0, 0.05),
    'gold foil': ((0.80, 0.44, 0.09), 0.24, 0.75, 0.10),
    'silver foil': ((0.70, 0.70, 0.70), 0.2, 0.85, 0.2),
    'cells': ((0.010, 0.020, 0.075), 0.12, 0.2, 0.25),
    'book': ((0.35, 0.22, 0.16), 0.8, 0.0, 0.8),
    'paper': ((0.72, 0.71, 0.67), 0.9, 0.0, 0.05),
    'screen on': ((0.10, 0.22, 0.32), 2.0, 0.0, 0.3),
    'rubber': ((0.025, 0.025, 0.026), 0.9, 0.0, 0.1),
    'brick path': ((0.30, 0.17, 0.12), 0.9, 0.0, 0.2),
    'sign blue': ((0.02, 0.12, 0.42), 0.4, 0.0, 0.0),
    'sign white': ((0.75, 0.75, 0.73), 0.4, 0.0, 0.0),
    'sign green': ((0.01, 0.26, 0.10), 0.4, 0.0, 0.0),
    'plaster in': ((0.62, 0.61, 0.58), 0.9, 0.0, 0.02),
    'galley blue': ((0.09, 0.19, 0.27), 0.6, 0.0, 0.05),
}


def pt(name):
    return material(name, lambda n: principled(n, PARTS[name][0], 0.8))


def turned(z):
    return Matrix.Rotation(z, 3, 'Z')


def at_place(x, y, z=0.0, turn=0.0):
    """Turns places given for a thing into places on the land."""
    m = turned(turn)
    o = Vector((x, y, z))
    return m, lambda a, b, c: o + m @ Vector((a, b, c))


def crate(x, y, z, size, turn=0.0, wood='plank'):
    """A transport box of boards with battens around the edges."""
    m, p = at_place(x, y, z, turn)
    w, d, h = size
    items = [(p(0, 0, h / 2 + 0.05), (w - 0.07, d - 0.07, h - 0.09), m)]
    rows = max(3, round(h / 0.16))
    for k in range(rows):
        c = 0.10 + (h - 0.10) * (k + 0.5) / rows
        t = (h - 0.10) / rows - 0.012
        items += [(p(0, s * (d / 2 - 0.028), c), (w - 0.02, 0.022, t), m) for s in (-1, 1)]
        items += [(p(s * (w / 2 - 0.028), 0, c), (0.022, d - 0.02, t), m) for s in (-1, 1)]
    cols = max(3, round(w / 0.17))
    items += [(p(-w / 2 + w * (k + 0.5) / cols, 0, h), (w / cols - 0.012, d, 0.024), m) for k in range(cols)]
    for s in (-1, 1):
        for a in (-1, 1):
            items.append((p(a * (w / 2 - 0.05), s * (d / 2 - 0.005), h / 2 + 0.05), (0.09, 0.024, h - 0.1), m))
            items.append((p(s * (w / 2 - 0.005), a * (d / 2 - 0.05), h / 2 + 0.05), (0.024, 0.09, h - 0.1), m))
        for c in (0.14, h - 0.06):
            items.append((p(0, s * (d / 2 - 0.004), c), (w - 0.18, 0.026, 0.09), m))
            items.append((p(s * (w / 2 - 0.004), 0, c), (0.026, d - 0.18, 0.09), m))
        length = math.hypot(w - 0.2, h - 0.3)
        items.append((p(0, s * (d / 2 - 0.006), h / 2 + 0.04), (length, 0.022, 0.085), m @ Matrix.Rotation(s * math.atan2(h - 0.3, w - 0.2), 3, 'Y')))
    items += [(p(a * (w / 2 - 0.1), 0, 0.04), (0.1, d, 0.08), m) for a in (-1, 0, 1)]
    boxes('crate', items, pt(wood))


def pallet(x, y, z, turn=0.0):
    m, p = at_place(x, y, z, turn)
    items = [(p(0, -0.36 + k * 0.144, 0.133), (1.2, 0.115, 0.022), m) for k in range(6)]
    items += [(p(a * 0.53, 0, 0.111), (0.12, 0.8, 0.022), m) for a in (-1, 0, 1)]
    items += [(p(a * 0.53, b * 0.35, 0.06), (0.12, 0.10, 0.08), m) for a in (-1, 0, 1) for b in (-1, 0, 1)]
    items += [(p(0, b * 0.35, 0.011), (1.2, 0.10, 0.022), m) for b in (-1, 0, 1)]
    boxes('pallet', items, pt('old plank'))


def barrel(x, y, z, color='blue metal'):
    r = 0.29
    ring = lambda c: [(r, c - 0.025), (r + 0.014, c - 0.008), (r + 0.014, c + 0.008), (r, c + 0.025)]
    lathe('barrel', [(0, 0.01), (r - 0.02, 0.01), (r + 0.01, 0), (r + 0.01, 0.02), (r, 0.035), *ring(0.30), *ring(0.59), (r, 0.855), (r + 0.01, 0.87), (r + 0.01, 0.89), (r - 0.012, 0.89), (r - 0.018, 0.868), (0, 0.868)], pt(color), None, 20).location = (x, y, z)
    beams('bung', [((x + 0.18, y, z + 0.86), (x + 0.18, y, z + 0.885))], 0.07, pt('metal'), None, 8)


def bottle(x, y, z, color):
    lathe('bottle', [(0, 0.0), (0.108, 0.0), (0.115, 0.02), (0.115, 1.28), (0.09, 1.38), (0.045, 1.43), (0.04, 1.45)], pt(color), None, 12).location = (x, y, z)
    lathe('cap', [(0.043, 1.44), (0.048, 1.46), (0.046, 1.58), (0.0, 1.61)], pt('metal'), None, 8).location = (x, y, z)


def profile_sheet(name, a, b, z0, z1, mat, gap=0.25, deep=0.036, side=1, top=None):
    """A wall of trapezium sheets from a to b (x, y), seen from its left side. `top` gives the
    height along the wall for gables."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    along = (b - a).normalized()
    out = Vector((along.y, -along.x, 0)) * side
    length = (b - a).length
    count = max(1, round(length / gap))
    line = []
    for i in range(count):
        for s, d in ((0, 0), (0.40, 0), (0.52, 1), (0.88, 1)):
            line.append(((i + s) * length / count, d))
    line.append((length, 0))
    bm = bmesh.new()
    where = lambda s, d, z: a + along * s + out * deep * d + Vector((0, 0, z))
    low = [bm.verts.new(where(s, d, z0)) for s, d in line]
    high = [bm.verts.new(where(s, d, top(s / length) if top else z1)) for s, d in line]
    for i in range(len(line) - 1):
        f = [low[i], low[i + 1], high[i + 1], high[i]]
        bm.faces.new(f if side > 0 else f[::-1])
    return link(name, bm, mat)


def container(x, y, turn, mat, frame, open_=False):
    """A 6 m steel container with corrugated sides, corner blocks and barred doors."""
    m, p = at_place(x, y, 0, turn)
    L, W, H = 6.06, 2.44, 2.59
    xy = lambda a, b: tuple(p(a, b, 0))[:2]
    e = 0.05
    for s in (-1, 1):
        profile_sheet('container side', xy(-s * (L / 2 - 0.08), -s * (W / 2 - e)), xy(s * (L / 2 - 0.08), -s * (W / 2 - e)), 0.18, H - 0.1, mat, 0.278, 0.04)
    profile_sheet('container end', xy(L / 2 - e, -W / 2 + 0.08), xy(L / 2 - e, W / 2 - 0.08), 0.18, H - 0.1, mat, 0.25, 0.04)
    boxes('container roof', [(p(0, 0, H - 0.05), (L - 0.1, W - 0.1, 0.05), m)], mat)
    boxes('container ribs', [(p(-L / 2 + 0.35 + k * 0.415, 0, H - 0.018), (0.2, W - 0.3, 0.02), m) for k in range(14)], frame)
    boxes('container door', [(p(-L / 2 + 0.05, s * (W / 4 - 0.02), H / 2 + 0.03), (0.05, W / 2 - 0.10, H - 0.30), m) for s in (-1, 1)], mat)
    boxes('door ribs', [(p(-L / 2 + 0.02, s * (W / 4 - 0.02), H / 2 + 0.03 + k * 0.52), (0.03, W / 2 - 0.24, 0.26), m) for s in (-1, 1) for k in (-1.5, -0.5, 0.5, 1.5)], frame)
    soft('container frame', [(p(a * (L / 2 - 0.06), b * (W / 2 - 0.05), H / 2), (0.12, 0.10, H), m) for a in (-1, 1) for b in (-1, 1)] + [(p(0, b * (W / 2 - 0.04), c), (L, 0.08, t), m) for b in (-1, 1) for c, t in ((0.12, 0.13), (H - 0.05, 0.10))] + [(p(a * (L / 2 - 0.04), 0, c), (0.08, W, 0.13), m) for a in (-1, 1) for c in (0.12, H - 0.06)], frame, 0.012, 1)
    soft('corner blocks', [(p(a * (L / 2 - 0.085), b * (W / 2 - 0.08), c), (0.18, 0.17, 0.125), m) for a in (-1, 1) for b in (-1, 1) for c in (0.065, H - 0.055)], frame, 0.014, 1)
    beams('container bars', [(p(-L / 2 - 0.035, y0, 0.16), p(-L / 2 - 0.035, y0, H - 0.1)) for y0 in (-0.95, -0.32, 0.32, 0.95)], 0.035, pt('metal'), None, 6)
    boxes('container levers', [(p(-L / 2 - 0.05, y0 + 0.13, 1.1), (0.02, 0.30, 0.035), m) for y0 in (-0.95, -0.32, 0.32, 0.72)], pt('metal'))
    boxes('container plates', [(p(-L / 2 - 0.012, 0.70, 1.85), (0.01, 0.24, 0.20), m), (p(-L / 2 - 0.012, -0.60, 1.95), (0.01, 0.30, 0.14), m)], pt('sign white'))


def lamp_post(x, y, side, high=7.2):
    """A street lamp: a tapering pole on a base plate, a bent arm and a flat head."""
    lathe('pole', [(0.095, 0.0), (0.095, 1.1), (0.075, 1.16), (0.050, high - 0.4)], pt('zinc'), None, 10).location = (x, y, 0.02)
    pipe('pole arm', [(x, y, high - 0.45), (x + side * 0.06, y, high - 0.1), (x + side * 0.55, y, high + 0.16), (x + side * 1.25, y, high + 0.20)], 0.036, pt('zinc'), None, 1).data.resolution_u = 4
    soft('pole base', [((x, y, 0.015), (0.36, 0.36, 0.03)), ((x + 0.092, y, 0.75), (0.02, 0.10, 0.36))], pt('zinc'), 0.006, 1)
    beams('pole bolts', [((x + a * 0.13, y + b * 0.13, 0.03), (x + a * 0.13, y + b * 0.13, 0.075)) for a in (-1, 1) for b in (-1, 1)], 0.03, pt('metal'), None, 6)
    soft('lamp head', [((x + side * 1.55, y, high + 0.20), (0.74, 0.27, 0.07))], pt('grey metal'), 0.025, 2)
    boxes('lamp fins', [((x + side * (1.38 + k * 0.05), y, high + 0.25), (0.012, 0.18, 0.035)) for k in range(6)], pt('grey metal'))
    boxes('lamp face', [((x + side * 1.60, y, high + 0.158), (0.52, 0.20, 0.02))], material('glow', None))


def sign(x, y, z, face, kind, size=0.45):
    """Signs without words. `face` is the direction it looks to, as an angle."""
    m, p = at_place(x, y, z, face)
    up = m @ Matrix.Rotation(math.pi / 2, 3, 'Y')

    def flat(name, points, mat, lift):
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new(p(lift, a * size, b * size)) for a, b in points])
        f.normal_update()
        if f.normal.dot(m @ Vector((1, 0, 0))) < 0:
            f.normal_flip()
        link(name, bm, pt(mat))

    circle = lambda r, n=28, a=0.0, b=0.0: [(a + r * math.cos(2 * math.pi * k / n), b + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    if kind == 'warning':
        flat('sign back', [(-0.55, -0.42), (0.55, -0.42), (0, 0.55)], 'black', 0.010)
        flat('sign face', [(-0.45, -0.36), (0.45, -0.36), (0, 0.43)], 'yellow metal', 0.014)
        flat('sign mark', [(-0.045, -0.12), (0.045, -0.12), (0.055, 0.18), (-0.055, 0.18)], 'black', 0.018)
        flat('sign dot', circle(0.05, 10, 0, -0.22), 'black', 0.018)
    elif kind == 'helmet':
        flat('sign face', circle(0.5), 'sign blue', 0.010)
        flat('sign head', circle(0.20, 16, 0, -0.08), 'sign white', 0.014)
        flat('sign hat', [(-0.30, 0.06), (0.30, 0.06), (0.24, 0.20), (0.12, 0.31), (-0.12, 0.31), (-0.24, 0.20)], 'sign white', 0.018)
    elif kind == 'exit':
        flat('sign face', [(-0.75, -0.35), (0.75, -0.35), (0.75, 0.35), (-0.75, 0.35)], 'sign green', 0.010)
        flat('sign door', [(0.25, -0.26), (0.58, -0.26), (0.58, 0.26), (0.25, 0.26)], 'sign white', 0.014)
        flat('sign arrow', [(-0.60, -0.06), (-0.15, -0.06), (-0.15, -0.20), (0.12, 0), (-0.15, 0.20), (-0.15, 0.06), (-0.60, 0.06)], 'sign white', 0.014)
    elif kind == 'emblem':
        # The mark of the agency: a planet and an orbit around it.
        flat('emblem', circle(0.5, 40), 'sign white', 0.012)
        flat('emblem in', circle(0.455, 40), 'blue metal', 0.018)
        flat('emblem planet', circle(0.17, 24, -0.05, -0.05), 'sign white', 0.024)
        tilt = 0.5
        ring = [(0.40 * math.cos(t), 0.15 * math.sin(t)) for t in [2 * math.pi * k / 40 for k in range(41)]]
        spin = lambda a, b: (a * math.cos(tilt) - b * math.sin(tilt) - 0.03, a * math.sin(tilt) + b * math.cos(tilt) - 0.03)
        pts = [p(0.032, spin(a, b)[0] * size, spin(a, b)[1] * size) for a, b in ring]
        beams('emblem orbit', list(zip(pts, pts[1:])), 0.028 * size, pt('yellow metal'))
        a, b = spin(0.40 * math.cos(0.7), 0.15 * math.sin(0.7))
        flat('emblem craft', circle(0.05, 12, a, b), 'yellow metal', 0.05)


def chair(x, y, z, turn, cloth='cloth grey', stool=False):
    m, p = at_place(x, y, z, turn)
    beams('chair foot', [(p(0, 0, 0.10), p(0.27 * math.cos(a), 0.27 * math.sin(a), 0.05)) for a in [k * 1.2566 for k in range(5)]] + [(p(0, 0, 0.08), p(0, 0, 0.44), 0.05)], 0.035, pt('dark metal'))
    soft('chair seat', [(p(0, 0, 0.47), (0.46, 0.46, 0.07), m)], pt(cloth), 0.025, 1)
    if not stool:
        soft('chair back', [(p(-0.22, 0, 0.78), (0.05, 0.42, 0.46), m @ Matrix.Rotation(-0.12, 3, 'Y'))], pt(cloth), 0.02, 1)
        beams('chair arms', [(p(-0.05, s * 0.25, 0.66), p(0.15, s * 0.25, 0.66)) for s in (-1, 1)] + [(p(0.02, s * 0.25, 0.45), p(0.02, s * 0.25, 0.66)) for s in (-1, 1)], 0.03, pt('dark metal'))


def desk(x, y, z, turn, wide=1.6, top='desk white', screens=2):
    """A desk whose worker looks towards +x of the desk."""
    m, p = at_place(x, y, z, turn)
    soft('desk top', [(p(0, 0, 0.735), (0.80, wide, 0.03), m)], pt(top), 0.006, 1)
    beams('desk legs', [(p(a * 0.34, b * (wide / 2 - 0.08), 0), p(a * 0.34, b * (wide / 2 - 0.08), 0.72)) for a in (-1, 1) for b in (-1, 1)], 0.05, pt('grey metal'))
    boxes('desk drawers', [(p(0, wide / 2 - 0.28, 0.42), (0.55, 0.38, 0.55), m)], pt('white metal'))
    for k in range(screens):
        b = (k - (screens - 1) / 2) * 0.62
        mm = m @ turned((0.5 - k) * 0.35 if screens > 1 else 0)
        soft('screen', [(p(0.20, b, 1.10), (0.03, 0.58, 0.35), mm)], pt('black'), 0.006, 1)
        boxes('screen face', [(p(0.182, b, 1.105), (0.004, 0.55, 0.32), mm)], pt('screen on'))
        boxes('screen foot', [(p(0.23, b, 0.86), (0.03, 0.06, 0.22), m), (p(0.21, b, 0.757), (0.18, 0.22, 0.012), m)], pt('dark metal'))
    boxes('keys', [(p(-0.16, 0, 0.76), (0.14, 0.44, 0.02), m), (p(-0.16, -0.32, 0.762), (0.10, 0.06, 0.03), m)], pt('dark metal'))
    boxes('papers', [(p(-0.05, wide / 2 - 0.25, 0.756), (0.30, 0.21, 0.012), m @ turned(0.2)), (p(0.2, -wide / 2 + 0.2, 0.80), (0.26, 0.10, 0.1), m)], pt('paper'))
    lathe('cup', [(0.0, 0.0), (0.035, 0.0), (0.04, 0.09), (0.034, 0.09), (0.03, 0.02), (0, 0.02)], pt('cloth red'), None, 8).location = p(-0.1, wide / 2 - 0.5, 0.75)
    beams('desk lamp', [(p(0.28, -wide / 2 + 0.15, 0.75), p(0.25, -wide / 2 + 0.15, 1.12)), (p(0.25, -wide / 2 + 0.15, 1.12), p(0.02, -wide / 2 + 0.25, 1.22))], 0.02, pt('dark metal'))
    soft('lamp hood', [(p(0.0, -wide / 2 + 0.26, 1.205), (0.14, 0.10, 0.035), m)], pt('yellow metal'), 0.01, 1)


def plant(x, y, z, high=1.3, pot='pot', leaves=44, wide=0.45):
    r = 0.11 + 0.10 * high
    lathe('pot', [(0, 0), (r * 0.72, 0), (r, r * 1.7), (r * 1.06, r * 1.7), (r * 1.06, r * 1.85), (r * 0.9, r * 1.85), (r * 0.88, r * 1.6), (0, r * 1.6)], pt(pot), None, 14).location = (x, y, z)
    bm = bmesh.new()
    base = Vector((x, y, z + r * 1.6))
    for k in range(leaves):
        a = k * 2.39996
        rise = random.uniform(0.25, 1.0)
        out = Vector((math.cos(a), math.sin(a), 0)) * wide * high * (1.15 - 0.6 * rise) * random.uniform(0.7, 1.1)
        tip = base + out + Vector((0, 0, (high - r * 1.6) * rise))
        mid = base + out * 0.42 + Vector((0, 0, (high - r * 1.6) * rise * 0.82 + 0.03))
        flat = Vector((-math.sin(a), math.cos(a), 0)) * random.uniform(0.035, 0.075) * (0.6 + high * 0.5)
        v = [bm.verts.new(q) for q in (base + flat * 0.2, base - flat * 0.2, mid - flat, mid + flat, tip)]
        bm.faces.new((v[0], v[1], v[2], v[3])); bm.faces.new((v[3], v[2], v[4]))
        bm.faces.new([bm.verts.new(w.co - Vector((0, 0, 0.004))) for w in (v[3], v[2], v[1], v[0])])
        bm.faces.new([bm.verts.new(w.co - Vector((0, 0, 0.004))) for w in (v[4], v[2], v[3])])
    link('leaves', bm, pt('leaf'))


def shelf(x, y, z, turn, wide=1.0, high=2.0, deep=0.35, load='book', levels=5):
    """An open shelf that is filled with books or boxes. It looks towards +x."""
    m, p = at_place(x, y, z, turn)
    items = [(p(0, s * wide / 2, high / 2), (deep, 0.03, high), m) for s in (-1, 1)]
    items += [(p(0, 0, 0.05 + k * (high - 0.08) / levels), (deep, wide, 0.03), m) for k in range(levels + 1)]
    boxes('shelf', items, pt('white metal' if load == 'book' else 'galley blue'))
    goods = []
    for k in range(levels):
        base = 0.065 + k * (high - 0.08) / levels
        space = (high - 0.08) / levels - 0.06
        b = -wide / 2 + 0.05
        while b < wide / 2 - 0.12:
            if load == 'book':
                w, h = random.uniform(0.04, 0.10), space * random.uniform(0.6, 0.95)
            else:
                w, h = random.uniform(0.18, 0.4), space * random.uniform(0.4, 0.95)
            w = min(w, wide / 2 - 0.04 - b)
            if random.random() < 0.85:
                goods.append((p(0.0, b + w / 2, base + h / 2), (deep * 0.8, w - 0.008, h), m))
            b += w
    boxes('shelf load', goods, pt(load))


def bicycle(x, y, turn, color):
    m, p = at_place(x, y, 0, turn)
    r = 0.34
    for a in (-0.52, 0.52):
        for size, thick, mat in ((r, 0.034, 'rubber'), (r - 0.03, 0.018, 'metal')):
            ring = [p(a + size * math.cos(t), 0, r + size * math.sin(t)) for t in [2 * math.pi * k / 20 for k in range(21)]]
            beams('tyre', list(zip(ring, ring[1:])), thick, pt(mat))
        beams('spokes', [(p(a, 0, r), p(a + (r - 0.03) * math.cos(t), 0, r + (r - 0.03) * math.sin(t))) for t in [2 * math.pi * k / 10 for k in range(10)]], 0.006, pt('metal'))
    joint = dict(back=(-0.52, r), crank=(-0.08, 0.29), saddle=(-0.22, 0.80), head=(0.33, 0.82), front=(0.52, r), low=(0.36, 0.70))
    j = lambda k: p(joint[k][0], 0, joint[k][1])
    beams('bike frame', [(j('back'), j('crank')), (j('crank'), j('saddle')), (j('saddle'), j('head')), (j('crank'), j('low')), (j('back'), j('saddle')), (j('head'), j('front'))], 0.034, pt(color), None, 6)
    beams('bike bar', [(j('head'), p(0.30, 0, 0.98)), (p(0.30, -0.26, 1.0), p(0.30, 0.26, 1.0)), (p(0.30, -0.26, 1.0), p(0.17, -0.27, 1.0)), (p(0.30, 0.26, 1.0), p(0.17, 0.27, 1.0)), (j('saddle'), p(-0.25, 0, 0.92)), (p(-0.16, -0.12, 0.17), p(0.0, 0.12, 0.41))], 0.026, pt('dark metal'))
    soft('saddle', [(p(-0.26, 0, 0.94), (0.25, 0.13, 0.05), m)], pt('black'), 0.02, 1)


def bench_table(x, y, turn=0.0):
    """A picnic table of boards on a frame that is shaped like the letter A."""
    m, p = at_place(x, y, 0, turn)
    items = [(p(0, -0.32 + k * 0.128, 0.75), (1.85, 0.116, 0.038), m) for k in range(6)]
    items += [(p(0, s * (0.68 + k * 0.13), 0.445), (1.85, 0.116, 0.038), m) for s in (-1, 1) for k in (0, 1)]
    items += [(p(a * 0.66, 0, 0.40), (0.045, 1.60, 0.09), m) for a in (-1, 1)] + [(p(a * 0.66, 0, 0.69), (0.045, 0.72, 0.09), m) for a in (-1, 1)]
    boxes('table', items, pt('plank'))
    beams('table legs', [(p(a * 0.70, s * 0.26, 0.72), p(a * 0.70, s * 0.66, 0.0)) for a in (-1, 1) for s in (-1, 1)], 0.075, pt('plank'))


def parasol(x, y, color='cloth sand', high=2.55):
    lathe('parasol foot', [(0, 0.09), (0.05, 0.09), (0.26, 0.06), (0.28, 0.0)], pt('grey metal'), None, 14).location = (x, y, 0.0)
    beams('parasol pole', [((x, y, 0.05), (x, y, high + 0.08))], 0.045, pt('white metal'), None, 8)
    bm = bmesh.new()
    n, r = 8, 1.45
    for flip in (0, 1):
        top = bm.verts.new((x, y, high - 0.006 * flip))
        ring = [bm.verts.new((x + r * math.cos(a), y + r * math.sin(a), high - 0.50 - 0.006 * flip)) for a in [2 * math.pi * k / n for k in range(n)]]
        mids = [bm.verts.new((x + r * 0.90 * math.cos(a), y + r * 0.90 * math.sin(a), high - 0.56 - 0.006 * flip)) for a in [2 * math.pi * (k + 0.5) / n for k in range(n)]]
        for k in range(n):
            for f in ((top, ring[k], mids[k]), (top, mids[k], ring[(k + 1) % n])):
                bm.faces.new(f if not flip else f[::-1])
    link('parasol', bm, pt(color))
    beams('parasol ribs', [((x, y, high - 0.75), (x + 0.95 * math.cos(a), y + 0.95 * math.sin(a), high - 0.36)) for a in [2 * math.pi * k / n for k in range(n)]], 0.014, pt('white metal'))


def cooler(x, y, z, turn, size=(1.5, 1.0, 1.35), fans=1):
    """An outdoor unit of the air conditioning: louvres and round grilles with a fan behind."""
    m, p = at_place(x, y, z, turn)
    w, d, h = size
    soft('cooler', [(p(0, 0, h / 2 + 0.1), (w, d, h), m)], pt('white metal'), 0.03, 2)
    boxes('cooler feet', [(p(a * (w / 2 - 0.2), 0, 0.05), (0.12, d, 0.1), m) for a in (-1, 1)], pt('dark metal'))
    boxes('louvres', [(p(s * (w / 2 + 0.004), 0, 0.28 + k * 0.09), (0.025, d - 0.2, 0.05), m @ Matrix.Rotation(s * 0.5, 3, 'Y')) for s in (-1, 1) for k in range(int((h - 0.3) / 0.09))], pt('grey metal'))
    for k in range(fans):
        c = p(0, 0, h + 0.1) + m @ Vector(((k - (fans - 1) / 2) * w / fans, 0, 0))
        r = min(w / fans, d) * 0.42
        lathe('fan ring', [(r, 0), (r, 0.07), (r * 0.9, 0.07), (r * 0.88, 0.005), (0, 0.005)], pt('black'), None, 24).location = c
        boxes('blades', [(c + turned(t) @ Vector((r * 0.45, 0, 0.03)), (r * 0.8, r * 0.34, 0.012), turned(t) @ Matrix.Rotation(0.4, 3, 'X')) for t in [j * 1.2566 for j in range(5)]], pt('metal'))
        for q in (0.3, 0.6, 0.9):
            ring = [c + Vector((r * q * math.cos(t), r * q * math.sin(t), 0.08)) for t in [2 * math.pi * j / 20 for j in range(21)]]
            beams('guard', list(zip(ring, ring[1:])), 0.014, pt('metal'))
        beams('guard bars', [(c + Vector((r * math.cos(t), r * math.sin(t), 0.08)), c - Vector((r * math.cos(t), r * math.sin(t), -0.08))) for t in (0, 0.785, 1.571, 2.356)], 0.014, pt('metal'))


def stripes(x0, x1, y, z0, z1, face=1):
    """Yellow and black slanted stripes on an upright strip that looks south (face 1) or north."""
    boxes('stripe back', [(((x0 + x1) / 2, y, (z0 + z1) / 2), (x1 - x0, 0.012, z1 - z0))], pt('yellow metal'))
    bm = bmesh.new()
    w = x1 - x0
    step = 0.30
    k = z0 - w
    while k < z1:
        low = [(x0, k), (x0, k + step / 2), (x1, k + step / 2 + w), (x1, k + w)]
        pts = [(a, min(max(b, z0), z1)) for a, b in low]
        if pts[1][1] - pts[0][1] > 0.01 or pts[2][1] - pts[3][1] > 0.01:
            vs = [bm.verts.new((a, y - 0.008 * face, b)) for a, b in pts]
            bm.faces.new(vs)
        k += step
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.normal_update()
        if f.normal.y * face > 0:
            f.normal_flip()
    link('stripe', bm, pt('black'))


def trolley(x, y, z, turn, color='red metal'):
    m, p = at_place(x, y, z, turn)
    soft('trolley', [(p(0, 0, 0.55), (0.48, 0.75, 0.72), m)], pt(color), 0.02, 1)
    boxes('drawers', [(p(-0.245, 0, 0.29 + k * 0.125), (0.02, 0.68, 0.108), m) for k in range(5)], pt(color))
    boxes('drawer grips', [(p(-0.262, 0, 0.325 + k * 0.125), (0.018, 0.60, 0.018), m) for k in range(5)], pt('metal'))
    boxes('trolley mat', [(p(0, 0, 0.918), (0.42, 0.69, 0.012), m)], pt('rubber'))
    boxes('trolley tools', [(p(random.uniform(-0.12, 0.12), random.uniform(-0.28, 0.28), 0.94), (random.uniform(0.1, 0.26), 0.03, 0.025), m @ turned(random.uniform(0, 3))) for _ in range(6)], pt('metal'))
    beams('trolley wheels', [(p(a * 0.18, b * 0.30 - 0.02, 0.09), p(a * 0.18, b * 0.30 + 0.02, 0.09)) for a in (-1, 1) for b in (-1, 1)], 0.16, pt('rubber'), None, 10)
    beams('trolley handle', [(p(-0.15, 0.42, 0.85), p(0.15, 0.42, 0.85))], 0.03, pt('metal'), None, 6)


def workbench(x, y, z, turn, wide=2.6):
    """A work place that is used from -x: top, drawers, a board of tools, a lamp and devices."""
    m, p = at_place(x, y, z, turn)
    soft('bench top', [(p(0, 0, 0.90), (0.85, wide, 0.055), m)], pt('oak top'), 0.01, 1)
    beams('bench legs', [(p(a * 0.36, b * (wide / 2 - 0.08), 0), p(a * 0.36, b * (wide / 2 - 0.08), 0.88)) for a in (-1, 1) for b in (-1, 1)] + [(p(a * 0.36, -wide / 2 + 0.08, 0.2), p(a * 0.36, wide / 2 - 0.08, 0.2)) for a in (-1, 1)], 0.06, pt('grey metal'))
    soft('bench drawers', [(p(0.02, s * (wide / 2 - 0.38), 0.55), (0.66, 0.52, 0.60), m) for s in (-1, 1)], pt('blue metal'), 0.012, 1)
    boxes('bench fronts', [(p(-0.32, s * (wide / 2 - 0.38), 0.36 + k * 0.19), (0.02, 0.46, 0.165), m) for s in (-1, 1) for k in range(3)], pt('galley blue'))
    boxes('bench grips', [(p(-0.337, s * (wide / 2 - 0.38), 0.40 + k * 0.19), (0.018, 0.2, 0.02), m) for s in (-1, 1) for k in range(3)], pt('metal'))
    boxes('tool board', [(p(0.40, 0, 1.55), (0.025, wide - 0.1, 0.95), m)], pt('galley blue'))
    tools = []
    b = -wide / 2 + 0.18
    while b < wide / 2 - 0.15:
        for c in (1.80, 1.42):
            h = random.uniform(0.14, 0.30)
            tools.append((p(0.375, b, c - h / 2 + 0.12), (0.025, random.uniform(0.025, 0.06), h), m))
        b += random.uniform(0.10, 0.17)
    boxes('hung tools', tools[::2], pt('metal'))
    boxes('hung grips', tools[1::2], pt('red metal'))
    beams('bench lamp', [(p(0.38, -wide / 2 + 0.1, 2.0), p(0.38, -wide / 2 + 0.1, 2.12)), (p(0.38, wide / 2 - 0.1, 2.0), p(0.38, wide / 2 - 0.1, 2.12)), (p(0.38, -wide / 2 + 0.1, 2.12), p(0.0, -wide / 2 + 0.1, 2.12)), (p(0.38, wide / 2 - 0.1, 2.12), p(0.0, wide / 2 - 0.1, 2.12))], 0.03, pt('metal'))
    soft('bench light', [(p(-0.02, 0, 2.12), (0.12, wide - 0.1, 0.05), m)], pt('white metal'), 0.01, 1)
    # Measuring devices, a vice, small parts.
    y0 = random.uniform(-0.5, 0.2)
    soft('device', [(p(0.18, y0, 1.07), (0.32, 0.44, 0.27), m), (p(0.18, y0, 1.28), (0.28, 0.40, 0.14), m), (p(0.2, y0 + 0.62, 1.04), (0.28, 0.36, 0.20), m)], pt('white metal'), 0.015, 1)
    boxes('device face', [(p(0.016, y0 - 0.08, 1.09), (0.01, 0.22, 0.17), m), (p(0.056, y0 + 0.62, 1.06), (0.01, 0.20, 0.10), m)], pt('screen on'))
    beams('device knobs', [(p(0.0, y0 + 0.12 + 0.05 * (k % 2), 1.0 + 0.05 * k), p(0.022, y0 + 0.12 + 0.05 * (k % 2), 1.0 + 0.05 * k)) for k in range(4)], 0.025, pt('black'), None, 6)
    soft('vice', [(p(-0.28, wide / 2 - 0.35, 0.99), (0.20, 0.13, 0.12), m), (p(-0.42, wide / 2 - 0.35, 1.0), (0.05, 0.14, 0.10), m)], pt('blue metal'), 0.012, 1)
    boxes('small parts', [(p(random.uniform(-0.3, 0.0), random.uniform(-wide / 2 + 0.2, wide / 2 - 0.6), 0.95), (random.uniform(0.06, 0.2), random.uniform(0.06, 0.2), random.uniform(0.03, 0.09)), m) for _ in range(5)], pt('metal'))
    chair(*tuple(p(-0.78, random.uniform(-0.5, 0.5), 0))[:2], z, turn, 'cloth blue', stool=True)


def rack(x, y, z, turn, wide=2.7, high=4.2, levels=3):
    """A pallet rack with uprights, orange beams and goods. It looks towards -x."""
    m, p = at_place(x, y, z, turn)
    beams('rack posts', [(p(a * 0.48, b * wide / 2, 0), p(a * 0.48, b * wide / 2, high)) for a in (-1, 1) for b in (-1, 1)], 0.085, pt('blue metal'))
    beams('rack ties', [(p(-0.48, b * wide / 2, 0.3 + k * 0.9), p(0.48, b * wide / 2, 0.3 + (k + 1) * 0.9)) for b in (-1, 1) for k in range(int((high - 0.6) / 0.9))], 0.035, pt('blue metal'))
    for k in range(levels):
        c = 0.12 + k * (high - 0.3) / (levels - 0.35)
        boxes('rack beams', [(p(a * 0.48, 0, c), (0.05, wide - 0.08, 0.12), m) for a in (-1, 1)], pt('orange cloth'))
        boxes('rack boards', [(p(0, 0, c + 0.07), (0.95, wide - 0.1, 0.03), m)], pt('old plank'))
        b = -wide / 2 + 0.12
        room = (high - 0.3) / (levels - 0.35) - 0.35
        while b < wide / 2 - 0.45:
            w = random.uniform(0.45, 0.85)
            w = min(w, wide / 2 - 0.08 - b)
            h = random.uniform(0.35, max(0.4, min(room, 0.95)))
            kind = random.choice(('card', 'card', 'blue metal', 'grey metal', 'plank'))
            soft('rack goods', [(p(random.uniform(-0.08, 0.08), b + w / 2, c + 0.09 + h / 2), (0.8, w - 0.05, h), m)], pt(kind), 0.012, 1)
            boxes('rack tape', [(p(-0.02, b + w / 2, c + 0.09 + h / 2), (0.88, 0.07, h + 0.008), m)], pt('paper' if kind == 'card' else 'metal'))
            b += w


def quantise(path, whole=True):
    """Stores the corners of a model in fewer bytes; browsers read this form directly.

    With `whole` the places are packed too, and the file is zipped and called `.model`. Without
    it, the parts keep their own middles, so that the game can turn them."""
    import gzip
    import json
    import os
    import struct
    import numpy as np

    raw = open(path, 'rb').read()
    size = struct.unpack('<I', raw[12:16])[0]
    doc = json.loads(raw[20:20 + size])
    blob = raw[20 + size + 8:]
    kinds = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}
    parts = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

    def read(i):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        n = parts[a['type']]
        return np.frombuffer(blob, kinds[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)

    out, views, accessors = bytearray(), [], []

    def write(data, kind, component, normal, target, extra=None):
        while len(out) % 4:
            out.append(0)
        wide = data.shape[1] * data.dtype.itemsize
        rows = data
        if target == 34962 and wide % 4:
            pad = np.zeros((len(data), (4 - wide % 4) // data.dtype.itemsize), data.dtype)
            rows = np.hstack([data, pad])
        view = {'buffer': 0, 'byteOffset': len(out), 'byteLength': rows.nbytes, 'target': target}
        if target == 34962:
            view['byteStride'] = rows.shape[1] * rows.dtype.itemsize
        out.extend(rows.tobytes())
        views.append(view)
        accessors.append({'bufferView': len(views) - 1, 'componentType': component, 'count': len(data), 'type': kind, **({'normalized': True} if normal else {}), **(extra or {})})
        return len(accessors) - 1

    for node in doc['nodes']:
        if 'mesh' not in node:
            continue
        for prim in doc['meshes'][node['mesh']]['primitives']:
            new = {}
            for key, i in prim['attributes'].items():
                data = read(i)
                if not whole and key == 'TEXCOORD_0':
                    continue
                if doc['accessors'][i]['componentType'] == 5123:
                    data = data / 65535.0
                if key == 'POSITION' and not whole:
                    new[key] = write(data.astype(np.float32), 'VEC3', 5126, False, 34962, {'min': data.min(0).tolist(), 'max': data.max(0).tolist()})
                elif key == 'POSITION':
                    low, high = data.min(0), data.max(0)
                    mid, half = (low + high) / 2, float((high - low).max() / 2)
                    q = np.round((data - mid) / half * 32767).astype(np.int16)
                    new[key] = write(q, 'VEC3', 5122, True, 34962, {'min': q.min(0).tolist(), 'max': q.max(0).tolist()})
                    node['translation'], node['scale'] = [float(v) for v in mid], [half] * 3
                    assert 'rotation' not in node
                elif key == 'NORMAL':
                    new[key] = write(np.round(data * 127).astype(np.int8), 'VEC3', 5120, True, 34962)
                elif key.startswith('COLOR') and not whole:
                    new[key] = write(np.round(np.clip(data[:, :3], 0, 1) * 65535).astype(np.uint16), 'VEC3', 5123, True, 34962)
                elif key.startswith('COLOR'):
                    # The root keeps dark colours apart; the game squares it again.
                    new[key] = write(np.round(np.sqrt(np.clip(data[:, :3], 0, 1)) * 255).astype(np.uint8), 'VEC3', 5121, True, 34962)
                elif key == 'TEXCOORD_0' and data.min() >= 0 and data.max() <= 1:
                    new[key] = write(np.round(data * 65535).astype(np.uint16), 'VEC2', 5123, True, 34962)
                elif key == 'TEXCOORD_0':
                    new[key] = write(data.astype(np.float32), 'VEC2', 5126, False, 34962)
            index = read(prim['indices'])
            small = index.max() < 65535
            prim['indices'] = write(index.astype(np.uint16 if small else np.uint32), 'SCALAR', 5123 if small else 5125, False, 34963)
            prim['attributes'] = new
    while len(out) % 4:
        out.append(0)
    doc['bufferViews'], doc['accessors'], doc['buffers'] = views, accessors, [{'byteLength': len(out)}]
    doc['extensionsUsed'] = doc['extensionsRequired'] = ['KHR_mesh_quantization']
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    body = struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
    file = struct.pack('<III', 0x46546C67, 2, 12 + len(body)) + body
    if not whole:
        open(path, 'wb').write(file)
        return
    os.remove(path)
    open(path.replace('.glb', '.model'), 'wb').write(gzip.compress(file, 9, mtime=0))
