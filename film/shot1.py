"""Shot 1: ignition, one metre above the wet deck. 0 to 1.4 s."""
import random

from lib import *
import fire, pad, rocket
from mathutils import Vector

START, END = 1, 34
SPARK = 7
AIM = pad.MOUNT + (1.5 if TALL else 1.0)
EYE = Vector((-2.2, -5.6, pad.DECK + 0.7))


def build(folder, quality=64, width=1600):
    s = reset(width, width * 16 // 9 if TALL else width * 9 // 16, quality)
    s.cycles.volume_step_rate = 4
    s.cycles.volume_max_steps = 90
    s.frame_start, s.frame_end = START, END
    sky(5.5, 58, 0.32, haze=1.4, clouds=0.9)
    pad.deck(wet=True); pad.tower(None)
    ship = empty('ship', at=(0, 0, pad.MOUNT))
    _, nozzles = rocket.booster(ship)
    steam = fire.smoke(folder, 40, 5.0, 3.2, clear=30)
    limit = bpy.data.materials['smoke'].node_tree.nodes['limit'].outputs[0]
    steam.location = (0, 0, pad.DECK)
    steam.data.frame_start = -6
    order = [0, 1, 5, 3, 7, 2, 6, 4, 8]
    powers, moves = [], []
    for k, i in enumerate(order):
        holder = empty(f'burning {i}', nozzles[i], (0, 0, -0.62))
        _, move, power = fire.flame(holder, 7.0, 0.36, 1.0, 0.1, f'jet {i}', 1.0)
        powers.append((SPARK + 1 + 1.1 * k + (3 if k > 6 else 0), power)); moves.append(move)
    lamps = [(fire.lamp((x, y, pad.MOUNT - 1.6), 1, (1, 0.55, 0.25), 0.8), w) for x, y, w in ((0, 0, 3.4e4), (-1.6, -1.6, 9e3), (1.6, -1.6, 9e3))]
    inside = [(fire.lamp((x, y, pad.DECK - 2), 1, (1, 0.45, 0.16), 1.2), 5e4) for x, y in ((0, 0), (0, -1.5))]
    # Sparks of the igniters, thrown under the engines.
    random.seed(5)
    hot = material('spark', lambda n: n.add('ShaderNodeEmission', {'Color': (1, 0.55, 0.2), 'Strength': 90.0}))
    sparks = []
    for k in range(110):
        side = random.choice((-1, 1))
        o = boxes(f'spark {k}', [((0, 0, 0), (0.016, 0.016, 0.016))], hot)
        sparks.append((o, random.uniform(1, 12), Vector((side * 3.0, random.uniform(-1, 1), pad.MOUNT - 1.0)), Vector((-side * random.uniform(5, 13), random.uniform(-3, 3), random.uniform(-0.5, 3.5)))))
    cam = camera(36, EYE, (0, 0, AIM), 5.0, 4.0)
    for f in range(START - 1, END + 2):
        total = 0
        for (when, power), move in zip(powers, moves):
            p = min(1, max(0, (f - when) / 3.0))
            level = p * (1 + 0.8 * math.exp(-max(0, f - when - 3) / 3) * (p >= 1)) * 0.13
            power.default_value = level; power.keyframe_insert('default_value', frame=f)
            move.default_value = f * 2.3; move.keyframe_insert('default_value', frame=f)
            total += p / 9
        flicker = 1 + 0.12 * math.sin(f * 2.7) + 0.08 * math.sin(f * 4.9)
        for lamp, watts in lamps + inside:
            lamp.data.energy = watts * total * flicker; lamp.data.keyframe_insert('energy', frame=f)
        for o, when, from_, go in sparks:
            t = (f - when) / 24
            o.location = from_ + go * max(t, 0) + Vector((0, 0, -4.9 * max(t, 0) ** 2))
            o.scale = (1, 1, 1) if 0 <= t < 0.45 else (0, 0, 0)
            o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
        # The eye gets used to the glare, and the pressure wave shakes the camera.
        s.view_settings.exposure = -0.6 - 2.0 * total
        s.view_settings.keyframe_insert('exposure', frame=f)
        # At the end the steam swallows the camera, which hides the cut.
        limit.default_value = 0.4 - 7.0 * max(0, (f - 21) / 9) ** 1.6; limit.keyframe_insert('default_value', frame=f)
        hit = max(0, f - 15)
        shake = 0.035 * min(1, hit / 2) * math.exp(-hit / 14) if hit else 0
        aim(cam, EYE + Vector((0.012 * f, 0.02 * f, 0)), (shake * math.sin(f * 2.9), 0, AIM + shake * math.sin(f * 4.3)))
        cam.keyframe_insert('location', frame=f)
        cam.keyframe_insert('rotation_quaternion', frame=f)
    s.render.use_motion_blur = True
    s.render.motion_blur_shutter = 0.5
    return s


if __name__ == '__main__':
    folder, out = sys.argv[1], sys.argv[2]
    build(folder, int(sys.argv[3]), int(sys.argv[4]))
    for f in map(int, sys.argv[5:]):
        t = time.time()
        render(f'{out}/s1_{f:03d}.png', f)
        print('frame', f, round(time.time() - t), 's', flush=True)
