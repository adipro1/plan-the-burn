"""Shot 3: the climb, from a camera on the rocket that looks back down. 4.2 s to 6.2 s.

It starts inside the cloud layer; the white is added when the film is put together.
"""
from lib import *
import fire, rocket, space
from mathutils import Matrix, Vector

START, END = 102, 148


def height(f):
    """Metres above the sea."""
    return 40000 + 48000 * max(0, (f - START) / (END - START)) ** 1.5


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
    # A bright core, and around it the glowing fan that exhaust becomes in thin air.
    _, move, _ = fire.flame(ship, 26, 1.7, 0.16, 0.05, 'core', 1.6)
    warm = fire.lamp((0, 0, -3), 2e5, (1, 0.5, 0.22), 1.5, ship)
    long, wide = 150, 40
    veil = lathe('veil', [(0, 0)] + [(2 + wide * (k / 24) ** 0.7, -long * k / 24) for k in range(25)] + [(0, -long)], None, ship, 64)
    def gas(n):
        at = n.add('ShaderNodeTexCoord').outputs['Object']
        p = n.add('ShaderNodeSeparateXYZ', {0: at})
        down = n.math('DIVIDE', p.outputs[2], -float(long), clamp=True)
        r = n.math('SQRT', n.math('ADD', n.math('POWER', p.outputs[0], 2.0), n.math('POWER', p.outputs[1], 2.0)))
        out = n.math('DIVIDE', r, n.math('MULTIPLY_ADD', n.math('POWER', down, 0.7), float(wide), 2.0))
        # The gas races away from the engines, torn into long shreds.
        time_ = n.add('ShaderNodeValue'); time_.name = 'time'
        flow = n.add('ShaderNodeVectorMath', {0: n.stretch(at, (1, 1, 0.12)), 1: n.add('ShaderNodeCombineXYZ', {2: time_}).outputs[0]}, operation='ADD').outputs[0]
        torn = n.noise(flow, 0.17, 4, 0.62, 0.6)
        ragged = n.math('ADD', out, n.math('MULTIPLY', n.math('SUBTRACT', torn, 0.5), 0.75))
        soft = n.math('POWER', n.math('SUBTRACT', 1.0, ragged, clamp=True), 2.0)
        edge = n.span(out, 0.98, 0.3)
        near = n.math('EXPONENT', n.math('MULTIPLY', down, -11.0))
        far_ = n.math('EXPONENT', n.math('MULTIPLY', down, -3.2))
        body = n.math('MULTIPLY', n.math('MULTIPLY', soft, edge), n.math('POWER', n.span(torn, 0.30, 0.72, 0.0, 1.35), 1.7))
        strength = n.math('MULTIPLY', body, n.math('MULTIPLY_ADD', near, 0.58, n.math('MULTIPLY', far_, 0.1)))
        tint = n.mix(n.span(down, 0.03, 0.5), (1.0, 0.42, 0.15), (0.80, 0.74, 0.86))
        return None, n.add('ShaderNodeEmission', {'Color': tint, 'Strength': strength})
    fan = material('veil', gas)
    veil.data.materials.append(fan)
    rush = fan.node_tree.nodes['time'].outputs[0]
    veil.visible_shadow = False
    glow = fire.lamp((0, 0, -6), 2e5, parent=ship)
    cam = camera(21, (0, 0, 0), (0, 0, 1))
    for f in range(START - 1, END + 2):
        u = (f - START) / (END - START)
        h = height(f)
        lean = math.radians(50 + 20 * u * u * (3 - 2 * u))
        roll = math.radians(-14 + 20 * u)
        ship.rotation_mode = 'QUATERNION'
        ship.rotation_quaternion = (Matrix.Rotation(lean, 3, 'Y') @ Matrix.Rotation(roll, 3, 'Z')).to_quaternion()
        ship.keyframe_insert('rotation_quaternion', frame=f)
        earth.location = (-1.1 * h, 0, -h); earth.keyframe_insert('location', frame=f)
        # The thinner the air, the wider the exhaust spreads.
        veil.scale = (0.75 + 0.85 * u, 0.75 + 0.85 * u, 0.9 + 0.4 * u); veil.keyframe_insert('scale', frame=f)
        far.default_value = h / 1000; far.keyframe_insert('default_value', frame=f)
        move.default_value = f * 1.1; move.keyframe_insert('default_value', frame=f)
        rush.default_value = f * 5.0; rush.keyframe_insert('default_value', frame=f)
        shake = 0.12 * (1 - u)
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
