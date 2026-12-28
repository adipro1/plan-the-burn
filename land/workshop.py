"""The room in which satellites are built and tested, as two pictures.

python land/workshop.py <view.jpg> <folder> [width] [samples]
`view.jpg` is a picture of the launch pad from the game: the player sees it through the window.
workshop.webp is the room from the place of the camera. The game lays it on the walls and the
floor, so that it moves correctly when the camera does. workshop-light.webp is the room in all
directions from the place of the satellite, for what shiny parts mirror.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'film'))
from lib import *
from PIL import Image

VIEW, OUT = sys.argv[1], sys.argv[2]
WIDTH = int(sys.argv[3]) if len(sys.argv) > 3 else 2880
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 128
# The same numbers are in src/render/workshop/Room.ts.
EYE, HEIGHT, FIELD = 8.2, 2.0, 50
BACK, SIDE, TOP = 6.0, 8.6, 5.6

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
    wear = n.noise(at, 0.9, 8, 0.62)
    color = n.mix(n.span(wear, 0.35, 0.75), (0.24, 0.285, 0.34), (0.19, 0.23, 0.285))
    # A dark round place for the satellite, with one white line around it.
    color = n.mix(n.span(r, 2.02, 2.0), color, (0.035, 0.06, 0.11))
    color = n.mix(line(2.12, 0.035), color, (0.8, 0.82, 0.85))
    return principled(n, color, n.span(wear, 0.3, 0.7, 0.2, 0.36), 0, n.bump(wear, 0.002), coat_weight=0.25, coat_roughness=0.12)


def outside(n):
    picture = n.add('ShaderNodeTexImage', {'Vector': n.add('ShaderNodeTexCoord').outputs['UV']}, extension='EXTEND')
    picture.image = bpy.data.images.load(os.path.abspath(VIEW))
    return n.add('ShaderNodeEmission', {'Color': picture.outputs[0], 'Strength': 1.35})


floor = material('floor', floor_paint)
wall = material('wall', plain((0.055, 0.105, 0.19), 0.6))
panel = material('panel', plain((0.075, 0.14, 0.245), 0.5))
white = material('white', plain((0.74, 0.77, 0.8), 0.4))
roof = material('roof', plain((0.03, 0.045, 0.075), 0.9))
dark = material('dark', plain((0.02, 0.03, 0.05), 0.45))
steel = material('steel', plain((0.45, 0.47, 0.5), 0.3, 1))
gold = material('gold', plain((0.95, 0.5, 0.03), 0.45))
red = material('red', plain((0.6, 0.07, 0.04), 0.4))
wood = material('wood', plain((0.42, 0.25, 0.12), 0.5))
lamp = material('lamp', glow((1.0, 0.97, 0.92), 9))
strip = material('strip', glow((0.75, 0.88, 1.0), 7))
screen = material('screen', glow((0.16, 0.5, 0.85), 1.5))
green = material('green', glow((0.2, 0.75, 0.45), 1.4))

boxes('floor', [((0, 0, -0.1), (40, 40, 0.2))], floor)
WX, WZ, WW, WH = 4.1, 2.75, 6.4, 3.5  # the window
left, right = WX - WW / 2, WX + WW / 2
low, high = WZ - WH / 2, WZ + WH / 2
boxes('back', [
    ((( -SIDE + left) / 2, BACK + 0.15, TOP / 2), (left + SIDE, 0.3, TOP)),
    (((SIDE + right) / 2, BACK + 0.15, TOP / 2), (SIDE - right, 0.3, TOP)),
    ((WX, BACK + 0.15, low / 2), (WW, 0.3, low)),
    ((WX, BACK + 0.15, (TOP + high) / 2), (WW, 0.3, TOP - high)),
], wall)
boxes('sides', [((s * (SIDE + 0.15), -4, TOP / 2), (0.3, 20.6, TOP)) for s in (-1, 1)], wall)
boxes('front', [((0, -14.2, TOP / 2), (2 * SIDE, 0.3, TOP))], wall)
boxes('roof', [((0, -4, TOP + 0.1), (2 * SIDE, 20.6, 0.2))], roof)
# Panels with narrow gaps, so that the walls have a scale.
wide = 1.32
boxes('panels', [((-SIDE + wide * (k + 0.5) + 0.05, BACK - 0.02, z), (wide - 0.04, 0.04, h)) for k in range(int((left + SIDE - 0.2) / wide)) for z, h in ((1.35, 2.5), (3.95, 2.5))], panel, None, 0.008)
boxes('side panels', [((s * (SIDE - 0.02), -12 + wide * k, z), (0.04, wide - 0.04, h)) for s in (-1, 1) for k in range(14) for z, h in ((1.35, 2.5), (3.95, 2.5))], panel, None, 0.008)
boxes('foot', [((-SIDE / 2 + left / 2, BACK - 0.06, 0.06), (left + SIDE, 0.1, 0.12)), ((WX, BACK - 0.06, 0.06), (WW + 3, 0.1, 0.12))], white)
# The window, and the launch pad behind it.
boxes('frame', [((x, BACK + 0.02, WZ), (0.12, 0.34, WH + 0.24)) for x in (left, right)] + [((WX, BACK + 0.02, z), (WW + 0.24, 0.34, 0.12)) for z in (low, high)], white, None, 0.01)
boxes('bars', [((left + WW * k / 3, BACK + 0.1, WZ), (0.07, 0.1, WH)) for k in (1, 2)], white, None, 0.006)
boxes('sill', [((WX, BACK - 0.16, low - 0.08), (WW + 0.4, 0.42, 0.06))], white, None, 0.01)
far = 9.0
shape = bmesh.new()
half, tall = 14.6, 14.6 * 712 / 1280
corners = [shape.verts.new((7.0 + sx * half, BACK + far, 1.5 + sz * tall)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
face = shape.faces.new(corners)
uv = shape.loops.layers.uv.new('UVMap')
for loop, at in zip(face.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
    loop[uv].uv = at
link('outside', shape, material('outside', outside))
# Light: soft boxes over the satellite, a line of light along the walls, daylight from the window.
boxes('soft', [((x, y, TOP - 0.25), (1.9, 0.75, 0.06)) for x in (-5.4, -1.8, 1.8, 5.4) for y in (-6.5, -2.5, 1.5, 4.6)], lamp)
boxes('strip', [((-SIDE / 2 + left / 2, BACK - 0.07, 2.65), (left + SIDE, 0.05, 0.035))] + [((s * (SIDE - 0.07), -4, 2.65), (0.05, 20, 0.035)) for s in (-1, 1)], strip)
day = bpy.data.lights.new('day', 'AREA')
day.energy, day.color, day.shape, day.size, day.size_y = 420, (1.0, 0.95, 0.86), 'RECTANGLE', WW, WH
day_ = bpy.data.objects.new('day', day)
scene.collection.objects.link(day_)
day_.location, day_.rotation_euler = (WX, BACK + 1.2, WZ + 0.4), (math.radians(-78), 0, 0)
day_.visible_camera = day_.visible_glossy = False

# A bench under a board of tools, drawers, a shelf of boxes and a rack with screens.
B = -4.6
boxes('bench', [((B, BACK - 0.6, 0.95), (4.4, 1.0, 0.08))], wood, None, 0.01)
boxes('drawers', [((B + x, BACK - 0.6, 0.47), (1.0, 0.86, 0.86)) for x in (-1.6, 1.6)], white, None, 0.015)
boxes('fronts', [((B + x, BACK - 1.045, z), (0.92, 0.03, 0.18)) for x in (-1.6, 1.6) for z in (0.17, 0.38, 0.59, 0.8)], gold, None, 0.01)
boxes('handles', [((B + x, BACK - 1.075, z + 0.03), (0.34, 0.03, 0.025)) for x in (-1.6, 1.6) for z in (0.17, 0.38, 0.59, 0.8)], steel)
boxes('board', [((B, BACK - 0.06, 1.95), (3.6, 0.05, 1.15))], white, None, 0.01)
tools = []
for k, (h, w) in enumerate(((0.5, 0.07), (0.62, 0.06), (0.42, 0.1), (0.55, 0.05), (0.34, 0.16), (0.6, 0.07), (0.46, 0.05), (0.52, 0.12))):
    tools.append(((B - 1.5 + 0.43 * k, BACK - 0.11, 2.36 - h / 2), (w, 0.03, h)))
boxes('tools', tools, steel, None, 0.01)
boxes('grips', [((x, y - 0.01, z - h / 2 + 0.09), (w * 1.5, 0.05, 0.2)) for (x, y, z), (w, _, h) in tools[::2]], red, None, 0.015)
boxes('grips 2', [((x, y - 0.01, z - h / 2 + 0.09), (w * 1.5, 0.05, 0.2)) for (x, y, z), (w, _, h) in tools[1::2]], gold, None, 0.015)
boxes('screens', [((B - 0.55, BACK - 0.55, 1.36), (0.92, 0.05, 0.56)), ((B + 0.5, BACK - 0.6, 1.36), (0.92, 0.05, 0.56))], dark, None, 0.012)
boxes('feet', [((B - 0.55, BACK - 0.5, 1.03), (0.3, 0.2, 0.1)), ((B + 0.5, BACK - 0.55, 1.03), (0.3, 0.2, 0.1))], dark)
boxes('pictures', [((B - 0.55, BACK - 0.58, 1.36), (0.86, 0.004, 0.5))], screen)
boxes('pictures 2', [((B + 0.5 + dx, BACK - 0.632, 1.2 + h / 2), (0.07, 0.004, h)) for dx, h in zip([0.1 * i - 0.35 for i in range(8)], (0.1, 0.16, 0.13, 0.24, 0.2, 0.31, 0.27, 0.35))], green)
boxes('mug', [((B + 1.35, BACK - 0.75, 1.05), (0.1, 0.1, 0.13))], red, None, 0.02)
beams('stool', [((B + 0.1, BACK - 1.6, 0.02), (B + 0.1, BACK - 1.6, 0.62))], 0.07, steel, None, 12)
lathe('seat', [(0, 0.62), (0.2, 0.62), (0.22, 0.66), (0.2, 0.71), (0, 0.72)], dark).location = (B + 0.1, BACK - 1.6, 0)
lathe('stool foot', [(0, 0.05), (0.24, 0.03), (0.25, 0), (0, 0)], steel).location = (B + 0.1, BACK - 1.6, 0)
# A tall rack on the left wall and crates under the window.
boxes('rack', [((-SIDE + 0.45, y, 1.25), (0.8, 0.08, 2.5)) for y in (1.2, 3.8)] + [((-SIDE + 0.45, 2.5, z), (0.8, 2.6, 0.06)) for z in (0.3, 1.05, 1.8, 2.5)], steel)
boxes('stock', [((-SIDE + 0.45, 1.6 + 0.62 * k, z + 0.24), (0.6, 0.5, 0.4)) for z in (0.33, 1.08, 1.83) for k in range(4) if (k + int(z * 3)) % 4], white, None, 0.02)
boxes('stock 2', [((-SIDE + 0.45, 1.6 + 0.62 * k, z + 0.2), (0.6, 0.5, 0.32)) for z in (0.33, 1.08, 1.83) for k in range(4) if (k + int(z * 3)) % 4 == 0], gold, None, 0.02)
boxes('crates', [((5.0, BACK - 0.75, 0.33), (1.15, 0.85, 0.66)), ((6.5, BACK - 0.7, 0.28), (0.95, 0.75, 0.56))], white, None, 0.03)
boxes('straps', [((5.0 + dx, BACK - 1.18, 0.33), (0.07, 0.02, 0.62)) for dx in (-0.3, 0.3)] + [((6.5 + dx, BACK - 1.08, 0.28), (0.07, 0.02, 0.52)) for dx in (-0.25, 0.25)], gold)
# Bottles of gas beside the window.
for k, paint in enumerate((white, gold, white)):
    lathe(f'bottle {k}', rounded([(0, 0), (0.14, 0.02), (0.145, 0.2), (0.145, 1.15), (0.1, 1.36), (0.035, 1.44), (0.035, 1.55), (0, 1.56)], 5), paint, None, 48).location = (0.05 + 0.34 * k - 0.35, BACK - 0.35, 0)
# A crane rail over the satellite.
boxes('rail', [((0, 1.2, TOP - 0.42), (2 * SIDE, 0.22, 0.26))], gold, None, 0.01)

lens = camera(35, (0, -EYE, HEIGHT), (0, 0, HEIGHT), EYE + 0.6, 1.2)
lens.data.sensor_fit = 'VERTICAL'
lens.data.angle_y = math.radians(FIELD)
render('/tmp/workshop-room.png')
Image.open('/tmp/workshop-room.png').convert('RGB').save(f'{OUT}/workshop.webp', quality=86, method=6)

data = bpy.data.cameras.new('round')
data.type, data.panorama_type = 'PANO', 'EQUIRECTANGULAR'
eye = bpy.data.objects.new('round', data)
scene.collection.objects.link(eye)
scene.camera = eye
eye.location, eye.rotation_euler = (0, 0, 1.6), (math.pi / 2, 0, 0)
scene.render.resolution_x, scene.render.resolution_y = 1024, 512
render('/tmp/workshop-light.png')
Image.open('/tmp/workshop-light.png').convert('RGB').save(f'{OUT}/workshop-light.webp', quality=84, method=6)
