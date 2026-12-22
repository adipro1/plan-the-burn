"""Shot 3: the climb, from a camera on the rocket that looks back down. 4.2 s to 6.2 s.

It starts inside the cloud layer; the white is added when the film is put together.
"""
from lib import *
import fire, rocket, space
from mathutils import Matrix, Vector

START, END = 102, 148


def height(f):
    """Metres above the sea."""
    return 28000 + 47000 * max(0, (f - START) / (END - START)) ** 1.5


def column(ship, bend):
    """The trail of smoke behind the engines, along the path the rocket has flown."""
    rows = []
    bm = bmesh.new()
    for k in range(110):
        d = 55 + 14000 * (k / 109) ** 2.7
        side = bend * d * d
        r = 5 + 34 * (1 - math.exp(-d / 500)) + d * 0.012
        rows.append([bm.verts.new((side + r * math.cos(t), r * math.sin(t), -d)) for t in [i * math.pi / 20 for i in range(40)]])
    for one, two in zip(rows, rows[1:]):
        for i in range(40):
            bm.faces.new((one[i], one[(i + 1) % 40], two[(i + 1) % 40], two[i]))
    def build(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        move = n.add('ShaderNodeValue'); move.name = 'time'
        flow = n.add('ShaderNodeVectorMath', {0: at, 1: n.add('ShaderNodeCombineXYZ', {2: move}).outputs[0]}, operation='ADD').outputs[0]
        big, small = n.noise(n.stretch(flow, (1, 1, 0.6)), 0.03, 7, 0.65, 0.5), n.noise(flow, 0.16, 5, 0.65)
        edge = n.add('ShaderNodeLayerWeight', {'Blend': 0.5}).outputs['Facing']
        solid = n.span(n.math('ADD', edge, n.math('MULTIPLY', n.math('SUBTRACT', big, 0.5), 1.6)), 0.95, 0.35)
        behind = n.math('MULTIPLY', n.add('ShaderNodeSeparateXYZ', {0: at}).outputs[2], -1.0)
        solid = n.math('MULTIPLY', solid, n.math('MULTIPLY', n.span(behind, 70, 260, 0, 0.8), n.span(behind, 8500, 4000)))
        fire_ = n.math('MULTIPLY', n.span(behind, 210, 60), 5.0)
        white = principled(n, n.mix(big, (0.6, 0.6, 0.63), (0.95, 0.94, 0.92)), 1.0, 0, n.bump(n.math('MULTIPLY_ADD', small, 0.4, big), 9.0, 1.0), emission_color=(1, 0.45, 0.16), emission_strength=fire_)
        return n.add('ShaderNodeMixShader', {0: solid, 1: n.add('ShaderNodeBsdfTransparent'), 2: white})
    mat = material('trail', build)
    return link('trail', bm, mat, ship, True), mat.node_tree.nodes['time'].outputs[0]


def build(quality=64, width=1600):
    s = reset(width, width * 16 // 9 if TALL else width * 9 // 16, quality)
    s.frame_start, s.frame_end = START, END
    ship = empty('ship')
    rocket.booster(ship); rocket.fairing(ship)
    earth = empty('ground')
    light = Vector((0.45, -0.72, 0.5)).normalized()
    s.view_settings.exposure = 0.0
    far = space.air(10000, 1.0)
    space.ground(earth, turn=1.9, shift=(-205, -40), strength=0.95, detail=0.22)
    sun(light, 8.0, (1, 0.96, 0.9), 0.53)
    # A small bright core, and around it the wide, faint veil that exhaust becomes in thin air.
    _, move, _ = fire.flame(ship, 16, 1.5, 0.11, 0.05, 'core', 1.2)
    warm = fire.lamp((0, 0, -3), 2e5, (1, 0.5, 0.22), 1.5, ship)
    veil = lathe('veil', [(0, 0)] + [(2 + 26 * (k / 20) ** 0.75, -90 * k / 20) for k in range(21)] + [(0, -90)], None, ship, 48)
    def gas(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        p = n.add('ShaderNodeSeparateXYZ', {0: at})
        down = n.math('DIVIDE', p.outputs[2], -90.0, clamp=True)
        r = n.math('SQRT', n.math('ADD', n.math('POWER', p.outputs[0], 2.0), n.math('POWER', p.outputs[1], 2.0)))
        out = n.math('DIVIDE', r, n.math('MULTIPLY_ADD', n.math('POWER', down, 0.75), 26.0, 2.0))
        soft = n.math('POWER', n.math('SUBTRACT', 1.0, out, clamp=True), 1.8)
        # The edge of the plume, where the shock wave shines.
        shell = n.math('MULTIPLY', n.math('MULTIPLY', n.span(out, 0.45, 0.88), n.span(out, 1.0, 0.86)), 0.13)
        fade = n.math('EXPONENT', n.math('MULTIPLY', down, -5.0))
        return None, n.add('ShaderNodeEmission', {'Color': n.mix(n.span(down, 0.0, 0.25), (1.0, 0.6, 0.35), (0.62, 0.74, 1.0)), 'Strength': n.math('MULTIPLY', n.math('MULTIPLY', n.math('ADD', soft, shell), fade), 0.075)})
    veil.data.materials.append(material('veil', gas))
    veil.visible_shadow = False
    trail, flow = column(ship, 0.000022)
    glow = fire.lamp((0, 0, -6), 2e5, parent=ship)
    cam = camera(21, (0, 0, 0), (0, 0, 1))
    for f in range(START - 1, END + 2):
        u = (f - START) / (END - START)
        h = height(f)
        lean = math.radians(44 + 24 * u * u * (3 - 2 * u))
        roll = math.radians(-14 + 20 * u)
        ship.rotation_mode = 'QUATERNION'
        ship.rotation_quaternion = (Matrix.Rotation(lean, 3, 'Y') @ Matrix.Rotation(roll, 3, 'Z')).to_quaternion()
        ship.keyframe_insert('rotation_quaternion', frame=f)
        earth.location = (-1.1 * h, 0, -h); earth.keyframe_insert('location', frame=f)
        # The thinner the air, the wider the exhaust spreads.
        veil.scale = (0.45 + 1.15 * u, 0.45 + 1.15 * u, 0.8 + 0.5 * u); veil.keyframe_insert('scale', frame=f)
        far.default_value = h / 1000; far.keyframe_insert('default_value', frame=f)
        move.default_value = f * 1.1; move.keyframe_insert('default_value', frame=f)
        shake = 0.12 * (1 - u)
        flow.default_value = f * 45; flow.keyframe_insert('default_value', frame=f)
        # On a short arm on the side that faces the sky, looking back past the engines.
        nose = Vector((math.sin(lean), 0, math.cos(lean)))
        sky_side = Vector((-math.cos(lean), 0, math.sin(lean)))
        jolt = Vector((0, math.sin(f * 2.3), math.sin(f * 3.1))) * shake * 0.3
        aim(cam, nose * 33 + sky_side * 5.0 + Vector((0, -2.6, 0)), nose * -8 + sky_side * 1.6 + jolt)
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_quaternion', frame=f)
    s.render.use_motion_blur = True
    s.render.motion_blur_shutter = 0.5
    return s


if __name__ == '__main__':
    out = sys.argv[1]
    build(int(sys.argv[2]), int(sys.argv[3]))
    for f in map(int, sys.argv[4:]):
        t = time.time()
        render(f'{out}/s3_{f:03d}.png', f)
        print('frame', f, round(time.time() - t), 's', flush=True)
