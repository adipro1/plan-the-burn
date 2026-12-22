"""Earth seen from the rocket: a curved piece of ground wearing a NASA photo, and thin air."""
import math

from lib import *

EARTH = 6371000.0
PHOTO = '/tmp/nasa/ireland.jpg'  # 850 km by 1100 km, see the credits


def ground(parent, reach=2.6e6, turn=0.0, shift=(0.0, 0.0), strength=1.0, detail=0.0):
    """`turn` and `shift` (km) choose which part of the photo lies below. It repeats mirrored."""
    bm = bmesh.new()
    rings, sides = 90, 96
    rows = []
    for i in range(rings + 1):
        d = reach * (i / rings) ** 2.4
        a = d / EARTH
        rows.append([bm.verts.new((EARTH * math.sin(a) * math.cos(k / sides * 2 * math.pi), EARTH * math.sin(a) * math.sin(k / sides * 2 * math.pi), -2 * EARTH * math.sin(a / 2) ** 2)) for k in range(sides)])
    for a, b in zip(rows, rows[1:]):
        for k in range(sides):
            bm.faces.new((a[k], b[k], b[(k + 1) % sides], a[(k + 1) % sides]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.001)

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        turned = n.add('ShaderNodeVectorRotate', {'Vector': at, 'Angle': turn}, rotation_type='Z_AXIS').outputs[0]
        place = n.add('ShaderNodeVectorMath', {0: n.add('ShaderNodeVectorMath', {0: turned, 1: (1 / 850e3, 1 / 1100e3, 0)}, operation='MULTIPLY').outputs[0], 1: (0.5 + shift[0] / 850, 0.5 + shift[1] / 1100, 0)}, operation='ADD').outputs[0]
        photo = n.add('ShaderNodeTexImage', {'Vector': place}, extension='MIRROR', interpolation='Cubic')
        photo.image = bpy.data.images.load(PHOTO, check_existing=True)
        color = photo.outputs[0]
        if detail:
            fine = n.noise(at, 0.0011, 9, 0.68)
            color = n.add('ShaderNodeHueSaturation', {'Color': color, 'Value': n.span(fine, 0.2, 0.8, 1 - detail, 1 + detail)}).outputs[0]
        color = n.add('ShaderNodeHueSaturation', {'Color': color, 'Saturation': 0.8}).outputs[0]
        # The further away, the more blue air lies in between.
        facing = n.add('ShaderNodeLayerWeight', {'Blend': 0.5}).outputs['Facing']
        veil = n.math('POWER', facing, 5.5)
        color = n.mix(n.math('MULTIPLY', veil, 0.92), color, (0.30, 0.48, 0.80))
        return n.add('ShaderNodeEmission', {'Color': color, 'Strength': strength})

    return link('earth', bm, material(f'earth {turn}', build), parent, True)


def air(height, strength=1.0, stars=True):
    """The thin blue line above the horizon, and black space above it. Height in metres.

    Returns the input that holds the height, so it can move.
    """
    world = bpy.data.worlds.new('space')
    bpy.context.scene.world = world
    world.use_nodes = True
    n = Nodes(world.node_tree)
    h = n.add('ShaderNodeValue')
    h.name = 'height'
    h.outputs[0].default_value = height / 1000
    d = n.add('ShaderNodeSeparateXYZ', {0: n.add('ShaderNodeTexCoord').outputs['Generated']})
    up = d.outputs[2]
    R = EARTH / 1000
    from_centre = n.math('ADD', h, R)
    # The lowest height that a line of sight reaches, km.
    flat = n.math('SQRT', n.math('SUBTRACT', 1.0, n.math('MULTIPLY', up, up)))
    below = n.math('SUBTRACT', n.math('MULTIPLY', from_centre, flat), R)
    low = n.add('ShaderNodeMix', data_type='FLOAT')
    n.put(low.inputs[0], n.math('GREATER_THAN', up, 0.0))
    n.put(low.inputs[2], n.math('MAXIMUM', below, 0.0))
    n.put(low.inputs[3], n.math('MULTIPLY_ADD', up, 60.0, h))
    e = lambda fall: n.math('EXPONENT', n.math('DIVIDE', low.outputs[0], -fall))
    red, green, blue = n.math('MULTIPLY', e(5.5), 0.62), n.math('MULTIPLY', e(8.0), 0.8), n.math('MULTIPLY', e(12.0), 0.95)
    color = n.add('ShaderNodeCombineColor', {0: red, 1: green, 2: blue})
    out = n.add('ShaderNodeOutputWorld')
    glow = n.add('ShaderNodeBackground', {'Color': color, 'Strength': strength})
    n.put(out.inputs['Surface'], glow)
    return h.outputs[0]
