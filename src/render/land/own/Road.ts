import { type PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import type { RocketPlan } from '../../../game/company/rocket/design.ts';
import type { Livery } from '../../rocket/looks.ts';
import type { LaunchView } from '../LaunchView.ts';
import { type Act, LifePeople, type Somebody } from '../LifePeople.ts';
import type { World } from '../World.ts';
import { outdoor } from '../outdoor.ts';
import type { OwnPad } from './OwnPad.ts';
import { STAND } from './Pad.ts';

/** The way of an own rocket to its pad, in four views. The names are those of the captions. */
export const ROAD_VIEWS = [
  { key: 'walk', lasts: 3.4, from: 0.42 },
  { key: 'gate', lasts: 2.4, from: 0.875 },
  { key: 'raise', lasts: 3.2, from: 1 },
  { key: 'stands', lasts: 1.4, from: 1 },
] as const;
export const ROAD_LASTS = ROAD_VIEWS.reduce((sum, { lasts }) => sum + lasts, 0);
/** Walking pace, m/s. */
const PACE = 2.2;

/** Who walks along: m to the left and in front of the middle of the transporter. */
const WALKERS: readonly (readonly [side: number, ahead: number])[] = [
  [2.1, 2.7],
  [2.9, 1.3],
  [2.2, -0.9],
  [3, -2.6],
  [-2.2, 3.4],
  [-2.8, 0.4],
  [-2.2, -2.2],
  [0.6, -5.6],
  [-0.7, -6.4],
];
/** Who watches how it is raised: m from the middle of the slab, and what they do then. */
const WATCHERS: readonly (readonly [x: number, z: number, before: Act, after: Act])[] = [
  [-6.6, 7.6, 'film', 'jump'],
  [-5.5, 8.4, 'stand', 'wave'],
  [-4.3, 7.4, 'point', 'jump'],
  [9.6, 6.4, 'work', 'wave'],
  [10.7, 5.2, 'stand', 'jump'],
  [-8, 6.2, 'talk', 'dance'],
];

const EYE = new Vector3();
const LOOK = new Vector3();
const PLACE = new Vector3();
const WAY = new Vector3();
const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const ease = (s: number) => s * s * (3 - 2 * s);

export class Road {
  readonly #world: World;
  readonly #launch: LaunchView;
  readonly #pad: OwnPad;
  readonly #people = new LifePeople(WALKERS.length);
  #view = -1;

  constructor(world: World, launch: LaunchView, pad: OwnPad) {
    this.#world = world;
    this.#launch = launch;
    this.#pad = pad;
  }

  prepare(plan: RocketPlan, livery: Livery): void {
    const pad = this.#pad;
    pad.filming = false;
    pad.showRocket(null);
    pad.build(plan, livery);
    pad.filming = true;
    this.#world.scene.add(this.#people.group);
    this.#view = -1;
  }

  /** Everything goes back to where it was. */
  end(): void {
    const pad = this.#pad;
    this.#people.group.removeFromParent();
    pad.filming = false;
    pad.arm = 0;
    pad.endRoad();
    pad.changed = true;
    this.#world.openRoads(true);
  }

  /** The number of the view at this second, and how far it has come. */
  #at(seconds: number): { index: number; share: number; since: number } {
    let start = 0;
    for (const [index, { lasts }] of ROAD_VIEWS.entries()) {
      if (seconds < start + lasts || index === ROAD_VIEWS.length - 1)
        return { index, share: Math.min(1, (seconds - start) / lasts), since: seconds - start };
      start += lasts;
    }
    return { index: 0, share: 0, since: 0 };
  }
  key(seconds: number): string {
    return ROAD_VIEWS[this.#at(seconds).index]?.key ?? '';
  }

  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    seconds: number,
    time: number,
    aspect: number,
  ): void {
    const pad = this.#pad;
    const { index, share, since } = this.#at(seconds);
    const view = ROAD_VIEWS[index];
    if (!view) return;
    const long = pad.rocket?.height ?? 5;
    const big = Math.max(1, long / 5.5);
    const fresh = index !== this.#view;
    this.#view = index;
    let fov = 40;
    if (view.key === 'walk' || view.key === 'gate') {
      if (fresh) this.#people.show(WALKERS.map((): Somebody => WALKING));
      pad.drive(view.from + (since * PACE) / pad.roadLong, PLACE, WAY);
      for (const [i, [side, ahead]] of WALKERS.entries()) {
        const far = ahead * big + 0.12 * Math.sin(time * 0.8 + i * 2.1);
        const x = PLACE.x + WAY.x * far + WAY.z * side;
        const z = PLACE.z + WAY.z * far - WAY.x * side;
        this.#people.move(i, x, pad.ground(x, z), z, Math.atan2(-WAY.z, WAY.x), 1);
      }
      if (view.key === 'walk') {
        // Low beside the front, and it comes past.
        const ahead = mix(7.4, 4.6, share) * big;
        const side = mix(5.4, 5, share) * Math.sqrt(big);
        EYE.copy(PLACE).addScaledVector(WAY, ahead);
        EYE.x += WAY.z * side;
        EYE.z -= WAY.x * side;
        EYE.y = pad.ground(EYE.x, EYE.z) + 1.15;
        LOOK.copy(PLACE).addScaledVector(WAY, 0.6);
        LOOK.y += 1.55;
        fov = 46;
      } else {
        const { middle } = pad;
        EYE.set(middle.x - 8.6, middle.y + 1.3, middle.z + mix(11.6, 10.4, share));
        LOOK.set(PLACE.x + 1, middle.y + 2.2, PLACE.z + 1.5);
        fov = 44;
      }
    } else {
      const up = view.key === 'raise' ? ease(Math.min(1, share * 1.04)) : 1;
      pad.raise(up, view.key === 'raise' ? since : view.lasts + since);
      // The arm of the tower comes to the rocket as soon as it stands.
      pad.arm = view.key === 'raise' ? 1 : 1 - ease(Math.min(1, share * 1.5));
      const { middle, foot } = pad;
      const after = view.key === 'stands';
      if (fresh)
        this.#people.show(
          WATCHERS.map(([x, z, before, then]): Somebody => ({
            at: [middle.x + x, middle.y, middle.z + z],
            turn: Math.atan2(z - STAND.z, STAND.x - x),
            act: after ? then : before,
          })),
        );
      if (after) {
        EYE.set(foot.x - mix(12.4, 11.6, share) * big, foot.y - 1.6, foot.z + 14.6 * big);
        LOOK.set(foot.x - 0.8, foot.y + long * 0.42, foot.z);
        fov = 44;
      } else {
        EYE.set(
          foot.x + mix(12.6, 11.4, share) * big,
          foot.y - 1.1,
          foot.z + mix(9.8, 11, share) * big,
        );
        LOOK.set(foot.x - 0.4, foot.y + mix(0.4, long * 0.38, up), foot.z + mix(2.6, 0.6, up));
        fov = 46;
      }
    }
    pad.update(time, 0.016, camera);
    camera.position.copy(EYE);
    camera.up.set(0, 1, 0);
    camera.lookAt(LOOK);
    // A step of a person who carries the camera.
    camera.rotateX(0.0016 * Math.sin(time * 5.1));
    camera.rotateY(0.0014 * Math.sin(time * 2.7));
    camera.fov = fov;
    camera.aspect = aspect;
    if (camera.view) camera.clearViewOffset();
    camera.near = 0.3;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#launch.rest(camera);
    outdoor.clouds.value = 1;
    const world = this.#world;
    world.openRoads(false);
    world.setShadowPlace(index < 2 ? PLACE : pad.middle, 30, true);
    world.redrawShadows();
    world.update(gl, time, camera.position);
    gl.render(world.scene, camera);
  }
}
const WALKING: Somebody = { at: [0, 0, 0], turn: 0, act: 'walk' };
