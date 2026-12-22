"""Shot 2: lift-off, seen through a long lens across the water. 1.4 s to 4.2 s."""
from lib import *
import fire, pad, rocket

START, END = 34, 101  # film frames, 24 per second
IGNITION = 7
RELEASE = 38


def build(smoke_folder, quality=64, width=1600):
    s = reset(width, width * 16 // 9 if TALL else width * 9 // 16, quality)
    s.cycles.volume_bounces = 6
    s.cycles.volume_step_rate = 2.5
    s.cycles.volume_max_steps = 140
    s.frame_start, s.frame_end = START, END
    s.view_settings.exposure = -1.35
    sky(2.4, 32, 0.30, haze=1.0, clouds=1.0)
    pad.site(); pad.deck(); _, arms = pad.tower(None); pad.lagoon()
    ship = empty('ship')
    rocket.booster(ship); rocket.fairing(ship)
    plume, move, power = fire.flame(ship, 44, 1.15, 0.15, 0.14)
    light = [fire.lamp((0, 0, -9), 1.0e6, parent=ship), fire.lamp((0, -3, 1), 2.2e5, parent=ship)]
    glow = [fire.lamp((x, 0, 3), 1.6e6, (1, 0.42, 0.14), 3) for x in (-15, 15)]
    cloud = fire.smoke(smoke_folder, 100, 1.6, 1.1, clear=7, rough=0.8)
    bpy.data.materials['smoke'].node_tree.nodes['limit'].outputs[0].default_value = 1.0
    cloud.data.frame_start = IGNITION
    cam = camera(255, (90, -1230, 3.0), (0, 0, 30))
    lift = lambda f: 0.5 * 9.0 * (max(0, f - RELEASE) / 24) ** 2
    for f in range(START - 1, END + 2):
        up = lift(f)
        ship.location = (0, 0, pad.MOUNT + up)
        ship.keyframe_insert('location', frame=f)
        move.default_value = f * 0.9
        move.keyframe_insert('default_value', frame=f)
        away = min(1, max(0, (f - RELEASE + 6) / 26)) ** 1.5
        for arm in arms:
            arm.rotation_euler = (0, 0, 1.35 * away)
            arm.keyframe_insert('rotation_euler', frame=f)
        for lamp, watts in zip(glow, (1.6e6, 1.6e6)):
            lamp.data.energy = watts * max(0.12, 1 - up / 24)
            lamp.data.keyframe_insert('energy', frame=f)
        # The operator follows a little late.
        late = lift(f - 7)
        shake = 0.05 * math.sin(f * 2.1) + 0.04 * math.sin(f * 3.7)
        aim(cam, (90, -1230, 3.0), (shake, 0, (56 if TALL else 31) + late * 0.9 + shake * 0.7))
        cam.keyframe_insert('rotation_quaternion', frame=f)
    s.render.use_motion_blur = True
    s.render.motion_blur_shutter = 0.5
    return s


if __name__ == '__main__':
    folder, out = sys.argv[1], sys.argv[2]
    s = build(folder, int(sys.argv[3]), int(sys.argv[4]))
    for f in map(int, sys.argv[5:]):
        t = time.time()
        render(f'{out}/s2_{f:03d}.png', f)
        print('frame', f, round(time.time() - t), 's', flush=True)
