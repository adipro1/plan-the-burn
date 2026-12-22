"""The booster and the spacecraft. Both are invented; no real rocket is copied."""
import math
import random



from lib import *
from mathutils import Matrix, Vector

RADIUS = 1.85
BOOSTER = 31.0  # height of the top of the interstage
CRAFT_AT = 28.6  # where the craft sits inside it


def paint(n, soot=True, frost=True):
    """Satin white paint with seams, rivets, streaks, frost on the cold tank and soot below."""
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    x, y, z = p.outputs[0], p.outputs[1], p.outputs[2]
    turn = n.math('DIVIDE', n.math('ARCTAN2', y, x), 2 * math.pi)
    # Barrel sections 2.45 m tall, each of six plates, shifted from ring to ring.
    level = n.math('DIVIDE', z, 2.45)
    row = n.math('FLOOR', level)
    across = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', level), 0.5))
    ring = n.span(across, 0.4945, 0.498)
    plate = n.math('MULTIPLY_ADD', turn, 6.0, n.math('MULTIPLY', row, 0.37))
    side = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', plate), 0.5))
    upright = n.span(side, 0.496, 0.4985)
    seam = n.math('MAXIMUM', ring, upright)
    # Two rows of rivets along every ring seam.
    dots = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', n.math('MULTIPLY', turn, 168.0)), 0.5))
    line = n.math('ABSOLUTE', n.math('SUBTRACT', across, 0.482))
    rivet = n.math('MULTIPLY', n.span(dots, 0.22, 0.1), n.span(line, 0.0062, 0.003))
    wave = n.noise(n.stretch(at, (1, 1, 0.6)), 0.55, 2)
    fine = n.noise(at, 9, 6)
    streak = n.noise(n.stretch(at, (2.4, 2.4, 0.09)), 1.7, 7, 0.65)
    shade = n.add('ShaderNodeTexWhiteNoise', {'Vector': n.add('ShaderNodeCombineXYZ', {0: n.math('FLOOR', plate), 1: row}).outputs[0]}).outputs[0]

    color = n.mix(n.math('MULTIPLY', shade, 0.32), (0.80, 0.795, 0.775), (0.68, 0.68, 0.67))
    color = n.mix(n.span(streak, 0.55, 0.85, 0, 0.5), color, (0.45, 0.42, 0.38))
    color = n.mix(n.math('MULTIPLY', seam, 0.75), color, (0.13, 0.13, 0.13))
    rough = n.span(fine, 0.3, 0.75, 0.24, 0.46)
    height = n.math('MULTIPLY_ADD', wave, 0.55, n.math('MULTIPLY_ADD', seam, -0.35, n.math('MULTIPLY', rivet, 0.16)))
    if frost:
        cold = n.math('MULTIPLY', n.span(z, 7.0, 8.0), n.span(z, 19.5, 17.5))
        patch = n.noise(n.stretch(at, (1, 1, 0.45)), 2.6, 9, 0.7)
        ice = n.math('MULTIPLY', cold, n.span(patch, 0.4, 0.58))
        color = n.mix(n.math('MULTIPLY', ice, 0.85), color, (0.9, 0.94, 0.97))
        rough = n.mix(ice, rough, (0.85, 0.85, 0.85))
        height = n.math('ADD', height, n.math('MULTIPLY', ice, n.math('MULTIPLY', n.noise(at, 22, 5), 0.35)))
    if soot:
        smut = n.math('MULTIPLY', n.span(n.math('MULTIPLY_ADD', streak, 5.0, z), 6.0, 2.6), 0.9)
        color = n.mix(smut, color, (0.05, 0.046, 0.043))
    return principled(n, color, rough, 0, n.bump(height, 0.03, 0.75), coat_weight=0.25, coat_roughness=0.18)


def black(n):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    weave = n.noise(at, 30, 6)
    return principled(n, n.mix(weave, (0.012, 0.012, 0.013), (0.035, 0.034, 0.034)), n.span(weave, 0.3, 0.7, 0.35, 0.6), 0, n.bump(weave, 0.004))


def steel(n, color=(0.32, 0.31, 0.3), low=0.25, high=0.5):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    grain = n.noise(at, 7, 8, 0.65)
    return principled(n, n.mix(n.span(grain, 0.35, 0.7), color, tuple(c * 0.55 for c in color)), n.span(grain, 0.3, 0.7, low, high), 1, n.bump(grain, 0.003))


def bell_metal(n):
    """Cooling channels down the bell, blued by heat towards the throat."""
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    turn = n.math('ARCTAN2', p.outputs[1], p.outputs[0])
    tubes = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', turn, 44.0)))
    grain = n.noise(at, 9, 7)
    heat = n.span(p.outputs[2], -0.25, -1.1)
    color = n.mix(heat, (0.42, 0.27, 0.17), (0.25, 0.245, 0.25))
    color = n.mix(n.span(grain, 0.5, 0.75, 0, 0.6), color, (0.1, 0.09, 0.085))
    return principled(n, color, n.span(grain, 0.3, 0.7, 0.2, 0.42), 1, n.bump(tubes, 0.012, 0.8))


def quilt(n, color=(0.62, 0.6, 0.56), metal=0.0):
    """Heat blanket: soft squares, stitched at the seams."""
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    creases = n.noise(at, 6, 6, 0.6, 0.6)
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    pads = n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', p.outputs[0], 7.5))), n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', p.outputs[1], 7.5))))
    height = n.math('ADD', n.math('POWER', pads, 0.35), n.math('MULTIPLY', creases, 0.7))
    return principled(n, n.mix(creases, color, tuple(c * 0.5 for c in color)), 0.6, metal, n.bump(height, 0.05, 0.9))


def foil(n, color=(0.95, 0.60, 0.22)):
    """Crinkled gold foil, as real spacecraft wear against heat."""
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    v = n.add('ShaderNodeTexVoronoi', {'Vector': n.add('ShaderNodeVectorMath', {0: at, 1: n.add('ShaderNodeTexNoise', {'Vector': at, 'Scale': 3.0}).outputs[1]}, operation='ADD').outputs[0], 'Scale': 7.0}, feature='F1').outputs[0]
    fine = n.noise(at, 18, 5, 0.6, 1.0)
    height = n.math('MULTIPLY_ADD', v, 1.0, n.math('MULTIPLY', fine, 0.45))
    return principled(n, color, n.span(fine, 0.3, 0.7, 0.12, 0.3), 1, n.bump(height, 0.05, 0.8))


def nozzle(name, size, parent, at, mat, inner):
    group = empty(name, parent, at)
    outside, inside = [], []
    for i in range(25):
        s = i / 24
        r = 0.3 + 0.7 * (1 - (1 - s) ** 1.9)
        outside.append((r * size, -s * 1.75 * size))
        inside.append(((r - 0.035) * size, -s * 1.75 * size))
    outside.append((1.03 * size, -1.75 * size))
    outside.append((1.03 * size, -1.79 * size))
    outside.append((0.965 * size, -1.79 * size))
    lathe(name + ' bell', outside, mat, group, 96)
    lathe(name + ' inside', inside + [(0.965 * size, -1.79 * size)], inner, group, 64)
    lathe(name + ' chamber', rounded([(0.3 * size, 0), (0.26 * size, 0.1 * size), (0.38 * size, 0.33 * size), (0.4 * size, 0.6 * size), (0.3 * size, 0.79 * size), (0, 0.86 * size)], 6), mat, group, 48)
    for z in (-0.55, -1.0, -1.4):
        s = -z / 1.75
        r = (0.3 + 0.7 * (1 - (1 - s) ** 1.9)) * size
        lathe(f'{name} hoop {z}', [(r, z * size - 0.02), (r + 0.03, z * size - 0.015), (r + 0.03, z * size + 0.015), (r, z * size + 0.02)], mat, group, 64)
    return group


def booster(parent=None):
    """Returns the group and the list of its nozzles. The nozzle exits are near z = 0."""
    random.seed(4)
    body = empty('booster', parent)
    white = material('paint', paint)
    dark = material('carbon', black)
    metal = material('steel', steel)
    bell = material('bell', bell_metal)
    inner = material('bell inside', lambda n: steel(n, (0.16, 0.15, 0.15), 0.4, 0.7))
    blanket = material('blanket', lambda n: quilt(n, (0.33, 0.31, 0.29)))
    base = 2.0
    top = 27.4
    lathe('tank', [(RADIUS, base), (RADIUS, top)], white, body, 192)
    # Interstage, open at the top so its inside shows when the craft has left.
    lathe('interstage', [(RADIUS + 0.004, top), (RADIUS + 0.03, top + 0.05), (RADIUS + 0.03, BOOSTER - 0.08), (RADIUS + 0.045, BOOSTER - 0.07), (RADIUS + 0.045, BOOSTER), (RADIUS - 0.09, BOOSTER), (RADIUS - 0.09, top + 0.1)], dark, body, 192)
    lathe('dome', [(RADIUS - 0.1, top + 0.1), (1.5, top + 0.55), (0.9, top + 0.9), (0.3, top + 1.02), (0, top + 1.03)], material('scorched', lambda n: quilt(n, (0.5, 0.36, 0.2), 0.7)), body, 96)
    ribs = []
    for i in range(24):
        a = i / 24 * 2 * math.pi
        ribs.append(((math.cos(a) * 1.73, math.sin(a) * 1.73, top + 1.9), (0.07, 0.05, 3.2), Matrix.Rotation(a, 3, 'Z')))
    boxes('ribs', ribs, metal, body)
    for z in (top + 1.0, top + 2.0, top + 2.9):
        lathe(f'frame {z}', [(1.76, z), (1.64, z), (1.64, z + 0.07), (1.76, z + 0.07)], metal, body, 96, smooth=False)
    for i in range(7):
        a = random.uniform(0, 6.28)
        pipe(f'wire {i}', [(1.66 * math.cos(a), 1.66 * math.sin(a), top + 0.6), (1.6 * math.cos(a + 0.12), 1.6 * math.sin(a + 0.12), top + 1.6), (1.63 * math.cos(a + 0.05), 1.63 * math.sin(a + 0.05), top + 3.0)], 0.025, dark, body, 3)

    # Engine section: skirt, heat shield, nine engines and their plumbing.
    lathe('skirt', [(RADIUS + 0.001, base + 1.7), (RADIUS + 0.05, base + 1.65), (RADIUS + 0.05, base - 0.25), (RADIUS - 0.05, base - 0.32)], dark, body, 192)
    for z in (base + 1.5, base + 0.1):
        lathe(f'band {z}', [(RADIUS + 0.05, z), (RADIUS + 0.085, z + 0.01), (RADIUS + 0.085, z + 0.1), (RADIUS + 0.05, z + 0.11)], metal, body, 128)
    lathe('heat shield', [(RADIUS - 0.05, base - 0.3), (1.2, base - 0.22), (0, base - 0.2)], blanket, body, 96)
    nozzles = []
    spots = [(0, 0)] + [(1.2 * math.cos(i * math.pi / 4 + 0.39), 1.2 * math.sin(i * math.pi / 4 + 0.39)) for i in range(8)]
    for i, (x, y) in enumerate(spots):
        nozzles.append(nozzle(f'engine {i}', 0.44, body, (x, y, base - 0.62), bell, inner))
        a = math.atan2(y, x) if i else 0.7
        pipe(f'exhaust {i}', [(x, y, base - 0.2), (x + 0.3 * math.cos(a + 1.6), y + 0.3 * math.sin(a + 1.6), base - 0.45), (x + 0.38 * math.cos(a + 1.3), y + 0.38 * math.sin(a + 1.3), base - 0.95)], 0.055, metal, body, 4)
        pipe(f'feed {i}', [(x * 0.75, y * 0.75, base - 0.15), (x * 0.8 + 0.12, y * 0.8, base - 0.4), (x * 0.95, y * 0.95 + 0.08, base - 0.62)], 0.035, material('copper', lambda n: steel(n, (0.55, 0.3, 0.16), 0.2, 0.4)), body, 4)

    # Cable ducts, vents, thrusters and folded grid fins.
    for a, w in ((0.5, 0.24), (3.64, 0.17)):
        m = Matrix.Rotation(a, 3, 'Z')
        boxes(f'duct {a}', [(m @ Vector((RADIUS + 0.06, 0, (base + top) / 2 + 0.8)), (0.17, w, top - base - 1.8), m)], white, body, 0.03)
        boxes(f'clips {a}', [(m @ Vector((RADIUS + 0.075, 0, base + 2.6 + k * 1.225)), (0.19, w + 0.12, 0.09), m) for k in range(19)], metal, body, 0.01)
    for a in (1.3, 2.87, 4.44, 6.01):
        m = Matrix.Rotation(a, 3, 'Z')
        cells = []
        for k in range(8):
            cells.append((m @ Vector((RADIUS + 0.2, -0.6 + k * 0.171, top - 1.1)), (0.16, 0.025, 1.5), m))
        for k in range(10):
            cells.append((m @ Vector((RADIUS + 0.2, 0, top - 1.85 + k * 0.167)), (0.16, 1.22, 0.025), m))
        boxes(f'fin {a}', cells, metal, body)
        boxes(f'fin root {a}', [(m @ Vector((RADIUS + 0.1, 0, top - 0.22)), (0.3, 0.55, 0.34), m)], dark, body, 0.05)
        boxes(f'thruster {a}', [(m @ Matrix.Rotation(0.46, 3, 'Z') @ Vector((RADIUS + 0.07, 0, top + 0.9)), (0.2, 0.42, 0.55), m @ Matrix.Rotation(0.46, 3, 'Z'))], white, body, 0.05)
    for a, z in ((2.1, 9), (2.1, 16.2), (5.2, 9), (5.2, 22.5), (1.0, 22.5)):
        m = Matrix.Rotation(a, 3, 'Z')
        boxes(f'hatch {a} {z}', [(m @ Vector((RADIUS + 0.004, 0, z)), (0.05, 0.62, 0.86), m)], white, body, 0.02)
        boxes(f'hatch bolts {a} {z}', [(m @ Vector((RADIUS + 0.03, y, z + v)), (0.03, 0.03, 0.03), m) for y in (-0.26, 0, 0.26) for v in (-0.38, 0, 0.38)], metal, body)
    # Roll marks, the way real rockets carry them for the cameras.
    for i in range(4):
        a = i * math.pi / 2 + 0.2
        lathe(f'mark {i}', [(RADIUS + 0.006, 20.2), (RADIUS + 0.006, 21.4)], dark, body, 24, True, math.pi / 4, a)
    return body, nozzles


def fairing(parent=None, z=BOOSTER):
    group = empty('fairing', parent, (0, 0, z))
    white = material('fairing paint', lambda n: paint(n, soot=False, frost=False))
    dark = material('carbon', black)
    halves = []
    for i in range(2):
        half = empty(f'half {i}', group)
        profile = [(RADIUS, 0.0), (RADIUS + 0.33, 0.9), (RADIUS + 0.33, 5.2)]
        for k in range(1, 40):
            s = k / 39
            profile.append(((RADIUS + 0.33) * (1 - s**2.0) ** 0.62, 5.2 + 4.6 * s))
        inner = [(max(r - 0.07, 0), zz - 0.03) for r, zz in reversed(profile)]
        shell = lathe(f'shell {i}', profile + inner, white, half, 96, True, math.pi, i * math.pi)
        halves.append(half)
    lathe('fairing ring', [(RADIUS + 0.02, -0.12), (RADIUS + 0.06, -0.1), (RADIUS + 0.06, 0.1), (RADIUS + 0.02, 0.12)], dark, group, 128)
    for a in (0, math.pi):
        m = Matrix.Rotation(a, 3, 'Z')
        boxes(f'split {a}', [(m @ Vector((RADIUS + 0.335, 0, 0.9 + 0.28 + k * 0.5)), (0.05, 0.12, 0.07), m) for k in range(9)], dark, group)
    return group, halves


def craft(parent=None):
    """The player's spacecraft: engine, tank, equipment ring and payload. z = 0 is the nozzle exit."""
    random.seed(9)
    g = empty('craft', parent)
    white = material('craft paint', lambda n: principled(n, (0.74, 0.74, 0.72), 0.38, 0, n.bump(n.noise(n.add('ShaderNodeTexCoord').outputs['Object'], 14, 5), 0.003)))
    gold = material('gold foil', foil)
    silver = material('silver foil', lambda n: foil(n, (0.78, 0.79, 0.8)))
    dark = material('carbon', black)
    metal = material('steel', steel)
    bell = material('bell', bell_metal)
    nozzle('main engine', 0.62, g, (0, 0, 1.11), bell, material('bell inside', lambda n: steel(n, (0.16, 0.15, 0.15), 0.4, 0.7)))
    lathe('thrust cone', rounded([(0.28, 1.45), (0.5, 1.72), (1.0, 2.05)]), metal, g, 64)
    # Two round ends and a straight middle, as a real tank under pressure has.
    ends = [(1.34 * math.sin(a), 2.72 - 1.0 * math.cos(a)) for a in (i * math.pi / 28 for i in range(15))]
    ends += [(1.34 * math.cos(a), 3.5 + 0.98 * math.sin(a)) for a in (i * math.pi / 28 for i in range(11))]
    lathe('tank', ends, gold, g, 160)
    for z in (2.72, 3.55):
        lathe(f'hoop {z}', [(1.33, z), (1.385, z + 0.01), (1.385, z + 0.07), (1.33, z + 0.08)], metal, g, 128)
    lathe('equipment ring', [(1.05, 4.08), (1.42, 4.16), (1.42, 5.05), (1.36, 5.1), (0.95, 5.1)], white, g, 8, False)
    panels = []
    for i in range(8):
        a = (i + 0.5) * math.pi / 4
        m = Matrix.Rotation(a, 3, 'Z')
        r = 1.42 * math.cos(math.pi / 8)
        panels.append((m @ Vector((r + 0.012, 0, 4.6)), (0.03, 0.92, 0.72), m))
        if i % 2:
            boxes(f'radiator {i}', [(m @ Vector((r + 0.04, -0.4 + k * 0.1, 4.6)), (0.03, 0.05, 0.62), m) for k in range(9)], silver, g)
        else:
            boxes(f'box {i}', [(m @ Vector((r + 0.09, random.uniform(-0.2, 0.2), 4.55)), (0.16, 0.42, 0.4), m)], dark, g, 0.02)
    boxes('panels', panels, white, g, 0.012)
    # Four groups of small thrusters.
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4 + 0.39
        m = Matrix.Rotation(a, 3, 'Z')
        c = m @ Vector((1.44, 0, 4.98))
        boxes(f'thruster block {i}', [(c, (0.22, 0.2, 0.2), m)], metal, g, 0.02)
        for d in ((0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            v = m @ Vector(d)
            cone = lathe(f'thruster {i} {d}', [(0.02, 0.08), (0.03, 0.12), (0.07, 0.25)], bell, g, 20)
            cone.location = c
            cone.rotation_mode = 'QUATERNION'
            cone.rotation_quaternion = v.to_track_quat('Z', 'Y')
    # Struts, tubes and round bottles between the tank and the ring.
    beams('struts', [((1.3 * math.cos(a), 1.3 * math.sin(a), 4.14), (1.02 * math.cos(a + s), 1.02 * math.sin(a + s), 1.98)) for a in [k * math.pi / 4 for k in range(8)] for s in (0.2,)], 0.045, dark, g, 10)
    for i in range(4):
        a = i * math.pi / 2 + 0.2
        lathe(f'bottle {i}', [(0.27 * math.sin(t * math.pi / 16), -0.27 * math.cos(t * math.pi / 16)) for t in range(17)], silver, g, 40).location = (0.95 * math.cos(a), 0.95 * math.sin(a), 1.62)
        pipe(f'tube {i}', [(0.95 * math.cos(a), 0.95 * math.sin(a), 1.85), (1.42 * math.cos(a + 0.2), 1.42 * math.sin(a + 0.2), 2.5), (1.40 * math.cos(a + 0.2), 1.40 * math.sin(a + 0.2), 3.7), (1.22 * math.cos(a + 0.2), 1.22 * math.sin(a + 0.2), 4.22)], 0.022, metal, g, 4)
    # Payload on top: a foil box with an aerial dish, a camera and a star tracker.
    lathe('payload cone', [(0.95, 5.1), (0.7, 5.35), (0.7, 5.42)], dark, g, 64)
    boxes('payload', [((0, 0, 6.0), (1.12, 1.12, 1.1))], silver, g, 0.03)
    boxes('payload edges', [((sx * 0.56, sy * 0.56, 6.0), (0.05, 0.05, 1.14)) for sx in (-1, 1) for sy in (-1, 1)], metal, g)
    dish = lathe('dish', [(0.05 + 0.42 * k / 14, 0.2 * (k / 14) ** 2) for k in range(15)] + [(0.45 - 0.42 * k / 14, 0.2 * ((14 - k) / 14) ** 2 - 0.02) for k in range(15)], white, g, 64)
    dish.location, dish.rotation_euler = (0.12, -0.1, 6.68), (0.5, 0.3, 0)
    beams('dish feed', [((0.12, -0.1, 6.68), (0.2, -0.3, 7.03))], 0.03, metal, g, 8)
    lathe('star tracker', [(0.09, 0), (0.09, 0.2), (0.12, 0.34), (0.1, 0.34), (0.07, 0.2)], dark, g, 32).location = (-0.38, 0.35, 6.55)
    beams('whips', [((-0.45, -0.45, 6.55), (-1.0, -0.75, 7.5)), ((0.45, 0.45, 6.55), (0.95, 0.85, 7.4))], 0.012, metal, g, 6)
    return g
