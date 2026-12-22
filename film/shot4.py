"""Shot 4: the booster lets go, and the camera swings round to the view the game starts with. 6.2 s to 9 s."""
import random

from lib import *
import rocket, space
from mathutils import Matrix, Vector

START, END = 149, 216
LETS_GO = 162
PUFF = 0.19


def build(quality=64, width=1600):
    s = reset(width, width * 16 // 9 if TALL else width * 9 // 16, quality)
    s.frame_start, s.frame_end = START, END
    s.view_settings.exposure = 0.2
    space.air(205e3, 1.1)
    earth = empty('ground')
    earth.location = (0, 0, -205e3)
    space.ground(earth, turn=3.6, shift=(-205, -40), strength=0.95)
    light = Vector((0.80, -0.12, 0.42)).normalized()
    sun(light, 9.0, (1, 0.97, 0.92), 0.53)

    # The craft flies along +x, its engine points to -x.
    lying = Matrix.Rotation(math.pi / 2, 4, 'Y')
    ship = empty('ship'); ship.rotation_euler = lying.to_euler()
    body = rocket.craft(ship)
    body.rotation_euler = (0, 0, 0.5)
    back = empty('back')
    stage, _ = rocket.booster(back)
    stage.location = (0, 0, -rocket.CRAFT_AT)
    ring = lathe('flash', [(1.80, rocket.BOOSTER + 0.02), (1.9, rocket.BOOSTER + 0.02)], None, stage, 96, False)

    def sparkle(n):
        # Uneven bright points round the ring, where the bolts let go.
        power = n.add('ShaderNodeValue')
        power.name = 'power'
        spots = n.span(n.noise(n.add('ShaderNodeTexCoord').outputs['Object'], 1.7, 3, 0.7), 0.53, 0.66, 0.02, 1)
        return n.add('ShaderNodeEmission', {'Color': (1, 0.68, 0.4), 'Strength': n.math('MULTIPLY', power, spots)})

    glow = material('flash', sparkle)
    ring.data.materials.append(glow)
    shine = glow.node_tree.nodes['power'].outputs[0]

    # Gas from the thrusters that push the booster away, and flakes of ice and foil.
    puffs = []
    for k in range(4):
        a = k * math.pi / 2 + PUFF
        holder = empty(f'puff {k}', stage, (1.95 * math.cos(a), 1.95 * math.sin(a), rocket.BOOSTER - 2.4))
        out = Vector((math.cos(a), math.sin(a), 0.75)).normalized()
        holder.rotation_mode = 'QUATERNION'; holder.rotation_quaternion = out.to_track_quat('Z', 'Y')
        cone = lathe(f'gas {k}', [(0, 0), (0.75, 1.3), (1.25, 2.6), (1.2, 3.3), (0, 3.6)], None, holder, 24)
        def gas(n):
            at = n.add('ShaderNodeTexCoord').outputs['Object']
            p = n.add('ShaderNodeSeparateXYZ', {0: at})
            far = n.math('DIVIDE', p.outputs[2], 3.6)
            r = n.math('SQRT', n.math('ADD', n.math('POWER', p.outputs[0], 2.0), n.math('POWER', p.outputs[1], 2.0)))
            thick = n.math('MULTIPLY', n.span(n.math('DIVIDE', r, n.math('MULTIPLY_ADD', p.outputs[2], 0.42, 0.05)), 1.0, 0.0), n.math('POWER', n.math('SUBTRACT', 1.0, far, clamp=True), 2.0))
            power = n.add('ShaderNodeValue'); power.name = 'power'
            return None, n.add('ShaderNodeVolumeScatter', {'Color': (0.95, 0.97, 1), 'Density': n.math('MULTIPLY', n.math('MULTIPLY', thick, n.span(n.noise(at, 2.5, 4), 0.3, 0.7, 0.4, 1.2)), power)})
        mat = material('gas', gas)
        cone.data.materials.append(mat)
        puffs.append(cone)
    puff = bpy.data.materials['gas'].node_tree.nodes['power'].outputs[0]
    random.seed(8)
    flakes = []
    ice = material('flake', lambda n: principled(n, (0.95, 0.95, 0.95), 0.15, 0.7))
    for k in range(46):
        a = random.uniform(0, 6.28)
        o = boxes(f'flake {k}', [((0, 0, 0), (random.uniform(0.012, 0.045), random.uniform(0.01, 0.03), 0.006))], ice)
        from_ = Vector((random.uniform(-2.4, -1.2), 1.85 * math.cos(a), 1.85 * math.sin(a)))
        go = Vector((random.uniform(-2.5, 0.8), math.cos(a) * random.uniform(0.4, 2.4), math.sin(a) * random.uniform(0.4, 2.4)))
        flakes.append((o, from_, go, random.uniform(-7, 7), random.uniform(-7, 7)))

    cam = camera(33 if TALL else 42, (0, 0, 1), (0, 0, 0))
    for f in range(START - 1, END + 2):
        t = max(0, (f - LETS_GO) / 24)
        gap = 0.9 * t + 1.5 * t * t
        turn = 0.055 * t * t
        back.matrix_world = Matrix.Translation((-gap, 0, 0)) @ Matrix.Rotation(-turn, 4, 'Y') @ Matrix.Rotation(0.6 * turn, 4, 'Z') @ lying
        back.rotation_mode = 'XYZ'
        back.keyframe_insert('location', frame=f); back.keyframe_insert('rotation_euler', frame=f)
        ship.rotation_euler = lying.to_euler(); ship.keyframe_insert('rotation_euler', frame=f)
        shine.default_value = 120 * math.exp(-t * 22) if f >= LETS_GO else 0
        shine.keyframe_insert('default_value', frame=f)
        puff.default_value = 2.2 * min(1, t * 12) * math.exp(-t * 2.4) if f >= LETS_GO else 0
        puff.keyframe_insert('default_value', frame=f)
        for o, from_, go, r1, r2 in flakes:
            o.location = from_ + go * t; o.rotation_euler = (r1 * t, r2 * t, 0)
            o.scale = [min(1, max(0, (200 - f) / 12)) if f >= LETS_GO else 0] * 3
            o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f); o.keyframe_insert('scale', frame=f)
        # From ahead and above, round to the side: the view in which the game takes over.
        u = min(1, max(0, (f - START) / (END - START - 4)))
        u = u * u * (3 - 2 * u)
        way = math.radians(-14 - 72 * u)
        far = 17.5 - 1.5 * u
        high = 8.2 - 4.2 * u
        middle = Vector((-3.0 + 6.0 * u, 0, -0.5 + 0.3 * u))
        if TALL:
            # Phones cut off the sides, so the camera leads the craft and keeps a little more distance.
            far, high = far * 1.06, high * 1.06
            middle.x += 2.0 * math.sin(math.pi * u) ** 1.3 + 0.35 * u
        aim(cam, Vector((3 + far * math.cos(way), far * math.sin(way), high)), middle)
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_quaternion', frame=f)
    s.render.use_motion_blur = True
    s.render.motion_blur_shutter = 0.5
    return s


if __name__ == '__main__':
    out = sys.argv[1]
    build(int(sys.argv[2]), int(sys.argv[3]))
    for f in map(int, sys.argv[4:]):
        t = time.time()
        render(f'{out}/s4_{f:03d}.png', f)
        print('frame', f, round(time.time() - t), 's', flush=True)
