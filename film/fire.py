"""Flames and smoke."""
import math

from lib import *
from mathutils import Vector


def smoke(folder, count, grain=1.0, thickness=0.85, clear=0, rough=0.5):
    """The simulated smoke. The flame inside it lights it from within.

    With `clear`, smoke in front of the camera side (small y) is kept away up to an animated limit.
    """
    bpy.ops.object.volume_import(filepath=f'{folder}/smoke_0001.vdb', files=[{'name': 'smoke_0001.vdb'}], directory=folder + '/')
    obj = bpy.context.object
    v = obj.data
    v.filepath = f'{folder}/smoke_0001.vdb'
    v.is_sequence, v.frame_duration, v.frame_start = True, count, 1
    v.sequence_mode = 'EXTEND'

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        density = n.add('ShaderNodeAttribute', attribute_name='density').outputs['Fac']
        heat = n.add('ShaderNodeAttribute', attribute_name='temperature').outputs['Fac']
        big, small = n.noise(at, 0.28 * grain, 3, 0.6), n.noise(at, 1.15 * grain, 4, 0.65)
        # Eat into the edges only, so billows get crisp and the middle stays thick.
        edge = n.math('SUBTRACT', density, n.math('MULTIPLY', n.math('MULTIPLY_ADD', big, 0.55, n.math('MULTIPLY', small, 0.35)), rough))
        thick = n.math('MULTIPLY', n.span(edge, 0.0, 0.32), thickness)
        if clear:
            limit = n.add('ShaderNodeValue')
            limit.name = 'limit'
            place = n.add('ShaderNodeSeparateXYZ', {0: at})
            # Only this many metres to the left and right of the engines.
            y = n.math('ADD', place.outputs[1], n.span(n.math('ABSOLUTE', place.outputs[0]), clear, clear * 3.2, 0, 16))
            y = n.math('ADD', y, n.math('MULTIPLY', n.math('SUBTRACT', big, 0.5), 2.5))
            thick = n.math('MULTIPLY', thick, n.span(n.math('SUBTRACT', y, limit), 0.0, 1.2))
        return None, n.add('ShaderNodeVolumePrincipled', {'Color': (0.93, 0.92, 0.91), 'Density': thick, 'Anisotropy': 0.3, 'Density Attribute': '', 'Temperature Attribute': ''})

    v.materials.append(material('smoke', build))
    return obj


def flame(parent, length=46.0, radius=1.7, strength=1.0, spread=0.05, name='flame', diamonds=1.0, color=((1.0, 0.36, 0.09), (1.0, 0.78, 0.5))):
    """A rocket flame as glowing gas inside a cone that hangs below its parent."""
    steps = 40
    wide = lambda s: radius * (1.0 + spread * length * s / radius * 0.55) * (1 - 0.25 * s**4)
    obj = lathe(name, [(0, 0)] + [(1.25 * wide(k / steps), -k / steps * length) for k in range(steps + 1)] + [(0, -length)], None, parent, 32)

    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        p = n.add('ShaderNodeSeparateXYZ', {0: at})
        down = n.math('MULTIPLY', p.outputs[2], -1.0)
        s = n.math('DIVIDE', down, length)
        r = n.math('SQRT', n.math('ADD', n.math('POWER', p.outputs[0], 2.0), n.math('POWER', p.outputs[1], 2.0)))
        out = n.math('DIVIDE', r, n.math('MULTIPLY_ADD', down, spread * 0.55, radius))
        move = n.add('ShaderNodeValue')
        move.name = 'time'
        flow = n.add('ShaderNodeCombineXYZ', {0: p.outputs[0], 1: p.outputs[1], 2: n.math('ADD', n.math('MULTIPLY', p.outputs[2], 0.22), move)}).outputs[0]
        rough = n.noise(flow, 1.6 / radius * 1.7, 5, 0.65, 0.6)
        ragged = n.math('ADD', out, n.math('MULTIPLY', n.math('SUBTRACT', rough, 0.5), n.span(s, 0.0, 0.5, 0.25, 1.5)))
        body = n.span(ragged, 1.0, 0.35)
        core = n.span(ragged, 0.62, 0.1)
        rings = n.math('POWER', n.math('ABSOLUTE', n.math('COSINE', n.math('MULTIPLY', down, math.pi / (radius * 1.9)))), 6.0)
        rings = n.math('MULTIPLY', rings, n.math('MULTIPLY', n.span(out, 0.55, 0.05), n.span(s, 0.45, 0.0)))
        fade = n.math('POWER', n.math('SUBTRACT', 1.0, s, clamp=True), 1.1)
        glow = n.math('MULTIPLY', n.math('MULTIPLY_ADD', core, 2.2, n.math('MULTIPLY_ADD', body, 0.55, n.math('MULTIPLY', rings, 5.0 * diamonds))), fade)
        power = n.add('ShaderNodeValue')
        power.name = 'power'
        power.outputs[0].default_value = strength
        tint = n.mix(n.span(ragged, 0.75, 0.15), color[0], color[1])
        return None, n.add('ShaderNodeEmission', {'Color': tint, 'Strength': n.math('MULTIPLY', glow, n.math('MULTIPLY', power, 60.0 / radius))})

    mat = material(name + ' gas', build)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj.visible_shadow = False
    return obj, mat.node_tree.nodes['time'].outputs[0], mat.node_tree.nodes['power'].outputs[0]


def lamp(at, watts, color=(1, 0.5, 0.2), size=2.0, parent=None):
    data = bpy.data.lights.new('fire light', 'POINT')
    data.energy, data.color, data.shadow_soft_size = watts, color, size
    obj = bpy.data.objects.new('fire light', data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location, obj.parent = at, parent
    return obj
