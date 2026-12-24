"""The tall hall in which own rockets are put together, as two pictures.

python land/rocket_hall.py <folder> [width] [samples]
rocket-hall.webp is the hall from the place of the camera, which never moves: the game zooms in
for a small rocket and out for a tall one. rocket-hall-light.webp is the hall in all directions
from the place of the rocket, for what shiny parts mirror.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'film'))
from lib import *
from PIL import Image

OUT = sys.argv[1]
WIDTH = int(sys.argv[2]) if len(sys.argv) > 2 else 2880
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 128
# The same numbers are in src/render/rocket/hall/Bay.ts: how far the camera stands from the
# rocket and how high, and what the picture shows at the place of the rocket.
EYE, HEIGHT = 17.0, 2.3
LOW, HIGH = -1.6, 14.4
BACK, SIDE, TOP = 9.0, 13.5, 19.0

scene = reset(WIDTH, round(WIDTH * 9 / 16), SAMPLES)
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'


def plain(color, rough=0.5, metal=0.0, **more):
    return lambda n: principled(n, color, rough, metal, **more)


def glow(color, strength):
    return lambda n: n.add('ShaderNodeEmission', {'Color': color, 'Strength': strength})


def floor_paint(n):
    at = n.add('ShaderNodeTexCoord').outputs['Object']
    p = n.add('ShaderNodeSeparateXYZ', {0: at})
    x, y = p.outputs[0], p.outputs[1]
    r = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', x, x), n.math('MULTIPLY', y, y)))
    line = lambda at_, wide: n.span(n.math('ABSOLUTE', n.math('SUBTRACT', r, at_)), wide, wide * 0.7)
    wear = n.noise(at, 0.7, 8, 0.62)
    color = n.mix(n.span(wear, 0.35, 0.75), (0.21, 0.25, 0.3), (0.165, 0.2, 0.25))
    color = n.mix(n.span(r, 2.62, 2.6), color, (0.035, 0.06, 0.11))
    color = n.mix(line(2.74, 0.045), color, (0.8, 0.82, 0.85))
    # Rails on which the finished rocket leaves the hall, to the door on the right.
    for side in (-0.9, 0.9):
        rail = n.span(n.math('ABSOLUTE', n.math('SUBTRACT', n.math('SUBTRACT', y, n.math('MULTIPLY', x, 0.0)), side)), 0.05, 0.035)
        far = n.span(r, 2.85, 2.9)
        color = n.mix(n.math('MULTIPLY', rail, far), color, (0.62, 0.64, 0.68))
    return principled(n, color, n.span(wear, 0.3, 0.7, 0.16, 0.32), 0, n.bump(wear, 0.002), coat_weight=0.3, coat_roughness=0.1)


def sky_picture(n):
    place = n.add('ShaderNodeTexCoord').outputs['Object']
    p = n.add('ShaderNodeSeparateXYZ', {0: place})
    at = p.outputs[2]
    color = n.mix(n.span(at, 1.0, 15.0), (0.95, 0.76, 0.55), (0.27, 0.5, 0.8))
    # Long thin clouds, and a sea that gets lighter towards the horizon.
    long = n.add('ShaderNodeCombineXYZ', {0: n.math('MULTIPLY', p.outputs[0], 0.16), 1: 3.0, 2: n.math('MULTIPLY', at, 0.75)}).outputs[0]
    cloud = n.math('MULTIPLY', n.span(n.noise(long, 1.0, 8, 0.6), 0.5, 0.72), n.span(at, 1.6, 4.0))
    color = n.mix(cloud, color, (1.0, 0.9, 0.8))
    sea = n.mix(n.span(at, -2.0, 1.05), (0.05, 0.16, 0.27), (0.3, 0.45, 0.55))
    color = n.mix(n.span(at, 1.06, 1.03), color, sea)
    return n.add('ShaderNodeEmission', {'Color': color, 'Strength': 1.2})


floor = material('floor', floor_paint)
wall = material('wall', plain((0.05, 0.095, 0.175), 0.6))
panel = material('panel', plain((0.07, 0.13, 0.23), 0.5))
white = material('white', plain((0.74, 0.77, 0.8), 0.4))
roof = material('roof', plain((0.03, 0.045, 0.075), 0.9))
dark = material('dark', plain((0.02, 0.03, 0.05), 0.45))
steel = material('steel', plain((0.45, 0.47, 0.5), 0.3, 1))
frame = material('frame', plain((0.16, 0.24, 0.37), 0.4))
gold = material('gold', plain((0.95, 0.5, 0.03), 0.45))
red = material('red', plain((0.6, 0.07, 0.04), 0.4))
lamp = material('lamp', glow((1.0, 0.96, 0.9), 10))
strip = material('strip', glow((0.75, 0.88, 1.0), 7))
bulb = material('bulb', glow((1.0, 0.72, 0.38), 9))
screen = material('screen', glow((0.16, 0.5, 0.85), 1.5))
green = material('green', glow((0.2, 0.75, 0.45), 1.4))

boxes('floor', [((0, 0, -0.1), (60, 60, 0.2))], floor)
# The door on the right is as tall as a rocket and stands open a good part of the way.
DX, DW, DH = 8.1, 6.0, 14.5
left, right = DX - DW / 2, DX + DW / 2
boxes('back', [
    (((left - SIDE) / 2, BACK + 0.2, TOP / 2), (left + SIDE, 0.4, TOP)),
    (((right + SIDE) / 2, BACK + 0.2, TOP / 2), (SIDE - right, 0.4, TOP)),
    ((DX, BACK + 0.2, (TOP + DH) / 2), (DW, 0.4, TOP - DH)),
], wall)
boxes('sides', [((s * (SIDE + 0.15), -8, TOP / 2), (0.3, 36, TOP)) for s in (-1, 1)], wall)
boxes('front', [((0, -26, TOP / 2), (2 * SIDE, 0.3, TOP))], wall)
boxes('roof', [((0, -8, TOP + 0.1), (2 * SIDE, 36, 0.2))], roof)
wide = 1.5
rows = [(1.55, 2.9), (4.6, 3.0), (7.7, 3.0), (10.8, 3.0), (13.9, 3.0), (17.0, 3.0)]
boxes('panels', [((-SIDE + wide * (k + 0.5) + 0.05, BACK - 0.02, z), (wide - 0.04, 0.04, h)) for k in range(int((left + SIDE - 0.3) / wide)) for z, h in rows], panel, None, 0.008)
boxes('side panels', [((s * (SIDE - 0.02), -14 + wide * k, z), (0.04, wide - 0.04, h)) for s in (-1, 1) for k in range(15) for z, h in rows], panel, None, 0.008)
boxes('foot', [(((left - SIDE) / 2, BACK - 0.06, 0.08), (left + SIDE, 0.12, 0.16))], white)
# Steel columns with a crane rail on them.
columns = [((x, BACK - 0.35, TOP / 2), (0.34, 0.5, TOP)) for x in (-12.6, -7.8, -3.1, 1.6, left - 0.45, right + 0.45)]
boxes('columns', columns, frame, None, 0.015)
boxes('ribs', [((x, BACK - 0.61, TOP / 2), (0.46, 0.03, TOP)) for (x, _, _), _ in columns], frame, None, 0.01)
# The door: its frame, and the leaf that is half way up.
boxes('door frame', [((x, BACK - 0.1, DH / 2), (0.3, 0.5, DH)) for x in (left, right)] + [((DX, BACK - 0.1, DH), (DW + 0.3, 0.5, 0.35))], white, None, 0.015)
OPEN = 9.6
leaves = [((DX, BACK + 0.12, OPEN + 0.62 + 1.24 * k), (DW - 0.3, 0.12, 1.2)) for k in range(4)]
boxes('leaves', leaves, panel, None, 0.02)
boxes('hazard', [((DX - DW / 2 + 0.3 + 0.44 * k, BACK + 0.05, OPEN + 0.1), (0.22, 0.04, 0.2)) for k in range(13)], gold)
link_ = boxes('sky', [((DX, BACK + 14, 8), (44, 0.1, 40))], material('sky', sky_picture))
# The pad with its tower, small and pale in the morning air behind the door.
haze = material('haze', glow((0.2, 0.3, 0.42), 1))
PX, PY = DX + 1.5, BACK + 13
boxes('pad', [((PX, PY, 0.95), (4.6, 0.6, 0.3)), ((PX, PY, 0.7), (5.4, 0.6, 0.3))], haze, None, 0.02)
legs = [(PX + 0.35 + x, PY, z) for x in (0, 0.42) for z in (1.0, 5.6)]
beams('tower', [(legs[0], legs[1]), (legs[2], legs[3])], 0.07, haze)
beams('tower braces', [((PX + 0.35 + 0.42 * (k % 2), PY, 1.0 + 0.46 * k), (PX + 0.35 + 0.42 * ((k + 1) % 2), PY, 1.46 + 0.46 * k)) for k in range(10)] + [((PX + 0.35, PY, 1.46 + 0.46 * k), (PX + 0.77, PY, 1.46 + 0.46 * k)) for k in range(10)], 0.035, haze)
beams('tower arms', [((PX - 0.25, PY, z), (PX + 0.35, PY, z)) for z in (2.6, 4.3)], 0.07, haze)
beams('masts', [((PX - 1.7, PY, 1.0), (PX - 1.7, PY, 5.0)), ((PX + 1.9, PY, 1.0), (PX + 1.9, PY, 5.0))], 0.035, haze)

# Work platforms left and right behind the rocket, with stairs of light under each.
def platform(x, y, w, d, z):
    boxes(f'deck {x} {z}', [((x, y, z), (w, d, 0.1))], steel, None, 0.01)
    boxes(f'edge {x} {z}', [((x, y - d / 2 - 0.02, z), (w, 0.05, 0.2))], gold, None, 0.008)
    posts = [((x - w / 2 + 0.05 + k * (w - 0.1) / 4, y - d / 2, z + 0.05), (x - w / 2 + 0.05 + k * (w - 0.1) / 4, y - d / 2, z + 1.12)) for k in range(5)]
    rails = [((x - w / 2, y - d / 2, z + h), (x + w / 2, y - d / 2, z + h)) for h in (0.6, 1.12)]
    beams(f'rail {x} {z}', posts + rails, 0.045, white, None, 10)
    boxes(f'lamp {x} {z}', [((x, y - d / 2 + 0.25, z - 0.1), (w * 0.8, 0.06, 0.04))], strip)


for z in (3.1, 6.2, 9.3, 12.4):
    platform(-6.4, 5.4, 4.6, 2.2, z)
    boxes(f'legs {z}', [((x, y, z - 1.55), (0.16, 0.16, 3.1)) for x in (-8.6, -4.2) for y in (4.4, 6.4)], frame, None, 0.01)
beams('braces', [((-8.6, 4.4, z), (-4.2, 4.4, z + 3.1)) if k % 2 else ((-4.2, 4.4, z), (-8.6, 4.4, z + 3.1)) for k, z in enumerate((0, 3.1, 6.2, 9.3))], 0.07, frame, None, 10)
# A ladder up the platforms.
beams('ladder', [((-3.95, 4.5, 0), (-3.95, 4.5, 13.4)), ((-3.5, 4.5, 0), (-3.5, 4.5, 13.4))] + [((-3.95, 4.5, 0.3 * k + 0.2), (-3.5, 4.5, 0.3 * k + 0.2)) for k in range(44)], 0.04, steel, None, 8)

# On the floor: a bench with drawers and screens, a tank on a cradle, crates and bottles.
B = -10.9
boxes('drawers', [((B + x, 6.6, 0.5), (1.3, 1.0, 0.95)) for x in (-1.4, 0, 1.4)], white, None, 0.015)
boxes('fronts', [((B + x, 6.08, z), (1.2, 0.03, 0.2)) for x in (-1.4, 0, 1.4) for z in (0.18, 0.42, 0.66, 0.9)], gold, None, 0.01)
boxes('screens', [((B - 0.7, 6.6, 1.5), (1.1, 0.05, 0.66)), ((B + 0.6, 6.6, 1.5), (1.1, 0.05, 0.66))], dark, None, 0.012)
boxes('pictures', [((B - 0.7, 6.57, 1.5), (1.03, 0.004, 0.59))], screen)
boxes('pictures 2', [((B + 0.6 + 0.12 * k - 0.42, 6.57, 1.27 + h / 2), (0.08, 0.004, h)) for k, h in enumerate((0.1, 0.18, 0.15, 0.27, 0.23, 0.35, 0.31, 0.4))], green)
# Spare rings and a tank lying on its cradle under the platforms.
spare = lathe('spare tank', rounded([(0, -1.75), (0.35, -1.7), (0.58, -1.5), (0.6, -1.2), (0.6, 1.2), (0.58, 1.5), (0.35, 1.7), (0, 1.75)], 6), white)
spare.rotation_euler, spare.location = (0, math.pi / 2, 0), (-6.4, 5.0, 1.05)
boxes('cradle', [((-6.4 + x, 5.0, 0.3), (0.16, 1.3, 0.5)) for x in (-1.0, 1.0)], gold, None, 0.02)
boxes('crates', [((2.9, 7.4, 0.42), (1.5, 1.1, 0.84)), ((2.8, 7.4, 1.16), (1.0, 0.8, 0.6))], white, None, 0.03)
boxes('straps', [((2.9 + x, 6.83, 0.42), (0.08, 0.02, 0.8)) for x in (-0.4, 0.4)] + [((2.8 + x, 6.98, 1.16), (0.07, 0.02, 0.58)) for x in (-0.25, 0.25)], gold)
for k, paint in enumerate((white, red, white, gold)):
    lathe(f'bottle {k}', rounded([(0, 0), (0.18, 0.02), (0.19, 0.25), (0.19, 1.45), (0.13, 1.72), (0.045, 1.82), (0.045, 1.96), (0, 1.97)], 5), paint, None, 48).location = (-1.9 + 0.44 * k, 8.1, 0)
# A cabinet and a clock on the wall, so that the size of the hall can be read.
boxes('cabinet', [((0.55, 8.2, 1.1), (1.5, 0.7, 2.2))], white, None, 0.02)
boxes('cabinet doors', [((0.55 + x, 7.83, 1.1), (0.7, 0.03, 2.0)) for x in (-0.37, 0.37)], panel, None, 0.01)
boxes('cabinet light', [((0.55, 7.8, 2.32), (1.4, 0.05, 0.05))], strip)

# Light: lamps far above, two lines of light along the walls, warm lamps on the columns.
boxes('soft', [((x, y, TOP - 0.3), (3.0, 0.9, 0.06)) for x in (-9.5, -4.8, 0, 4.8, 9.5) for y in (-14, -7.5, -1.5, 4.5)], lamp)
boxes('strip', [(((left - SIDE) / 2, BACK - 0.07, 3.08), (left + SIDE - 0.4, 0.05, 0.05)), (((left - SIDE) / 2, BACK - 0.07, 9.25), (left + SIDE - 0.4, 0.05, 0.05))] + [((s * (SIDE - 0.07), -8, 3.08), (0.05, 34, 0.05)) for s in (-1, 1)], strip)
boxes('bulbs', [((x, BACK - 0.68, 5.4), (0.13, 0.1, 0.42)) for (x, _, _), _ in columns[:5]], bulb, None, 0.02)
day = bpy.data.lights.new('day', 'AREA')
day.energy, day.color, day.shape, day.size, day.size_y = 2600, (1.0, 0.86, 0.68), 'RECTANGLE', DW - 0.6, OPEN - 0.5
day_ = bpy.data.objects.new('day', day)
scene.collection.objects.link(day_)
day_.location, day_.rotation_euler = (DX + 0.6, BACK + 1.5, OPEN / 2 + 1), (math.radians(-80), 0, math.radians(14))
day_.visible_camera = day_.visible_glossy = False
fill = bpy.data.lights.new('fill', 'AREA')
fill.energy, fill.color, fill.shape, fill.size, fill.size_y = 1500, (0.8, 0.9, 1.0), 'RECTANGLE', 14, 9
fill_ = bpy.data.objects.new('fill', fill)
scene.collection.objects.link(fill_)
fill_.location, fill_.rotation_euler = (-3, -17, 13), (math.radians(58), 0, math.radians(-8))
fill_.visible_camera = fill_.visible_glossy = False
# The bridge of the crane with its hook, high over the rocket.
boxes('crane', [((0, 1.4, 16.6), (2 * SIDE, 0.7, 0.9))], gold, None, 0.02)

lens = camera(35, (0, -EYE, HEIGHT), (0, 0, HEIGHT), EYE + 1.5, 0.9)
lens.data.sensor_fit = 'VERTICAL'
lens.data.angle_y = 2 * math.atan((HIGH - LOW) / 2 / EYE)
lens.data.shift_y = ((HIGH + LOW) / 2 - HEIGHT) / (HIGH - LOW)
render('/tmp/rocket-hall.png')
Image.open('/tmp/rocket-hall.png').convert('RGB').save(f'{OUT}/rocket-hall.webp', quality=86, method=6)

if '--room-only' not in sys.argv:
    data = bpy.data.cameras.new('round')
    data.type, data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
    eye = bpy.data.objects.new('round', data)
    scene.collection.objects.link(eye)
    scene.camera = eye
    eye.location, eye.rotation_euler = (0, 0, 2.6), (math.pi / 2, 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = 1024, 512
    render('/tmp/rocket-hall-light.png')
    Image.open('/tmp/rocket-hall-light.png').convert('RGB').save(f'{OUT}/rocket-hall-light.webp', quality=84, method=6)
