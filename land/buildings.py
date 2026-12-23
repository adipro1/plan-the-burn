"""Builds the hall, the office and everything that stands on the land, and bakes their light.

python3 buildings.py <hall|office|yard|movers|deck|booster|fairing|tower> <out folder> [size] [samples]

Each building becomes one mesh with one picture of its colours and one of its light, so the game
draws it in one go. The light picture has three parts: red is how much sky a spot sees, green
the lamps inside, blue the lamps outside. Lengths are metres; x east, y north, z up.
"""
import random
import sys

sys.path[:0] = ['/home/user/plan-the-burn/film', sys.path[0] + '/../film']
from lib import *
from props import *
from mathutils import Euler

WHAT, OUT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 24
scene = reset(64, 64, SAMPLES)
random.seed(7)


def worn(color, dirt=(0.10, 0.09, 0.075), amount=0.5, low=2.2, streaks=True, rust=0.0):
    """Paint that has stood in the sea wind: streaks below edges, dust in corners, splashes near
    the ground, and rust that runs down from the joints."""

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        z = n.add('ShaderNodeSeparateXYZ', {0: at}).outputs[2]
        runs = n.noise(n.stretch(at, (2.6, 2.6, 0.13)), 1.6, 8, 0.68)
        fine = n.noise(n.stretch(at, (9, 9, 0.25)), 1.0, 6, 0.6)
        blot = n.noise(at, 0.35, 7, 0.62)
        grain = n.noise(at, 9, 6, 0.65)
        c = n.mix(n.span(blot, 0.35, 0.7, 0, 0.35), color, tuple(v * 0.8 for v in color))
        c = n.mix(n.span(grain, 0.35, 0.65, 0, 0.18), c, tuple(min(1, v * 1.25 + 0.01) for v in color))
        if streaks:
            c = n.mix(n.span(runs, 0.52, 0.78, 0, amount), c, dirt)
            c = n.mix(n.span(fine, 0.55, 0.75, 0, amount * 0.55), c, tuple(v * 0.6 for v in color))
        if rust:
            spot = n.math('MULTIPLY', n.span(n.noise(n.stretch(at, (3.1, 3.1, 0.35)), 1.0, 8, 0.7), 0.62, 0.74), n.span(blot, 0.45, 0.62))
            c = n.mix(n.math('MULTIPLY', spot, rust), c, (0.16, 0.055, 0.02))
        # Dust gathers where surfaces meet.
        corner = n.add('ShaderNodeAmbientOcclusion', {'Distance': 0.35}, samples=6).outputs['AO']
        c = n.mix(n.math('MULTIPLY', n.span(corner, 0.75, 0.25), n.span(grain, 0.25, 0.6, 0.25, 0.65)), c, tuple(v * 0.8 for v in dirt))
        splash = n.math('ADD', blot, n.math('MULTIPLY', grain, 0.4))
        return principled(n, n.mix(n.math('MULTIPLY', n.span(z, low, 0.0), n.span(splash, 0.4, 0.9, 0.12, 0.75)), c, dirt), 0.8)

    return build


def ground_plate(color, tile=0.0, shine=0.0):
    """A floor: large stains, fine grain, wheel marks and joints between the plates."""

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        blot = n.noise(at, 0.22, 8, 0.65)
        grain = n.noise(at, 14, 6, 0.7)
        marks = n.noise(n.stretch(at, (0.35, 3.0, 1)), 0.9, 8, 0.72, 0.6)
        c = n.mix(n.span(blot, 0.35, 0.68, 0, 0.6), color, tuple(v * 0.70 for v in color))
        c = n.mix(n.span(marks, 0.58, 0.76, 0, 0.55), c, tuple(v * 0.45 for v in color))
        c = n.mix(n.span(grain, 0.4, 0.7, 0, 0.22), c, tuple(min(1, v * 1.35) for v in color))
        if tile:
            p = n.add('ShaderNodeSeparateXYZ', {0: at})
            for k in (0, 1):
                edge = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', n.math('ADD', n.math('DIVIDE', p.outputs[k], tile), 0.5)), 0.5))
                c = n.mix(n.math('LESS_THAN', edge, 0.012 / tile), c, tuple(v * 0.28 for v in color))
        return principled(n, c, 0.8)

    return build


def boards(color):
    """A floor of long wooden boards."""

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        p = n.add('ShaderNodeSeparateXYZ', {0: at})
        row = n.math('FLOOR', n.math('DIVIDE', p.outputs[1], 0.16))
        shift = n.add('ShaderNodeTexWhiteNoise', {'W': row}, noise_dimensions='1D').outputs[0]
        cell = n.math('FLOOR', n.math('ADD', n.math('DIVIDE', p.outputs[0], 1.6), n.math('MULTIPLY', shift, 5)))
        shade = n.add('ShaderNodeTexWhiteNoise', {'Vector': n.add('ShaderNodeCombineXYZ', {0: row, 1: cell}).outputs[0]}).outputs[0]
        grain = n.noise(n.stretch(at, (1.2, 22, 1)), 1.5, 7, 0.65)
        c = n.mix(shade, tuple(v * 0.72 for v in color), tuple(v * 1.2 for v in color))
        return principled(n, n.mix(n.span(grain, 0.45, 0.7, 0, 0.45), c, tuple(v * 0.5 for v in color)), 0.6)

    return build


def plain(color):
    return lambda n: principled(n, color, 0.8)


def sheet(color):
    """Roof sheets, each a little different, with rust at some of the joints."""

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        p = n.add('ShaderNodeSeparateXYZ', {0: at})
        cell = n.add('ShaderNodeCombineXYZ', {0: n.math('FLOOR', n.math('DIVIDE', p.outputs[0], 3.05)), 1: n.math('FLOOR', n.math('DIVIDE', p.outputs[1], 5.8))}).outputs[0]
        shade = n.add('ShaderNodeTexWhiteNoise', {'Vector': cell}).outputs[0]
        runs = n.noise(n.stretch(at, (0.25, 2.5, 1)), 1.3, 7, 0.65)
        blot = n.noise(at, 0.25, 7, 0.65)
        c = n.mix(n.math('MULTIPLY', shade, 0.55), color, tuple(v * 0.76 for v in color))
        c = n.mix(n.span(runs, 0.5, 0.8, 0, 0.55), c, tuple(v * 0.55 for v in color))
        c = n.mix(n.span(blot, 0.58, 0.8, 0, 0.6), c, (0.13, 0.105, 0.08))
        return principled(n, c, 0.8)

    return build


# These have pictures. Everything small takes its plain colours from `props.py` instead.
white = material('white', worn((0.62, 0.62, 0.60), rust=0.6))
blue = material('blue', worn((0.050, 0.105, 0.17), (0.12, 0.11, 0.10), 0.35, rust=0.35))
roof = material('roof', sheet((0.42, 0.44, 0.45)))
grey = material('grey', worn((0.27, 0.285, 0.30), rust=0.5))
orange_ = material('orange', worn((0.62, 0.155, 0.03), (0.14, 0.10, 0.08), 0.45, rust=0.8))
stone = material('stone', worn((0.34, 0.33, 0.30), low=0.9))
plaster = material('plaster', worn((0.66, 0.65, 0.61), amount=0.22, low=0.9))
concrete_ = material('fair concrete', worn((0.40, 0.395, 0.38), amount=0.4, low=0.2))
inner = material('inner', worn((0.60, 0.61, 0.60), amount=0.18, low=0.4))
floor = material('floor', ground_plate((0.33, 0.345, 0.35), 5.0))
oak = material('oak', boards((0.36, 0.225, 0.12)))
gravel = material('roof gravel', lambda n: principled(n, n.mix(n.span(n.noise(n.add('ShaderNodeTexCoord').outputs['Object'], 9, 6, 0.7), 0.35, 0.65), (0.36, 0.35, 0.33), (0.17, 0.165, 0.155)), 0.8))
material('mat', plain((0.13, 0.25, 0.34)))
# These are drawn by the game in ways of their own.
glass = material('glass', plain((0.03, 0.04, 0.05)))
solar = material('solar', plain((0.012, 0.02, 0.07)))
for own_ in ('film', 'cloth', 'shade'):
    material(own_, plain((0.6, 0.6, 0.6)))
glow = material('glow', lambda n: n.add('ShaderNodeEmission', {'Color': (1, 1, 1), 'Strength': 9.0}))
# How rough and how metallic the surfaces with pictures are.
GLOSS = {'white': (0.45, 0), 'blue': (0.42, 0), 'roof': (0.42, 0.3), 'grey': (0.45, 0.1), 'orange': (0.5, 0), 'floor': (0.38, 0), 'oak': (0.4, 0), 'inner': (0.6, 0), 'mat': (0.35, 0)}
lamps_in, lamps_out = [], []


def lamp(at, size, power, inside=True, down=True, spot=0.0):
    data = bpy.data.lights.new('lamp', 'SPOT' if spot else 'AREA')
    data.energy = power
    if spot:
        data.spot_size, data.spot_blend, data.shadow_soft_size = spot, 0.6, 0.15
    else:
        data.shape, data.size, data.size_y = 'RECTANGLE', *size
    obj = bpy.data.objects.new('lamp', data)
    scene.collection.objects.link(obj)
    obj.location = at
    (lamps_in if inside else lamps_out).append(obj)
    return obj


def hall():
    """Level 1 assembly hall, 22 by 30 m. The great door is on the south side (y negative)."""
    W, D, H, TOP = 11.0, 15.0, 8.6, 10.6
    door, high = 6.0, 7.2
    metal, zinc, dark_, blue_, white_, yellow_, black = (pt(k) for k in ('metal', 'zinc', 'dark metal', 'blue metal', 'white metal', 'yellow metal', 'black'))
    roof_at = lambda x: H + (TOP - H) * (1 - abs(x) / W)
    # Outside walls: a blue band above white trapezium sheets in two rows, on a concrete base.
    corners = [((W, -D), (W, D)), ((W, D), (-W, D)), ((-W, D), (-W, -D)), ((-W, -D), (-door, -D)), ((door, -D), (W, -D))]
    for i, (a, b) in enumerate(corners):
        profile_sheet(f'wall {i}', a, b, 0.7, 3.72, white)
        profile_sheet(f'wall up {i}', tuple(v * 1.0008 for v in a), tuple(v * 1.0008 for v in b), 3.70, 6.6, white)
        if i < 3 and i != 1:
            profile_sheet(f'band {i}', a, b, 6.6, H, blue)
    for a, b in corners[3:]:
        profile_sheet('band', a, b, 6.6, high + 0.02, blue)
    for s, a, b in ((-1, (-W, -D), (W, -D)), (1, (W, D), (-W, D))):
        base_z = high if s < 0 else 6.6
        profile_sheet(f'gable {s}', a, b, base_z, 0, blue, top=lambda t: roof_at(-W + 2 * W * t))
    boxes('base', [((W + 0.03, 0, 0.35), (0.24, 2 * D + 0.24, 0.75)), ((-W - 0.03, 0, 0.35), (0.24, 2 * D + 0.24, 0.75)), ((0, D + 0.03, 0.35), (2 * W, 0.24, 0.75))] + [((s * (W + door) / 2, -D - 0.03, 0.35), (W - door, 0.24, 0.75)) for s in (-1, 1)], stone, None, 0.025)
    # Flashings, corner posts, door frame, screws along the edges.
    soft('trim', [((0, D + 0.05, 6.6), (2 * W + 0.3, 0.14, 0.12))] + [((s * (W + 0.05), 0, 6.6), (0.14, 2 * D + 0.2, 0.12)) for s in (-1, 1)] + [((s * (W + 0.05), 0, 0.76), (0.16, 2 * D + 0.2, 0.05)) for s in (-1, 1)] + [((sx * (W + 0.02), sy * (D + 0.02), 4.6), (0.24, 0.24, 7.8)) for sx in (-1, 1) for sy in (-1, 1)], pt('grey metal'), 0.018, 1)
    soft('door frame', [((s * (door + 0.02), -D + 0.02, high / 2), (0.26, 0.34, high)) for s in (-1, 1)] + [((0, -D + 0.02, high + 0.08), (2 * door + 0.3, 0.34, 0.26))], blue_, 0.02, 1)
    stripes(-door - 0.11, -door + 0.13, -D - 0.16, 0.05, 2.4)
    stripes(door - 0.13, door + 0.11, -D - 0.16, 0.05, 2.4)
    # The roof: two slopes with standing seams, roof lights, vents, walkway, gutters.
    slope = math.atan2(TOP - H, W)
    wide = math.hypot(W, TOP - H) + 0.45
    for s in (-1, 1):
        m = Matrix.Rotation(s * slope, 3, 'Y')
        mid = Vector((s * (W + 0.35) / 2, 0, (TOP + H) / 2 + 0.05))
        boxes(f'roof {s}', [(mid, (wide, 2 * D + 0.9, 0.12), m)], roof)
        boxes(f'seams {s}', [(mid + Vector((0, -D - 0.2 + k * 0.55, 0)) + m @ Vector((0, 0, 0.09)), (wide, 0.035, 0.07), m) for k in range(int((2 * D + 0.6) / 0.55))], roof)
        boxes(f'eaves {s}', [(mid + m @ Vector((0, e * (D + 0.46), 0.0)), (wide, 0.05, 0.30), m) for e in (-1, 1)], pt('grey metal'))
        for y in (-10, -5, 0, 5, 10):
            boxes('roof lights', [(mid + m @ Vector((0.4 * s, 0, 0.14)) + Vector((0, y, 0)), (5.4, 1.1, 0.07), m)], pt('pale window'))
            soft('light frames', [(mid + m @ Vector((0.4 * s, 0, 0.14)) + Vector((0, y + e * 0.58, 0)), (5.6, 0.08, 0.16), m) for e in (-1, 1)] + [(mid + m @ Vector((0.4 * s + e * 2.75, 0, 0.14)) + Vector((0, y, 0)), (0.08, 1.2, 0.16), m) for e in (-1, 1)] + [(mid + m @ Vector((0.4 * s + e * 0.9, 0, 0.17)) + Vector((0, y, 0)), (0.05, 1.12, 0.05), m) for e in (-2, -1, 0, 1, 2)], white_, 0.012, 1)
        # Half round gutters with hooks, pipes down with bends and clips.
        g = [(0.10 * math.cos(t), 0.10 * math.sin(t)) for t in [math.pi + math.pi * k / 6 for k in range(7)]]
        bm = bmesh.new()
        ends = [[bm.verts.new((s * (W + 0.50) + a * f, y, H - 0.06 + b * f)) for a, b in g for f in (1,)] for y in (-D - 0.44, D + 0.44)]
        inner = [[bm.verts.new((s * (W + 0.50) + a * 0.93, y, H - 0.06 + b * 0.93)) for a, b in g] for y in (-D - 0.44, D + 0.44)]
        for k in range(6):
            bm.faces.new((ends[0][k], ends[0][k + 1], ends[1][k + 1], ends[1][k]))
            bm.faces.new((inner[1][k], inner[1][k + 1], inner[0][k + 1], inner[0][k]))
        for q in (0, 1):
            bm.faces.new(ends[q])
        link(f'gutter {s}', bm, zinc, None, True)
        boxes(f'hooks {s}', [((s * (W + 0.50), -D + 0.4 + k * 1.2, H - 0.055), (0.23, 0.03, 0.015)) for k in range(25)], zinc)
        for y in (-D + 0.6, 0, D - 0.6):
            pipe('drain', [(s * (W + 0.50), y, H - 0.14), (s * (W + 0.50), y, H - 0.30), (s * (W + 0.17), y, H - 0.75), (s * (W + 0.17), y, H - 1.0), (s * (W + 0.17), y, 0.35), (s * (W + 0.30), y, 0.12)], 0.055, zinc, None, 2).data.resolution_u = 4
            boxes('clips', [((s * (W + 0.14), y, z), (0.16, 0.15, 0.04)) for z in (1.4, 3.4, 5.4, 7.2)], zinc)
    soft('ridge', [((0, 0, TOP + 0.13), (0.7, 2 * D + 0.9, 0.09))], pt('grey metal'), 0.03, 1)
    for y in (-7.5, -2.5, 2.5, 7.5):
        lathe(f'vent {y}', [(0.42, 0), (0.42, 0.06), (0.34, 0.08), (0.34, 0.45), (0.36, 0.47), (0.36, 0.50), (0.60, 0.52), (0.62, 0.56), (0.62, 0.70), (0.55, 0.76), (0.2, 0.90), (0, 0.92)], zinc, None, 24).location = (0, y, TOP + 0.15)
        beams('vent bars', [((0.52 * math.cos(t), y + 0.52 * math.sin(t), TOP + 0.55), (0.37 * math.cos(t), y + 0.37 * math.sin(t), TOP + 0.35)) for t in [k * math.pi / 4 for k in range(8)]], 0.03, zinc)
    boxes('roof walk', [((1.5, 0, roof_at(1.5) + 0.34), (0.5, 2 * D - 1, 0.03), Matrix.Rotation(0, 3, 'Y'))], dark_)
    beams('roof walk feet', [((1.5 + e * 0.2, y, roof_at(1.5) + 0.05), (1.5 + e * 0.2, y, roof_at(1.5) + 0.33)) for e in (-1, 1) for y in range(-14, 15, 2)], 0.04, zinc)
    beams('lightning rods', [((0, y, TOP + 0.1), (0, y, TOP + 2.0)) for y in (-D + 0.2, D - 0.2)], 0.025, metal)
    # West side: cooling units on a slab, an air duct, a cabinet, cables, windows, a hose.
    boxes('air base', [((-W - 1.25, 7.6, 0.10), (2.3, 7.2, 0.20))], stone, None, 0.03)
    cooler(-W - 1.2, 6.0, 0.2, math.pi / 2, (3.0, 1.35, 1.7), 2)
    cooler(-W - 1.2, 9.6, 0.2, math.pi / 2, (2.0, 1.2, 1.35), 1)
    for k, (r, pts) in enumerate(((0.24, [(-W - 1.0, 4.35, 1.45), (-W - 1.0, 3.75, 1.6), (-W - 0.85, 3.3, 2.4), (-W - 0.6, 3.2, 4.4), (-W - 0.4, 3.2, 5.3), (-W + 0.1, 3.2, 5.6)]),)):
        pipe('duct', pts, r, zinc, None, 4).data.resolution_u = 6
    for z in (2.6, 3.3, 4.0):
        lathe('duct ring', [(0.24, -0.03), (0.275, -0.03), (0.275, 0.03), (0.24, 0.03)], zinc, None, 20).location = (-W - 0.72 + (z - 3.3) * 0.12, 3.22, z)
    pipe('cold pipes', [(-W - 0.6, 7.6, 0.9), (-W - 0.35, 7.6, 0.9), (-W - 0.2, 7.6, 1.3), (-W - 0.2, 7.6, 2.8), (-W + 0.1, 7.6, 3.0)], 0.05, black, None, 2).data.resolution_u = 4
    soft('meter', [((-W - 0.26, -7, 1.35), (0.36, 0.95, 1.55)), ((-W - 0.22, -11, 1.5), (0.26, 0.55, 0.75))], pt('white metal'), 0.02, 1)
    boxes('meter door', [((-W - 0.445, -7 + s * 0.235, 1.35), (0.012, 0.44, 1.45)) for s in (-1, 1)] + [((-W - 0.455, -6.95, 1.35), (0.02, 0.03, 0.16))], pt('grey metal'))
    pipe('conduit', [(-W - 0.15, -7, 2.1), (-W - 0.15, -7, 4.2), (-W - 0.15, -6.2, 4.4), (-W - 0.15, 3, 4.4)], 0.028, zinc, None, 1).data.resolution_u = 4
    sign(-W - 0.455, -6.76, 1.72, math.pi, 'warning', 0.26)
    lathe('hose reel', [(0.30, 0), (0.33, 0.02), (0.33, 0.05), (0.12, 0.06), (0.12, 0.16), (0.33, 0.17), (0.33, 0.20), (0, 0.21)], pt('red metal'), None, 20).matrix_world = Matrix.Translation((-W - 0.05, -9.2, 1.3)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
    lathe('hose', [(0.13, 0.065), (0.28, 0.065), (0.29, 0.11), (0.28, 0.155), (0.13, 0.155)], black, None, 20).matrix_world = Matrix.Translation((-W - 0.05, -9.2, 1.3)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
    # East side: a ladder with a cage, a door with steps, a canopy and a lamp.
    beams('ladder', [((W + 0.35, 10 + s * 0.25, 0.3), (W + 0.35, 10 + s * 0.25, H + 1)) for s in (-1, 1)] + [((W + 0.35, 9.75, 0.6 + k * 0.32), (W + 0.35, 10.25, 0.6 + k * 0.32), 0.028) for k in range(26)] + [((W + 0.1, 10 + s * 0.25, z), (W + 0.35, 10 + s * 0.25, z)) for s in (-1, 1) for z in (1.5, 4.5, 7.5)], 0.045, yellow_)
    cage_ = lambda t: (W + 0.35 + 0.72 * math.sin(t) ** 0.8, 10 - 0.36 * math.cos(t))
    turns = [math.pi * k / 6 for k in range(7)]
    beams('ladder cage', [((*cage_(a), z), (*cage_(b), z)) for z in [2.6 + 0.9 * k for k in range(8)] for a, b in zip(turns, turns[1:])] + [((*cage_(a), 2.6), (*cage_(a), 8.9)) for a in turns[1:-1]], 0.03, yellow_)
    soft('side door', [((W + 0.07, -4, 1.45), (0.10, 1.05, 2.15))], blue_, 0.012, 1)
    soft('side door frame', [((W + 0.06, -4 + s * 0.57, 1.45), (0.16, 0.09, 2.3)) for s in (-1, 1)] + [((W + 0.06, -4, 2.60), (0.16, 1.2, 0.09))], white_, 0.012, 1)
    boxes('side door glass', [((W + 0.125, -4, 1.95), (0.01, 0.5, 0.6))], pt('dark window'))
    beams('side door grip', [((W + 0.17, -3.62, 1.3), (W + 0.17, -3.62, 1.6))], 0.03, metal)
    soft('canopy', [((W + 0.75, -4, 2.92), (1.45, 1.9, 0.07))], pt('grey metal'), 0.02, 1)
    beams('canopy rods', [((W + 0.05, -4 + s * 0.8, 3.7), (W + 1.35, -4 + s * 0.8, 2.96)) for s in (-1, 1)], 0.03, metal)
    boxes('steps', [((W + 0.9, -4, 0.27), (1.5, 1.9, 0.18)), ((W + 1.1, -4, 0.09), (1.9, 1.9, 0.18))], stone, None, 0.02)
    beams('step rails', [((W + 0.3, -4 + s * 0.9, 1.35), (W + 1.6, -4 + s * 0.9, 1.35)) for s in (-1, 1)] + [((W + 1.6, -4 + s * 0.9, 0.3), (W + 1.6, -4 + s * 0.9, 1.35)) for s in (-1, 1)], 0.04, yellow_, None, 6)
    sign(W + 0.13, -4, 1.45, 0, 'exit', 0.3)
    # Windows with frames, sills and bars. They mirror the sky.
    for s, ys in ((1, (-9, 1, 6)), (-1, (-9, -4, 0))):
        for y in ys:
            boxes('panes', [((s * (W + 0.06), y, 5.2), (0.03, 2.2, 1.0))], pt('dark window'))
            soft('window frames', [((s * (W + 0.07), y, 5.2 + e * 0.53), (0.14, 2.36, 0.07)) for e in (-1, 1)] + [((s * (W + 0.07), y + e * 1.14, 5.2), (0.14, 0.07, 1.06)) for e in (-1, 1)] + [((s * (W + 0.08), y + e * 0.37, 5.2), (0.07, 0.045, 1.0)) for e in (-1, 1)] + [((s * (W + 0.12), y, 4.63), (0.22, 2.46, 0.03))], white_, 0.01, 1)
    # The great door: two leaves on a rail, one pushed further than the other.
    leaf = 6.1
    for k, x in enumerate((-door - 1.9, door + 1.2)):
        y = -D - 0.42 - 0.16 * k
        x0, x1, top = x - leaf / 2, x + leaf / 2, high + 0.3
        profile_sheet(f'leaf {k}', (x0 + 0.1, y - 0.035), (x1 - 0.1, y - 0.035), 0.2, 3.98, grey, 0.2, 0.032)
        profile_sheet(f'leaf up {k}', (x0 + 0.1, y - 0.035), (x1 - 0.1, y - 0.035), 5.02, top - 0.1, grey, 0.2, 0.032)
        boxes(f'leaf back {k}', [((x, y + 0.03, top / 2 + 0.05), (leaf - 0.1, 0.03, top - 0.2))], pt('grey metal'))
        soft(f'leaf frame {k}', [((x, y, 0.17), (leaf, 0.16, 0.20)), ((x, y, top - 0.06), (leaf, 0.16, 0.20)), ((x, y - 0.01, 4.0), (leaf - 0.2, 0.15, 0.12)), ((x, y - 0.01, 5.0), (leaf - 0.2, 0.15, 0.12))] + [((x + s * (leaf / 2 - 0.07), y, top / 2 + 0.05), (0.16, 0.17, top - 0.05)) for s in (-1, 1)], blue_, 0.018, 1)
        # A row of small windows.
        boxes(f'leaf windows {k}', [((x + (i - 2) * 1.14, y - 0.02, 4.5), (1.04, 0.03, 0.86)) for i in range(5)], pt('dark window'))
        soft(f'leaf bars {k}', [((x + (i - 1.5) * 1.14, y - 0.035, 4.5), (0.09, 0.09, 0.9)) for i in range(4)] + [((x + s * 2.875, y - 0.035, 4.5), (0.1, 0.09, 0.9)) for s in (-1, 1)], blue_, 0.012, 1)
        # Stripes on the closing edge, grips, a small door, rollers above, a brush below.
        inner_ = x1 - 0.42 if k == 0 else x0 + 0.16
        stripes(inner_, inner_ + 0.26, y - 0.085, 0.30, 2.6)
        side = -1 if k == 0 else 1
        edge = x1 if k == 0 else x0
        beams(f'grip {k}', [((edge + side * 0.65, y - 0.14, 0.95), (edge + side * 0.65, y - 0.14, 1.55))] + [((edge + side * 0.65, y - 0.14, z), (edge + side * 0.65, y - 0.05, z)) for z in (0.97, 1.53)], 0.04, metal, None, 8)
        sign(edge + side * 1.15, y - 0.075, 1.75, -math.pi / 2, 'helmet', 0.46)
        sign(edge + side * 1.75, y - 0.075, 1.75, -math.pi / 2, 'warning', 0.44)
        if k == 0:
            soft('small door', [((x - 1.6, y - 0.075, 1.28), (0.95, 0.04, 2.02))], pt('galley blue'), 0.01, 1)
            soft('small door frame', [((x - 1.6 + s * 0.52, y - 0.085, 1.30), (0.07, 0.07, 2.14)) for s in (-1, 1)] + [((x - 1.6, y - 0.085, 2.34), (1.1, 0.07, 0.07))], blue_, 0.01, 1)
            boxes('small door glass', [((x - 1.6, y - 0.098, 1.85), (0.36, 0.01, 0.5))], pt('dark window'))
            beams('small door grip', [((x - 1.24, y - 0.13, 1.1), (x - 1.24, y - 0.13, 1.35))], 0.03, metal, None, 6)
        for i in range(4):
            cx = x0 + 0.6 + i * (leaf - 1.2) / 3
            beams('rollers', [((cx + e * 0.09, y - 0.03, top + 0.13), (cx + e * 0.09, y + 0.05, top + 0.13)) for e in (-1, 1)], 0.13, metal, None, 12)
            boxes('hangers', [((cx, y - 0.06, top + 0.06), (0.30, 0.02, 0.24))], zinc)
        boxes(f'brush {k}', [((x, y, 0.045), (leaf - 0.05, 0.05, 0.07))], black)
    soft('rails', [((0, -D - 0.40, high + 0.55), (2 * W + 1.8, 0.46, 0.06)), ((0, -D - 0.62, high + 0.47), (2 * W + 1.8, 0.03, 0.18))], pt('grey metal'), 0.01, 1)
    boxes('floor rails', [((0, -D - 0.42 - 0.16 * k, 0.012), (2 * W + 1.6, 0.07, 0.03)) for k in (0, 1)], metal)
    boxes('rail brackets', [((-W - 0.4 + i * 1.62, -D - 0.2, high + 0.66), (0.06, 0.45, 0.18)) for i in range(15)], zinc)
    # Lamps above the door, the mark of the agency, posts that guard the opening.
    for x in (-8.5, 0, 8.5):
        pipe('lamp arm', [(x, -D - 0.02, 8.28), (x, -D - 0.5, 8.55), (x, -D - 1.05, 8.45)], 0.025, dark_, None, 1).data.resolution_u = 5
        lathe('lamp hood', [(0.05, 0.16), (0.09, 0.10), (0.27, 0.0), (0.26, -0.005), (0.07, 0.08)], dark_, None, 18).location = (x, -D - 1.1, 8.27)
        lathe('bulb', [(0.0, -0.01), (0.12, 0.01), (0.10, 0.05), (0, 0.06)], glow, None, 12).location = (x, -D - 1.1, 8.27)
        lamp((x, -D - 1.1, 8.2), 0, 900, False, spot=2.2)
    lamp((W + 0.9, -4, 2.8), 0, 120, False, spot=2.4)
    boxes('side lamp', [((W + 0.9, -4, 2.87), (0.3, 0.2, 0.03))], glow)
    sign(0, -D - 0.10, 9.0, -math.pi / 2, 'emblem', 1.75)
    for x in (-door - 0.35, door + 0.35, -W - 0.45, W + 0.45):
        lathe('post', [(0.10, 0), (0.10, 1.0), (0.085, 1.06), (0, 1.08)], yellow_, None, 14).location = (x, -D - 1.05, 0)
        lathe('post rings', [(0.103, 0.35), (0.103, 0.5)], black, None, 14).location = (x, -D - 1.05, 0)
        lathe('post rings', [(0.103, 0.68), (0.103, 0.83)], black, None, 14).location = (x, -D - 1.05, 0)
    hall_inside(W, D, H, TOP, door, high)


def hall_inside(W, D, H, TOP, door, high):
    metal, zinc, dark_, blue_, white_, yellow_, black = (pt(k) for k in ('metal', 'zinc', 'dark metal', 'blue metal', 'white metal', 'yellow metal', 'black'))
    boxes('floor', [((0, 0, 0.03), (2 * W - 0.1, 2 * D - 0.1, 0.06))], floor)
    boxes('inner walls', [((s * (W - 0.12), 0, H / 2), (0.06, 2 * D - 0.2, H)) for s in (-1, 1)] + [((0, D - 0.12, H / 2), (2 * W - 0.2, 0.06, H))] + [((s * (W + door) / 2, -D + 0.14, H / 2), (W - door, 0.06, H)) for s in (-1, 1)] + [((0, -D + 0.14, (H + high) / 2), (2 * door, 0.06, H - high))], inner)
    for s in (-1, 1):
        bm = bmesh.new()
        f = [bm.verts.new((x, s * (D - 0.16), z)) for x, z in ((-W, H - 0.05), (W, H - 0.05), (0, TOP - 0.02))]
        bm.faces.new(f if s > 0 else f[::-1])
        link('inner gable', bm, inner)
    boxes('ceiling', [((s * W / 2, 0, (H + TOP) / 2 - 0.12), (W + 0.05, 2 * D - 0.3, 0.05), Matrix.Rotation(s * math.atan2(TOP - H, W), 3, 'Y')) for s in (-1, 1)], pt('plaster in'))
    # Joints of the wall panels and a painted lower part.
    joints = [((s * (W - 0.155), -D + 1.2 + k * 1.2, H / 2 + 1.1), (0.012, 0.03, H - 2.3)) for s in (-1, 1) for k in range(24)] + [((-W + 1.2 + k * 1.2, D - 0.155, H / 2 + 1.1), (0.03, 0.012, H - 2.3)) for k in range(18)]
    boxes('panel joints', joints, pt('grey metal'))
    boxes('lower paint', [((s * (W - 0.15), 0, 1.15), (0.02, 2 * D - 0.3, 2.2)) for s in (-1, 1)] + [((0, D - 0.15, 1.15), (2 * W - 0.4, 0.02, 2.2))], pt('galley blue'))
    boxes('paint edge', [((s * (W - 0.15), 0, 2.28), (0.03, 2 * D - 0.3, 0.07)) for s in (-1, 1)] + [((0, D - 0.15, 2.28), (2 * W - 0.4, 0.03, 0.07))], pt('desk white'))
    # Frames of H beams with corner plates, purlins, crossed rods.
    web, flange = [], []
    for k in range(6):
        y = -D + 0.6 + k * (2 * D - 1.2) / 5
        for s in (-1, 1):
            web.append(((s * (W - 0.40), y, H / 2), (0.30, 0.03, H)))
            flange += [((s * (W - 0.40 + e * 0.15), y, H / 2), (0.03, 0.22, H)) for e in (-1, 1)]
            tilt = Matrix.Rotation(s * math.atan2(TOP - H, W), 3, 'Y')
            mid = Vector((s * W / 2, y, (H + TOP) / 2 - 0.42))
            web.append((mid, (W - 0.2, 0.03, 0.36), tilt))
            flange += [(mid + tilt @ Vector((0, 0, e * 0.18)), (W - 0.2, 0.2, 0.03), tilt) for e in (-1, 1)]
            web.append(((s * (W - 0.95), y, H - 0.75), (0.8, 0.025, 0.6), Matrix.Rotation(-s * 0.7, 3, 'Y')))
    boxes('frame webs', web, pt('grey metal'))
    boxes('frame flanges', flange, pt('grey metal'))
    boxes('purlins', [((s * (W - 0.6 - i * 1.65), 0, H - 0.22 + (0.6 + i * 1.65) * (TOP - H) / W), (0.08, 2 * D - 0.4, 0.14)) for s in (-1, 1) for i in range(7)], zinc)
    bay = (2 * D - 1.2) / 5
    beams('rods', [((s * (W - 0.24), -D + 0.6 + k * bay, a), (s * (W - 0.24), -D + 0.6 + (k + 1) * bay, b)) for s in (-1, 1) for k in (0, 4) for a, b in ((2.4, H - 0.6), (H - 0.6, 2.4))], 0.03, metal, None, 6)
    # Cable tray, air duct under the roof with outlets.
    boxes('tray', [((s * (W - 0.72), 0, 5.6), (0.30, 2 * D - 1.5, 0.02)) for s in (-1, 1)] + [((s * (W - 0.72 + e * 0.15), 0, 5.64), (0.015, 2 * D - 1.5, 0.08)) for s in (-1, 1) for e in (-1, 1)], zinc)
    beams('tray cables', [((s * (W - 0.72) + (k - 2) * 0.05, -D + 1, 5.63), (s * (W - 0.72) + (k - 2) * 0.05, D - 1, 5.63)) for s in (-1, 1) for k in range(5)], 0.035, black)
    beams('air duct', [((5.6, -D + 2.5, 8.0), (5.6, D - 1, 8.0))], 0.62, zinc, None, 18)
    for y in range(-11, 14, 3):
        lathe('duct joint', [(0.31, -0.025), (0.335, -0.025), (0.335, 0.025), (0.31, 0.025)], zinc, None, 18).matrix_world = Matrix.Translation((5.6, y, 8.0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    # The crane: runways, two girders, a trolley, hook and the box with the buttons.
    soft('crane runway', [((s * (W - 0.80), 0, 7.2 + z), (w, 2 * D - 1, t)) for s in (-1, 1) for z, w, t in ((0.17, 0.26, 0.04), (0, 0.035, 0.32), (-0.17, 0.26, 0.04))], pt('grey metal'), 0.008, 1)
    soft('crane', [((0, -4 + d, 7.60), (2 * W - 1.7, 0.30, 0.52)) for d in (0, 1.3)] + [((s * (W - 0.80), -3.35, 7.50), (0.34, 2.6, 0.30)) for s in (-1, 1)] + [((1.5, -3.35, 7.95), (1.2, 1.5, 0.16))], yellow_, 0.025, 1)
    beams('hoist', [((1.15, -3.35, 8.2), (1.95, -3.35, 8.2))], 0.42, pt('red metal'), None, 16)
    beams('ropes', [((1.5 + e * 0.07, -3.35, 7.9), (1.5 + e * 0.07, -3.35, 4.75)) for e in (-1, 1)], 0.018, dark_)
    soft('hook block', [((1.5, -3.35, 4.62), (0.30, 0.16, 0.36))], yellow_, 0.03, 1)
    pipe('hook', [(1.5, -3.35, 4.46), (1.5, -3.35, 4.34), (1.60, -3.35, 4.24), (1.52, -3.35, 4.12), (1.41, -3.35, 4.20)], 0.026, dark_, None, 2).data.resolution_u = 4
    beams('buttons cable', [((3.4, -3.35, 7.6), (3.4, -3.35, 1.7), 0.02)], 0.02, black)
    soft('buttons', [((3.4, -3.35, 1.55), (0.09, 0.09, 0.32))], yellow_, 0.012, 1)
    # Lines on the floor.
    boxes('floor lines', [((x, -1.0, 0.063), (0.09, 2 * D - 3.5, 0.006)) for x in (-7.6, 7.4)] + [((-0.1, 13.6 - 1.0, 0.063), (15.1, 0.09, 0.006))], yellow_)
    clean_tent(-0.2, -8.4)
    # Work places along both walls, things on wheels between them.
    for y in (-11, -7.6, -4.2, -0.8):
        workbench(-10.05, y, 0.06, math.pi)
    for y in (-10.2, -6.8, -3.4):
        workbench(10.05, y, 0.06, 0)
    trolley(-7.0, -5.6, 0.06, 0.3)
    trolley(7.9, -8.6, 0.06, 2.8, 'blue metal')
    trolley(3.9, -5.0, 0.06, 1.2)
    # A measuring rack with lights, joined to the satellite by cables on the floor.
    soft('racks', [((5.3, -9.6 + k * 0.68, 1.0), (0.75, 0.62, 1.85)) for k in range(3)], pt('grey metal'), 0.02, 1)
    boxes('rack faces', [((4.92, -9.6 + k * 0.68, 0.42 + j * 0.26), (0.01, 0.54, 0.21)) for k in range(3) for j in range(6)], dark_)
    boxes('rack lights', [((4.912, -9.8 + k * 0.68 + i * 0.07, 0.45 + j * 0.26), (0.008, 0.03, 0.03)) for k in range(3) for j in (0, 2, 3, 5) for i in range(5)], pt('screen on'))
    for k in range(4):
        pipe('floor cable', [(4.95, -9.4 + k * 0.4, 0.35), (4.5, -9.4 + k * 0.4, 0.09), (3.4, -9.1 + k * 0.15 + 0.3 * math.sin(k * 2), 0.085), (2.2, -8.6 - 0.12 * k, 0.085), (0.8, -8.5 - 0.1 * k, 0.09), (0.5, -8.45, 0.4)], 0.018, (black, pt('orange cloth'), black, blue_)[k], None, 1).data.resolution_u = 6
    # Along the north wall: pallet racks, cupboards, crates, a ladder, bottles, a drum of cable.
    for x in (-7.6, -4.7, -1.8):
        rack(x, D - 0.95, 0.06, math.pi / 2)
    soft('cupboards', [((-W + 0.75, y, 1.11), (0.62, 0.98, 2.1)) for y in (4.2, 5.25, 6.3, 7.35)], blue_, 0.02, 1)
    boxes('cupboard gaps', [((-W + 1.065, y, 1.11), (0.01, 0.012, 1.95)) for y in (4.2, 5.25, 6.3, 7.35)], black)
    beams('cupboard grips', [((-W + 1.09, y + 0.07, 1.05), (-W + 1.09, y + 0.07, 1.3)) for y in (4.2, 5.25, 6.3, 7.35)], 0.025, metal)
    for x, y, z, size, turn in ((5.6, 11.6, 0.06, (1.6, 1.2, 1.15), 0.05), (7.6, 11.9, 0.06, (1.7, 1.2, 1.3), -0.04), (9.5, 11.5, 0.06, (1.2, 1.2, 0.95), 0.1), (5.8, 11.7, 1.22, (1.2, 0.9, 0.8), -0.1), (7.6, 9.6, 0.06, (1.4, 1.1, 1.0), 0.2), (9.4, 9.4, 0.06, (1.2, 1.0, 1.25), 0.0), (9.4, 7.6, 0.06, (1.3, 1.0, 0.9), -0.08)):
        crate(x, y, z, size, turn)
    for k in range(4):
        pallet(6.0, 8.2, 0.06 + 0.147 * k, 0.05 * k)
    for x, y in ((2.6, D - 0.9), (3.3, D - 0.9)):
        barrel(x, y, 0.06, 'blue metal' if x < 3 else 'red metal')
    for k in range(4):
        bottle(W - 0.62, 2.2 + k * 0.32, 0.06, ('green metal', 'grey metal', 'red metal', 'grey metal')[k])
    lathe('drum', [(0.12, 0.0), (0.55, 0.0), (0.55, 0.05), (0.30, 0.05), (0.42, 0.06), (0.42, 0.50), (0.30, 0.51), (0.55, 0.51), (0.55, 0.56), (0.12, 0.56)], pt('old plank'), None, 20).matrix_world = Matrix.Translation((8.6, 3.6, 0.61)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    lathe('drum cable', [(0.42, 0.055), (0.47, 0.07), (0.47, 0.49), (0.42, 0.505)], black, None, 20).matrix_world = Matrix.Translation((8.6, 3.6, 0.61)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    beams('steps', [((-6.4 + e * 0.28, 9.2, 0.06), (-6.4 + e * 0.2, 9.9, 2.4)) for e in (-1, 1)] + [((-6.4 + e * 0.28, 10.8, 0.06), (-6.4 + e * 0.2, 9.95, 2.4)) for e in (-1, 1)] + [((-6.65, 9.2 + 0.09 * k, 0.36 + 0.3 * k), (-6.15, 9.2 + 0.09 * k, 0.36 + 0.3 * k)) for k in range(7)], 0.05, metal)
    # Red cylinders for fire, a first-aid box, signs, a clock, a white board.
    for x, y in ((-W + 0.32, -13.3), (W - 0.32, 0.7)):
        lathe('fire', [(0, 0), (0.08, 0), (0.085, 0.02), (0.085, 0.42), (0.05, 0.50), (0.03, 0.53), (0.03, 0.58), (0, 0.59)], pt('red metal'), None, 12).location = (x, y, 0.95)
    sign(-W + 0.17, -13.3, 1.95, 0, 'helmet', 0.4)
    sign(0.6, D - 0.18, 3.0, -math.pi / 2, 'exit', 0.55)
    soft('white board', [((W - 0.19, 5.4, 1.75), (0.04, 2.4, 1.25))], pt('paper'), 0.01, 1)
    boxes('board notes', [((W - 0.215, 4.5 + random.uniform(0, 1.8), 1.3 + random.uniform(0, 0.9)), (0.008, random.uniform(0.12, 0.4), random.uniform(0.015, 0.2))) for _ in range(14)], pt('cloth blue'))
    for y in (-11, -5.5, 0, 5.5, 11):
        for x in (-4.5, 2.6):
            soft('tube case', [((x, y, H - 0.42), (2.7, 0.30, 0.07))], pt('white metal'), 0.01, 1)
            boxes(f'tube {x} {y}', [((x, y, H - 0.465), (2.6, 0.22, 0.03))], glow)
            beams('tube wires', [((x + e, y, H - 0.4), (x + e, y, H + 0.9)) for e in (-1.1, 1.1)], 0.012, dark_)
            lamp((x, y, H - 0.52), (2.6, 0.3), 380)


def clean_tent(x, y):
    """A tent of clear foil in an aluminium frame. Clean air keeps dust off the satellite."""
    w, d, h = 6.4, 5.6, 3.7
    z = 0.06
    frame = pt('metal')
    posts = [(a * w / 2, b * d / 2) for a in (-1, 0, 1) for b in (-1, 1)] + [(a * w / 2, 0) for a in (-1, 1)]
    beams('tent posts', [((x + a, y + b, z), (x + a, y + b, z + h)) for a, b in posts], 0.075, frame)
    beams('tent rails', [((x - w / 2, y + b * d / 2, z + c), (x + w / 2, y + b * d / 2, z + c)) for b in (-1, 1) for c in (h, 2.45) if not (b < 0 and c < 3)] + [((x + a * w / 2, y - d / 2, z + c), (x + a * w / 2, y + d / 2, z + c)) for a in (-1, 0, 1) for c in (h, 2.45) if a or c > 3], 0.07, frame)
    soft('tent feet', [((x + a, y + b, z + 0.01), (0.18, 0.18, 0.02)) for a, b in posts], frame, 0.004, 1)
    boxes('tent mat', [((x, y, z + 0.006), (w + 0.1, d + 0.1, 0.012))], material('mat', None))
    boxes('mat joints', [((x - w / 2 + 0.8 * k, y, z + 0.0135), (0.012, d, 0.003)) for k in range(1, 8)] + [((x, y - d / 2 + 0.8 * k, z + 0.0135), (w, 0.012, 0.003)) for k in range(1, 7)], pt('cloth blue'))
    # Filter units with their fans on top.
    soft('filters', [((x + a * 1.6, y + b * 1.35, z + h + 0.20), (1.25, 1.25, 0.34)) for a in (-1, 1) for b in (-1, 1)], pt('white metal'), 0.02, 1)
    for a in (-1, 1):
        for b in (-1, 1):
            lathe('filter fan', [(0.36, 0), (0.36, 0.06), (0.31, 0.06), (0.30, 0.01), (0, 0.01)], pt('black'), None, 18).location = (x + a * 1.6, y + b * 1.35, z + h + 0.37)
            boxes('tent light', [((x + a * 1.6, y + b * 1.35, z + h - 0.0), (1.1, 0.5, 0.02))], glow)
    lamp((x, y, z + h - 0.08), (3.2, 2.6), 260)
    beams('filter rails', [((x - w / 2, y + c, z + h + 0.02), (x + w / 2, y + c, z + h + 0.02)) for c in (-2, -0.7, 0.7, 2)], 0.05, frame)
    # Foil on three sides and as strips that are pulled aside at the front.
    film = material('film', None)
    bm = bmesh.new()

    def sheet_(a, b, low, high, waves, deep):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        side = Vector((-(b - a).y, (b - a).x, 0)).normalized()
        n = max(2, waves * 6)
        rows = [[bm.verts.new(a + (b - a) * (i / n) + side * deep * math.sin(i / n * waves * 2 * math.pi + q) + Vector((0, 0, c))) for i in range(n + 1)] for c, q in ((low, 0), (high, 0.4))]
        for i in range(n):
            bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))

    x0, x1, y0, y1 = x - w / 2, x + w / 2, y - d / 2, y + d / 2
    sheet_((x1, y0), (x1, y1), z + 0.03, z + h, 6, 0.018)
    sheet_((x1, y1), (x0, y1), z + 0.03, z + h, 7, 0.018)
    sheet_((x0, y1), (x0, y0), z + 0.03, z + h, 6, 0.018)
    sheet_((x0, y0), (x0 + 0.75, y0), z + 0.03, z + h, 7, 0.05)
    sheet_((x1 - 0.75, y0), (x1, y0), z + 0.03, z + h, 7, 0.05)
    link('film', bm, film, None, True)
    # The stand with wheels, steps to reach the top, a small table.
    ring = [(math.cos(t), math.sin(t)) for t in [2 * math.pi * k / 8 + math.pi / 8 for k in range(8)]]
    beams('stand', [((x + a * 0.62, y + b * 0.62, z + 0.75), (x + c * 0.62, y + e * 0.62, z + 0.75)) for (a, b), (c, e) in zip(ring, ring[1:] + ring[:1])] + [((x + a * 0.6, y + b * 0.6, z + 0.75), (x + a * 0.95, y + b * 0.95, z + 0.16)) for a, b in ring[::2]] + [((x + a * 0.95, y + b * 0.95, z + 0.16), (x + c * 0.95, y + e * 0.95, z + 0.16)) for (a, b), (c, e) in zip(ring[::2], ring[2::2] + ring[:1])], 0.065, pt('white metal'))
    beams('stand wheels', [((x + a * 0.95 - 0.025, y + b * 0.95, z + 0.08), (x + a * 0.95 + 0.025, y + b * 0.95, z + 0.08)) for a, b in ring[::2]], 0.15, pt('rubber'), None, 12)
    lathe('stand top', [(0, 0.80), (0.60, 0.80), (0.62, 0.78), (0.62, 0.72), (0, 0.72)], pt('metal'), None, 28).location = (x, y, z)
    satellite((x, y, z + 0.80), 0.42)
    m, p = at_place(x - 2.3, y + 0.4, z, 0.0)
    boxes('step boards', [(p(0, 0, 0.3), (0.55, 0.9, 0.04), m), (p(0.35, 0, 0.62), (0.45, 0.9, 0.04), m), (p(0.7, 0, 0.95), (0.6, 0.9, 0.04), m)], pt('metal'))
    beams('step frame', [(p(a, b * 0.43, 0), p(a, b * 0.43, c)) for a, c in ((-0.25, 0.3), (0.42, 0.95), (0.98, 1.95)) for b in (-1, 1)] + [(p(0.98, b * 0.43, 1.95), p(0.42, b * 0.43, 1.7)) for b in (-1, 1)], 0.035, pt('yellow metal'))
    soft('tent table', [((x + 2.3, y + 1.6, z + 0.85), (0.7, 1.7, 0.03))], pt('metal'), 0.006, 1)
    beams('tent table legs', [((x + 2.3 + a * 0.3, y + 1.6 + b * 0.78, z), (x + 2.3 + a * 0.3, y + 1.6 + b * 0.78, z + 0.84)) for a in (-1, 1) for b in (-1, 1)], 0.035, pt('metal'))
    soft('tent things', [((x + 2.3, y + 1.6 + b, z + 0.86 + t / 2), (0.32, 0.36, t)) for b, t in ((-0.5, 0.22), (0.0, 0.10), (0.5, 0.30))], pt('white metal'), 0.012, 1)
    boxes('tent screens', [((x + 2.135, y + 1.6 + b, z + 0.88 + t / 2), (0.006, 0.26, t * 0.6)) for b, t in ((-0.5, 0.22), (0.5, 0.30))], pt('screen on'))


def satellite(at, turn=0.5):
    """The player's first satellite as it stands half finished in the hall."""
    m, p = at_place(*at, turn)
    # Quilted foil: every patch of the skin lies at its own small angle.
    foil = []
    for axis, s in ((0, 1), (0, -1), (1, 1), (1, -1)):
        for i in range(5):
            for j in range(6):
                a, c = -0.32 + i * 0.16, 0.10 + j * 0.165
                tilt = Matrix.Rotation(random.uniform(-0.05, 0.05), 3, 'Z') @ Matrix.Rotation(random.uniform(-0.05, 0.05), 3, 'X' if axis else 'Y')
                foil.append((p(s * 0.395, a, c + 0.02) if axis == 0 else p(a, s * 0.395, c + 0.02), ((0.02, 0.162, 0.167) if axis == 0 else (0.162, 0.02, 0.167)), m @ tilt))
    boxes('foil', foil, pt('gold foil'))
    boxes('sat core', [(p(0, 0, 0.53), (0.77, 0.77, 1.0), m)], pt('gold foil'))
    soft('sat frame', [(p(a * 0.41, b * 0.41, 0.53), (0.045, 0.045, 1.06), m) for a in (-1, 1) for b in (-1, 1)] + [(p(a * 0.41, 0, c), (0.045, 0.80, 0.045), m) for a in (-1, 1) for c in (0.02, 1.06)] + [(p(0, a * 0.41, c), (0.80, 0.045, 0.045), m) for a in (-1, 1) for c in (0.02, 1.06)], pt('metal'), 0.006, 1)
    boxes('sat deck', [(p(0, 0, 1.075), (0.80, 0.80, 0.02), m)], pt('silver foil'))
    # One wing of solar cells is folded out, the other still lies on the table of its trolley.
    for k in range(2):
        c = 0.62 + 0.52 + k * 1.0
        soft('sat panel', [(p(c, 0, 0.60), (0.95, 0.025, 0.86), m)], pt('white metal'), 0.006, 1)
        boxes('sat cells', [(p(c - 0.38 + i * 0.152, s * 0.014, 0.27 + j * 0.132), (0.143, 0.004, 0.123), m) for i in range(6) for j in range(6) for s in (-1, 1)], pt('cells'))
    boxes('sat hinges', [(p(0.52, 0, c), (0.26, 0.04, 0.035), m) for c in (0.35, 0.85)] + [(p(1.64, 0, c), (0.07, 0.05, 0.07), m) for c in (0.3, 0.9)], pt('metal'))
    lathe('sat dish', [(0.02, 0), (0.10, 0.012), (0.20, 0.045), (0.29, 0.095), (0.33, 0.125), (0.335, 0.128), (0.29, 0.085), (0.20, 0.033), (0.0, -0.012)], pt('white metal'), None, 28).location = p(0, 0, 1.17)
    beams('sat feed', [(p(0.25 * math.cos(t), 0.25 * math.sin(t), 1.25), p(0, 0, 1.45)) for t in (0.5, 2.6, 4.7)] + [(p(0, 0, 1.42), p(0, 0, 1.47), 0.07)], 0.014, pt('dark metal'))
    beams('sat aerials', [(p(-0.33, 0.33, 1.08), p(-0.46, 0.46, 1.72)), (p(0.33, -0.33, 1.08), p(0.46, -0.46, 1.72))], 0.018, pt('metal'))
    beams('sat eyes', [(p(-0.28, -0.15, 1.08), p(-0.36, -0.22, 1.30), 0.11), (p(-0.12, -0.30, 1.08), p(-0.16, -0.40, 1.28), 0.11)], 0.11, pt('black'), None, 12)
    lathe('sat nozzle', [(0.03, 0.0), (0.05, -0.05), (0.09, -0.11), (0.085, -0.11), (0.0, 0.0)], pt('dark metal'), None, 16).location = p(0, 0, 0.0)
    soft('sat boxes', [(p(0.43, -0.2, 0.75), (0.06, 0.22, 0.16), m), (p(-0.43, 0.15, 0.4), (0.06, 0.26, 0.2), m), (p(0.1, -0.43, 0.65), (0.2, 0.06, 0.26), m)], pt('dark metal'), 0.008, 1)
    pipe('sat wires', [p(0.42, -0.2, 0.66), p(0.47, -0.15, 0.45), p(0.45, 0.1, 0.3), p(0.43, 0.25, 0.1), p(0.6, 0.3, -0.5)], 0.012, pt('orange cloth'), None, 1).data.resolution_u = 5


def office():
    """Level 1 office for ten people: two floors, 18 by 10 m, with a wooden front to the south."""
    W, D, H = 9.0, 5.0, 3.5
    dark_, metal, zinc, white_, grey_ = (pt(k) for k in ('dark metal', 'metal', 'zinc', 'white metal', 'grey metal'))
    boxes('plinth', [((0, 0, 0.12), (2 * W + 0.5, 2 * D + 0.5, 0.24))], stone, None, 0.03)
    # Ground floor in pale plaster, upper floor set forward and clad with larch.
    t = 0.3
    boxes('lower', [((0, D - t / 2, H / 2 + 0.2), (2 * W, t, H)), ((W - t / 2, 0, H / 2 + 0.2), (t, 2 * D, H)), ((-W + t / 2, 0, H / 2 + 0.2), (t, 2 * D, H)), ((-W + 1.4, -D + t / 2, H / 2 + 0.2), (2.8, t, H)), ((W - 0.6, -D + t / 2, H / 2 + 0.2), (1.2, t, H)), ((0, -D + t / 2, H - 0.05), (2 * W, t, 0.5))], plaster)
    boxes('skirting', [((s * (W + 0.012), 0, 0.42), (0.03, 2 * D + 0.03, 0.36)) for s in (-1, 1)], pt('grey metal'))
    boxes('slab', [((0.6, -0.5, H + 0.35), (2 * W + 1.3, 2 * D + 1.1, 0.35))], concrete_, None, 0.02)
    z0, z1 = H + 0.5, 2 * H + 0.35
    X0, X1, Y0, Y1 = -W + 0.5, W + 1.0, -D - 0.8, D - 0.3
    slats, backs = [], []

    def cladding(a, b, holes):
        """Upright boards of two widths, set forward and back in turn, with holes for windows."""
        a, b = Vector(a), Vector(b)
        long = (b - a).length
        d = (b - a) / long
        flat = abs(d.x) > 0.5
        s, i = 0.0, 0
        while s < long - 0.02:
            w = min((0.135, 0.075, 0.135, 0.105)[i % 4], long - s)
            q = a + d * (s + w / 2)
            hole = next((h for h in holes if h[0] < s + w / 2 < h[1]), None)
            for low, high in ([(z0, z1)] if not hole else [(z0, hole[2]), (hole[3], z1)]):
                # Long boards meet at a joint half way up.
                for l, h in ([(low, high)] if high - low < 2.2 else [(low, z0 + 1.7 - 0.004), (z0 + 1.7 + 0.004, high)]):
                    if h - l > 0.05:
                        depth = 0.075 if i % 2 else 0.05
                        slats.append(((q.x, q.y, (l + h) / 2), (w - 0.012 if flat else depth, depth if flat else w - 0.012, h - l)))
            s += w
            i += 1
        # The dark wall behind the boards, with the same holes.
        s = 0.0
        inward = Vector((0, 1)) if flat and a.y < 0 else Vector((0, -1)) if flat else Vector((-1, 0)) if a.x > 0 else Vector((1, 0))
        for h in [*sorted(holes), (long, long, 0, 0)]:
            for s0, s1, l, u in ((s, h[0], z0, z1), (h[0], h[1], z0, h[2]), (h[0], h[1], h[3], z1)):
                if s1 - s0 > 0.02 and u - l > 0.02:
                    q = a + d * (s0 + s1) / 2 + inward * 0.13
                    backs.append(((q.x, q.y, (l + u) / 2), (s1 - s0 if flat else 0.16, 0.16 if flat else s1 - s0, u - l)))
            s = h[1]

    front = [(1.0, 5.2, z0 + 0.75, z1 - 0.45), (6.2, 10.4, z0 + 0.75, z1 - 0.45), (11.4, 16.4, z0 + 0.1, z1 - 0.45)]
    east = [(2, 5, z0 + 0.75, z1 - 0.45), (6.6, 8.4, z0 + 0.75, z1 - 0.45)]
    west = [(5.5, 8, z0 + 0.75, z1 - 0.45)]
    north = [(2, 4, z0 + 1, z1 - 0.5), (7, 9, z0 + 1, z1 - 0.5), (12, 14, z0 + 1, z1 - 0.5)]
    cladding((X0, Y0), (X1, Y0), front)
    cladding((X1, Y0), (X1, Y1), east)
    cladding((X0, Y0), (X0, Y1), west)
    cladding((X0, Y1), (X1, Y1), north)
    boxes('slats', slats, pt('larch'))
    boxes('backs', backs, pt('plaster in'))
    soft('corner posts', [((x, y, (z0 + z1) / 2), (0.14, 0.14, z1 - z0)) for x in (X0, X1) for y in (Y0, Y1)], dark_, 0.015, 1)
    # Windows: frames with depth, sills, panes. The panes mirror the sky.
    panes, frames, thin = [], [], []

    def window(side, s0, s1, l, h, parts):
        """Puts one window into a wall; `side` tells the wall."""
        flat = side in 'sn'
        place = {'s': lambda s, o: (X0 + s, Y0 - o), 'n': lambda s, o: (X0 + s, Y1 + o), 'e': lambda s, o: (X1 + o, Y0 + s), 'w': lambda s, o: (X0 - o, Y0 + s)}[side]
        size = lambda along, deep, up: (along, deep, up) if flat else (deep, along, up)
        mid, w, zm = (s0 + s1) / 2, s1 - s0, (l + h) / 2
        panes.append(((*place(mid, -0.07), zm), size(w - 0.06, 0.02, h - l - 0.06)))
        frames.extend([((*place(s, 0.0), zm), size(0.07, 0.22, h - l + 0.07)) for s in (s0, s1)] + [((*place(mid, 0.0), z), size(w + 0.07, 0.22, 0.07)) for z in (l, h)])
        thin.extend([((*place(s0 + w * k / parts, -0.045), zm), size(0.055, 0.09, h - l)) for k in range(1, parts)])
        thin.append(((*place(mid + w / parts, -0.045), l + 0.62), size(w / parts, 0.08, 0.05)))
        frames.append(((*place(mid, 0.10), l - 0.045), size(w + 0.16, 0.22, 0.025)))
        return place, size

    for s0, s1, l, h in front:
        window('s', s0, s1, l, h, 3 if s1 - s0 < 4.5 else 4)
    for s0, s1, l, h in east:
        window('e', s0, s1, l, h, 2)
    for s0, s1, l, h in west:
        window('w', s0, s1, l, h, 2)
    for s0, s1, l, h in north:
        window('n', s0, s1, l, h, 2)
    soft('window frames', frames, dark_, 0.012, 1)
    boxes('window bars', thin, dark_)
    # The glass front below: posts, rails, and an entrance with two doors.
    panes += [((1.0, -D + 0.14, 1.72), (2 * W - 4.1, 0.02, 2.95))]
    bars = [((-W + 2.8 + k * 1.74, -D + 0.06, 1.72), (0.07, 0.18, 2.95)) for k in range(9)]
    bars += [((1.0, -D + 0.06, z), (2 * W - 4.0, 0.18, 0.08)) for z in (0.27, 2.62, 3.18)]
    soft('front bars', bars, dark_, 0.01, 1)
    dx = -W + 4.6 - 0.93
    dx = -W + 2.8 + 1.74 * 1.5
    soft('door frames', [((dx + s * 0.42 + e * 0.38, -D - 0.02, 1.42), (0.075, 0.07, 2.28)) for s in (-1, 1) for e in (-1, 1)] + [((dx + s * 0.42, -D - 0.02, z), (0.8, 0.07, w)) for s in (-1, 1) for z, w in ((0.36, 0.14), (2.53, 0.08))], pt('galley blue'), 0.01, 1)
    beams('door grips', [((dx + s * 0.09, -D - 0.10, 0.95), (dx + s * 0.09, -D - 0.10, 1.75)) for s in (-1, 1)], 0.035, metal, None, 8)
    boxes('panes', panes, glass)
    # Entrance: a canopy on two posts, a wide step, a mat, plants, a lamp, the mark.
    soft('canopy', [((dx, -D - 1.55, 3.02), (3.6, 2.3, 0.12))], dark_, 0.02, 1)
    boxes('canopy wood', [((dx - 1.7 + k * 0.142, -D - 1.55, 2.945), (0.125, 2.2, 0.025)) for k in range(25)], pt('larch'))
    beams('canopy posts', [((dx + s * 1.65, -D - 2.5, 0.1), (dx + s * 1.65, -D - 2.5, 2.96)) for s in (-1, 1)], 0.10, dark_)
    boxes('step', [((dx, -D - 1.55, 0.09), (4.0, 2.6, 0.17)), ((dx, -D - 3.05, 0.045), (4.0, 0.5, 0.09))], stone, None, 0.02)
    soft('mat', [((dx, -D - 0.75, 0.185), (1.6, 0.9, 0.02))], pt('rubber'), 0.006, 1)
    boxes('canopy lamps', [((dx + s * 0.9, -D - 1.55, 2.925), (0.16, 0.16, 0.02)) for s in (-1, 1)], glow)
    for s in (-1, 1):
        plant(dx + s * 1.55, -D - 0.55, 0.17, 1.35, 'grey metal', 60)
    sign(-W + 1.4, -D - 0.005, 2.35, -math.pi / 2, 'emblem', 1.25)
    office_inside(W, D, H, X0, X1, Y0, Y1, z0, z1, dx)
    office_roof(X0, X1, Y0, Y1, z1)
    # Pipes, wall units, lamps on the plain sides.
    for x in (-W - 0.07, W + 0.07):
        pipe('drain', [(x, D - 0.5, H + 0.15), (x, D - 0.5, 1.2), (x, D - 0.5, 0.35), (x * 1.012, D - 0.5, 0.2)], 0.05, zinc, None, 2).data.resolution_u = 4
        boxes('clips', [((x, D - 0.5, z), (0.13, 0.13, 0.035)) for z in (0.9, 2.0, 3.0)], zinc)
    m, p = at_place(W + 0.02, 1.2, 0.0, 0)
    soft('wall unit', [((W + 0.28, 1.2, 1.0), (0.36, 0.95, 0.72)), ((W + 0.14, 3.0, 1.35), (0.22, 0.6, 0.85))], white_, 0.025, 1)
    lathe('wall fan', [(0.28, 0), (0.28, 0.03), (0.25, 0.03), (0.24, 0.005), (0, 0.005)], pt('black'), None, 20).matrix_world = Matrix.Translation((W + 0.46, 1.08, 1.0)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    beams('wall unit feet', [((W, 1.2 + s * 0.35, 0.62), (W + 0.45, 1.2 + s * 0.35, 0.62)) for s in (-1, 1)], 0.04, zinc)
    for y in (-3.2, 0):
        soft('wall lamp', [((W + 0.05, y, 2.75), (0.10, 0.16, 0.26))], dark_, 0.015, 1)
        boxes('wall lamp face', [((W + 0.06, y, 2.61), (0.07, 0.12, 0.02))], glow)
    # A narrow window on the east wall below.
    soft('low window frame', [((W + 0.005, -2.6 + s * 0.62, 1.85), (0.12, 0.06, 1.5)) for s in (-1, 1)] + [((W + 0.005, -2.6, 1.85 + s * 0.74), (0.12, 1.3, 0.06)) for s in (-1, 1)] + [((W + 0.06, -2.6, 1.07), (0.20, 1.4, 0.03))], dark_, 0.01, 1)
    boxes('low window', [((W + 0.012, -2.6, 1.85), (0.02, 1.2, 1.44))], pt('dark window'))
    # The terrace: tables of boards, sunshades, bicycles, bins, planters.
    for k in range(3):
        bench_table(1.6 + k * 3.1, -D - 3.2, 0.03 * (k - 1))
    for x in (1.6, 7.8):
        parasol(x + 1.0, -D - 4.35, 'cloth sand' if x < 5 else 'cloth blue')
    pipe('bike rack', [(-W - 1.0, -4.1, 0.05), (-W - 1.0, -4.1, 0.6)], 0.02, metal, None, 1)
    for k in range(6):
        y = -4.4 + k * 0.62
        pipe('bike hoop', [(-W - 1.55, y, 0.0), (-W - 1.55, y, 0.62), (-W - 1.35, y, 0.80), (-W - 1.0, y, 0.80), (-W - 0.8, y, 0.62), (-W - 0.8, y, 0.0)], 0.024, metal, None, 1).data.resolution_u = 4
    for k, c in ((0, 'red metal'), (1, 'blue metal'), (3, 'white metal'), (4, 'green metal')):
        bicycle(-W - 1.35, -4.25 + k * 0.62, math.pi + 0.05 * (k - 2), c)
    for k, c in enumerate(('green metal', 'grey metal', 'blue metal')):
        x, y = -W - 0.75, 1.0 + k * 0.82
        soft('bin', [((x, y, 0.56), (0.66, 0.62, 0.92))], pt(c), 0.04, 1)
        soft('bin lid', [((x, y, 1.06), (0.74, 0.68, 0.09))], pt(c), 0.03, 1)
        beams('bin wheels', [((x + 0.27, y + s * 0.26, 0.1), (x + 0.27, y + s * 0.33, 0.1)) for s in (-1, 1)], 0.2, pt('rubber'), None, 10)
    for x in (4.4, 6.3, 8.2):
        soft('planter', [((x, -D - 0.62, 0.26), (1.5, 0.48, 0.52))], pt('old plank'), 0.02, 1)
        boxes('soil', [((x, -D - 0.62, 0.523), (1.4, 0.38, 0.012))], pt('soil'))
        for j in range(4):
            plant(x - 0.52 + j * 0.35, -D - 0.62, 0.42, 0.62, 'soil', 18, 0.42)
    for x in (dx, 4.0):
        lamp((x, -D - 0.9, H + 0.1 if x > 0 else 2.88), 0, 130, False, spot=2.5)
    lamp((W + 0.35, -3.2, 2.6), 0, 50, False, spot=2.4)
    lamp((W + 0.35, 0, 2.6), 0, 50, False, spot=2.4)


def office_inside(W, D, H, X0, X1, Y0, Y1, z0, z1, dx):
    """Rooms behind the glass, seen by day and lit in the evening."""
    dark_, metal, white_ = pt('dark metal'), pt('metal'), pt('white metal')
    boxes('inside floors', [((0, 0, 0.27), (2 * W - 0.6, 2 * D - 0.6, 0.05)), (((X0 + X1) / 2, (Y0 + Y1) / 2, z0 + 0.03), (X1 - X0 - 0.4, Y1 - Y0 - 0.4, 0.05))], oak)
    boxes('inside walls', [((0, 0.9, H / 2 + 0.2), (2 * W - 0.6, 0.12, H - 0.1)), (((X0 + X1) / 2, 0.9, (z0 + z1) / 2), (X1 - X0 - 0.4, 0.12, z1 - z0)), ((2.2, -1.6, H / 2 + 0.2), (0.1, 5.0, H - 0.1)), ((X0 + 5.7, -2.2, (z0 + z1) / 2), (0.1, 6.2, z1 - z0))], pt('plaster in'))
    boxes('ceilings', [((0, -0.4, H + 0.155), (2 * W - 0.6, 2 * D - 1.4, 0.03)), (((X0 + X1) / 2, (Y0 + Y1) / 2, z1 - 0.03), (X1 - X0 - 0.4, Y1 - Y0 - 0.4, 0.04))], pt('plaster in'))
    f = 0.30
    # Below: reception, a corner to sit, a meeting room, a kitchen.
    soft('reception', [((-1.3, -1.4, f + 0.52), (2.6, 0.75, 1.04))], pt('larch'), 0.02, 1)
    soft('reception top', [((-1.3, -1.4, f + 1.07), (2.8, 0.9, 0.05))], pt('desk white'), 0.01, 1)
    boxes('reception screen', [((-1.0, -1.1, f + 1.33), (0.6, 0.03, 0.36))], dark_)
    chair(-1.0, -0.5, f, -1.57)
    sign(-1.3, 0.82, f + 2.2, -math.pi / 2, 'emblem', 1.1)
    soft('sofa', [((-7.2, -0.1, f + 0.24), (2.3, 0.85, 0.30)), ((-7.2, 0.30, f + 0.58), (2.3, 0.22, 0.55)), ((-8.3, -0.1, f + 0.42), (0.2, 0.85, 0.5)), ((-6.1, -0.1, f + 0.42), (0.2, 0.85, 0.5))], pt('cloth blue'), 0.06, 2)
    soft('low table', [((-7.2, -1.5, f + 0.38), (1.1, 0.6, 0.05))], pt('oak top'), 0.01, 1)
    beams('low table legs', [((-7.2 + a * 0.45, -1.5 + b * 0.22, f), (-7.2 + a * 0.45, -1.5 + b * 0.22, f + 0.36)) for a in (-1, 1) for b in (-1, 1)], 0.035, dark_)
    boxes('rug', [((-7.2, -1.3, f + 0.008), (2.8, 2.2, 0.015))], pt('cloth red'))
    plant(-8.2, -3.6, f, 1.8, 'pot', 50)
    plant(0.9, -3.9, f, 1.6, 'earth pot', 46)
    plant(1.7, 0.4, f, 1.5, 'pot', 40)
    soft('meeting table', [((5.4, -2.0, f + 0.73), (3.4, 1.25, 0.05))], pt('oak top'), 0.012, 1)
    beams('meeting legs', [((5.4 + a * 1.4, -2.0 + b * 0.45, f), (5.4 + a * 1.2, -2.0 + b * 0.3, f + 0.71)) for a in (-1, 1) for b in (-1, 1)], 0.06, dark_)
    for a in (-1.15, 0, 1.15):
        chair(5.4 + a, -3.0, f, math.pi / 2, 'cloth sand')
        chair(5.4 + a, -1.0, f, -math.pi / 2, 'cloth sand')
    soft('wall screen', [((5.4, 0.80, f + 1.75), (1.9, 0.05, 1.08))], pt('black'), 0.01, 1)
    boxes('wall screen face', [((5.4, 0.772, f + 1.75), (1.82, 0.006, 1.0))], pt('screen on'))
    for x in (4.7, 6.1):
        beams('hanging lamp wire', [((x, -2.0, H + 0.14), (x, -2.0, f + 2.05))], 0.012, dark_)
        lathe('hanging lamp', [(0.04, 0.22), (0.10, 0.18), (0.24, 0.0), (0.23, 0.0), (0.06, 0.15)], pt('yellow metal'), None, 18).location = (x, -2.0, f + 1.85)
    shelf(8.2, 0.55, f, -math.pi / 2, 1.0, 2.1)
    for x, w, c in ((-4.6, 1.2, 'cloth red'), (-3.6, 0.6, 'cloth blue'), (3.2, 0.8, 'cloth sand')):
        soft('picture', [((x, 0.815, f + 1.75), (w, 0.04, 0.8))], white_, 0.008, 1)
        boxes('picture face', [((x, 0.79, f + 1.75), (w - 0.14, 0.012, 0.66))], pt(c))
    # Above: work places, shelves, a drawing board with notes, blinds at some windows.
    f = z0 + 0.055
    for x, y, turn in ((-7.2, -3.9, math.pi / 2), (-4.9, -3.9, math.pi / 2), (-1.4, -3.9, math.pi / 2), (0.9, -3.9, math.pi / 2), (4.0, -3.9, math.pi / 2), (6.2, -3.9, math.pi / 2), (8.4, -2.0, 0.0), (-6.0, -1.2, -math.pi / 2), (0.0, -1.2, -math.pi / 2), (5.0, -1.2, -math.pi / 2)):
        desk(x, y, f, turn, 1.6, random.choice(('desk white', 'oak top')), random.choice((1, 2, 2)))
        m = turned(turn)
        c = Vector((x, y, 0)) + m @ Vector((-0.75, random.uniform(-0.2, 0.2), 0))
        chair(c.x, c.y, f, turn + random.uniform(-0.5, 0.5), random.choice(('cloth grey', 'cloth blue', 'cloth sand')))
    for x in (-7.6, -6.5, -1.6, -0.5, 6.9, 8.0):
        shelf(x, 0.63, f, -math.pi / 2, 1.0, 2.0)
    for x in (-8.0, -3.2, 2.3, 9.2):
        plant(x, -0.1 if x > 0 else -0.2, f, 1.5, random.choice(('pot', 'earth pot')), 42)
    soft('board', [((3.4, 0.81, f + 1.6), (2.2, 0.04, 1.2))], pt('paper'), 0.008, 1)
    boxes('board notes', [((2.6 + random.uniform(0, 1.6), 0.78, f + 1.15 + random.uniform(0, 0.9)), (random.uniform(0.1, 0.3), 0.008, random.uniform(0.02, 0.22))) for _ in range(18)], pt('cloth blue'))
    # Blinds, let down to different heights.
    items = []
    for s0, s1, drop_ in ((1.0, 2.35, 0.9), (2.45, 3.75, 0.35), (6.2, 7.55, 0.5), (9.05, 10.4, 1.1), (11.4, 12.6, 0.3)):
        top = z1 - 0.52
        items.append(((X0 + (s0 + s1) / 2, Y0 + 0.24, top + 0.02), (s1 - s0, 0.06, 0.05)))
        items += [((X0 + (s0 + s1) / 2, Y0 + 0.24, top - 0.04 - k * 0.05), (s1 - s0 - 0.03, 0.045, 0.006), Matrix.Rotation(0.6, 3, 'X')) for k in range(int(drop_ / 0.05))]
    boxes('blinds', items, pt('desk white'))
    for x in (-6, -2, 4.0, 7):
        boxes(f'glow {x}', [((x, -2.2, H + 0.12), (1.5, 0.16, 0.03)), ((x + 0.5, -2.6, z1 - 0.10), (1.5, 0.16, 0.03))], glow)
        lamp((x, -2.2, H + 0.06), (1.5, 0.3), 95)
        lamp((x + 0.5, -2.6, z1 - 0.14), (1.5, 0.3), 95)


def office_roof(X0, X1, Y0, Y1, z1):
    dark_, metal, zinc, white_ = pt('dark metal'), pt('metal'), pt('zinc'), pt('white metal')
    cx, cy = (X0 + X1) / 2, (Y0 + Y1) / 2
    boxes('parapet', [((cx, Y0 + 0.05, z1 + 0.22), (X1 - X0 + 0.1, 0.22, 0.46)), ((cx, Y1 - 0.05, z1 + 0.22), (X1 - X0 + 0.1, 0.22, 0.46)), ((X0 + 0.05, cy, z1 + 0.22), (0.22, Y1 - Y0, 0.46)), ((X1 - 0.05, cy, z1 + 0.22), (0.22, Y1 - Y0, 0.46))], concrete_)
    # A metal cap lies on the wall and stands out a little, with joints.
    soft('cap', [((cx, y, z1 + 0.47), (X1 - X0 + 0.32, 0.36, 0.05)) for y in (Y0 + 0.03, Y1 - 0.03)] + [((x, cy, z1 + 0.47), (0.36, Y1 - Y0, 0.05)) for x in (X0 + 0.03, X1 - 0.03)] + [((cx, Y0 - 0.14, z1 + 0.41), (X1 - X0 + 0.32, 0.02, 0.12)), ((cx, Y1 + 0.14, z1 + 0.41), (X1 - X0 + 0.32, 0.02, 0.12)), ((X1 + 0.14, cy, z1 + 0.41), (0.02, Y1 - Y0 + 0.28, 0.12)), ((X0 - 0.14, cy, z1 + 0.41), (0.02, Y1 - Y0 + 0.28, 0.12))], zinc, 0.012, 1)
    boxes('cap joints', [((X0 + 2.2 + k * 2.35, y, z1 + 0.485), (0.06, 0.37, 0.035)) for k in range(8) for y in (Y0 + 0.03, Y1 - 0.03)], zinc)
    boxes('flat roof', [((cx, cy, z1 + 0.05), (X1 - X0, Y1 - Y0, 0.1))], gravel)
    boxes('roof slabs', [((X0 + 4.55, Y0 + 0.9 + k * 0.62, z1 + 0.125), (0.6, 0.58, 0.05)) for k in range(14)], pt('pot'))
    tilt = Matrix.Rotation(math.radians(24), 3, 'X')
    for r in range(3):
        for c in range(6):
            at = Vector((X0 + 6.1 + c * 1.72, Y0 + 2.2 + r * 2.5, z1 + 0.6))
            boxes(f'solar {r}{c}', [(at, (1.66, 1.1, 0.03), tilt)], solar)
            boxes(f'solar rim {r}{c}', [(at + tilt @ Vector((0, s * 0.56, 0)), (1.70, 0.03, 0.05), tilt) for s in (-1, 1)] + [(at + tilt @ Vector((s * 0.84, 0, 0)), (0.03, 1.12, 0.05), tilt) for s in (-1, 1)], metal)
            beams(f'solar feet {r}{c}', [(at + Vector((s * 0.6, 0.45, 0.16)), at + Vector((s * 0.6, 0.45, -0.5))) for s in (-1, 1)] + [(at + Vector((s * 0.6, 0.45, -0.48)), at + Vector((s * 0.6, -0.5, -0.48))) for s in (-1, 1)], 0.04, zinc)
        boxes('ballast', [((X0 + 5.6 + c * 1.72, Y0 + 2.62 + r * 2.5, z1 + 0.14), (0.4, 0.2, 0.09)) for c in range(7)], pt('pot'))
    cooler(X0 + 2.0, Y1 - 1.8, z1 + 0.1, 0, (2.3, 1.3, 1.0), 2)
    cooler(X0 + 1.7, Y0 + 2.4, z1 + 0.1, 0.0, (1.2, 1.2, 0.7), 1)
    pipe('roof pipe', [(X0 + 2.0, Y1 - 2.4, z1 + 0.6), (X0 + 2.0, Y1 - 2.9, z1 + 0.45), (X0 + 2.0, Y1 - 3.6, z1 + 0.32), (X0 + 1.9, Y0 + 3.6, z1 + 0.32), (X0 + 1.8, Y0 + 3.0, z1 + 0.45)], 0.09, zinc, None, 3).data.resolution_u = 5
    soft('hatch', [((X0 + 3.4, Y0 + 4.6, z1 + 0.28), (0.95, 0.95, 0.35)), ((X0 + 3.4, Y0 + 4.6, z1 + 0.48), (1.05, 1.05, 0.07))], white_, 0.02, 1)
    for x, y in ((X0 + 3.9, Y1 - 0.8), (X1 - 4.4, Y1 - 0.7)):
        lathe('air pipe', [(0.07, 0), (0.07, 0.5), (0.13, 0.52), (0.13, 0.58), (0, 0.64)], zinc, None, 14).location = (x, y, z1 + 0.1)
    # The mast with rungs, aerials and wires, and the dish with its arms.
    mx, my = X1 - 1.0, Y1 - 1.0
    beams('mast', [((mx, my, z1), (mx, my, z1 + 5.0), 0.09)] + [((mx, my, z1 + h), (mx - 0.75, my, z1 + h), 0.035) for h in (3.2, 3.9, 4.6)], 0.09, zinc, None, 8)
    beams('mast aerials', [((mx - 0.72, my, z1 + h - 0.05), (mx - 0.72, my, z1 + h + 0.75)) for h in (3.2, 3.9, 4.6)], 0.045, white_, None, 6)
    beams('yagi', [((mx + 0.05, my - 0.1, z1 + 2.7), (mx + 0.05, my - 1.4, z1 + 2.7))] + [((mx - 0.28 + k * 0.02, my - 0.3 - k * 0.2, z1 + 2.7), (mx + 0.38 - k * 0.02, my - 0.3 - k * 0.2, z1 + 2.7)) for k in range(6)], 0.018, metal)
    beams('wires', [((mx, my, z1 + 4.2), (mx + a, my + b, z1 + 0.1)) for a, b in ((-2.6, 0.5), (0.7, -2.6), (0.75, 0.6))], 0.014, metal)
    dish = lathe('dish', [(0.05 + 0.75 * k / 12, 0.3 * (k / 12) ** 2) for k in range(13)] + [(0.81, 0.30), (0.81, 0.285)] + [(0.8 - 0.75 * k / 12, 0.3 * ((12 - k) / 12) ** 2 - 0.025) for k in range(13)], white_, None, 40)
    turn = Matrix.Translation((X1 - 2.7, Y1 - 1.3, z1 + 1.15)) @ Euler((0.75, 0.0, 0.5)).to_matrix().to_4x4()
    dish.matrix_world = turn
    beams('dish arms', [(turn @ Vector((0.7 * math.cos(a), 0.7 * math.sin(a), 0.24)), turn @ Vector((0, 0, 0.72))) for a in (0.3, 2.4, 4.5)], 0.022, zinc)
    beams('dish horn', [(turn @ Vector((0, 0, 0.62)), turn @ Vector((0, 0, 0.80)))], 0.10, dark_, None, 12)
    beams('dish foot', [((X1 - 2.7, Y1 - 1.3, z1), (X1 - 2.7, Y1 - 1.3, z1 + 1.05))], 0.12, zinc, None, 10)
    soft('dish box', [((X1 - 2.7, Y1 - 1.15, z1 + 1.0), (0.24, 0.24, 0.26)), ((X1 - 2.7, Y1 - 1.3, z1 + 0.13), (0.8, 0.8, 0.10))], pt('grey metal'), 0.02, 1)


def yard():
    """Fence, gate, light poles, containers, pallets, cars, markers of the free plots."""
    x0, x1, y0, y1 = -86, 86, -66, 62
    metal, zinc, dark_, blue_, white_, yellow_, green_ = (pt(k) for k in ('metal', 'zinc', 'dark metal', 'blue metal', 'white metal', 'yellow metal', 'green metal'))
    posts, mesh_, bars, caps, feet = [], [], [], [], []

    def run(a, b):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        n = max(1, round((b - a).length / 3.0))
        for i in range(n + 1):
            p = a + (b - a) * i / n
            posts.append((p, p + Vector((0, 0, 2.08)), 0.062))
            caps.append((p + Vector((0, 0, 2.09)), (0.075, 0.075, 0.025)))
            feet.append((p + Vector((0, 0, 0.03)), (0.24, 0.24, 0.07)))
        for h in (0.10, 1.0, 1.98):
            bars.append((a + Vector((0, 0, h)), b + Vector((0, 0, h)), 0.028))
        mesh_.append((a, b))

    for a, b in (((x0, y0), (-6, y0)), ((6, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        run(a, b)
    beams('fence posts', posts, 0.062, green_, None, 6)
    beams('fence bars', bars, 0.028, green_)
    boxes('fence caps', caps, green_)
    boxes('fence feet', feet, pt('pot'))
    # Wire mesh: thin sheets that the game draws with a pattern of holes.
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for a, b in mesh_:
        f = bm.faces.new([bm.verts.new(p) for p in (a, b, b + Vector((0, 0, 1.95)), a + Vector((0, 0, 1.95)))])
        for loop, c in zip(f.loops, ((0, 0), ((b - a).length, 0), ((b - a).length, 1.95), (0, 1.95))):
            loop[uv].uv = c
    link('wire', bm, material('wire', plain((0.05, 0.10, 0.07))))
    # The gate: stone posts with caps and lamps, a sliding gate on wheels, a motor.
    boxes('gate posts', [((s * 6, y0, 1.15), (0.42, 0.42, 2.3)) for s in (-1, 1)], stone, None, 0.025)
    soft('gate caps', [((s * 6, y0, 2.33), (0.54, 0.54, 0.08)) for s in (-1, 1)], pt('pot'), 0.02, 1)
    for s in (-1, 1):
        lathe('gate lamp', [(0.05, 0), (0.05, 0.05), (0.08, 0.06), (0.08, 0.22), (0.10, 0.23), (0.02, 0.30), (0, 0.30)], dark_, None, 10).location = (s * 6, y0, 2.36)
        lathe('gate bulb', [(0.083, 0.07), (0.083, 0.21)], glow, None, 10).location = (s * 6, y0, 2.36)
        lamp((s * 6, y0 + 0.0, 2.75), 0, 60, False, spot=2.9)
    gx0, gx1, gy = -13.2, -6.3, y0 + 0.4
    beams('gate', [((gx0, gy, h), (gx1, gy, h), 0.08) for h in (0.22, 1.85)] + [((x, gy, 0.22), (x, gy, 1.85), 0.08) for x in (gx0, (gx0 + gx1) / 2, gx1)] + [((gx0 + 0.13 + k * 0.128, gy, 0.22), (gx0 + 0.13 + k * 0.128, gy, 1.98), 0.024) for k in range(53)], 0.05, dark_)
    beams('gate wheels', [((x, gy - 0.03, 0.10), (x, gy + 0.03, 0.10)) for x in (gx0 + 0.6, gx1 - 0.6)], 0.17, metal, None, 14)
    boxes('gate rail', [((-3.5, gy, 0.012), (19.5, 0.06, 0.024))], metal)
    soft('gate motor', [((-6.7, y0 + 0.8, 0.32), (0.32, 0.26, 0.62))], white_, 0.03, 1)
    # Gatehouse: a small building with windows on three sides, a door and an overhanging roof.
    gx, gy = 9.4, y0 + 3.6
    boxes('gatehouse', [((gx, gy, 0.55), (3.0, 2.6, 0.9)), ((gx, gy + 1.0, 1.75), (3.0, 0.6, 1.7)), ((gx, gy, 2.45), (3.0, 2.6, 0.32))] + [((gx + a * 1.41, gy + b * 1.21, 1.6), (0.18, 0.18, 1.6)) for a in (-1, 1) for b in (-1, 1)], plaster, None, 0.02)
    boxes('gatehouse base', [((gx, gy, 0.07), (3.4, 3.0, 0.14))], stone, None, 0.02)
    boxes('gatehouse glass', [((gx, gy - 1.24, 1.65), (2.66, 0.03, 1.3)), ((gx - 1.44, gy - 0.25, 1.65), (0.03, 1.8, 1.3)), ((gx + 1.44, gy - 0.25, 1.65), (0.03, 1.8, 1.3))], pt('dark window'))
    soft('gatehouse frames', [((gx + k * 0.89, gy - 1.27, 1.65), (0.05, 0.06, 1.3)) for k in (-1.5, -0.5, 0.5, 1.5)] + [((gx, gy - 1.27, z), (2.72, 0.07, 0.05)) for z in (1.01, 2.28)] + [((gx + s * 1.47, gy - 0.25, z), (0.07, 1.86, 0.05)) for s in (-1, 1) for z in (1.01, 2.28)] + [((gx + s * 1.47, gy - 0.25 + k * 0.9, 1.65), (0.06, 0.05, 1.3)) for s in (-1, 1) for k in (-1, 0, 1)], dark_, 0.008, 1)
    soft('gatehouse roof', [((gx, gy - 0.1, 2.70), (3.9, 3.6, 0.16)), ((gx, gy - 0.1, 2.80), (3.7, 3.4, 0.06))], blue_, 0.02, 1)
    soft('gatehouse sill', [((gx, gy - 1.33, 0.99), (2.9, 0.22, 0.03))], zinc, 0.006, 1)
    beams('barrier', [((6.6, y0 + 3.2, 1.05), (0.6, y0 + 3.2, 1.22), 0.10)], 0.1, pt('sign white'))
    boxes('barrier marks', [((6.2 - k * 1.1, y0 + 3.2, 1.062 + k * 0.0312), (0.5, 0.112, 0.112)) for k in range(5)], pt('red metal'))
    soft('barrier box', [((6.9, y0 + 3.2, 0.58), (0.36, 0.42, 1.12)), ((6.9, y0 + 3.2, 1.16), (0.42, 0.48, 0.06))], yellow_, 0.025, 1)
    beams('barrier rest', [((0.75, y0 + 3.2, 0), (0.75, y0 + 3.2, 1.14))], 0.07, zinc)
    # Flags that wave in the sea wind; the game moves the cloth.
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for k, x in enumerate((-9, -11)):
        lathe('flag pole', [(0.07, 0), (0.07, 0.4), (0.055, 0.42), (0.032, 8.9), (0.06, 8.92), (0.06, 9.0), (0, 9.04)], white_, None, 10).location = (x, y0 + 4.5, 0)
        soft('flag foot', [((x, y0 + 4.5, 0.03), (0.4, 0.4, 0.06))], pt('pot'), 0.01, 1)
        beams('flag rope', [((x + 0.075, y0 + 4.5, 1.2), (x + 0.05, y0 + 4.5, 8.8))], 0.01, white_)
        cols, rows = 14, 6
        grid = [[bm.verts.new((x + 0.06 + 2.4 * i / cols, y0 + 4.5, 7.25 + 1.5 * j / rows)) for i in range(cols + 1)] for j in range(rows + 1)]
        for j in range(rows):
            for i in range(cols):
                f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
                for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                    loop[uv].uv = (a / cols, k * 0.5 + 0.48 * b / rows)
    link('cloth', bm, material('cloth', None), None, True)
    # Light poles along the lane and around the apron.
    for x, y, s in [(-4.2, -52, 1), (4.2, -28, -1), (-4.2, -4, 1), (4.2, 20, -1), (-4.2, 44, 1), (30, 2, 1), (59, 2, -1), (-22, -50, -1)]:
        lamp_post(x, y, s)
    # Containers beside the hall, pallets, gas bottles, barrels, crates.
    container(66, 22, 0.02, orange_, pt('orange cloth'))
    container(66.3, 26.3, -0.03, blue, blue_)
    container(68.5, 38, 1.55, grey, pt('grey metal'))
    for k in range(9):
        px, py = 60 + (k % 3) * 1.7 + random.uniform(-0.2, 0.2), 9.5 + (k // 3) * 1.7 + random.uniform(-0.2, 0.2)
        turn = random.uniform(-0.15, 0.15)
        for h in range((3, 1, 4, 2, 0, 5, 1, 3, 0)[k]):
            pallet(px, py, h * 0.146, turn + random.uniform(-0.05, 0.05))
    m, p = at_place(60 + 3.4, 9.5, 4 * 0.146, 0.1)
    soft('sacks', [(p(-0.28 + a * 0.56, -0.2 + b * 0.4, 0.07 + c * 0.13), (0.52, 0.38, 0.12), turned(random.uniform(-0.1, 0.1))) for a in (0, 1) for b in (0, 1) for c in range(4)], pt('cloth sand'), 0.045, 2)
    for x, y, z, size, turn in ((24.6, 17.0, 0, (1.7, 1.3, 1.2), 0.08), (26.5, 16.2, 0, (1.9, 1.3, 1.35), -0.06), (24.9, 17.1, 1.24, (1.2, 0.9, 0.8), 0.25), (27.2, 19.4, 0, (1.5, 1.2, 1.05), 0.2), (25.3, 20.6, 0, (1.4, 1.1, 1.2), -0.15), (28.5, 24.2, 0, (1.7, 1.2, 1.1), 0.1), (26.6, 25.0, 0, (1.3, 1.1, 0.9), -0.2)):
        crate(x, y, z, size, turn)
    for y in (22.3, 22.35, 22.4):
        pallet(26.2, y, (y - 22.3) * 2.92, 0.1)
    for k in range(7):
        barrel(62 + (k % 4) * 0.68, 15.5 + (k // 4) * 0.68, 0.146, ('blue metal', 'blue metal', 'red metal', 'blue metal', 'blue metal', 'grey metal', 'blue metal')[k])
    for x in (62.35, 63.7):
        for y in (15.5, 16.18):
            pallet(x, y, 0, 0.0)
    boxes('bottles rack', [((58.5, 32, 0.05), (3.3, 1.5, 0.10))], zinc)
    beams('bottles cage', [((58.5 + a * 1.6, 32 + b * 0.7, 0.1), (58.5 + a * 1.6, 32 + b * 0.7, 2.0)) for a in (-1, 0, 1) for b in (-1, 1)] + [((56.9, 32 + b * 0.7, z), (60.1, 32 + b * 0.7, z)) for b in (-1, 1) for z in (0.9, 2.0)] + [((58.5 + a * 1.6, 31.3, z), (58.5 + a * 1.6, 32.7, z)) for a in (-1, 1) for z in (0.9, 2.0)], 0.05, yellow_)
    soft('bottles roof', [((58.5, 32, 2.06), (3.5, 1.7, 0.05))], zinc, 0.01, 1)
    for k in range(12):
        bottle(57.3 + (k % 6) * 0.42, 31.75 + (k // 6) * 0.42, 0.1, ('green metal', 'grey metal', 'red metal')[(k // 2) % 3])
    sign(58.5, 31.28, 1.5, -math.pi / 2, 'warning', 0.5)
    # The water tank: rings of plates, a roof, a ladder with a cage, pipes.
    rings_ = []
    for k in range(5):
        rings_ += [(1.9 + 0.006 * (k % 2), 0.2 + k * 0.94), (1.9 + 0.006 * (k % 2), 0.2 + (k + 1) * 0.94 - 0.03), (1.925, 0.2 + (k + 1) * 0.94 - 0.02), (1.925, 0.2 + (k + 1) * 0.94)]
    lathe('water tank', [(2.12, 0), (2.12, 0.2), *rings_, (1.98, 4.92), (1.98, 4.98), (1.0, 5.30), (0.2, 5.42), (0, 5.42)], white, None, 56).location = (71, 48, 0)
    lathe('tank hatch', [(0.3, 5.3), (0.3, 5.5), (0.34, 5.5), (0.34, 5.56), (0, 5.6)], zinc, None, 16).location = (71.6, 48, -0.06)
    beams('tank ladder', [((68.95, 48 + s * 0.22, 0), (68.95, 48 + s * 0.22, 5.9)) for s in (-1, 1)] + [((68.95, 47.78, 0.3 + k * 0.33), (68.95, 48.22, 0.3 + k * 0.33), 0.026) for k in range(16)], 0.045, yellow_)
    pipe('tank pipe', [(69.6, 46.6, 0.5), (69.2, 46.2, 0.5), (69.0, 45.9, 0.4), (69.0, 45.6, 0.0)], 0.07, blue_, None, 2).data.resolution_u = 5
    # Cars in their bays.
    red_, silver, white_car, navy, slate = (0.30, 0.018, 0.016), (0.42, 0.43, 0.45), (0.62, 0.62, 0.60), (0.015, 0.045, 0.11), (0.060, 0.068, 0.075)
    cars = []
    for k, (bay, shape, paint_) in enumerate(((0, 'saloon', silver), (1, 'hatch', red_), (3, 'offroader', navy), (4, 'saloon', slate), (6, 'van', white_car), (7, 'hatch', white_car))):
        some = car(f'car {k}', shape, paint_)
        turn = Matrix.Translation((-46.2 + bay * 2.7 + random.uniform(-0.12, 0.12), -44.1 + random.uniform(-0.2, 0.2), 0)) @ Matrix.Rotation(math.pi / 2 * (1 if k % 3 else -1) + random.uniform(-0.02, 0.02), 4, 'Z')
        for o in some:
            o.matrix_world = turn @ o.matrix_world
        cars += some
    # The two free plots: stakes with coloured tape.
    for cx, cy in ((-44, 30), (44, -28)):
        spots = [(cx + a * 28.5, cy + b * 19.5) for a, b in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0))]
        boxes(f'stakes {cx}', [((x, y, 0.55), (0.07, 0.07, 1.1)) for x, y in spots], pt('plank'))
        boxes(f'stake tops {cx}', [((x, y, 1.03), (0.078, 0.078, 0.16)) for x, y in spots], pt('orange cloth'))
        tape = []
        for (ax, ay), (bx, by) in zip(spots, spots[1:] + spots[:1]):
            pts = [(ax + (bx - ax) * t / 8, ay + (by - ay) * t / 8, 0.92 - 0.10 * (1 - (t / 4 - 1) ** 2)) for t in range(9)]
            tape += list(zip(pts, pts[1:]))
        beams(f'tape {cx}', tape, 0.03, pt('orange cloth'))
    # Soft dark patches below everything that stands on the ground.
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')

    def patch(x, y, w, d, turn=0.0):
        m, p = at_place(x, y, 0.035, turn)
        f = bm.faces.new([bm.verts.new(p(a * w / 2, b * d / 2, 0)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for loop, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = c

    for bay in (0, 1, 3, 4, 6, 7):
        patch(-46.2 + bay * 2.7, -44.1, 2.9, 6.0)
    for x, y, t in ((66, 22, 0.02), (66.3, 26.3, -0.03), (68.5, 38, 1.55)):
        patch(x, y, 8.0, 4.2, t)
    patch(26.0, 17.4, 6.5, 6.0); patch(27.2, 24.4, 5.5, 3.8); patch(61.8, 11.3, 6.5, 6.4); patch(63.0, 15.8, 4.4, 2.8); patch(71, 48, 6.0, 6.0); patch(gx, gy, 5.0, 4.6)
    link('shade', bm, material('shade', None))
    return cars


def join(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objects) > 1:
        bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active
    one.name = one.data.name = name
    return one


def probe_of(parts):
    """A copy of small things whose faces are shrunk a little, to ask how much light they get."""
    import numpy as np
    mesh = parts.data
    counts = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get('loop_total', counts)
    where = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get('vertex_index', where)
    points = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', points)
    normals = np.empty(len(mesh.polygons) * 3, np.float32)
    mesh.polygons.foreach_get('normal', normals)
    points = points.reshape(-1, 3)[where]
    starts = np.concatenate([[0], np.cumsum(counts)[:-1]])
    middles = np.add.reduceat(points, starts) / counts[:, None]
    middle = np.repeat(middles, counts, 0)
    points = points + (middle - points) * 0.14 + np.repeat(normals.reshape(-1, 3), counts, 0) * 0.004
    copy = bpy.data.meshes.new('probe')
    faces = [list(range(a, a + c)) for a, c in zip(starts.tolist(), counts.tolist())]
    copy.from_pydata(points.tolist(), [], faces)
    obj = link('probe', copy, material('probe', plain((0.8, 0.8, 0.8))))
    for kind in ('diffuse', 'glossy', 'shadow', 'transmission', 'volume_scatter'):
        setattr(obj, f'visible_{kind}', False)
    copy.color_attributes.active_color = copy.color_attributes.new('light', 'FLOAT_COLOR', 'CORNER')
    return obj


def corner_light(probe, samples):
    import numpy as np
    bpy.ops.object.select_all(action='DESELECT')
    probe.select_set(True)
    bpy.context.view_layer.objects.active = probe
    scene.cycles.samples = samples * 2
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    values = np.empty(len(probe.data.loops) * 4, np.float32)
    probe.data.color_attributes['light'].data.foreach_get('color', values)
    return values.reshape(-1, 4)[:, :3].mean(axis=1)


def finish_parts(parts, seen):
    """Writes colour, roughness, metal and light into the corners of the small things."""
    import numpy as np
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    mesh = parts.data
    n = len(mesh.loops)
    where = np.empty(n, np.int32)
    mesh.loops.foreach_get('vertex_index', where)
    normals = np.empty(n * 3, np.float32)
    mesh.corner_normals.foreach_get('vector', normals)
    # Corners that share a place and a direction share their light, so that round things are smooth.
    key = np.column_stack([where, np.round(normals.reshape(-1, 3) * 8).astype(np.int32)])
    _, same = np.unique(key, axis=0, return_inverse=True)
    same = same.ravel()
    count = np.bincount(same)
    light = np.zeros((n, 4), np.float32)
    light[:, 3] = 1
    for k, (label, scale) in enumerate((('sky', 1.0), ('inside', 12.0), ('outside', 12.0))):
        if label in seen:
            light[:, k] = np.clip((np.bincount(same, seen[label][0]) / count)[same] / scale, 0, 1)
    # Each piece differs a little from the next.
    ends = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get('vertices', ends)
    ends = ends.reshape(-1, 2)
    size = len(mesh.vertices)
    _, piece = connected_components(coo_matrix((np.ones(len(ends)), (ends[:, 0], ends[:, 1])), (size, size)), False)
    chance = np.random.default_rng(5).uniform(-1, 1, (piece.max() + 1, 3))[piece[where]]
    counts = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get('loop_total', counts)
    which = np.empty(len(mesh.polygons), np.int32)
    mesh.polygons.foreach_get('material_index', which)
    which = np.repeat(which, counts)
    table = np.array([(*PARTS[m.material.name][0], *PARTS[m.material.name][1:]) for m in parts.material_slots], np.float32)[which]
    color = table[:, :3] * (1 + table[:, 5:6] * (chance[:, :1] + 0.25 * chance[:, 1:2] * np.array([1, 0, -1])))
    high = np.empty(size * 3, np.float32)
    mesh.vertices.foreach_get('co', high)
    high = high.reshape(-1, 3)[where, 2]
    color *= (1 - 0.22 * np.clip(1 - high / 0.7, 0, 1))[:, None]
    while mesh.uv_layers:
        mesh.uv_layers.remove(mesh.uv_layers[0])
    uv = mesh.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.column_stack([table[:, 3], 1 - table[:, 4]]).astype(np.float32).ravel())
    for name, data in (('Color', np.column_stack([np.clip(color, 0, 1), np.ones(n)])), ('Light', light)):
        layer = mesh.color_attributes.new(name, 'FLOAT_COLOR', 'CORNER')
        layer.data.foreach_set('color', data.astype(np.float32).ravel())
    mesh.color_attributes.active_color = mesh.color_attributes['Color']
    mesh.color_attributes.render_color_index = 0
    one_material(parts)


def dim_corners(obj, sky):
    """Darkens the paint of vehicles where little sky is seen, such as below the doors."""
    import numpy as np
    mesh = obj.data
    n = len(mesh.loops)
    where, normals = np.empty(n, np.int32), np.empty(n * 3, np.float32)
    mesh.loops.foreach_get('vertex_index', where)
    mesh.corner_normals.foreach_get('vector', normals)
    _, same = np.unique(np.column_stack([where, np.round(normals.reshape(-1, 3) * 6).astype(np.int32)]), axis=0, return_inverse=True)
    same = same.ravel()
    sky = (np.bincount(same, sky) / np.bincount(same))[same]
    color = np.empty(n * 4, np.float32)
    layer = mesh.color_attributes['Color']
    layer.data.foreach_get('color', color)
    color = color.reshape(-1, 4)
    color[:, :3] *= (0.18 + 0.82 * np.clip(sky * 1.25, 0, 1))[:, None]
    layer.data.foreach_set('color', color.ravel())


def divide_long(obj, longest=2.4):
    """Light is stored in the corners, so a long beam needs some along its way too."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for cuts in (3, 2, 1):
        some = [e for e in bm.edges if e.calc_length() > longest * cuts]
        if some:
            bmesh.ops.subdivide_edges(bm, edges=some, cuts=cuts, use_grid_fill=True)
    bm.to_mesh(obj.data)
    bm.free()


def hide_unseen(objects, ground):
    """Takes away the faces that nobody can ever see, such as the backs of boards on a wall."""
    from mathutils.bvhtree import BVHTree
    points, faces = [], []
    for o in objects:
        base = len(points)
        points += [v.co.copy() for v in o.data.vertices]
        faces += [tuple(base + i for i in p.vertices) for p in o.data.polygons]
    if ground:
        base = len(points)
        points += [Vector((x, y, 0)) for x, y in ((-300, -300), (300, -300), (300, 300), (-300, 300))]
        faces.append((base, base + 1, base + 2, base + 3))
    tree = BVHTree.FromPolygons(points, faces)
    rays = [Vector((math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z)) for z, a in ((1 - 2 * (k + 0.5) / 60, k * 2.39996) for k in range(60))]
    for o in objects:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        gone = []
        for f in bm.faces:
            c = f.calc_center_median()
            n = f.normal
            some = [r for r in rays if r.dot(n) > 0.18]
            spots = [c, *(v.co + (c - v.co) * 0.12 for v in f.verts)]
            if not any(tree.ray_cast(q + n * 0.003, r, 0.9)[0] is None for q in spots for r in some):
                gone.append(f)
        print(o.name, len(bm.faces), 'faces,', len(gone), 'never seen', flush=True)
        bmesh.ops.delete(bm, geom=gone, context='FACES')
        bm.to_mesh(o.data)
        bm.free()


def bake_all(one, name, small=()):
    """Lays the mesh out flat, then writes its colours and its light into two pictures."""
    bpy.ops.object.select_all(action='DESELECT')
    one.select_set(True)
    bpy.context.view_layer.objects.active = one
    mesh = one.data
    while mesh.uv_layers:
        mesh.uv_layers.remove(mesh.uv_layers[0])
    mesh.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, scale_to_bounds=False, rotate_method='AXIS_ALIGNED')
    bpy.ops.uv.pack_islands(margin=2.0 / SIZE, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    scene.render.bake.margin = 3
    scene.cycles.use_denoising = False
    pictures, seen = {}, {}
    probes = [probe_of(o) for o in small if o]

    def bake(label, kind, size, samples, **how):
        image = bpy.data.images.new(label, size, size, float_buffer=kind != 'EMIT')
        image.colorspace_settings.name = 'Non-Color'
        if probes and label != 'color':
            seen[label] = [corner_light(probe, samples) for probe in probes]
            bpy.ops.object.select_all(action='DESELECT')
            one.select_set(True)
            bpy.context.view_layer.objects.active = one
        for slot in one.material_slots:
            nodes = slot.material.node_tree.nodes
            node = nodes.get('target') or nodes.new('ShaderNodeTexImage')
            node.name, node.image = 'target', image
            nodes.active = node
        scene.cycles.samples = samples
        t = time.time()
        bpy.ops.object.bake(type=kind, **how)
        print(name, label, round(time.time() - t), 's', flush=True)
        import numpy as np
        pixels = np.empty(size * size * 4, np.float32)
        image.pixels.foreach_get(pixels)
        pictures[label] = pixels.reshape(size, size, 4)[::-1, :, :3]

    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    back = world.node_tree.nodes['Background']
    back.inputs[0].default_value = (1, 1, 1, 1)
    half = SIZE // 2
    lights = lamps_in + lamps_out
    glowing = bpy.data.materials['glow'].node_tree.nodes
    emission = next(n for n in glowing if n.type == 'EMISSION')

    def only(sky, some):
        back.inputs[1].default_value = sky
        emission.inputs['Strength'].default_value = 0
        for l in lights:
            l.hide_render = l not in some

    only(1.0, [])
    bake('sky', 'DIFFUSE', half, SAMPLES * 3, pass_filter={'DIRECT', 'INDIRECT'})
    if lamps_in:
        only(0.0, lamps_in)
        bake('inside', 'DIFFUSE', half, SAMPLES * 4, pass_filter={'DIRECT', 'INDIRECT'})
    if lamps_out:
        only(0.0, lamps_out)
        bake('outside', 'DIFFUSE', half, SAMPLES * 2, pass_filter={'DIRECT', 'INDIRECT'})
    only(0.0, [])
    bake('color', 'DIFFUSE', SIZE, 4, pass_filter={'COLOR'})
    import numpy as np
    from PIL import Image, ImageFilter

    grey_ = lambda k: pictures[k].mean(axis=2) if k in pictures else np.zeros((half, half), np.float32)
    # Lamps are far stronger near by than away from them, so the root of their light is stored.
    light = np.dstack([np.clip(grey_('sky'), 0, 1), np.sqrt(np.clip(grey_('inside') / 12, 0, 1)), np.sqrt(np.clip(grey_('outside') / 12, 0, 1))])
    image = Image.fromarray((light * 255 + 0.5).astype(np.uint8)).filter(ImageFilter.MedianFilter(3))
    image.save(f'{OUT}/{name}-light.webp', quality=88, method=5)
    c = np.clip(pictures['color'], 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=84, method=5)
    for probe in probes:
        bpy.data.objects.remove(probe)
    return seen


def export(name, objects, colors=False):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        kinds = {}
        for slot in o.material_slots:
            if slot.material not in kinds:
                kinds[slot.material] = slot.material
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', use_selection=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE' if colors else 'NONE', export_all_vertex_colors=colors, export_cameras=False, export_lights=False, export_apply=True)


SPECIAL = ('glass', 'glow', 'wire', 'solar', 'film', 'cloth', 'shade')


def finish(name, stand_on_ground=True, vehicles=()):
    """Joins everything except what the game draws in its own way, bakes it and writes it."""
    kept = []
    if vehicles:
        one = join(list(vehicles), f'{name} vehicles')
        coated(one)
        kept.append(one)
    meshes = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and o not in kept]
    own = {k: [] for k in SPECIAL}
    rest, small = [], []
    for o in meshes:
        first = o.material_slots[0].material.name
        (own[first] if first in own else small if first in PARTS else rest).append(o)
    for k, some in own.items():
        if some:
            kept.append(join(some, f'{name} {k}'))
            if k in ('film', 'cloth', 'shade'):
                kept[-1].hide_render = True
    body = join(rest, name)
    parts = join(small, f'{name} parts') if small else None
    if parts:
        # Everything lies in the same place in the file, whatever it was built from.
        for o in (body, parts):
            place = o.matrix_world.copy()
            o.parent = None
            o.data.transform(place)
            o.matrix_world = Matrix()
        for o in [o for o in bpy.data.objects if o.type == 'EMPTY']:
            bpy.data.objects.remove(o)
        body.name = body.data.name = name
        hide_unseen([body, parts], stand_on_ground)
        divide_long(parts)
        # Large flat faces stay flat where they meet a round edge.
        even = parts.modifiers.new('even', 'WEIGHTED_NORMAL')
        even.keep_sharp = True
        apply(parts)
        gloss = body.data.color_attributes.new('Gloss', 'FLOAT_COLOR', 'CORNER')
        for p in body.data.polygons:
            rough, metal = GLOSS.get(body.material_slots[p.material_index].material.name, (0.85, 0))
            for i in p.loop_indices:
                gloss.data[i].color = (rough, metal, 0, 1)
        body.data.color_attributes.active_color = gloss
    if stand_on_ground:
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=120)
        link('earth', bm, material('earth', plain((0.16, 0.15, 0.10))))
    seen = bake_all(body, name, (parts, kept[0] if vehicles else None))
    plain_ = bpy.data.materials.new('baked')
    body.data.materials.clear()
    body.data.materials.append(plain_)
    everything = [body, *kept]
    if parts:
        finish_parts(parts, seen)
        everything.append(parts)
    if vehicles:
        dim_corners(kept[0], seen['sky'][1])
    for o in everything:
        o.hide_render = False
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
    export(name, everything, bool(parts))
    if parts:
        quantise(f'{OUT}/{name}.glb')


def color_of(mat):
    if mat.name in COLORS:
        return COLORS[mat.name]
    for node in mat.node_tree.nodes:
        if node.type == 'BSDF_PRINCIPLED' and not node.inputs['Base Color'].is_linked:
            return tuple(node.inputs['Base Color'].default_value)[:3]
        if node.type == 'EMISSION':
            return (1, 1, 1)
    return {'white': (0.6, 0.6, 0.58), 'blue': (0.055, 0.11, 0.17), 'grey': (0.24, 0.25, 0.26), 'steel': (0.33, 0.34, 0.35)}.get(mat.name, (0.3, 0.3, 0.3))


def paint(obj):
    """Movers have no pictures: every corner simply carries its colour."""
    layer = obj.data.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for p in obj.data.polygons:
        c = color_of(obj.material_slots[p.material_index].material)
        for i in p.loop_indices:
            layer.data[i].color = (*c, 1)
    obj.data.color_attributes.active_color = layer
    obj.data.materials.clear()
    obj.data.materials.append(material('painted', plain((1, 1, 1))))


def fewer_faces(rocket):
    """The film's models are finer than the game needs."""
    full = rocket.lathe

    def light(name, profile, mat, parent=None, segments=128, *rest, **more):
        few = segments if segments <= 12 else max(12, round(segments * (0.45 if segments > 90 else 0.4)))
        if len(profile) > 24:
            profile = profile[::2] + ([profile[-1]] if len(profile) % 2 == 0 else [])
        return full(name, profile, mat, parent, few, *rest, **more)

    rocket.lathe = light


def matt(module):
    """Bare metal has no colour of its own to bake, so here it becomes grey paint."""
    plain_ = module.principled
    module.principled = lambda n, color, rough=0.5, metal=0.0, normal=None, **more: plain_(n, color, rough, 0.0, normal, **more)


def drop(*names):
    for o in list(bpy.data.objects):
        if any(o.name.startswith(n) for n in names):
            bpy.data.objects.remove(o)


def deck():
    import pad
    fewer_faces(pad); matt(pad)
    pad.deck()
    drop('cabinets', 'deck rails')
    T, W, D = pad.DECK, 13.0, 11.0
    metal, zinc, dark_, white_, yellow_, grey_ = (pt(k) for k in ('metal', 'zinc', 'dark metal', 'white metal', 'yellow metal', 'grey metal'))
    # Railings of round tube with a board at the foot, open where the stairs arrive.
    tubes, plates, feet = [], [], []
    runs = [((-W + 0.3, -D + 0.3), (W - 2.2, -D + 0.3)), ((-W + 0.3, D - 0.3), (W - 0.3, D - 0.3)), ((W - 0.3, -D + 0.3), (W - 0.3, D - 0.3)), ((-W + 0.3, -D + 0.3), (-W + 0.3, D - 0.3))]
    for a, b in runs:
        a, b = Vector((*a, T)), Vector((*b, T))
        n = round((b - a).length / 1.5)
        for h in (0.55, 1.1):
            tubes += [(a + (b - a) * k / 6 + Vector((0, 0, h)), a + (b - a) * (k + 1) / 6 + Vector((0, 0, h))) for k in range(6)]
        for k in range(n + 1):
            q = a + (b - a) * k / n
            tubes.append((q, q + Vector((0, 0, 1.1))))
            feet.append((q + Vector((0, 0, 0.01)), (0.16, 0.16, 0.02)))
        d = b - a
        plates.append(((a + b) / 2 + Vector((0, 0, 0.09)), (max(abs(d.x), 0.012), max(abs(d.y), 0.012), 0.14)))
    beams('rails', tubes, 0.05, yellow_, None, 8)
    boxes('foot boards', plates, yellow_)
    boxes('rail feet', feet, zinc)
    # Cabinets with doors, vents, lamps and feet; cable trays join them to the mount.
    for x, y, w, h, turn in ((5.4, -9.2, 1.1, 1.75, -1), (6.7, -9.2, 1.1, 1.75, -1), (8.0, -9.2, 1.1, 1.75, -1), (10.4, -8.9, 1.5, 1.35, -1), (6.2, 9.2, 1.2, 1.75, 1), (7.6, 9.2, 1.2, 1.75, 1), (10.4, 9.0, 1.4, 1.35, 1)):
        soft('cabinet', [((x, y, T + 0.12 + h / 2), (w, 0.62, h))], white_, 0.02, 1)
        soft('cabinet roof', [((x, y, T + 0.15 + h), (w + 0.12, 0.78, 0.05))], grey_, 0.01, 1)
        boxes('cabinet foot', [((x, y, T + 0.06), (w - 0.06, 0.56, 0.12))], dark_)
        for f in (-1, 1):
            boxes('cabinet doors', [((x + s * w / 4, y + f * 0.316, T + 0.13 + h / 2), (w / 2 - 0.05, 0.016, h - 0.12)) for s in (-1, 1)], grey_ if h < 1.5 else white_)
            boxes('cabinet vents', [((x + s * w / 4, y + f * 0.328, T + 0.36 + k * 0.05), (w / 2 - 0.18, 0.012, 0.02)) for s in (-1, 1) for k in range(5)], dark_)
            beams('cabinet grips', [((x + s * 0.05, y + f * 0.345, T + 0.95), (x + s * 0.05, y + f * 0.345, T + 1.15)) for s in (-1, 1)], 0.025, metal)
            sign(x - w / 4, y + f * 0.325, T + 0.2 + h * 0.78, f * math.pi / 2, 'warning', 0.26)
        pipe('cabinet cable', [(x, y - turn * 0.33, T + 0.25), (x, y - turn * 0.6, T + 0.12), (x, y - turn * 1.2, T + 0.12)], 0.035, pt('black'), None, 1).data.resolution_u = 4
    for s in (-1, 1):
        y = s * 7.95
        boxes('trays', [((8.0, y, T + 0.09), (7.0, 0.42, 0.02))] + [((8.0, y + e * 0.21, T + 0.12), (7.0, 0.015, 0.09)) for e in (-1, 1)] + [((4.6, s * 6.1, T + 0.09), (0.42, 4.0, 0.02))] + [((4.6 + e * 0.21, s * 6.1, T + 0.12), (0.015, 4.0, 0.09)) for e in (-1, 1)], zinc)
        beams('tray cables', [((4.7 + k * 0.05, y - 0.13 + k * 0.06, T + 0.125), (11.4, y - 0.13 + k * 0.06, T + 0.125)) for k in range(5)] + [((4.47 + k * 0.06, s * 4.2, T + 0.125), (4.47 + k * 0.06, s * 8.0, T + 0.125)) for k in range(5)], 0.04, pt('black'))
        # The great water pipes lie on saddles, have flanges and a valve, and leave over the edge.
        pipe('water down', [(12.4, s * 7, T + 0.4), (13.2, s * 7, T + 0.4), (13.6, s * 7, T + 0.0), (13.6, s * 7, 2.6), (13.6, s * 7, 0.0)], 0.3, white_, None, 5).data.resolution_u = 6
        for x in (12.1, 9.2):
            for e in (-0.05, 0.05):
                lathe('flange', [(0.29, -0.035), (0.43, -0.035), (0.43, 0.035), (0.29, 0.035)], zinc, None, 24).matrix_world = Matrix.Translation((x + e, s * (7.0 if x > 10 else 6.78), T + 0.4)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        beams('valve', [((10.7, s * 6.92, T + 0.6), (10.7, s * 6.92, T + 1.15), 0.12), ((10.7, s * 6.92, T + 0.62), (10.7, s * 6.92, T + 0.80), 0.34)], 0.12, pt('blue metal'), None, 12)
        lathe('valve wheel', [(0.25 + 0.022 * math.cos(t), 0.022 * math.sin(t)) for t in [math.pi * k / 3 for k in range(7)]], pt('red metal'), None, 20).location = (10.7, s * 6.92, T + 1.15)
        beams('valve spokes', [((10.7 + 0.25 * math.cos(t), s * 6.92 + 0.25 * math.sin(t), T + 1.15), (10.7 - 0.25 * math.cos(t), s * 6.92 - 0.25 * math.sin(t), T + 1.15)) for t in (0.3, 1.87)], 0.025, pt('red metal'))
        boxes('saddles', [((x, s * y0, T + 0.09), (0.25, 0.8, 0.2)) for x, y0 in ((11.4, 6.95), (8.2, 6.55))] + [((13.42, s * 7, z), (0.3, 0.8, 0.12)) for z in (1.4, 3.6)], zinc)
        # Flood lamps on the corners, and stripes along the opening.
        for x in (-W + 0.7, W - 0.7):
            beams('lamp mast', [((x, s * (D - 0.7), T), (x, s * (D - 0.7), T + 4.2))], 0.11, zinc, None, 8)
            m = Matrix.Rotation(math.atan2(-s * (D - 0.7), -x), 3, 'Z') @ Matrix.Rotation(0.25, 3, 'Y')
            soft('flood lamp', [(Vector((x, s * (D - 0.7), T + 4.25)) + m @ Vector((0.05, e * 0.32, 0)), (0.16, 0.52, 0.4), m) for e in (-1, 1)], dark_, 0.02, 1)
            boxes('flood glass', [(Vector((x, s * (D - 0.7), T + 4.25)) + m @ Vector((0.135, e * 0.32, 0)), (0.012, 0.44, 0.32), m) for e in (-1, 1)], pt('pale window'))
    marks = []
    for k in range(-14, 15):
        marks += [((k * 0.42, s * 5.35, T + 0.006), (0.30, 0.16, 0.012), turned(0.7)) for s in (-1, 1)] + [((s * 5.95, k * 0.37, T + 0.006), (0.16, 0.30, 0.012), turned(0.7)) for s in (-1, 1)]
    boxes('floor stripes', marks, yellow_)
    # On the walls: steel edges, a frame around the trench, ladders, pipes, drains and lamps.
    soft('edge', [((0, s * D, T - 0.09), (2 * W + 0.06, 0.10, 0.24)) for s in (-1, 1)] + [((s * W, 0, T - 0.09), (0.10, 2 * D + 0.06, 0.24)) for s in (-1, 1)], zinc, 0.015, 1)
    soft('trench frame', [((s * (W + 0.05), e * 3.08, 2.0), (0.24, 0.24, 4.0)) for s in (-1, 1) for e in (-1, 1)] + [((s * (W + 0.05), 0, 4.06), (0.24, 6.4, 0.24)) for s in (-1, 1)], grey_, 0.02, 1)
    for s in (-1, 1):
        y = s * (D + 0.12)
        beams('wall ladder', [((-8 + e * 0.24, y, 0.2), (-8 + e * 0.24, y, T + 1.1)) for e in (-1, 1)] + [((-8.24, y, 0.4 + k * 0.32), (-7.76, y, 0.4 + k * 0.32), 0.028) for k in range(15)], 0.045, yellow_)
        beams('wall pipes', [((-12.6, y, 1.5 + k * 0.28), (12.6, y, 1.5 + k * 0.28), t) for k, t in ((0, 0.16), (1, 0.09), (2, 0.09))], 0.1, zinc, None, 10)
        boxes('pipe clips', [((-12 + k * 2.4, s * (D + 0.05), 1.78), (0.07, 0.22, 0.85)) for k in range(11)], dark_)
        beams('drains', [((x, y - s * 0.03, 0.2), (x, y - s * 0.03, T - 0.4)) for x in (-10.5, -2.5, 5.5)], 0.12, zinc, None, 10)
        soft('wall boxes', [((x, s * (D + 0.13), 2.9), (0.7, 0.24, 0.95)) for x in (-5.2, 2.2, 9.0)], white_, 0.02, 1)
        soft('wall lamps', [((x, s * (D + 0.14), T - 0.55), (0.42, 0.24, 0.14)) for x in (-9.3, -3.8, 3.8, 9.3)], dark_, 0.02, 1)
        sign(-5.2, s * (D + 0.255), 3.0, s * math.pi / 2, 'warning', 0.4)
    # Stairs up to the deck at the south-east corner.
    n = 26
    boxes('stair steps', [((W - 1.55 + 0.0, -D - 0.25 - (n - k) * 0.27, (k + 0.5) * T / n), (1.1, 0.29, 0.035)) for k in range(n)], dark_)
    beams('stair sides', [((W - 1.55 + e * 0.58, -D - 0.25 - n * 0.27, 0.0), (W - 1.55 + e * 0.58, -D, T - 0.05), 0.12) for e in (-1, 1)] + [((W - 1.55 + e * 0.58, -D - 0.25 - n * 0.27, h), (W - 1.55 + e * 0.58, -D, T + h), 0.05) for e in (-1, 1) for h in (0.55, 1.05)] + [((W - 1.55 + e * 0.58, -D - 0.25 - k * n * 0.27 / 6, T * (1 - k / 6) - 0.05), (W - 1.55 + e * 0.58, -D - 0.25 - k * n * 0.27 / 6, T * (1 - k / 6) + 1.05), 0.045) for e in (-1, 1) for k in range(7)], 0.05, yellow_)


def booster():
    import rocket
    fewer_faces(rocket); matt(rocket)
    rocket.booster()


def fairing():
    """One half. The game turns a copy of it round for the other one."""
    import rocket
    fewer_faces(rocket); matt(rocket)
    rocket.fairing(z=0)
    drop('shell 1', 'fairing ring', 'split')


def shaded(obj, reach=6.0, rays_=48):
    """Darkens the colours of the corners where little sky is seen."""
    from mathutils.bvhtree import BVHTree
    mesh = obj.data
    tree = BVHTree.FromPolygons([v.co.copy() for v in mesh.vertices], [tuple(p.vertices) for p in mesh.polygons])
    rays = []
    while len(rays) < rays_:
        v = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.3, 1)))
        if 0.1 < v.length < 1:
            rays.append(v.normalized())
    layer = mesh.color_attributes['Color']
    for p in mesh.polygons:
        at = p.center + p.normal * 0.03
        seen = total = 0.0
        for r in rays:
            up = r.dot(p.normal)
            if up > 0.05:
                total += up
                seen += up * (tree.ray_cast(at, r, reach)[0] is None)
        share = 0.35 + 0.65 * seen / max(total, 1e-3)
        for i in p.loop_indices:
            layer.data[i].color = (*(c * share for c in layer.data[i].color[:3]), 1)


def tower_details(pad):
    """What a tower needs besides its frame: joists, kick boards, cables, a lift with doors, lamps."""
    ox, oy, S, F, N = -11.5, 4.5, 3.0, 4.2, 13
    dark_, zinc, yellow_, white_, grey_ = (pt(k) for k in ('dark metal', 'zinc', 'yellow metal', 'white metal', 'grey metal'))
    joists, kicks, plates, doors, stops, boxes_, hangs, lights = [], [], [], [], [], [], [], []
    for f in range(1, N + 1):
        z = f * F
        joists += [((ox + k * 1.3, oy, z - 0.09), (0.09, S * 2.55, 0.18)) for k in range(-3, 4)]
        for s in (-1, 1):
            joists.append(((ox, oy + s * 1.5, z - 0.12), (S * 2.55, 0.09, 0.22)))
            kicks += [((ox, oy + s * 3.86, z + 0.17), (7.74, 0.03, 0.16)), ((ox + s * 3.86, oy, z + 0.17), (0.03, 7.74, 0.16))]
            for e in (-1, 1):
                plates.append(((ox + s * S, oy + e * S, z - 0.35), (0.50, 0.50, 0.5)))
        # The lift: a door on each floor and seams between its panels.
        doors.append(((ox + 1.5, oy + 0.535, z + 1.15), (1.05, 0.03, 2.1)))
        stops += [((ox + 1.5, oy + 1.5, z - 2.1 + k * 1.05), (1.94, 1.94, 0.05)) for k in range(4)]
        if f % 2:
            boxes_ += [((ox - 2.4, oy + 2.6, z + 0.85), (0.9, 0.5, 1.5)), ((ox + 2.7, oy - 2.6, z + 0.75), (0.5, 0.8, 1.3))]
            for x, y in ((-S, -S), (S, -S)):
                if f < N:
                    hangs.append(((ox + x * 1.2, oy + y * 1.2, z + 3.45), (ox + x * 1.2, oy + y * 1.2, z + F)))
        lights += [((ox + s * 2.0, oy - 3.2, z - 0.28), (0.9, 0.14, 0.09)) for s in (-1, 1)]
    boxes('joists', joists, grey_)
    boxes('kick boards', kicks, yellow_)
    boxes('gussets', plates, grey_)
    boxes('lift doors', doors, yellow_)
    boxes('lift seams', stops, grey_)
    boxes('tower boxes', boxes_, white_)
    beams('lamp hangers', hangs, 0.07, zinc)
    boxes('tower lights', lights, pt('paper'))
    top = N * F
    # Two ladders of cables climb the side that looks to the rocket.
    for y in (-2.35, 2.2):
        x = ox + S + 0.32
        beams('cable ladder', [((x, oy + y + e * 0.33, 0.3), (x, oy + y + e * 0.33, top)) for e in (-1, 1)], 0.05, zinc)
        boxes('cable rungs', [((x, oy + y, 0.6 + k * 1.05), (0.04, 0.66, 0.04)) for k in range(int(top / 1.05))], zinc)
        beams('climbing cables', [((x + 0.06, oy + y - 0.24 + k * 0.08, 0.3), (x + 0.06, oy + y - 0.24 + k * 0.08, top - 3 - (k * 7) % 5 * 4)) for k in range(7)], 0.055, pt('black'), None, 5)
    boxes('roof hut', [((ox - 1.0, oy + 1.0, top + 1.3), (2.2, 2.6, 2.4))], white_)
    boxes('roof hut top', [((ox - 1.0, oy + 1.0, top + 2.56), (2.5, 2.9, 0.12))], grey_)
    # Shades around the flood lamps of the spaceport.
    boxes('lamp shades', [((x, -29.72, 14.0), (1.36, 0.16, 0.86)) for x in (-48, -24, 24, 48, 80)] + [((x, -30.0, 14.42), (1.36, 0.7, 0.06)) for x in (-48, -24, 24, 48, 80)], dark_)


def tower():
    """The service tower, the masts and the tanks of the spaceport, coloured corner by corner."""
    import pad
    fewer_faces(pad); matt(pad)
    group, arms = pad.tower(None)
    bpy.context.view_layer.update()
    swing = [o for o in bpy.data.objects if any(o.parent == a for a in arms)]
    fixed = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and o not in swing]
    tower_details(pad)
    fixed += [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and o not in swing and o not in fixed]
    pad.site(None)
    drop('land', 'bush', 'hall', 'apron')
    fixed += [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and o not in swing and o not in fixed]
    out = []
    for o in fixed + swing:
        if o.type == 'CURVE':
            o.data.bevel_resolution, o.data.resolution_u = 1, 4
    # The arms turn around the corner of the tower, so each keeps its own middle.
    groups = [(a, [o for o in swing if o.parent == a]) for a in arms]
    for k, (a, some) in enumerate(groups):
        place = a.matrix_world.copy()
        for o in some:
            o.parent = None
            o.matrix_world = Matrix(o.matrix_basis)
        one = join(some, f'arm {k}')
        one.location = place.translation
        out.append(one)
    for o in fixed:
        world = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = world
    out.append(join(fixed, 'tower'))
    for o in out:
        paint(o)
        shaded(o)
        print(o.name, len(o.data.polygons))
    export('movers', out, True)
    import os
    quantise(f'{OUT}/movers.glb', whole=False)
    os.replace(f'{OUT}/movers.glb', f'{OUT}/tower.glb')


COLORS = {'tower paint': (0.34, 0.345, 0.35), 'grating': (0.09, 0.092, 0.095), 'pipe paint': (0.62, 0.62, 0.6), 'lift': (0.2, 0.2, 0.205), 'tank paint': (0.6, 0.6, 0.58), 'concrete': (0.3, 0.29, 0.27), 'hose': (0.03, 0.03, 0.03), 'lamp': (1, 0.85, 0.6), 'red lamp': (1, 0.1, 0.05)}

if WHAT == 'tower':
    where = OUT
    OUT = OUT + '/parts'
    import os
    os.makedirs(OUT, exist_ok=True)
    tower()
    os.replace(f'{OUT}/tower.glb', f'{where}/tower.glb')
    os.rmdir(OUT)
elif WHAT == 'movers':
    def model(name, build):
        old = set(bpy.data.objects)
        build()
        one = join([o for o in bpy.data.objects if o not in old and o.type in ('MESH', 'CURVE')], name)
        print(name, sum(len(p.vertices) - 2 for p in one.data.polygons), 'triangles')
        return one

    whole = [model('truck', truck), model('shade truck', truck_shadow)]
    for o in whole:
        coated(o)
    shade_corners(whole[0])
    whole += [model('person', person), model('shade person', lambda: person(0.55))]
    export('movers', whole, True)
else:
    cars = globals()[WHAT]() if WHAT == 'yard' else globals()[WHAT]() and ()
    finish(WHAT, WHAT not in ('booster', 'fairing'), cars or ())
