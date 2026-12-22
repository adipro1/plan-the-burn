"""The launch site: pad, trench, tower, masts, tanks, roads, scrub and a lagoon in front."""
import math
import random

from lib import *
from mathutils import Matrix, Vector

DECK = 5.2  # height of the top of the pad
MOUNT = DECK + 1.6  # the nozzles of the rocket end here


def concrete(n, wet=0.0):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    big, small = n.noise(at, 0.22, 7, 0.65), n.noise(at, 3.2, 8, 0.7)
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    joint = lambda axis: n.span(n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', n.math('DIVIDE', p.outputs[axis], 3.0)), 0.5)), 0.488, 0.495)
    joints = n.math('MAXIMUM', joint(0), joint(1))
    color = n.mix(n.span(big, 0.35, 0.65), (0.25, 0.235, 0.21), (0.13, 0.122, 0.112))
    color = n.mix(n.span(small, 0.5, 0.8, 0, 0.5), color, (0.06, 0.055, 0.05))
    color = n.mix(n.math('MULTIPLY', joints, 0.7), color, (0.03, 0.03, 0.03))
    puddle = n.span(big, 0.5, 0.42) if wet else 0.0
    rough = n.mix(puddle, (0.8,) * 3, (0.06,) * 3) if wet else 0.85
    if wet:
        color = n.mix(n.math('MULTIPLY', puddle, 0.65), color, (0.02, 0.02, 0.022))
    height = n.math('MULTIPLY_ADD', small, 0.5, n.math('MULTIPLY', joints, -0.6))
    return principled(n, color, rough, 0, n.bump(height, 0.02, n.math('SUBTRACT', 1.0, puddle) if wet else 1.0))


def rusty(n, color):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    wear = n.noise(at, 1.3, 9, 0.7)
    return principled(n, n.mix(n.span(wear, 0.54, 0.7, 0, 0.8), color, (0.16, 0.07, 0.03)), 0.6, 0.2, n.bump(wear, 0.01))


def burnt(n, color):
    """Steel paint near the flames: soot, runs of rust, scratches, and water on it."""
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    runs = n.noise(n.stretch(at, (7, 7, 0.9)), 1.0, 8, 0.7)
    spots, soot, grain = n.noise(at, 5.0, 10, 0.75), n.noise(at, 0.9, 6, 0.6), n.noise(at, 60, 4, 0.7)
    paint = n.mix(n.span(soot, 0.4, 0.62, 0, 0.85), color, (0.022, 0.02, 0.019))
    paint = n.mix(n.math('MULTIPLY', n.span(runs, 0.54, 0.7), 0.7), paint, (0.13, 0.05, 0.02))
    paint = n.mix(n.span(spots, 0.6, 0.66), paint, (0.07, 0.03, 0.016))
    drops = n.span(n.noise(at, 30, 3), 0.6, 0.68)
    height = n.math('MULTIPLY_ADD', grain, 0.12, n.math('MULTIPLY_ADD', drops, 0.35, n.math('MULTIPLY', spots, -0.5)))
    return principled(n, paint, n.span(spots, 0.35, 0.65, 0.22, 0.6), 0.25, n.bump(height, 0.012))


def tower(parent):
    """A square lattice tower with floors, stairs, railings, pipes and lamps."""
    grey = material('tower paint', lambda n: rusty(n, (0.34, 0.345, 0.35)))
    dark = material('grating', lambda n: rusty(n, (0.09, 0.092, 0.095)))
    pale = material('pipe paint', lambda n: rusty(n, (0.62, 0.62, 0.6)))
    g = empty('tower', parent, (-11.5, 4.5, 0))
    S, FLOOR, COUNT = 3.0, 4.2, 13
    top = FLOOR * COUNT
    corners = [(-S, -S), (S, -S), (S, S), (-S, S)]
    legs, braces, rails, floors, steps = [], [], [], [], []
    for i, (x, y) in enumerate(corners):
        legs.append(((x, y, 0), (x, y, top + 2)))
        u, v = corners[(i + 1) % 4]
        for f in range(COUNT):
            z = f * FLOOR
            braces.append(((x, y, z + FLOOR), (u, v, z + FLOOR), 0.26))
            mx, my = (x + u) / 2, (y + v) / 2
            braces += [((x, y, z), (mx, my, z + FLOOR), 0.14), ((u, v, z), (mx, my, z + FLOOR), 0.14)]
            braces.append((((x + mx) / 2, (y + my) / 2, z + FLOOR / 2), ((u + mx) / 2, (v + my) / 2, z + FLOOR / 2), 0.09))
            out = 1.28
            for h in (0.55, 1.1):
                rails.append(((x * out, y * out, z + FLOOR + h), (u * out, v * out, z + FLOOR + h), 0.05))
            for k in range(6):
                a = k / 5
                px, py = (x + (u - x) * a) * out, (y + (v - y) * a) * out
                rails.append(((px, py, z + FLOOR), (px, py, z + FLOOR + 1.1), 0.05))
    for f in range(1, COUNT + 1):
        floors.append(((0, 0, f * FLOOR + 0.05), (S * 2.6, S * 2.6, 0.1)))
        side = 1 if f % 2 else -1
        for k in range(13):
            steps.append(((side * (-1.7 + k * 0.28), -1.6 * side, (f - 1) * FLOOR + 0.35 + k * 0.32), (0.32, 0.95, 0.05)))
    beams('legs', legs, 0.42, grey, g)
    beams('braces', braces, 0.14, grey, g)
    beams('rails', rails, 0.05, pale, g)
    boxes('floors', floors, dark, g)
    boxes('steps', steps, dark, g)
    boxes('lift', [((1.5, 1.5, top / 2), (1.9, 1.9, top))], material('lift', lambda n: rusty(n, (0.2, 0.2, 0.205))), g)
    for k, (x, y, r) in enumerate(((3.4, -1.9, 0.17), (3.4, -1.4, 0.11), (3.4, -0.9, 0.2), (-3.4, 0.5, 0.14), (3.4, 0.2, 0.09))):
        beams(f'riser {k}', [((x, y, 0), (x, y, top - 4 * k))], r * 2, pale, g, 16)
    beams('top mast', [((0, 0, top), (0, 0, top + 15))], 0.35, grey, g, 10)
    beams('crane', [((-4, 0, top + 2.6), (4.6, -1.2, top + 3.0), 0.5), ((0, 0, top + 6), (4.6, -1.2, top + 3.0), 0.12), ((0, 0, top + 6), (-4, 0, top + 2.6), 0.12)], 0.4, grey, g)
    lamp = material('lamp', lambda n: n.add('ShaderNodeEmission', {'Color': (1, 0.72, 0.42), 'Strength': 24.0}))
    boxes('lamps', [((x * 1.2, y * 1.2, f * FLOOR + 3.4), (0.3, 0.3, 0.16)) for f in range(1, COUNT, 2) for x, y in corners[:2]], lamp, g)
    red = material('red lamp', lambda n: n.add('ShaderNodeEmission', {'Color': (1, 0.03, 0.01), 'Strength': 60.0}))
    boxes('red lamps', [((0, 0, top + 15.1), (0.4, 0.4, 0.4)), ((4.6, -1.2, top + 3.4), (0.3, 0.3, 0.3))], red, g)
    # Arms that reach the rocket. They swing away at lift-off.
    arms = []
    for z, reach in ((16.6, 6.6), (31.8, 6.6), (39.5, 6.2)):
        arm = empty(f'arm {z}', g, (S, -S * 0.6, z))
        direction = Vector((11.5 - S, -4.5 + S * 0.6, 0))
        direction = direction.normalized() * (direction.length - 2.35)
        side = Vector((-direction.y, direction.x, 0)).normalized() * 0.55
        up = Vector((0, 0, 1.3))
        parts = []
        for s in (-1, 1):
            for h in (Vector(), up):
                parts.append((side * s + h, direction + side * s + h, 0.13))
        for k in range(8):
            a, b = direction * (k / 8), direction * ((k + 1) / 8)
            for s in (-1, 1):
                parts += [(a + side * s, b + side * s + up, 0.07), (a + side * s, a + side * s + up, 0.07)]
            parts.append((a + side, b - side, 0.06))
        beams(f'arm {z} frame', parts, 0.1, grey, arm)
        end = direction
        boxes(f'arm {z} plate', [(end + up / 2, (0.35, 1.3, 1.5), direction.to_track_quat('X', 'Z').to_matrix())], pale, arm, 0.04)
        for k in range(3):
            pipe(f'hose {z} {k}', [Vector((0, 0, 0.3 + k * 0.3)), direction * 0.4 + Vector((0, 0, -0.5 + k * 0.25)), direction * 0.8 + Vector((0, 0, -0.25 + k * 0.3)), end + Vector((0, 0, 0.4 + k * 0.25))], 0.07, material('hose', lambda n: principled(n, (0.03, 0.03, 0.03), 0.6)), arm, 4)
        arms.append(arm)
    return g, arms


def deck(parent=None, wet=False):
    """The pad with its opening, the mount with hold-down clamps, water pipes and the trench."""
    g = empty('deck', parent)
    stone = material('wet concrete' if wet else 'concrete', lambda n: concrete(n, wet))
    dark = material('grating', lambda n: rusty(n, (0.09, 0.092, 0.095)))
    if wet:
        grey, pale = material('burnt paint', lambda n: burnt(n, (0.20, 0.20, 0.195))), material('burnt pipe', lambda n: burnt(n, (0.36, 0.35, 0.33)))
    else:
        grey, pale = material('tower paint', lambda n: rusty(n, (0.34, 0.345, 0.35))), material('pipe paint', lambda n: rusty(n, (0.62, 0.62, 0.6)))
    hole = 3.0
    W, D = 13.0, 11.0
    # Four slabs around the opening; the trench runs through below, along x.
    boxes('slabs', [((0, -(D + hole) / 2, DECK / 2), (2 * W, D - hole, DECK)), ((0, (D + hole) / 2, DECK / 2), (2 * W, D - hole, DECK)),
                    ((-(W + hole) / 2, 0, DECK - 0.6), (W - hole, 2 * hole, 1.2)), ((W / 2 + hole / 2, 0, DECK - 0.6), (W - hole, 2 * hole, 1.2))], stone, g, 0.06)
    # The deflector: a steel ridge that turns the flames to both sides.
    bm = bmesh.new()
    rows = []
    for k in range(-14, 15):
        x = k / 14 * 9
        z = max(0.05, 3.4 * (1 - abs(k) / 14) ** 1.8)
        rows.append((bm.verts.new((x, -hole, z)), bm.verts.new((x, hole, z))))
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], b[0], b[1], a[1]))
    link('deflector', bm, dark, g, True)
    # Mount: ring, legs, four clamps.
    lathe('mount ring', [(2.35, DECK + 0.65), (3.1, DECK + 0.65), (3.1, DECK + 1.15), (2.35, DECK + 1.15), (2.35, DECK + 0.65)], grey, g, 96, False)
    legs = [((2.75 * math.cos(a), 2.75 * math.sin(a), DECK + 0.7), (3.6 * math.cos(a), 3.6 * math.sin(a), DECK), 0.45) for a in [k * math.pi / 4 + 0.39 for k in range(8)]]
    beams('mount legs', legs, 0.4, grey, g)
    if wet:
        turn = lambda a: Matrix.Rotation(a, 3, 'Z')
        ring = [k * math.pi / 40 for k in range(80)]
        boxes('ring flanges', [((3.12 * math.cos(a), 3.12 * math.sin(a), DECK + h), (0.10, 0.25, 0.035), turn(a)) for a in ring for h in (0.68, 1.12)], grey, g)
        beams('ring bolts', [((3.09 * math.cos(a), 3.09 * math.sin(a), DECK + h), (3.145 * math.cos(a), 3.145 * math.sin(a), DECK + h)) for a in ring for h in (0.78, 1.02)], 0.055, pale, g, 6)
        boxes('ring ribs', [((3.15 * math.cos(a), 3.15 * math.sin(a), DECK + 0.9), (0.12, 0.04, 0.46), turn(a)) for a in ring[::5]], grey, g)
        for k, h in enumerate((0.72, 0.9)):
            lathe(f'cable {k}', [(3.2 + 0.03 * math.cos(t), DECK + h + 0.03 * math.sin(t)) for t in [i * math.pi / 5 for i in range(11)]], dark, g, 96)
    clamps = []
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        c = empty(f'clamp {k}', g, (2.95 * math.cos(a), 2.95 * math.sin(a), DECK + 1.1))
        c.rotation_euler = (0, 0, a)
        boxes(f'clamp {k} parts', [((0, 0, 0.9), (0.5, 0.75, 1.9)), ((-0.45, 0, 1.95), (0.9, 0.5, 0.45)), ((0.35, 0, 0.35), (0.7, 0.95, 0.7))], grey, c, 0.025 if wet else 0.06)
        if wet:
            boxes(f'clamp {k} plates', [((0, s * 0.385, 0.95), (0.40, 0.03, 1.5)) for s in (-1, 1)] + [((0.26, 0, 0.8 + 0.3 * i), (0.05, 0.72, 0.04)) for i in range(4)], grey, c, 0.008)
            beams(f'clamp {k} bolts', [((x, s * 0.39, z), (x, s * 0.42, z)) for s in (-1, 1) for x in (-0.15, 0.15) for z in (0.3, 0.6, 0.9, 1.2, 1.5)], 0.05, pale, c, 6)
            for s in (-1, 1):
                pipe(f'clamp {k} hose {s}', [(0.62, s * 0.4, 0.3), (0.5, s * 0.5, 0.9), (0.1, s * 0.46, 1.5), (-0.4, s * 0.3, 1.85)], 0.028, dark, c)
        beams(f'clamp {k} ram', [((0.8, 0.28, 0.1), (0.1, 0.28, 1.7)), ((0.8, -0.28, 0.1), (0.1, -0.28, 1.7))], 0.13, pale, c, 12)
        clamps.append(c)
    # Water pipes with nozzles around the opening.
    lathe('water ring', [(3.95 + 0.17 * math.cos(t), DECK + 0.35 + 0.17 * math.sin(t)) for t in [k * math.pi / 8 for k in range(17)]], pale, g, 96)
    jets = [((3.95 * math.cos(a), 3.95 * math.sin(a), DECK + 0.4), (3.3 * math.cos(a), 3.3 * math.sin(a), DECK + 0.8)) for a in [k * math.pi / 10 for k in range(20)]]
    beams('water jets', jets, 0.13, dark, g, 10)
    pipe('water main', [(12.5, -7, DECK + 0.4), (8, -6.5, DECK + 0.4), (5.2, -4, DECK + 0.4), (3.6, -1.8, DECK + 0.35)], 0.3, pale, g)
    pipe('water main 2', [(12.5, 7, DECK + 0.4), (8, 6.5, DECK + 0.4), (5.2, 4, DECK + 0.4), (3.6, 1.8, DECK + 0.35)], 0.3, pale, g)
    # Edge railings and small boxes everywhere people work.
    rail = []
    for y in (-10.7, 10.7):
        for h in (0.55, 1.1):
            rail.append(((-W + 0.3, y, DECK + h), (W - 0.3, y, DECK + h)))
        rail += [((-W + 0.3 + k * 1.52, y, DECK), (-W + 0.3 + k * 1.52, y, DECK + 1.1)) for k in range(18)]
    beams('deck rails', rail, 0.06, pale, g)
    random.seed(2)
    boxes('cabinets', [((random.uniform(5, 11.5), random.choice((-1, 1)) * random.uniform(8, 9.8), DECK + 0.7), (random.uniform(0.6, 1.5), 0.7, 1.4)) for _ in range(9)], pale, g, 0.03)
    return g, clamps


def site(parent=None):
    """Everything around the pad, seen from far away."""
    random.seed(12)
    g = empty('site', parent)
    grey = material('tower paint', lambda n: rusty(n, (0.34, 0.345, 0.35)))
    white = material('tank paint', lambda n: principled(n, n.mix(n.span(n.noise(n.stretch(n.add('ShaderNodeTexCoord').outputs['Object'], (1, 1, 0.12)), 0.7, 7), 0.45, 0.75, 0, 0.5), (0.6, 0.6, 0.58), (0.3, 0.27, 0.24)), 0.5))
    stone = material('concrete', lambda n: concrete(n))
    # Four lightning masts with their wires.
    masts, wires = [], []
    for x, y in ((-36, -22), (36, -22), (-36, 26), (36, 26)):
        for f in range(16):
            z0, z1 = f * 4.6, (f + 1) * 4.6
            w0, w1 = 1.7 * (1 - z0 / 95), 1.7 * (1 - z1 / 95)
            c0 = [(x + sx * w0, y + sy * w0, z0) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            c1 = [(x + sx * w1, y + sy * w1, z1) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for i in range(4):
                masts += [(c0[i], c1[i], 0.2), (c0[i], c1[(i + 1) % 4], 0.08), (c1[i], c1[(i + 1) % 4], 0.08)]
        masts.append(((x, y, 73), (x, y, 88), 0.18))
        wires.append((x, y, 87))
    beams('masts', masts, 0.12, grey, g)
    for a, b in ((0, 1), (2, 3), (0, 2), (1, 3)):
        p, q = Vector(wires[a]), Vector(wires[b])
        pipe(f'wire {a}{b}', [p, (p + q) / 2 - Vector((0, 0, 5)), q], 0.05, grey, g, 2)
    # Water tower, round and long tanks, buildings, vehicles.
    def bowl(z):
        """Radius of the water tower at height z."""
        ball = math.sqrt(max(0, 1 - ((z - 51) / 7.0) ** 2)) * 6.3
        return max(ball, 1.5 + 2.6 * max(0, 1 - abs(z - 44.2) / 4) ** 2 if z < 51 else 0)
    lathe('water tower', [(bowl(z), z) for z in [58 - 16 * (1 - math.cos(k / 40 * math.pi)) / 2 for k in range(41)]] + [(1.5, 0)], white, g, 128).location = (71, 48, 0)
    lathe('gas ball', [(8 * math.sin(t * math.pi / 64), 10 - 8 * math.cos(t * math.pi / 64)) for t in range(65)], white, g, 128).location = (-86, 60, 0)
    beams('ball legs', [((-86 + 7.4 * math.cos(a), 60 + 7.4 * math.sin(a), 0), (-86 + 7.4 * math.cos(a), 60 + 7.4 * math.sin(a), 10)) for a in [k * math.pi / 5 for k in range(10)]], 0.5, white, g, 12)
    for k in range(4):
        beams(f'tank {k}', [((-70 + k * 7, 38, 4), (-70 + k * 7, 58, 4))], 4.4, white, g, 32)
    boxes('hangar', [((118, 95, 9), (46, 30, 18)), ((118, 95, 19), (47, 31, 1)), ((92, 110, 4), (12, 20, 8)), ((-128, 130, 5), (40, 16, 10))], white, g)
    boxes('hall', [((-900, 2500, 25), (260, 120, 50)), ((1300, 2400, 18), (300, 100, 36))], material('hall', lambda n: principled(n, (0.32, 0.35, 0.4), 0.8)), g)
    boxes('vehicles', [((x, -26 + random.uniform(-2, 2), 1.2), (random.uniform(4, 8), 2.3, 2.2)) for x in (-62, -52, 48, 57, 66)] + [((x, -27, 2.6), (2, 2.2, 1.2)) for x in (-60, 50, 59)], white, g, 0.2)
    lamp = material('lamp', lambda n: n.add('ShaderNodeEmission', {'Color': (1, 0.72, 0.42), 'Strength': 24.0}))
    boxes('floodlights', [((x, -30, 14), (1.2, 0.5, 0.7)) for x in (-48, -24, 24, 48, 80)], lamp, g)
    beams('light poles', [((x, -30, 0), (x, -30, 14)) for x in (-48, -24, 24, 48, 80)], 0.25, grey, g)
    # Land: a low bank with scrub, sand and a road.
    size = 7000
    def soil(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        a, b = n.noise(at, 0.02, 8, 0.65), n.noise(at, 0.5, 8, 0.7)
        color = n.mix(n.span(a, 0.4, 0.6), (0.055, 0.06, 0.025), (0.16, 0.13, 0.085))
        return principled(n, n.mix(n.span(b, 0.4, 0.7, 0, 0.6), color, (0.03, 0.032, 0.014)), 0.95, 0, n.bump(b, 0.4))
    land = material('soil', soil)
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-size, -52, 0), (size, -52, 0), (size, 2600, 0), (-size, 2600, 0), (-size, -64, -2), (size, -64, -2))]
    bm.faces.new(vs[:4]); bm.faces.new((vs[4], vs[5], vs[1], vs[0]))
    link('land', bm, land, g)
    boxes('apron', [((0, 0, 0.02), (110, 64, 0.06)), ((0, -31, 0.03), (900, 7, 0.08))], stone, g)
    leaf = material('scrub', lambda n: principled(n, n.mix(n.add('ShaderNodeObjectInfo').outputs['Random'], (0.035, 0.05, 0.015), (0.10, 0.10, 0.035)), 0.9))
    kinds = []
    for k in range(5):
        bm = bmesh.new()
        for _ in range(150):
            a, r = random.uniform(0, 6.28), random.random() ** 0.5
            p = Vector((r * math.cos(a), r * math.sin(a), 0))
            tip = p * 1.35 + Vector((random.uniform(-0.2, 0.2), random.uniform(-0.2, 0.2), (1.25 - 0.8 * r) * random.uniform(0.6, 1.3)))
            side = Vector((-math.sin(a * 3), math.cos(a * 3), 0)) * 0.05
            bm.faces.new([bm.verts.new(p - side), bm.verts.new(p + side), bm.verts.new(tip)])
        o = link(f'bush {k}', bm, leaf)
        kinds.append(o.data)
        bpy.data.objects.remove(o)
    for i in range(4200):
        y = -53 + abs(random.gauss(0, 7)) if i < 2800 else random.uniform(70, 900)
        o = bpy.data.objects.new('bush', random.choice(kinds))
        scene_link(o, g)
        o.location = (random.uniform(-190, 190) * (1 + max(y, 0) / 700), y, 0)
        s = random.uniform(0.7, 2.0) * (1 if i < 2800 else 2.6)
        o.scale, o.rotation_euler = (s * 1.3, s * 1.3, s), (0, 0, random.uniform(0, 6.28))
    return g


def scene_link(obj, parent):
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent


def lagoon(parent=None, near=-1400):
    def water(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        calm = n.noise(n.stretch(at, (0.35, 1, 1)), 0.5, 4)
        ripples = n.noise(n.stretch(at, (0.5, 1, 1)), 2.6, 4)
        gust = n.span(n.noise(n.stretch(at, (0.2, 1, 1)), 0.03, 3), 0.4, 0.65, 0.25, 1)
        return principled(n, (0.012, 0.02, 0.022), 0.04, 0, n.bump(n.math('MULTIPLY', n.math('MULTIPLY_ADD', calm, 1.0, n.math('MULTIPLY', ripples, 0.25)), gust), 0.05, 1.0), ior=1.33)
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((-7000, near, -0.9), (7000, near, -0.9), (7000, -56, -0.9), (-7000, -56, -0.9))]
    bm.faces.new(vs)
    return link('lagoon', bm, material('water', water), parent)
