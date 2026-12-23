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

WHAT, OUT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 24
scene = reset(64, 64, SAMPLES)
random.seed(7)


def worn(color, dirt=(0.10, 0.09, 0.075), amount=0.5, low=2.2, streaks=True):
    """Paint that has stood in the sea wind: streaks below edges, splashes near the ground."""

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        z = n.add('ShaderNodeSeparateXYZ', {0: at}).outputs[2]
        runs = n.noise(n.stretch(at, (1.5, 1.5, 0.12)), 1.6, 7, 0.65)
        blot = n.noise(at, 0.35, 6, 0.6)
        grain = n.noise(at, 6, 5, 0.6)
        c = n.mix(n.span(blot, 0.35, 0.7, 0, 0.35), color, tuple(v * 0.8 for v in color))
        if streaks:
            c = n.mix(n.span(runs, 0.52, 0.78, 0, amount), c, dirt)
        c = n.mix(n.math('MULTIPLY', n.span(z, low, 0.0), n.span(n.math('ADD', blot, n.math('MULTIPLY', grain, 0.4)), 0.4, 0.9, 0.15, 0.8)), c, dirt)
        return principled(n, n.mix(n.span(grain, 0.4, 0.7, 0, 0.12), c, (0.02, 0.02, 0.02)), 0.8)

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


white = material('white', worn((0.62, 0.62, 0.60)))
blue = material('blue', worn((0.055, 0.11, 0.17), (0.12, 0.11, 0.10), 0.35))
roof = material('roof', sheet((0.42, 0.44, 0.45)))
grey = material('grey', worn((0.24, 0.25, 0.26)))
dark = material('dark', plain((0.035, 0.037, 0.04)))
steel = material('steel', worn((0.33, 0.34, 0.35), (0.2, 0.1, 0.05), 0.35))
yellow = material('yellow', worn((0.62, 0.36, 0.03)))
red = material('red', plain((0.42, 0.045, 0.03)))
wood = material('wood', worn((0.46, 0.29, 0.155), (0.24, 0.19, 0.14), 0.5))
stone = material('stone', worn((0.34, 0.33, 0.30)))
floor = material('floor', worn((0.30, 0.31, 0.32), streaks=False))
glass = material('glass', plain((0.03, 0.04, 0.05)))
screen = material('dark glass', plain((0.012, 0.016, 0.02)))
gold = material('gold', plain((0.75, 0.42, 0.10)))
solar = material('solar', plain((0.012, 0.02, 0.07)))
orange = material('orange', plain((0.72, 0.17, 0.03)))
green = material('green', worn((0.07, 0.16, 0.10)))
glow = material('glow', lambda n: n.add('ShaderNodeEmission', {'Color': (1, 1, 1), 'Strength': 9.0}))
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


def ribbed(name, a, b, z0, z1, mat, gap=0.333, deep=0.045, side=1):
    """A wall of ribbed sheet from a to b (x, y), seen from its left side."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    along = (b - a).normalized()
    out = Vector((along.y, -along.x, 0)) * side
    length = (b - a).length
    count = max(1, round(length / gap))
    line = []
    for i in range(count):
        for s, d in ((0, 0), (0.42, 0), (0.52, 1), (0.9, 1)):
            line.append(a + along * (i + s) * length / count + out * deep * d)
    line.append(b)
    bm = bmesh.new()
    low, high = [bm.verts.new((p.x, p.y, z0)) for p in line], [bm.verts.new((p.x, p.y, z1)) for p in line]
    for i in range(len(line) - 1):
        f = [low[i], low[i + 1], high[i + 1], high[i]]
        bm.faces.new(f if side > 0 else f[::-1])
    return link(name, bm, mat)


def satellite(at, turn=0.5):
    """The player's first satellite as it stands half finished in the hall."""
    x, y, z = at
    m = Matrix.Rotation(turn, 3, 'Z')
    p = lambda a, b, c: Vector((x, y, z)) + m @ Vector((a, b, c))
    boxes('sat body', [(p(0, 0, 0.55), (0.8, 0.8, 1.0), m)], gold, None, 0.02)
    boxes('sat frame', [(p(a * 0.4, b * 0.4, 0.55), (0.05, 0.05, 1.06), m) for a in (-1, 1) for b in (-1, 1)] + [(p(0, 0, 1.09), (0.86, 0.86, 0.05), m)], white)
    boxes('sat panel', [(p(0.62 + 0.5, 0, 0.6), (0.95, 0.03, 0.85), m), (p(0.62 + 1.5, 0, 0.6), (0.95, 0.03, 0.85), m)], solar)
    boxes('sat hinge', [(p(0.5, 0, 0.6), (0.25, 0.04, 0.06), m), (p(1.61, 0, 0.6), (0.08, 0.05, 0.8), m)], steel)
    lathe('sat dish', [(0.02, 0), (0.18, 0.03), (0.33, 0.11), (0.33, 0.13), (0.17, 0.05), (0.0, 0.03)], white, None, 32).location = p(0, 0, 1.2)
    beams('sat aerials', [(p(-0.3, 0.3, 1.1), p(-0.45, 0.45, 1.75)), (p(0.3, -0.3, 1.1), p(0.45, -0.45, 1.75))], 0.025, steel)


def hall():
    """Level 1 assembly hall, 22 by 30 m. The great door is on the south side (y negative)."""
    W, D, H, TOP = 11.0, 15.0, 8.6, 10.6
    door, high = 6.0, 7.2
    # Outside walls: a blue band above white ribbed sheets, on a concrete base.
    corners = [((W, -D), (W, D)), ((W, D), (-W, D)), ((-W, D), (-W, -D)), ((-W, -D), (-door, -D)), ((door, -D), (W, -D))]
    for i, (a, b) in enumerate(corners):
        ribbed(f'wall {i}', a, b, 0.7, 6.6, white)
        ribbed(f'band {i}', a, b, 6.6, H, blue)
    ribbed('over door', (-door, -D), (door, -D), high, H, blue)
    base = [((W + 0.02, 0, 0.35), (0.22, 2 * D + 0.2, 0.75)), ((-W - 0.02, 0, 0.35), (0.22, 2 * D + 0.2, 0.75)), ((0, D + 0.02, 0.35), (2 * W, 0.22, 0.75))] + [((s * (W + door) / 2, -D - 0.02, 0.35), (W - door, 0.22, 0.75)) for s in (-1, 1)]
    boxes('base', base, stone, None, 0.02)
    boxes('trim', [((0, s * (D + 0.05), 6.6), (2 * W + 0.3, 0.12, 0.14)) for s in (1,)] + [((s * (W + 0.05), 0, 6.6), (0.12, 2 * D + 0.2, 0.14)) for s in (-1, 1)] + [((sx * (W + 0.03), sy * (D + 0.03), 4.6), (0.22, 0.22, 7.9)) for sx in (-1, 1) for sy in (-1, 1)], grey)
    # The roof: two slopes with standing seams, roof lights, vents and gutters.
    slope = math.atan2(TOP - H, W)
    wide = math.hypot(W, TOP - H) + 0.45
    for s in (-1, 1):
        m = Matrix.Rotation(s * slope, 3, 'Y')
        mid = Vector((s * (W + 0.35) / 2, 0, (TOP + H) / 2 + 0.05))
        boxes(f'roof {s}', [(mid, (wide, 2 * D + 0.9, 0.14), m)], roof)
        boxes(f'seams {s}', [(mid + Vector((0, -D - 0.2 + k * 0.61, 0)) + m @ Vector((0, 0, 0.1)), (wide, 0.05, 0.08), m) for k in range(int((2 * D + 0.6) / 0.61))], roof)
        boxes(f'roof lights {s}', [(mid + m @ Vector((0.4 * s, 0, 0.13)) + Vector((0, y, 0)), (5.4, 1.15, 0.1), m) for y in (-10, -5, 0, 5, 10)], material('sky light', plain((0.38, 0.44, 0.46))), None, 0.02)
        boxes(f'light frames {s}', [(mid + m @ Vector((0.4 * s, 0, 0.14)) + Vector((0, y + e * 0.62, 0)), (5.6, 0.09, 0.16), m) for y in (-10, -5, 0, 5, 10) for e in (-1, 1)], white)
        boxes(f'gutter {s}', [((s * (W + 0.42), 0, H - 0.12), (0.22, 2 * D + 0.9, 0.2))], grey)
        beams(f'drains {s}', [((s * (W + 0.18), y, 0), (s * (W + 0.18), y, H - 0.2)) for y in (-D + 0.6, 0, D - 0.6)], 0.14, grey, None, 10)
    boxes('ridge', [((0, 0, TOP + 0.13), (0.7, 2 * D + 0.9, 0.12))], grey)
    boxes('gables', [((x, s * (D + 0.02), H + (TOP - H) * (1 - abs(x) / W) / 2 - 0.02), (0.56, 0.1, (TOP - H) * (1 - abs(x) / W) + 0.04)) for s in (-1, 1) for x in [-W + 0.275 + k * 0.55 for k in range(40)]], blue)
    for y in (-7.5, -2.5, 2.5, 7.5):
        lathe(f'vent {y}', [(0.36, 0), (0.36, 0.45), (0.62, 0.5), (0.62, 0.72), (0.2, 0.92), (0, 0.94)], steel, None, 24).location = (0, y, TOP + 0.15)
    # Air conditioning on the side, ladder, small door, lamps, signs of use.
    boxes('air', [((-W - 1.0, 6, 1.1), (1.5, 3.2, 1.8)), ((-W - 1.0, 9.6, 0.95), (1.4, 2.4, 1.5))], grey, None, 0.05)
    boxes('air base', [((-W - 1.0, 7.6, 0.12), (2.2, 7.2, 0.24))], stone)
    for y in (5.2, 6.8, 9.6):
        lathe(f'fan {y}', [(0.62, 0), (0.62, 0.14), (0.54, 0.14), (0.5, 0.03), (0, 0.03)], dark, None, 28).location = (-W - 1.0, y, 2.0 if y < 8 else 1.7)
    pipe('duct', [(-W - 1.0, 4.6, 1.4), (-W - 1.0, 3.6, 2.2), (-W - 0.7, 3.2, 5.0), (-W + 0.1, 3.2, 5.8)], 0.24, steel)
    beams('ladder', [((W + 0.35, 10 + s * 0.25, 0.3), (W + 0.35, 10 + s * 0.25, H + 1)) for s in (-1, 1)] + [((W + 0.35, 9.75, 0.6 + k * 0.32), (W + 0.35, 10.25, 0.6 + k * 0.32)) for k in range(26)], 0.05, yellow)
    boxes('side door', [((W + 0.06, -4, 1.45), (0.12, 1.1, 2.2)), ((-8.6, -D - 0.08, 1.4), (1.1, 0.12, 2.1))], blue, None, 0.02)
    boxes('canopy', [((W + 0.7, -4, 2.8), (1.4, 1.8, 0.1)), ((-8.6, -D - 0.6, 2.7), (1.8, 1.2, 0.1))], grey)
    boxes('steps', [((W + 0.9, -4, 0.18), (1.7, 1.9, 0.36))], stone, None, 0.02)
    boxes('windows', [((W + 0.07, y, 5.2), (0.06, 2.2, 0.9)) for y in (-9, 1, 6)] + [((-W - 0.07, y, 5.2), (0.06, 2.2, 0.9)) for y in (-9, -4, 0)], glass)
    boxes('window frames', [((s * (W + 0.07), y, 5.2 + e * 0.5), (0.12, 2.4, 0.08)) for s, ys in ((1, (-9, 1, 6)), (-1, (-9, -4, 0))) for y in ys for e in (-1, 1)], white)
    boxes('meter', [((-W - 0.22, -7, 1.3), (0.35, 0.9, 1.5)), ((-W - 0.2, -11, 1.5), (0.3, 0.5, 0.7))], grey, None, 0.02)
    pipe('conduit', [(-W - 0.15, -7, 2.0), (-W - 0.15, -7, 4.2), (-W - 0.15, -6.2, 4.4), (-W - 0.15, 3, 4.4)], 0.05, steel)
    # The great door: one leaf pushed aside, one half open, on rails.
    leaf = 6.1
    for k, x in enumerate((-door - 1.9, door + 1.2)):
        y = -D - 0.3 - 0.14 * k
        ribbed(f'leaf {k}', (x - leaf / 2, y - 0.08), (x + leaf / 2, y - 0.08), 0.12, high + 0.25, grey, 0.42, 0.05)
        boxes(f'leaf frame {k}', [((x, y, 0.12 + 0.09), (leaf, 0.14, 0.18)), ((x, y, high + 0.2), (leaf, 0.14, 0.18)), ((x, y, high / 2), (leaf, 0.12, 0.14))] + [((x + s * (leaf / 2 - 0.07), y, high / 2 + 0.2), (0.14, 0.14, high + 0.1)) for s in (-1, 1)], blue)
        boxes(f'warning {k}', [((x + (leaf / 2 - 0.4) * (1 - 2 * k), y - 0.15, 1.3), (0.5, 0.03, 0.5))], yellow)
    boxes('rails', [((0, -D - 0.36, high + 0.45), (2 * W + 1.6, 0.4, 0.22)), ((0, -D - 0.36, 0.02), (2 * W + 1.6, 0.4, 0.04))], steel)
    beams('door lamps', [((x, -D - 0.05, 8.1), (x, -D - 1.0, 8.25)) for x in (-8.5, 0, 8.5)], 0.07, steel)
    boxes('lamp heads', [((x, -D - 1.05, 8.18), (0.55, 0.3, 0.12)) for x in (-8.5, 0, 8.5)], grey)
    boxes('lamp faces', [((x, -D - 1.05, 8.11), (0.45, 0.22, 0.03)) for x in (-8.5, 0, 8.5)], glow)
    for x in (-8.5, 0, 8.5):
        lamp((x, -D - 1.1, 8.0), 0, 900, False, spot=2.2)
    lamp((W + 0.9, -4, 2.7), 0, 120, False, spot=2.4)
    # Inside: floor, walls, frames, crane, benches, the satellite on its stand.
    boxes('floor', [((0, 0, 0.03), (2 * W - 0.1, 2 * D - 0.1, 0.06))], floor)
    boxes('inner walls', [((s * (W - 0.12), 0, H / 2), (0.06, 2 * D - 0.2, H)) for s in (-1, 1)] + [((0, D - 0.12, H / 2), (2 * W - 0.2, 0.06, H))] + [((s * (W + door) / 2, -D + 0.14, H / 2), (W - door, 0.06, H)) for s in (-1, 1)] + [((0, -D + 0.14, (H + high) / 2), (2 * door, 0.06, H - high))], white)
    frames = []
    for k in range(6):
        y = -D + 0.6 + k * (2 * D - 1.2) / 5
        frames += [((s * (W - 0.35), y, H / 2), (0.36, 0.2, H)) for s in (-1, 1)] + [((0, y, H - 0.3), (2 * W - 0.4, 0.2, 0.4))]
    boxes('frames', frames, steel)
    boxes('crane', [((s * (W - 0.75), 0, 7.2), (0.3, 2 * D - 1, 0.35)) for s in (-1, 1)] + [((0, -4 + d, 7.45), (2 * W - 1.2, 0.35, 0.5)) for d in (0, 1.1)] + [((1.5, -3.45, 7.2), (1.1, 1.5, 0.5))], yellow, None, 0.02)
    beams('hook', [((1.5, -3.45, 7), (1.5, -3.45, 4.4))], 0.05, dark)
    boxes('hook block', [((1.5, -3.45, 4.3), (0.3, 0.3, 0.4))], yellow, None, 0.04)
    boxes('stand', [((0, -8.5, 0.35), (1.5, 1.5, 0.5)), ((0, -8.5, 0.72), (1.1, 1.1, 0.3))], steel, None, 0.03)
    satellite((0, -8.5, 0.85))
    boxes('mat', [((0, -8.5, 0.07), (5.5, 5.0, 0.02))], material('mat', plain((0.10, 0.20, 0.30))))
    boxes('platform', [((-3.2, -8.5, 1.4), (1.4, 2.6, 0.08))] + [((-3.2 + a * 0.62, -8.5 + b * 1.2, 0.7), (0.07, 0.07, 1.4)) for a in (-1, 1) for b in (-1, 1)], steel)
    beams('platform rails', [((-3.85, -9.75, z), (-3.85, -7.25, z)) for z in (1.9, 2.4)] + [((-3.85, y, 1.4), (-3.85, y, 2.4)) for y in (-9.75, -8.5, -7.25)], 0.05, yellow)
    boxes('benches', [((-9.3, y, 0.95), (1.1, 2.6, 0.08)) for y in (-11, -7, -3, 1)] + [((9.3, y, 0.95), (1.1, 2.6, 0.08)) for y in (-10, -6, -2)], white)
    boxes('bench legs', [((-9.3 + a * 0.45, y + b * 1.2, 0.47), (0.07, 0.07, 0.94)) for y in (-11, -7, -3, 1) for a in (-1, 1) for b in (-1, 1)] + [((9.3 + a * 0.45, y + b * 1.2, 0.47), (0.07, 0.07, 0.94)) for y in (-10, -6, -2) for a in (-1, 1) for b in (-1, 1)], steel)
    boxes('tools', [((s * 9.4 + random.uniform(-0.3, 0.3), y + random.uniform(-1, 1), 1.15), (random.uniform(0.2, 0.5), random.uniform(0.2, 0.6), random.uniform(0.15, 0.5))) for s in (-1, 1) for y in (-11, -7, -3) for _ in range(4)], grey, None, 0.01)
    boxes('cupboards', [((-W + 0.6, y, 1.1), (0.7, 1.4, 2.1)) for y in (4, 5.6, 7.2, 8.8)] + [((x, D - 0.7, 1.4), (2.6, 0.9, 2.7)) for x in (-6, -3, 0, 3)], blue, None, 0.02)
    crates = []
    for k in range(12):
        s = random.uniform(0.7, 1.3)
        crates.append(((random.uniform(5, 9.5), random.uniform(3, 12), s / 2 + 0.06), (s * 1.3, s, s)))
    boxes('crates', crates, wood, None, 0.02)
    for y in (-11, -5.5, 0, 5.5, 11):
        for x in (-4.5, 4.5):
            boxes(f'tube {x} {y}', [((x, y, H - 0.65), (2.6, 0.2, 0.06))], glow)
            lamp((x, y, H - 0.72), (2.6, 0.3), 330)


def office():
    """Level 1 office for ten people: two floors, 18 by 10 m, with a wooden front to the south."""
    W, D, H = 9.0, 5.0, 3.5
    boxes('plinth', [((0, 0, 0.12), (2 * W + 0.5, 2 * D + 0.5, 0.24))], stone, None, 0.03)
    # Ground floor in pale plaster, upper floor set forward and clad with larch.
    t = 0.3
    boxes('lower', [((0, D - t / 2, H / 2 + 0.2), (2 * W, t, H)), ((W - t / 2, 0, H / 2 + 0.2), (t, 2 * D, H)), ((-W + t / 2, 0, H / 2 + 0.2), (t, 2 * D, H)), ((-W + 1.4, -D + t / 2, H / 2 + 0.2), (2.8, t, H)), ((W - 0.6, -D + t / 2, H / 2 + 0.2), (1.2, t, H)), ((0, -D + t / 2, H - 0.05), (2 * W, t, 0.5))], material('plaster', worn((0.66, 0.65, 0.61), amount=0.3)))
    boxes('slab', [((0.6, -0.5, H + 0.35), (2 * W + 1.3, 2 * D + 1.1, 0.35))], material('fair concrete', worn((0.40, 0.395, 0.38), amount=0.4)))
    z0, z1 = H + 0.5, 2 * H + 0.35
    X0, X1, Y0, Y1 = -W + 0.5, W + 1.0, -D - 0.8, D - 0.3
    slats = []
    def cladding(a, b, holes):
        a, b = Vector(a), Vector(b)
        n = int((b - a).length / 0.16)
        for i in range(n):
            p = a + (b - a) * ((i + 0.5) / n)
            s = (p - a).length
            hole = next((h for h in holes if h[0] < s < h[1]), None)
            parts = [(z0, z1)] if not hole else [(z0, hole[2]), (hole[3], z1)]
            for low, high in parts:
                if high - low > 0.05:
                    slats.append(((p.x, p.y, (low + high) / 2), (0.13 if a.y == b.y else 0.07, 0.07 if a.y == b.y else 0.13, high - low)))
    front = [(1.0, 5.2, z0 + 0.75, z1 - 0.45), (6.2, 10.4, z0 + 0.75, z1 - 0.45), (11.4, 16.4, z0 + 0.1, z1 - 0.45)]
    cladding((X0, Y0), (X1, Y0), front)
    cladding((X1, Y0), (X1, Y1), [(2, 5, z0 + 0.75, z1 - 0.45)])
    cladding((X0, Y0), (X0, Y1), [(5.5, 8, z0 + 0.75, z1 - 0.45)])
    cladding((X0, Y1), (X1, Y1), [(2, 4, z0 + 1, z1 - 0.5), (7, 9, z0 + 1, z1 - 0.5), (12, 14, z0 + 1, z1 - 0.5)])
    boxes('slats', slats, wood)
    boxes('core', [((x, (Y0 + Y1) / 2, (z0 + z1) / 2), (0.12, Y1 - Y0 - 0.1, z1 - z0)) for x in (X0 + 0.12, X1 - 0.12)] + [(((X0 + X1) / 2, Y1 - 0.12, (z0 + z1) / 2), (X1 - X0 - 0.1, 0.12, z1 - z0))], dark)
    lows = [((X0 + s0 + X0 + s1) / 2, s1 - s0, l, h) for s0, s1, l, h in front]
    boxes('front core', [((x, Y0 + 0.12, (z0 + l) / 2), (w + 1.2, 0.1, l - z0)) for x, w, l, h in lows if l - z0 > 0.2] + [(((X0 + X1) / 2, Y0 + 0.12, z1 - 0.22), (X1 - X0 - 0.1, 0.1, 0.44))] + [((X0 + s, Y0 + 0.12, (z0 + z1) / 2), (1.0, 0.1, z1 - z0)) for s in (0.5, 5.7, 10.9, 16.95)], dark)
    # Glass and its frames. The panes are a mesh of their own, because they mirror the sky.
    panes = [((x, Y0 + 0.1, (l + h) / 2), (w, 0.03, h - l)) for x, w, l, h in lows]
    panes += [((X1 - 0.1, Y0 + 3.5, z1 - 0.45 - 0.98), (0.03, 3, 1.95)), ((X0 + 0.1, Y0 + 6.75, z1 - 0.45 - 0.98), (0.03, 2.5, 1.95))]
    panes += [((1.0, -D + 0.12, 1.72), (2 * W - 4.1, 0.03, 2.95))]
    boxes('panes', panes, glass)
    bars = []
    for x, w, l, h in lows:
        bars += [((x + s * w / 2, Y0 + 0.02, (l + h) / 2), (0.09, 0.16, h - l + 0.09)) for s in (-1, -0.33, 0.33, 1)] + [((x, Y0 + 0.02, z), (w + 0.09, 0.16, 0.09)) for z in (l, h)]
    for k in range(9):
        bars.append(((-W + 2.8 + k * 1.74, -D + 0.08, 1.72), (0.08, 0.14, 2.95)))
    bars += [((1.0, -D + 0.08, z), (2 * W - 4.0, 0.14, 0.09)) for z in (0.27, 2.5, 3.18)]
    boxes('bars', bars, dark)
    # Inside, seen through the glass by day and lit in the evening.
    boxes('inside floors', [((0, 0, 0.27), (2 * W - 0.6, 2 * D - 0.6, 0.05)), (((X0 + X1) / 2, (Y0 + Y1) / 2, z0 + 0.03), (X1 - X0 - 0.4, Y1 - Y0 - 0.4, 0.05))], material('oak', plain((0.32, 0.2, 0.11))))
    boxes('inside walls', [((0, 0.6, H / 2 + 0.2), (2 * W - 0.6, 0.12, H - 0.1)), (((X0 + X1) / 2, 0.4, (z0 + z1) / 2), (X1 - X0 - 0.4, 0.12, z1 - z0))], white)
    boxes('desks', [((x, -2.6, 1.0), (1.6, 0.8, 0.06)) for x in (-4, -1.5, 3.5, 6)] + [((x, -3.4, z0 + 0.78), (1.6, 0.8, 0.06)) for x in (-6, -3.5, -0.5, 2, 5, 7.5)], white)
    boxes('monitors', [((x, -2.4, 1.35), (0.7, 0.05, 0.42)) for x in (-4, -1.5, 3.5, 6)] + [((x, -3.2, z0 + 1.15), (0.7, 0.05, 0.42)) for x in (-6, -3.5, -0.5, 2, 5, 7.5)], dark)
    for x in (-6, -2, 2, 6):
        boxes(f'glow {x}', [((x, -2.2, H + 0.1), (1.6, 0.25, 0.04)), ((x + 0.5, -2.4, z1 - 0.12), (1.6, 0.25, 0.04))], glow)
        lamp((x, -2.2, H + 0.02), (1.6, 0.4), 85)
        lamp((x + 0.5, -2.4, z1 - 0.2), (1.6, 0.4), 85)
    # Entrance with a canopy, the flat roof with gravel, a terrace, solar panels, aerials.
    boxes('door', [((-W + 4.6, -D - 0.02, 1.4), (1.7, 0.06, 2.35))], dark)
    boxes('step', [((-W + 4.6, -D - 1.1, 0.1), (3.4, 1.9, 0.18))], stone, None, 0.02)
    boxes('parapet', [(((X0 + X1) / 2, Y0, z1 + 0.22), (X1 - X0 + 0.2, 0.22, 0.5)), (((X0 + X1) / 2, Y1, z1 + 0.22), (X1 - X0 + 0.2, 0.22, 0.5)), ((X0, (Y0 + Y1) / 2, z1 + 0.22), (0.22, Y1 - Y0, 0.5)), ((X1, (Y0 + Y1) / 2, z1 + 0.22), (0.22, Y1 - Y0, 0.5))], grey, None, 0.02)
    boxes('flat roof', [(((X0 + X1) / 2, (Y0 + Y1) / 2, z1 + 0.05), (X1 - X0, Y1 - Y0, 0.1))], material('roof gravel', lambda n: principled(n, n.mix(n.span(n.noise(n.add('ShaderNodeTexCoord').outputs['Object'], 9, 6, 0.7), 0.35, 0.65), (0.36, 0.35, 0.33), (0.17, 0.165, 0.155)), 0.8)))
    tilt = Matrix.Rotation(math.radians(24), 3, 'X')
    for r in range(3):
        for c in range(6):
            at = Vector((X0 + 5.6 + c * 1.75, Y0 + 2.2 + r * 2.5, z1 + 0.6))
            boxes(f'solar {r}{c}', [(at, (1.68, 1.1, 0.05), tilt)], solar)
            boxes(f'solar rim {r}{c}', [(at + tilt @ Vector((0, s * 0.56, 0)), (1.72, 0.04, 0.08), tilt) for s in (-1, 1)] + [(at + tilt @ Vector((s * 0.85, 0, 0)), (0.04, 1.14, 0.08), tilt) for s in (-1, 1)] + [(at + Vector((0, 0.45, -0.22)), (1.6, 0.05, 0.4))], steel)
    boxes('roof units', [((X0 + 2.2, Y1 - 1.8, z1 + 0.6), (2.2, 1.5, 1.1)), ((X0 + 2.0, Y0 + 2.0, z1 + 0.42), (1.3, 1.3, 0.7))], grey, None, 0.04)
    lathe('fan', [(0.5, 0), (0.5, 0.1), (0.42, 0.1), (0.4, 0.02), (0, 0.02)], dark, None, 24).location = (X0 + 2.2, Y1 - 1.8, z1 + 1.16)
    beams('mast', [((X1 - 1.0, Y1 - 1.0, z1), (X1 - 1.0, Y1 - 1.0, z1 + 5.0), 0.12)] + [((X1 - 1.0, Y1 - 1.0, z1 + h), (X1 - 0.3, Y1 - 1.0, z1 + h), 0.05) for h in (3.2, 3.9, 4.6)], 0.1, steel)
    dish = lathe('dish', [(0.05 + 0.75 * k / 10, 0.3 * (k / 10) ** 2) for k in range(11)] + [(0.8 - 0.75 * k / 10, 0.3 * ((10 - k) / 10) ** 2 - 0.03) for k in range(11)], white, None, 40)
    dish.location, dish.rotation_euler = (X1 - 2.7, Y1 - 1.3, z1 + 1.1), (0.75, 0.0, 0.5)
    beams('dish foot', [((X1 - 2.7, Y1 - 1.3, z1), (X1 - 2.7, Y1 - 1.3, z1 + 1.1))], 0.12, steel)
    beams('drain', [((-W - 0.08, D - 0.6, 0), (-W - 0.08, D - 0.6, H)), ((W + 0.08, D - 0.6, 0), (W + 0.08, D - 0.6, H))], 0.12, grey, None, 10)
    # Benches and tables on the terrace, bicycles' rack, bins.
    boxes('tables', [((3.2 + k * 3.2, -D - 3.0, 0.8), (1.9, 0.8, 0.07)) for k in range(2)] + [((3.2 + k * 3.2, -D - 3.0 + s * 0.75, 0.48), (1.9, 0.32, 0.06)) for k in range(2) for s in (-1, 1)] + [((3.2 + k * 3.2 + s * 0.65, -D - 3.0, 0.4), (0.08, 1.3, 0.08)) for k in range(2) for s in (-1, 1)] + [((3.2 + k * 3.2 + s * 0.65, -D - 3.0, 0.4), (0.08, 0.08, 0.8)) for k in range(2) for s in (-1, 1)], wood)
    boxes('bins', [((-W - 0.9, 1 + k * 0.8, 0.6), (0.65, 0.65, 1.1)) for k in range(3)], green, None, 0.04)
    for x in (-W + 4.6, 4.0):
        lamp((x, -D - 0.6, H + 0.1), 0, 130, False, spot=2.4)
    lamp((X1 + 0.3, 0, 3.4), 0, 90, False, spot=2.4)


def yard():
    """Fence, gate, light poles, containers, pallets, cars, markers of the free plots."""
    x0, x1, y0, y1 = -86, 86, -66, 62
    posts, mesh_, bars = [], [], []
    def run(a, b):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        n = max(1, round((b - a).length / 3.0))
        for i in range(n + 1):
            p = a + (b - a) * i / n
            posts.append((p, p + Vector((0, 0, 2.05)), 0.07))
        for h in (0.12, 1.0, 1.95):
            bars.append((a + Vector((0, 0, h)), b + Vector((0, 0, h)), 0.035))
        mesh_.append((a, b))
    for a, b in (((x0, y0), (-6, y0)), ((6, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        run(a, b)
    beams('fence posts', posts, 0.07, green)
    beams('fence bars', bars, 0.035, green)
    # Wire mesh: thin sheets that the game draws with a pattern of holes.
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    for a, b in mesh_:
        f = bm.faces.new([bm.verts.new(p) for p in (a, b, b + Vector((0, 0, 1.95)), a + Vector((0, 0, 1.95)))])
        for loop, c in zip(f.loops, ((0, 0), ((b - a).length, 0), ((b - a).length, 1.95), (0, 1.95))):
            loop[uv].uv = c
    link('wire', bm, material('wire', plain((0.05, 0.10, 0.07))))
    boxes('gate posts', [((s * 6, y0, 1.2), (0.35, 0.35, 2.4)) for s in (-1, 1)], stone, None, 0.03)
    gate = [((-13.2, y0 + 0.4, h), (-6.4, y0 + 0.4, h), 0.08) for h in (0.25, 1.0, 1.8)] + [((-13.2 + k * 0.4, y0 + 0.4, 0.25), (-13.2 + k * 0.4, y0 + 0.4, 1.8), 0.04) for k in range(18)]
    beams('gate', gate, 0.05, dark)
    boxes('gatehouse', [((9.4, y0 + 3.6, 1.35), (3.0, 2.6, 2.5))], white, None, 0.03)
    boxes('gatehouse glass', [((9.4, y0 + 2.29, 1.75), (2.4, 0.04, 1.0)), ((7.89, y0 + 3.6, 1.75), (0.04, 1.8, 1.0))], screen)
    boxes('gatehouse roof', [((9.4, y0 + 3.6, 2.7), (3.8, 3.4, 0.2))], blue)
    beams('barrier', [((6.6, y0 + 3.2, 1.05), (0.6, y0 + 3.2, 1.35), 0.11)], 0.1, white)
    boxes('barrier marks', [((6.2 - k * 1.3, y0 + 3.2, 1.07 + k * 0.065), (0.6, 0.125, 0.125)) for k in range(5)], red)
    boxes('barrier box', [((6.9, y0 + 3.2, 0.6), (0.4, 0.4, 1.2))], yellow, None, 0.03)
    beams('flags', [((x, y0 + 4.5, 0), (x, y0 + 4.5, 8.5)) for x in (-9, -11)], 0.09, white, None, 8)
    # Light poles along the lane and around the apron.
    poles = [(-4.2, -52, 1), (4.2, -28, -1), (-4.2, -4, 1), (4.2, 20, -1), (-4.2, 44, 1), (30, 2, 1), (59, 2, -1), (-22, -50, -1)]
    beams('poles', [((x, y, 0), (x, y, 7.2), 0.13) for x, y, _ in poles] + [((x, y, 7.1), (x + s * 1.3, y, 7.35), 0.08) for x, y, s in poles], 0.1, steel)
    boxes('pole heads', [((x + s * 1.5, y, 7.36), (0.75, 0.26, 0.09)) for x, y, s in poles], grey)
    boxes('pole faces', [((x + s * 1.5, y, 7.3), (0.62, 0.2, 0.03)) for x, y, s in poles], glow)
    # Containers beside the hall, pallets, gas bottles, barrels.
    for k, (x, y, turn, mat) in enumerate(((66, 22, 0.02, orange), (66.3, 26.3, -0.03, blue), (68.5, 38, 1.55, grey))):
        m = Matrix.Rotation(turn, 3, 'Z')
        boxes(f'container {k}', [(Vector((x, y, 1.32)), (6.0, 2.36, 2.5), m)], mat)
        boxes(f'container frame {k}', [(Vector((x, y, 0)) + m @ Vector((a * 3.0, b * 1.19, 1.32)), (0.16, 0.14, 2.6), m) for a in (-1, 1) for b in (-1, 1)] + [(Vector((x, y, 0)) + m @ Vector((0, b * 1.19, c)), (6.1, 0.12, 0.16), m) for b in (-1, 1) for c in (0.1, 2.56)] + [(Vector((x, y, 0)) + m @ Vector((-2.8 + i * 0.28, b * 1.2, 1.32)), (0.1, 0.06, 2.3), m) for i in range(21) for b in (-1, 1)], mat)
    pal = []
    for k in range(9):
        px, py = 60 + (k % 3) * 1.7 + random.uniform(-0.2, 0.2), 9.5 + (k // 3) * 1.7 + random.uniform(-0.2, 0.2)
        for h in range(random.randint(1, 4)):
            pal.append(((px, py, 0.08 + h * 0.15), (1.2, 1.0, 0.11)))
    boxes('pallets', pal, wood)
    crate = []
    for k in range(7):
        s = random.uniform(0.9, 1.5)
        crate.append(((26 + random.uniform(-2, 4), 20 + random.uniform(-6, 8), s / 2), (s * 1.4, s, s), Matrix.Rotation(random.uniform(-0.3, 0.3), 3, 'Z')))
    boxes('crates', crate, wood, None, 0.02)
    beams('barrels', [((62 + (k % 4) * 0.75, 15.5 + (k // 4) * 0.75, 0), (62 + (k % 4) * 0.75, 15.5 + (k // 4) * 0.75, 0.95)) for k in range(7)], 0.6, blue, None, 16)
    boxes('bottles rack', [((58.5, 32, 0.08), (3.2, 1.4, 0.16))], steel)
    beams('bottles', [((57.3 + (k % 6) * 0.48, 31.7 + (k // 6) * 0.5, 0.15), (57.3 + (k % 6) * 0.48, 31.7 + (k // 6) * 0.5, 1.75)) for k in range(12)], 0.26, green, None, 10)
    lathe('water tank', [(0, 5.4), (1.0, 5.3), (1.9, 4.9), (1.9, 0.2), (2.0, 0.2), (2.0, 0)], white, None, 48).location = (71, 48, 0)
    beams('tank ladder', [((68.95, 48 + s * 0.22, 0), (68.95, 48 + s * 0.22, 5.4)) for s in (-1, 1)] + [((68.95, 47.78, 0.3 + k * 0.33), (68.95, 48.22, 0.3 + k * 0.33)) for k in range(16)], 0.05, steel)
    # Cars in their bays.
    paints = [(0.55, 0.56, 0.57), (0.30, 0.03, 0.03), (0.03, 0.06, 0.12), (0.62, 0.62, 0.6), (0.05, 0.05, 0.055)]
    for k, (bay, c) in enumerate(((0, 0), (1, 3), (3, 1), (4, 4), (7, 2))):
        car(f'car {k}', (-46.2 + bay * 2.7, -44.1), math.pi / 2 * (1 if k % 3 else -1), paints[c])
    # The two free plots: stakes with coloured tape, a sign, a heap of earth.
    for cx, cy in ((-44, 30), (44, -28)):
        spots = [(cx + a * 28.5, cy + b * 19.5) for a, b in ((-1, -1), (0, -1), (1, -1), (1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0))]
        boxes(f'stakes {cx}', [((x, y, 0.55), (0.09, 0.09, 1.1)) for x, y in spots], wood)
        boxes(f'stake tops {cx}', [((x, y, 1.02), (0.11, 0.11, 0.2)) for x, y in spots], orange)
        beams(f'tape {cx}', [((*a, 0.92), (*b, 0.92)) for a, b in zip(spots, spots[1:] + spots[:1])], 0.035, orange)


def car(name, at, turn, paint):
    m = Matrix.Rotation(turn, 3, 'Z')
    p = lambda a, b, c: Vector((*at, 0)) + m @ Vector((a, b, c))
    body = material(f'car {paint}', plain(paint))
    def hull(part, rows, mat):
        """A soft shape through cross sections: x, half width, bottom, top."""
        bm = bmesh.new()
        rings = []
        for x, w, low, high in rows:
            r = min(0.12, (high - low) * 0.3)
            ring = [(-w, low), (w, low), (w, high - r), (w - r * 0.8, high), (-w + r * 0.8, high), (-w, high - r)]
            rings.append([bm.verts.new(p(x, y, z)) for y, z in ring])
        for a, b in zip(rings, rings[1:]):
            for i in range(6):
                bm.faces.new((a[i], a[(i + 1) % 6], b[(i + 1) % 6], b[i]))
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        sharp(link(f'{name} {part}', bm, mat, None, True), 40)
    hull('body', [(-2.1, 0.72, 0.42, 0.74), (-1.95, 0.85, 0.28, 0.86), (-1.2, 0.89, 0.24, 0.92), (0.9, 0.89, 0.24, 0.92), (1.85, 0.85, 0.28, 0.98), (2.08, 0.76, 0.42, 0.86)], body)
    hull('cabin', [(-1.05, 0.72, 0.88, 0.93), (-0.35, 0.68, 0.88, 1.42), (0.95, 0.66, 0.88, 1.44), (1.75, 0.70, 0.88, 1.0)], screen)
    hull('top', [(-0.34, 0.60, 1.38, 1.46), (0.95, 0.58, 1.40, 1.48)], body)
    beams(f'{name} wheels', [(p(x, s * 0.70, 0.32), p(x, s * 0.90, 0.32)) for x in (-1.3, 1.28) for s in (-1, 1)], 0.64, dark, None, 18)
    beams(f'{name} rims', [(p(x, s * 0.90, 0.32), p(x, s * 0.91, 0.32)) for x in (-1.3, 1.28) for s in (-1, 1)], 0.4, steel, None, 14)
    boxes(f'{name} lights', [(p(-2.06, s * 0.62, 0.68), (0.08, 0.3, 0.13), m) for s in (-1, 1)], white)
    boxes(f'{name} rear', [(p(2.04, s * 0.66, 0.78), (0.08, 0.2, 0.14), m) for s in (-1, 1)], red)


def truck():
    """A delivery truck that drives along x, with its middle at 0."""
    boxes('box', [((-1.0, 0, 2.15), (5.6, 2.4, 2.5))], white, None, 0.05)
    boxes('stripe', [((-1.0, 0, 1.55), (5.62, 2.42, 0.35))], blue)
    boxes('chassis', [((0, 0, 0.72), (7.6, 1.0, 0.25))], dark)
    boxes('cab', [((3.0, 0, 1.55), (1.7, 2.25, 1.9))], blue, None, 0.18)
    boxes('cab glass', [((3.84, 0, 1.95), (0.06, 1.9, 0.75)), ((3.1, 1.12, 1.95), (0.9, 0.05, 0.65)), ((3.1, -1.12, 1.95), (0.9, 0.05, 0.65))], screen)
    boxes('spoiler', [((2.7, 0, 2.75), (1.1, 1.9, 0.5))], blue, None, 0.12)
    beams('wheels', [((x, s * 0.75, 0.46), (x, s * 1.12, 0.46)) for x in (-2.9, -1.9, 2.8) for s in (-1, 1)], 0.92, dark, None, 20)
    beams('rims', [((x, s * 1.12, 0.46), (x, s * 1.13, 0.46)) for x in (-2.9, -1.9, 2.8) for s in (-1, 1)], 0.5, steel, None, 14)
    boxes('bumper', [((3.95, 0, 0.62), (0.15, 2.2, 0.3)), ((-3.85, 0, 0.6), (0.1, 2.2, 0.15))], grey)
    boxes('head lights', [((3.88, s * 0.85, 0.95), (0.06, 0.35, 0.2)) for s in (-1, 1)], white)
    boxes('rear lights', [((-3.86, s * 1.0, 0.85), (0.06, 0.25, 0.2)) for s in (-1, 1)], red)


def person():
    """Somebody about 1.75 m tall, facing x. Legs and arms are separate so that they can swing."""
    skin = material('skin', plain((0.45, 0.27, 0.18)))
    clothes = material('clothes', plain((1, 1, 1)))
    trousers = material('trousers', plain((0.05, 0.06, 0.09)))
    lathe('torso', rounded([(0.0, 0.84), (0.16, 0.88), (0.17, 1.1), (0.21, 1.36), (0.15, 1.46), (0.06, 1.5), (0, 1.5)], 3), clothes, None, 12).scale = (0.72, 1, 1)
    lathe('head', rounded([(0, 1.48), (0.06, 1.52), (0.10, 1.62), (0.09, 1.7), (0, 1.76)], 3), skin, None, 12)
    lathe('hair', rounded([(0.105, 1.64), (0.10, 1.71), (0.05, 1.77), (0, 1.78)], 3), dark, None, 12)
    for s in (-1, 1):
        lathe(f'leg {s}', [(0.0, 0.0), (0.06, 0.0), (0.055, 0.1), (0.07, 0.45), (0.095, 0.86), (0, 0.9)], trousers, None, 10).location = (0, s * 0.10, 0)
        lathe(f'arm {s}', [(0, 0.78), (0.04, 0.8), (0.045, 1.1), (0.06, 1.38), (0, 1.42)], clothes, None, 8).location = (0, s * 0.25, 0)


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


def bake_all(one, name, ground=None):
    """Lays the mesh out flat, then writes its colours and its light into two pictures."""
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
    pictures = {}

    def bake(label, kind, size, samples, **how):
        image = bpy.data.images.new(label, size, size, float_buffer=kind != 'EMIT')
        image.colorspace_settings.name = 'Non-Color'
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


def export(name, objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
        kinds = {}
        for slot in o.material_slots:
            if slot.material not in kinds:
                kinds[slot.material] = slot.material
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', use_selection=True, export_materials='EXPORT', export_image_format='NONE', export_vertex_color='ACTIVE' if name == 'movers' else 'NONE', export_all_vertex_colors=name == 'movers', export_cameras=False, export_lights=False, export_apply=True)


SPECIAL = ('glass', 'glow', 'wire', 'solar')


def finish(name, stand_on_ground=True):
    """Joins everything except what the game draws in its own way, bakes it and writes it."""
    meshes = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE')]
    own = {k: [] for k in SPECIAL}
    rest = []
    for o in meshes:
        first = o.material_slots[0].material.name
        (own[first] if first in own else rest).append(o)
    kept = []
    for k, some in own.items():
        if some:
            kept.append(join(some, f'{name} {k}'))
    if stand_on_ground:
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
        link('earth', bm, material('earth', plain((0.16, 0.15, 0.10))))
    body = join(rest, name)
    bake_all(body, name)
    plain_ = bpy.data.materials.new('baked')
    body.data.materials.clear()
    body.data.materials.append(plain_)
    print(name, sum(len(p.vertices) - 2 for p in body.data.polygons), 'triangles')
    export(name, [body, *kept])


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


def tower():
    """The service tower, the masts and the tanks of the spaceport, coloured corner by corner."""
    import pad
    fewer_faces(pad); matt(pad)
    group, arms = pad.tower(None)
    bpy.context.view_layer.update()
    swing = [o for o in bpy.data.objects if any(o.parent == a for a in arms)]
    fixed = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE') and o not in swing]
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
    export('movers', out)
    import os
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
    truck()
    whole = [join([o for o in bpy.data.objects if o.type == 'MESH'], 'truck')]
    before = set(bpy.data.objects)
    person()
    parts = {'body': ('torso', 'head', 'hair')} | {f'{k} {s}': (f'{k} {s}',) for k in ('leg', 'arm') for s in (-1, 1)}
    for part, names in parts.items():
        whole.append(join([bpy.data.objects[n] for n in names], f'person {part}'))
    for o in whole:
        paint(o)
    export('movers', whole)
else:
    globals()[WHAT]()
    finish(WHAT, WHAT not in ('booster', 'fairing'))
