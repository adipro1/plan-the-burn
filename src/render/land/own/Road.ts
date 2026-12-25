import { type PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import type { CapsuleDesign } from '../../../game/company/rocket/capsule.ts';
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
  { key: 'near', lasts: 2.6, from: 0.79 },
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
  [-6.4, 4.9, 'film', 'jump'],
  [-5, 5.7, 'stand', 'wave'],
  [-3.6, 5, 'point', 'jump'],
  [8.4, 3.4, 'stand', 'wave'],
  [9.5, 2.3, 'film', 'jump'],
  [-7.9, 4.2, 'talk', 'dance'],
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

  prepare(plan: RocketPlan, livery: Livery, capsule?: CapsuleDesign): void {
    const pad = this.#pad;
    pad.filming = false;
    pad.showRocket(null);
    pad.build(plan, livery);
    pad.wear(capsule ?? null, livery);
    pad.crewTop?.set(-1, 0, 0);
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
    this.#world.showCrowds(true);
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
    // From a few steps further away a large rocket looks larger than from far off.
    const back = 1 + (big - 1) * 0.42;
    // Nobody walks inside of a booster.
    const room = Math.max(0, pad.broad - 1.1);
    const fresh = index !== this.#view;
    this.#view = index;
    let fov = 40;
    if (view.key === 'walk' || view.key === 'near') {
      if (fresh) this.#people.show(WALKERS.map((): Somebody => WALKING));
      // The road is straight only for a while, and a long rocket is seen there.
      const early = view.key === 'walk' ? Math.min(0.09, Math.max(0, long - 30) * 0.004) : 0;
      pad.drive(view.from - early + (since * PACE) / pad.roadLong, PLACE, WAY);
      for (const [i, [side, ahead]] of WALKERS.entries()) {
        const far = ahead * big + 0.12 * Math.sin(time * 0.8 + i * 2.1);
        const off = side + Math.sign(side) * (Math.abs(side) > 1 ? room : 0);
        const x = PLACE.x + WAY.x * far + WAY.z * off;
        const z = PLACE.z + WAY.z * far - WAY.x * off;
        this.#people.move(i, x, pad.ground(x, z), z, Math.atan2(-WAY.z, WAY.x), 1);
      }
      if (view.key === 'walk') {
        // Low beside the front, and it comes past.
        const ahead = mix(Math.min(4.6 * big, long / 2 + 7), 0.6 * big, ease(share));
        const side = mix(5.2, 5.7, share) + Math.min(2.6, (big - 1) * 0.8) + room;
        EYE.copy(PLACE).addScaledVector(WAY, ahead);
        EYE.x += WAY.z * side;
        EYE.z -= WAY.x * side;
        EYE.y = pad.ground(EYE.x, EYE.z) + 1.15;
        LOOK.copy(PLACE).addScaledVector(WAY, mix(0.4, -0.6, share) * big);
        LOOK.y += 1.45 + room * 0.5;
        fov = 46;
      } else {
        // From behind, with the pad and the sea in front of everybody.
        const behind = mix(10.4, 11.6, share) + (long - 5.5) * 0.62;
        const [x, y, z] = [PLACE.x, PLACE.y, PLACE.z];
        // A long rocket is longer than the bend of the road, and beside the road there are trees.
        pad.along(-behind, EYE, WAY);
        const side = big > 1.5 ? 2.2 : 3.4;
        EYE.x += WAY.z * side;
        EYE.z -= WAY.x * side;
        EYE.y = pad.ground(EYE.x, EYE.z) + mix(2.1, 3.3, share) * Math.sqrt(back);
        PLACE.set(x, y, z);
        LOOK.set(mix(PLACE.x, pad.foot.x, 0.45), PLACE.y + 3, mix(PLACE.z, pad.foot.z, 0.45));
        fov = 42;
      }
    } else {
      const up = view.key === 'raise' ? ease(Math.min(1, share * 1.04)) : 1;
      pad.raise(up, view.key === 'raise' ? since : view.lasts + since);
      // The arm of the tower comes to the rocket as soon as it stands.
      pad.arm = view.key === 'raise' ? 1 : 1 - ease(Math.min(1, share * 1.5));
      const { middle, foot } = pad;
      const after = view.key === 'stands';
      // A large podium reaches further to the front.
      const clear = pad.size.half > 6 ? 1.6 : 0;
      if (fresh)
        this.#people.show(
          WATCHERS.map(([x, z, before, then]): Somebody => ({
            at: [middle.x + x, middle.y, middle.z + z + clear],
            turn: Math.atan2(z + clear - STAND.z, STAND.x - x),
            act: after ? then : before,
          })),
        );
      if (after) {
        EYE.set(foot.x - mix(10.4, 9.6, share) * back, foot.y - 1.4, foot.z + 12.6 * back);
        LOOK.set(foot.x - 0.8, foot.y + long * 0.42, foot.z);
        fov = 44 + Math.min(8, (big - 1) * 2);
      } else {
        // On the largest pad a ball of hydrogen stands where one would look from otherwise.
        const aside = clear > 0 ? 0.72 : 1;
        EYE.set(
          foot.x + mix(10.6, 9.4, share) * aside * back,
          foot.y - 1.1,
          foot.z + mix(8.6, 9.6, share) * back,
        );
        LOOK.set(
          foot.x - 0.4,
          foot.y + mix(0.4, long * 0.38, up),
          foot.z + mix(2.6 * back, 0.6, up),
        );
        fov = 46 + Math.min(12, (big - 1) * 3);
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
    world.showCrowds(false);
    world.setShadowPlace(index < 2 ? PLACE : pad.middle, 30, true);
    world.redrawShadows();
    world.update(gl, time, camera.position);
    gl.render(world.scene, camera);
  }
}
const WALKING: Somebody = { at: [0, 0, 0], turn: 0, act: 'walk' };
