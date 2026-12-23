"""The assembly hall around the workshop, as one picture in all directions.

python3 hall.py <out.png> [width] [samples]
The camera stands where the craft is, 4 m above the floor. The game lays the lower part of the
picture on the floor, so that it moves correctly when the player walks around the craft.
"""
import random

from lib import *

WIDTH = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 96
scene = reset(WIDTH, WIDTH // 2, SAMPLES)
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
random.seed(3)
X, Y, H = 19.0, 15.0, 13.0  # half length, half width, height


def floor_paint(n):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    x, y = p.outputs[0], p.outputs[1]
    joint = lambda v: n.span(n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', n.math('ADD', n.math('DIVIDE', v, 4.8), 0.5)), 0.5)), 0.004, 0.0015)
    seam = n.math('MAXIMUM', joint(x), joint(y))
    # A worn ring around the place where the craft stands.
    r = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', x, x), n.math('MULTIPLY', y, y)))
    ring = n.math('MULTIPLY', n.span(n.math('ABSOLUTE', n.math('SUBTRACT', r, 4.4)), 0.07, 0.055), 0.8)
    wear = n.noise(at, 0.8, 8, 0.65)
    base = n.mix(n.span(wear, 0.35, 0.75), (0.105, 0.108, 0.115), (0.075, 0.077, 0.082))
    color = n.mix(ring, base, (0.5, 0.49, 0.46))
    color = n.mix(n.math('MULTIPLY', seam, 0.7), color, (0.02, 0.02, 0.022))
    return principled(n, color, n.span(wear, 0.3, 0.7, 0.16, 0.34), 0, n.bump(wear, 0.004), coat_weight=0.3, coat_roughness=0.1)


def wall_paint(n):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    ribs = n.math('ABSOLUTE', n.math('SINE', n.math('MULTIPLY', n.math('ADD', p.outputs[0], p.outputs[1]), 5.2)))
    grime = n.noise(n.stretch(at, (1, 1, 0.2)), 0.7, 7)
    return principled(n, n.mix(n.span(grime, 0.35, 0.8), (0.15, 0.155, 0.165), (0.085, 0.088, 0.095)), 0.55, 0, n.bump(ribs, 0.05, 0.8))


def plain(color, rough=0.5, metal=0.0):
    return lambda n: principled(n, color, rough, metal)


def glow(color, strength):
    return lambda n: n.add('ShaderNodeEmission', {'Color': color, 'Strength': strength})


floor, wall = material('floor', floor_paint), material('wall', wall_paint)
beam = material('beam', plain((0.13, 0.135, 0.145), 0.45, 0.2))
dark = material('dark', plain((0.03, 0.031, 0.034), 0.5))
white = material('white', plain((0.55, 0.55, 0.53), 0.4))
steel = material('steel', plain((0.4, 0.4, 0.4), 0.3, 1))
lamp = material('lamp', glow((1.0, 0.93, 0.84), 26))
soft = material('soft', glow((0.72, 0.84, 1.0), 9))
screen = material('screen', glow((0.55, 0.7, 0.9), 1.6))
warm = material('warm', glow((1.0, 0.72, 0.45), 14))

boxes('floor', [((0, 0, -0.1), (2 * X, 2 * Y, 0.2))], floor)
boxes('walls', [((0, s * (Y + 0.1), H / 2), (2 * X, 0.2, H)) for s in (-1, 1)] + [((s * (X + 0.1), 0, H / 2), (0.2, 2 * Y, H)) for s in (-1, 1)], wall)
boxes('roof', [((0, 0, H + 0.1), (2 * X, 2 * Y, 0.2))], dark)
# Portal frames, the roof beams and a crane that spans the hall.
frames = []
for i in range(9):
    x = -X + 0.5 + i * (2 * X - 1) / 8
    for s in (-1, 1):
        frames.append(((x, s * (Y - 0.3), H / 2), (0.42, 0.55, H)))
    frames += [((x, 0, H - 0.45), (0.22, 2 * Y, 0.16)), ((x, 0, H - 1.45), (0.22, 2 * Y, 0.16))]
boxes('frames', frames, beam)
beams('roof web', [((-X + 0.5 + i * (2 * X - 1) / 8, -Y + 1.5 * k, H - 0.45 - (k % 2)), (-X + 0.5 + i * (2 * X - 1) / 8, -Y + 1.5 * (k + 1), H - 1.45 + (k % 2))) for i in range(9) for k in range(20)], 0.09, beam)
boxes('crane', [((0, s * (Y - 1.0), H - 2.3), (2 * X, 0.4, 0.5)) for s in (-1, 1)] + [((-7.5 + d, 0, H - 2.0), (0.45, 2 * Y - 1.6, 0.8)) for d in (0, 1.8)], white, None, 0.03)
boxes('trolley', [((-6.6, 3.0, H - 1.9), (2.6, 1.7, 0.7))], dark, None, 0.04)
beams('cable', [((-6.6, 3.0, H - 2.2), (-6.6, 3.0, 7.0))], 0.05, steel, None, 8)
boxes('hook', [((-6.6, 3.0, 6.8), (0.4, 0.3, 0.6))], dark, None, 0.05)
# Rows of long lamps, and large soft panels right above the craft.
lamps = []
for i in range(8):
    x = -X + 0.5 + (i + 0.5) * (2 * X - 1) / 8
    for y in (-11.0, -5.5, 5.5, 11.0):
        lamps.append(((x, y, H - 1.6), (3.2, 0.16, 0.06)))
boxes('lamps', lamps, lamp)
boxes('soft', [((0, s * 2.6, H - 1.7), (7.0, 1.6, 0.06)) for s in (-1, 1)], soft)

# The great door at one end, a little open, with evening light behind it.
boxes('door', [((X - 0.15, s * 3.9, 5.2), (0.25, 7.0, 10.4)) for s in (-1, 1)], beam)
boxes('door ribs', [((X - 0.32, s * (0.7 + k * 1.07), 5.2), (0.12, 0.12, 10.2)) for s in (-1, 1) for k in range(7)] + [((X - 0.32, s * 3.9, 1.0 + k * 1.75), (0.1, 6.8, 0.1)) for s in (-1, 1) for k in range(6)], beam)
boxes('evening', [((X + 0.02, 0, 5.2), (0.05, 0.82, 10.3))], warm)

# Work platforms on both sides, with rails, stairs, benches and screens.
for side in (-1, 1):
    y = side * 10.8
    decks, posts, rails = [], [], []
    for z in (3.4, 6.7):
        decks.append(((0, y, z), (22, 3.6, 0.16)))
        edge = y - side * 1.75
        for k in range(23):
            rails.append(((-11 + k, edge, z + 0.55), (0.05, 0.05, 1.1)))
        for h in (0.55, 1.1):
            rails.append(((0, edge, z + h), (22, 0.05, 0.05)))
    for k in range(6):
        for dy in (-1.6, 1.6):
            posts.append(((-11 + 4.4 * k, y + dy, 3.35), (0.2, 0.2, 6.7)))
    boxes(f'decks {side}', decks, beam, None, 0.01)
    boxes(f'posts {side}', posts, beam)
    boxes(f'rails {side}', rails, white)
    boxes(f'deck lights {side}', [((-8.8 + 4.4 * k, y, z - 0.12), (2.4, 0.1, 0.05)) for k in range(5) for z in (3.4, 6.7)], lamp)
    beams(f'braces {side}', [((-11 + 4.4 * k, y + 1.6 * side, 0.1), (-11 + 4.4 * (k + 1), y + 1.6 * side, 3.3)) for k in range(0, 5, 2)] + [((-11 + 4.4 * (k + 1), y + 1.6 * side, 0.1), (-11 + 4.4 * k, y + 1.6 * side, 3.3)) for k in range(0, 5, 2)], 0.06, steel, None, 8)
    boxes(f'benches {side}', [((-9 + 3.7 * k, y - side * 0.2, 0.92), (2.6, 1.0, 0.09)) for k in range(6)], white, None, 0.01)
    boxes(f'bench legs {side}', [((-9 + 3.7 * k + dx, y - side * 0.2 + dy, 0.45), (0.07, 0.07, 0.9)) for k in range(6) for dx in (-1.2, 1.2) for dy in (-0.42, 0.42)], steel)
    screens = [((-9 + 3.7 * k + dx, y + side * 0.15, 1.42), (0.95, 0.05, 0.58)) for k in range(6) for dx in (-0.55, 0.55)]
    boxes(f'screens {side}', [((x, yy - side * 0.03, z), (0.9, 0.01, 0.52)) for (x, yy, z), _ in screens], screen)
    boxes(f'screen backs {side}', screens, dark, None, 0.01)
    crates = []
    for _ in range(16):
        s = random.uniform(0.5, 1.4)
        crates.append(((random.uniform(-15, 15), side * random.uniform(12.6, 13.8), s / 2), (s * 1.3, s, s)))
    boxes(f'crates {side}', crates, white if side > 0 else beam, None, 0.02)
    beams(f'stairs {side}', [((12.0 + k * 0.28, y + dy, 0.2 + k * 0.25), (12.0 + k * 0.28 + 0.001, y + dy + 1.0, 0.2 + k * 0.25)) for k in range(13) for dy in (-0.5,)], 0.16, steel)

# A tank and an engine bell that wait for their turn, at the far end.
lathe('spare tank', rounded([(0, 0.5), (1.2, 0.9), (1.7, 1.8), (1.7, 5.0), (1.2, 5.9), (0, 6.3)], 6), material('foil', plain((0.75, 0.75, 0.76), 0.28, 1)), None, 96).location = (-14.5, 4.6, 0.3)
lathe('spare bell', [(0.35 + 0.75 * (1 - (1 - s / 20) ** 1.9), 2.6 - s * 0.11) for s in range(21)], material('bell', plain((0.3, 0.24, 0.2), 0.35, 1)), None, 96).location = (-14.2, -3.4, 0.1)
boxes('pallets', [((-14.5, 4.6, 0.2), (3.8, 3.8, 0.4)), ((-14.2, -3.4, 0.15), (2.6, 2.6, 0.3))], beam, None, 0.02)

data = bpy.data.cameras.new('camera')
data.type, data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
cam = bpy.data.objects.new('camera', data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location, cam.rotation_euler = (0, 0, 4.0), (math.pi / 2, 0, 0)
scene.view_settings.exposure = -0.6
render(sys.argv[1])
