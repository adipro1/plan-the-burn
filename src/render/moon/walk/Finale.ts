import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type PerspectiveCamera,
  Points,
  Quaternion,
  ShaderMaterial,
  SpotLight,
  CylinderGeometry,
  Vector3,
} from 'three';
import { EARTH, MOON } from '../../../data/bodies.ts';
import type { CapsuleDesign } from '../../../game/company/rocket/capsule.ts';
import type { MoonSite } from '../../../game/company/rocket/moon.ts';
import { wayAt } from '../../../sim/moon/way.ts';
import { Flame } from '../../land/Flame.ts';
import { type CrewCapsule, buildCrewCapsule } from '../../land/own/crew/Capsule.ts';
import { type Porthole, buildPorthole } from '../../land/own/crew/Sets.ts';
import type { MoonGuest, MoonSet } from '../MoonScene.ts';
import { type RobotLander, buildRobot } from '../craft.ts';
import { HOLE } from '../heights.ts';
import type { Astronaut } from '../person.ts';
import { regolith } from '../regolith.ts';
import type { MoonBeat } from '../schedule.ts';
import { AFTER, CLIMB, PRINT, STEP, TOUCHES, besideFlag, climbDown, firstStep } from './Climb.ts';

/** The port on the roof of the lander, over its feet, m. */
const PORT = { x: 0.2, y: 4.48 } as const;
/** How large the stages are against the one that pushed the robot. */
const TUG = 1.75;
/** km over the ground in the orbit round the Moon, and over the Earth. */
const ORBIT = 100;
const LOW = 420;
/** Where they walk to, from the lander, m. */
const PLACES_AWAY: Readonly<Record<MoonSite, { readonly x: number; readonly z: number }>> = {
  plain: { x: 48, z: -205 },
  crater: { x: 250, z: -70 },
  tube: { x: HOLE.x + 28.5, z: HOLE.z - 14.5 },
};

const SPACE: readonly MoonBeat[] = [
  'meet',
  'joined',
  'turned',
  'leave',
  'small',
  'smaller',
  'smallest',
  'moon',
  'lunar',
  'above',
  'part',
  'low',
  'up',
  'found',
  'homeward',
  'growing',
  'quiet',
];
const GROUND: readonly MoonBeat[] = [
  'rung',
  'step',
  'said',
  'portrait',
  'looks',
  'ice',
  'hole',
  'far',
  'robot',
  'call',
  'leaving',
  'rise',
];

/**
 * The way of three people to the Moon and back: one ship out of two, the Earth that gets small, the
 * first step, what they do there, and the way up again. The landing itself comes from the MoonScene.
 */
export class Finale implements MoonGuest {
  readonly views: ReadonlyMap<MoonBeat, 'space' | 'ground'> = new Map([
    ...SPACE.map((key) => [key, 'space'] as const),
    ...GROUND.map((key) => [key, 'ground'] as const),
  ]);
  readonly #design: CapsuleDesign;
  readonly #site: MoonSite | null;
  readonly #ship = new Group();
  readonly #flames: { tug?: Flame; ship?: Flame; upper?: Flame } = {};
  #craft: CrewCapsule | null = null;
  /** The stage behind the ship. The other one, below the lander, belongs to the scene. */
  #second = new Group();
  #porthole: Porthole | null = null;
  readonly #crew: readonly string[];
  #robot: RobotLander | null = null;
  readonly #lamp = new SpotLight(0xe9f1ff, 0, 40, 0.5, 0.6, 1.6);
  readonly #frost = frost();
  readonly #rope = new Mesh(
    new CylinderGeometry(0.013, 0.013, 1, 8).translate(0, 0.5, 0),
    new MeshStandardMaterial({ color: 0xd9772b, roughness: 0.7 }),
  );
  #laid = '';

  /** `robot` is where the one stands that landed before them, and `crew` who looks out of the window. */
  constructor(design: CapsuleDesign, robot: MoonSite | null, crew: readonly string[] = []) {
    this.#crew = crew;
    this.#design = design;
    this.#site = robot;
  }

  join(set: MoonSet): void {
    const { yard, noise, scene } = set;
    const craft = buildCrewCapsule(yard, this.#design);
    craft.tower.visible = false;
    this.#craft = craft;
    this.#ship.add(craft.body);
    // The other one is the same shape, so it takes no memory of its own.
    const holder = set.tug;
    holder.scale.setScalar(TUG / 1.9);
    this.#second = holder.clone();
    const bells = {
      tug: [0.42 * TUG, holder, -3.4 * 1.9],
      ship: [0.17 * craft.size.r, craft.service, -craft.low],
      upper: [0.34, set.lander.upper, 1.44],
    } as const;
    for (const key of ['tug', 'ship', 'upper'] as const) {
      const [radius, on, y] = bells[key];
      const flame = new Flame(noise, radius, true, 1.3);
      flame.mesh.position.y = y;
      on.add(flame.mesh);
      this.#flames[key] = flame;
    }
    this.#porthole = buildPorthole(yard, yard, this.#crew);
    if (this.#site) {
      this.#robot = buildRobot(yard);
      this.#robot.legs(1);
      this.#robot.dish(1);
      this.#robot.ramp(1);
      this.#robot.rover.object.position.set(3.4, 0, 0.9);
      this.#robot.rover.object.rotation.y = -0.6;
      scene.add(this.#robot.object);
    }
    scene.add(
      this.#ship,
      this.#second,
      this.#porthole.group,
      this.#lamp,
      this.#lamp.target,
      this.#frost,
      this.#rope,
    );
    this.rest(set);
  }

  /** Everything is in the picture once, behind the dark. */
  warm(set: MoonSet, on: boolean): void {
    this.#ship.visible = this.#second.visible = on;
    if (this.#porthole) this.#porthole.group.visible = on;
    this.#frost.visible = this.#rope.visible = on;
    if (this.#robot) this.#robot.object.visible = on;
    for (const flame of Object.values(this.#flames))
      flame.set({ power: on ? 1 : 0, thin: 1, time: 0 });
    set.flag.object.visible = on;
    for (const { object } of set.people) object.visible = on;
    if (on) set.tug.visible = true;
    else this.rest(set);
  }

  /** The scene gets its craft back as it was. */
  rest({ lander }: MoonSet): void {
    this.#ship.visible = this.#second.visible = false;
    if (this.#porthole) this.#porthole.group.visible = false;
    this.#frost.visible = this.#rope.visible = false;
    if (this.#robot) this.#robot.object.visible = false;
    this.#lamp.intensity = 0;
    this.#lamp.color.setHex(0xe9f1ff);
    for (const flame of Object.values(this.#flames)) flame.set({ power: 0, thin: 1, time: 0 });
    lander.lower.visible = lander.upper.visible = true;
    lander.upper.position.set(0, 0, 0);
    lander.upper.rotation.set(0, 0, 0);
    lander.hatch.rotation.y = 0;
    this.#laid = '';
  }

  pose(set: MoonSet, key: MoonBeat, share: number): void {
    const { lander, body, tug, people, flag, prints, dust } = set;
    const laid = this.#laid;
    this.rest(set);
    this.#laid = laid;
    set.power = 1;
    body.visible = true;
    tug.visible = false;
    tug.rotation.set(0, 0, 0);
    tug.scale.setScalar(TUG / 1.9);
    for (const { object } of people) object.visible = false;
    flag.object.visible = false;
    dust.group.visible = false;
    lander.dish(key === 'meet' || key === 'joined' ? 0.4 : 1);
    if (this.views.get(key) === 'space') {
      prints.mesh.visible = false;
      this.#fly(set, key, share);
    } else {
      // Only the walk itself leaves the ground around the lander.
      const away = key === 'ice' || key === 'hole' || key === 'far';
      set.now.height = set.now.falls = 0;
      if (away) this.#prepare(set);
      set.goSecond(away);
      this.#walk(set, key, share);
    }
  }

  /** km from the middle of the roof to the ship's rim, when both are one. */
  get #lid(): number {
    return this.#craft?.size.lid ?? 2.5;
  }
  /** The ship at the roof of the lander, so far away and turned a little. */
  #dock({ body }: MoonSet, gap: number, off = 0, turn = 0): void {
    this.#ship.visible = true;
    P.set(PORT.x + off, PORT.y + this.#lid + gap, 0);
    this.#ship.position.copy(P.applyQuaternion(body.quaternion).add(body.position));
    this.#ship.quaternion.copy(body.quaternion).multiply(UPSIDE);
    if (turn !== 0) this.#ship.quaternion.multiply(Q.setFromAxisAngle(Y, turn));
  }
  /** The stage behind the ship. */
  #push(): void {
    const { low = 2 } = this.#craft ?? {};
    this.#second.visible = true;
    P.set(0, -low * 0.78, 0).applyQuaternion(this.#ship.quaternion);
    this.#second.position.copy(this.#ship.position).add(P);
    this.#second.quaternion.copy(this.#ship.quaternion);
  }
  #burn(key: 'tug' | 'ship' | 'upper', power: number, time: number): void {
    this.#flames[key]?.set({ power: power > 0.01 ? 0.35 + 0.65 * power : 0, thin: 1, time });
  }

  #fly(set: MoonSet, key: MoonBeat, share: number): void {
    const { lander, body, tug, space, sun, camera, time, now, shade } = set;
    const { sight, moonTurn, earthTurn } = space;
    const { toEarth, toMoon } = sight;
    const s = smooth(0, 1, share);
    const drift = 0.02 * Math.sin(time * 0.23);
    Object.assign(shade, { x: 0, y: 0, z: 0, wide: 13 });
    Object.assign(now, { engine: 0, falls: 0, along: 0, height: ORBIT * 1000, far: 0 });
    lander.legs(0);
    sight.stars = 0.4;
    sight.glare = 0.5;
    sight.high = -1;
    // The lander looks ahead with its roof, and the ship sits in front of it, nose to nose.
    body.rotation.set(drift, 0, -Math.PI / 2);
    body.position.set(-PORT.y, 0, 0);
    const below = (over: number, lapse: number, tilt = 0) => {
      const far = EARTH.radius + over;
      toEarth.set(0, -far * Math.cos(tilt), -far * Math.sin(tilt));
      TURN.makeRotationFromEuler(EARTH_BELOW);
      earthTurn.setFromMatrix4(TURN.multiply(SPIN.makeRotationZ(-lapse)));
      // A small Moon over the edge. That is where they want to go.
      toMoon.set(0.93, 0.02, -0.36).normalize().multiplyScalar(384400);
      sight.high = 384400 - MOON.radius;
    };
    const overMoon = (pose: Euler, lapse: number, high = ORBIT) => {
      sight.high = high;
      toMoon.set(0, -(MOON.radius + high), 0);
      TURN.makeRotationFromEuler(pose);
      moonTurn.setFromMatrix4(TURN.multiply(SPIN.makeRotationZ(-lapse)));
    };
    /** The Earth comes up over the edge of the Moon, so much higher than the edge, rad. */
    const rises = (up: number, side: number, high = ORBIT) => {
      const dip = Math.acos(MOON.radius / (MOON.radius + high));
      const at = -dip + up;
      toEarth
        .set(Math.cos(at) * Math.cos(side), Math.sin(at), Math.cos(at) * Math.sin(side))
        .multiplyScalar(386000);
      earthTurn.setFromMatrix4(TURN.makeRotationFromEuler(EARTH_FAR));
    };
    const look = (
      from: readonly [number, number, number],
      to: readonly [number, number, number],
      fov: number,
      shake = 0,
    ) => aimAt(camera, from, to, fov, shake, time);
    switch (key) {
      case 'meet': {
        // Two dots become two craft, and then there is only ten metres of nothing between them.
        this.#dock(set, 10 + 44 * (1 - share) ** 1.7, 0.5 * (1 - s), 0.5 * (1 - s) + 0.1);
        this.#push();
        tug.visible = true;
        this.#under(set);
        below(LOW, 0.0011 * (share * 11) * 1.4, 0.1);
        lightFrom(sun, 24, 0.95);
        look([-13.5 + 2.4 * s, 3.9, 9.6 - 1.6 * s], [6.4, -0.6 - 0.5 * s, -1.4], 40);
        set.exposure = 0.5;
        return;
      }
      case 'joined': {
        const gap = 10 * (1 - smooth(0, 0.42, share)) ** 1.6;
        const click = Math.exp(-Math.max(0, share - 0.42) * 30) * (share > 0.42 ? 1 : 0);
        this.#dock(set, gap, 0, 0.1 * Math.min(1, gap));
        this.#push();
        tug.visible = true;
        this.#under(set);
        below(LOW, 0.02 + 0.0011 * (share * 7) * 1.4, 0.1);
        lightFrom(sun, 21, 0.9);
        look([-3 - 3 * s, 5.6 - 1.2 * s, 23], [1.4, -1.8, 0], 42, 0.002 * click);
        set.exposure = 0.5;
        return;
      }
      case 'turned': {
        // The ship lets go again. What it leaves behind stays in the sunlight for some weeks.
        this.#dock(set, 1.2 + 15 * s, 0.4 * s);
        tug.visible = true;
        this.#under(set);
        below(LOW, 0.04 + 0.01 * share, 0.1);
        lightFrom(sun, 21, 0.9);
        look([15 + 3 * s, 3.4, 10.5], [-1.5, -1.2, -1], 42);
        set.exposure = 0.5;
        return;
      }
      case 'leave': {
        // Into the morning. The Moon stands ahead, and the engine does not stop.
        const power = smooth(0.12, 0.2, share);
        this.#dock(set, 0);
        tug.visible = true;
        this.#under(set);
        this.#burn('tug', power, time);
        now.engine = power;
        below(LOW + 160 * s, 0.05 + 0.03 * s, 0.12);
        lightFrom(sun, 10 + 4 * s, 1.5);
        look(
          [11.5 + 3 * s, 2.2 + 0.7 * s, 10.5 - 1.2 * s],
          [-5.6 - 1.5 * s, -0.9, -2.4],
          46,
          0.0011 * power,
        );
        set.exposure = 0.55;
        return;
      }
      case 'small':
      case 'smaller':
      case 'smallest':
      case 'moon':
        return this.#between(set, key, share, s, look);
      case 'lunar': {
        // The engine of the ship brakes both, and then the Earth comes up over the edge.
        const power = smooth(0.05, 0.1, share) * (1 - smooth(0.6, 0.63, share));
        this.#dock(set, 0);
        this.#burn('ship', power, time);
        now.engine = power;
        overMoon(MOON_BELOW[0], (1.63 * 5 * share * 9) / MOON.radius);
        rises(-0.05 + 0.24 * Math.max(0, share - 0.36), -0.6);
        sameSun(sun, toEarth, 9);
        this.#rim(-6, -14, -10, 12);
        look(
          [-9.5 + 1.4 * s, 3.2 - 0.6 * s, 15.6 - 1.4 * s],
          [5.4, -0.6, -2.4],
          42,
          0.0009 * power,
        );
        set.exposure = 0.62;
        return;
      }
      case 'above': {
        this.#dock(set, 0);
        overMoon(MOON_BELOW[1], (1.63 * 4 * share * 5) / MOON.radius);
        rises(0.3, 1.9);
        lightFrom(sun, 14, 0.5);
        look([-12 + s, 9.6, 14.4], [1.6, -3.6, -1.6], 44);
        set.exposure = 0.5;
        return;
      }
      case 'part': {
        // The last look at each other: out of the ship, over its nose, at the two that go down.
        const gap = 0.05 + 11 * smooth(0.12, 1, share) ** 1.2;
        const staying = set.stays();
        if (share > 0.52 && staying !== null && this.#porthole) {
          // From the inside: whoever stays sees them get smaller, over the grey hills.
          const goes = (share - 0.52) / 0.48;
          this.#inside(set, [staying], 0.4 + goes * 0.4);
          body.visible = true;
          lander.legs(1);
          body.position.set(0.6 + 1.5 * goes, 0.4 - 1.5 * goes, -13 - 13 * goes);
          // Its roof and its windows look back.
          body.rotation.set(1.12, -0.35 + 0.5 * goes, 0.2);
          overMoon(MOON_BELOW[1], 0.05 + (1.63 * 5 * share * 10) / MOON.radius);
          toMoon.applyAxisAngle(X, 0.24);
          rises(0.13, -0.4);
          // The Sun stands outside, or the wall in here would be brighter than everything out there.
          lightFrom(sun, 24, -2.75);
          look([0.04 - 0.05 * s, 0.03, 0.1], [0.03, 0, -1.28], 40);
          set.exposure = 0.55;
          return;
        }
        this.#dock(set, 0);
        const { x: shipX, y: shipY, z: shipZ } = this.#ship.position;
        body.position.x -= gap;
        // It turns round once, so that the one who stays can see all of its legs.
        body.quaternion.multiply(Q.setFromAxisAngle(Y, 1.5 * smooth(0.45, 1, share)));
        this.#ship.position.set(shipX, shipY, shipZ);
        lander.legs(smooth(0.42, 0.72, share));
        overMoon(MOON_BELOW[1], 0.03 + (1.63 * 5 * share * 10) / MOON.radius);
        rises(0.13, -2.72);
        sameSun(sun, toEarth, 24);
        look([4.4 + 1.2 * s, 1.5, 6.6 - 0.4 * s], [-5.6 - 1.4 * s, -0.7, -1.3], 46);
        set.exposure = 0.5;
        return;
      }
      case 'low': {
        // Two of them at the window of the lander, and the craters come closer.
        const staying = set.stays();
        this.#inside(
          set,
          this.#crew.filter((one) => one !== staying),
          share,
        );
        Object.assign(now, { height: 15000, along: 1692 });
        overMoon(MOON_BELOW[2], (1.69 * share * 7) / MOON.radius, 15);
        toMoon.applyAxisAngle(X, 0.13);
        rises(0.3, 1.9, 15);
        lightFrom(sun, 14 - 2 * share, -0.6);
        look([0.05 - 0.05 * s, 0.03, 0.12 - 0.12 * s], [0.03, 0, -1.28], 40);
        set.exposure = 0.55;
        return;
      }
      case 'up': {
        const power = 1;
        lander.lower.visible = false;
        body.position.set(-2, -3, 0);
        body.rotation.set(0.05, 0.5, -0.86);
        this.#burn('upper', power, time);
        now.engine = power;
        now.height = 15000 + 9000 * share;
        overMoon(MOON_BELOW[2], (1.2 * 2 * share * 5) / MOON.radius, 14 + 9 * share);
        rises(0.3, 2.4, 14);
        lightFrom(sun, 9, 0.6);
        look([-7.4 - 2 * s, 4.6 + 0.6 * s, 6.4], [0.6, -1.7, -1], 44, 0.0009);
        set.exposure = 0.38;
        return;
      }
      case 'found': {
        // From below, out of the grey, one small light.
        const gap = 34 * (1 - smooth(0, 0.74, share)) ** 1.5;
        lander.lower.visible = false;
        this.#dock(set, 0);
        body.position.x -= gap;
        body.position.y -= gap * 0.34;
        overMoon(MOON_BELOW[0], 0.05 + (1.63 * 4 * share * 10) / MOON.radius);
        rises(0.02 + 0.1 * s, -2.55);
        sameSun(sun, toEarth, 17);
        look([5.4 - 0.4 * s, 2.1, 8.4 + 1.6 * s], [-5.8 + 3.6 * s, -0.6, -1.6], 44);
        set.exposure = 0.44;
        return;
      }
      case 'homeward': {
        // The upper half has done everything that it was built for.
        const power = smooth(0.18, 0.26, share);
        lander.lower.visible = false;
        this.#ship.visible = true;
        this.#ship.position.set(-2 + 2.4 * share, 0, 0);
        this.#ship.rotation.set(0.1, 0, -Math.PI / 2);
        body.position.set(-9 - 7 * share, -2.4 - 2.6 * share, -4 - 2 * share);
        body.rotation.set(0.5 * share, 0.3, 1.2 + 0.5 * share);
        this.#burn('ship', power, time);
        now.engine = power;
        overMoon(MOON_BELOW[1], 0.08 + (1.63 * 4 * share * 8) / MOON.radius, ORBIT + 30 * share);
        rises(0.2, 0.62);
        lightFrom(sun, 16, 1.9);
        look([7.4 + s, 1.9, 6.4 - 0.6 * s], [-2.4, -0.7, -1.2], 44, 0.0008 * power);
        set.exposure = 0.55;
        return;
      }
      case 'growing':
        return this.#between(set, key, share, s, look);
      case 'quiet':
      default: {
        // Alone, on the side of the night.
        body.visible = false;
        this.#ship.visible = true;
        this.#ship.position.set(0, 0, 0);
        this.#ship.rotation.set(0.1 + drift, 0.35, -Math.PI / 2);
        overMoon(MOON_BELOW[1], 0.1 + (1.63 * 3 * share * 15) / MOON.radius);
        rises(0.17 - 0.12 * share, -1.1);
        lightFrom(sun, 3.5 - 5 * share, 2.75);
        look([-9 - 12 * s, 3.2 + 2 * s, 11 + 15 * s], [3.4 + 5 * s, -0.8, -2], 40);
        set.exposure = 0.7;
      }
    }
  }

  /** The stage under the lander: its top holds the feet of the middle part. */
  #under({ tug, body }: MoonSet): void {
    P.set(0, 0.62, 0).applyQuaternion(body.quaternion);
    tug.position.copy(body.position).add(P);
    tug.quaternion.copy(body.quaternion);
  }

  /** The small lamp over the window, so that everybody sees who looks out. */
  #warmth(power: number): void {
    const { target } = this.#lamp;
    this.#lamp.position.set(0.05, 0.42, 0.25);
    target.position.set(0, -0.2, -0.95);
    target.updateMatrixWorld();
    this.#lamp.color.setRGB(1, 0.86, 0.7);
    this.#lamp.intensity = power;
  }
  /** What the bright side of a world throws back onto the edge of the craft, from there. */
  #rim(x: number, y: number, z: number, power: number): void {
    const { target } = this.#lamp;
    this.#lamp.position.set(x, y, z);
    target.position.set(0, 0, 0);
    target.updateMatrixWorld();
    this.#lamp.color.setRGB(0.72, 0.85, 1);
    this.#lamp.intensity = power * Math.hypot(x, y, z) ** 1.6;
  }
  /** What the bright ground around the lander throws back into its shadow. */
  #bounce(x: number, y: number, z: number): void {
    const { target } = this.#lamp;
    this.#lamp.position.set(x + 4.5, y - 1.2, z + 7);
    target.position.set(x, y, z);
    target.updateMatrixWorld();
    this.#lamp.color.setRGB(1, 0.95, 0.88);
    this.#lamp.intensity = 85;
  }
  /** Inside, at the window, with these people. */
  #inside({ body, time }: MoonSet, people: readonly string[], share: number): void {
    this.#ship.visible = this.#second.visible = false;
    body.visible = false;
    if (!this.#porthole) return;
    this.#porthole.group.visible = true;
    this.#porthole.group.position.set(0, 0, -1.28);
    this.#porthole.seat(people);
    this.#porthole.look(time, share);
    this.#warmth(7);
  }

  /** Between the two worlds. Each is as large in the picture as it is from there. */
  #between(
    set: MoonSet,
    key: MoonBeat,
    share: number,
    s: number,
    look: (
      from: readonly [number, number, number],
      to: readonly [number, number, number],
      fov: number,
    ) => void,
  ): void {
    const { lander, body, tug, space, sun, now } = set;
    const { sight, moonTurn, earthTurn } = space;
    const { toEarth, toMoon } = sight;
    const at = {
      small: 0.045 + 0.2 * s,
      smaller: 0.5 + 0.05 * share,
      smallest: 0.8 + 0.03 * share,
      moon: 0.945 + 0.047 * (1 - (1 - share) ** 1.7),
      // The same way back.
      growing: 0.11 - 0.082 * share ** 1.2,
    }[key as 'small'];
    const way = wayAt(at);
    now.far = way.fromEarth;
    now.days = at * 3.65;
    earthTurn.setFromMatrix4(
      TURN.makeRotationFromEuler(key === 'growing' ? EARTH_NEAR : EARTH_FAR),
    );
    sight.stars = 0.55;
    toMoon.set(1, 0.3, 0.6).normalize().multiplyScalar(way.fromMoon);
    this.#dock(set, 0);
    set.exposure = 0.58;
    switch (key) {
      case 'small': {
        // Back over both of them. The empty stage stays behind.
        this.#rim(-14, 5, -13, 16);
        const apart = 1 + 9 * share ** 1.3;
        tug.visible = true;
        tug.position.set(-PORT.y - apart, -0.06 * apart, 0.03 * apart);
        tug.quaternion.copy(body.quaternion);
        tug.rotateZ(0.03 * apart);
        tug.rotateX(0.02 * apart);
        toEarth.set(-1, 0.03, -0.13).normalize().multiplyScalar(way.fromEarth);
        sameSun(sun, toEarth, 16);
        look([9.2 + 1.3 * s, 2.4, 5.8 - 0.5 * s], [-9, 0.5, -2.4], 40);
        return;
      }
      case 'smaller':
        // From inside, over two heads. Somebody has cleaned the window with a sleeve.
        this.#inside(set, this.#crew, share);
        toEarth
          .set(0.05 - 0.012 * share, 0.035, -1)
          .normalize()
          .multiplyScalar(way.fromEarth);
        // Its light does not come in here. It only shows how much of the Earth has its day.
        sameSun(sun, toEarth, 20);
        set.power = 0.02;
        this.#warmth(17);
        look([0.05 - 0.05 * s, 0.03, 0.12 - 0.12 * s], [0.03, 0, -1.28], 40);
        set.exposure = 0.72;
        return;
      case 'smallest':
        // All of them, and everything that they have ever known.
        this.#ship.visible = true;
        toEarth.set(0.31, 0.17, -1).normalize().multiplyScalar(way.fromEarth);
        sameSun(sun, toEarth, 20);
        this.#rim(6, 9, 22, 22);
        look([6.5, 2.6, 33 + 4 * s], [7.4, 3.1, 0], 30);
        sight.stars = 0.85;
        return;
      case 'moon':
        toMoon.set(0.93, -0.12, -0.17).normalize().multiplyScalar(way.fromMoon);
        sight.high = way.fromMoon - MOON.radius;
        moonTurn.setFromMatrix4(TURN.makeRotationFromEuler(MOON_NEAR));
        toEarth.set(-1, 0.1, 0.3).multiplyScalar(way.fromEarth);
        sameSun(sun, toMoon, 10, true);
        this.#rim(-9, 7, 16, 26);
        look([-11.6 + s, 3.2, 7.4], [4.6, -0.5, -2.6], 42);
        return;
      default:
        lander.lower.visible = lander.upper.visible = false;
        body.visible = false;
        this.#ship.visible = true;
        this.#ship.position.set(0, 0, 0);
        this.#ship.rotation.set(0.1, 0, -Math.PI / 2);
        toEarth.set(0.9, 0.0, -0.36).normalize().multiplyScalar(way.fromEarth);
        sameSun(sun, toEarth, 14);
        this.#rim(14, 4, -14, 14);
        look([-5.6 - 0.7 * s, 1.3, 6.2], [4.6, 0.1, -2.6], 42);
        set.exposure = 0.55;
    }
  }

  /** The ground around the place that they walk to. It is made while they still look at the Earth. */
  #prepare(set: MoonSet): void {
    const { x, z } = PLACES_AWAY[set.site()];
    set.makeSecond(x, z);
  }

  #walk(set: MoonSet, key: MoonBeat, share: number): void {
    const { lander, body, people, flag, prints, ground, camera, time, shade, dust } = set;
    const [first, second] = people;
    if (!first || !second) return;
    const s = smooth(0, 1, share);
    regolith.swept.value = 1;
    const high = (x: number, z: number) => ground.heightAt(x, z);
    const put = (one: Astronaut, x: number, z: number, turn: number, up = 0) => {
      one.object.visible = true;
      one.object.position.set(x, high(x, z) + up, z);
      one.object.rotation.set(0, turn, 0);
    };
    const look = (
      from: readonly [number, number, number],
      to: readonly [number, number, number],
      fov: number,
      shake = 0,
    ) => aimAt(camera, [from[0], high(from[0], from[2]) + from[1], from[2]], to, fov, shake, time);
    const away = key === 'ice' || key === 'hole' || key === 'far';
    if (!away) {
      body.position.set(0, 0, 0);
      lander.legs(1);
      set.stand();
      lander.hatch.rotation.y = -1.9;
    }
    if (this.#laid !== key) this.#lay(set, key);
    prints.mesh.visible = true;
    Object.assign(shade, { x: 4, y: 1, z: 0, wide: 9.5 });
    const flagStands = () => {
      flag.object.visible = true;
      flag.object.position.set(FLAG.x, high(FLAG.x, FLAG.z), FLAG.z);
      flag.object.rotation.set(0, 0.42, 0);
      flag.swing(0.004, time);
    };
    // The place where everybody stood at the flag before.
    if (key === 'looks') this.#prepare(set);
    switch (key) {
      case 'rung': {
        // Hand under hand, and every boot on its rung. The last one is higher than it looked.
        body.updateMatrixWorld(true);
        const y = climbDown(first, body, share * CLIMB);
        prints.show(0);
        this.#bounce(3.2, high(3, 0) + 1.6, 0);
        look(
          [5.7 - 0.5 * s, 0.6 + 0.25 * s, 3.7 - 0.5 * s],
          [3.5 + 0.1 * s, mix(2.55, 1.55, smooth(2.5, 1.02, y)), -0.1],
          mix(44, 42, s),
          0.003 * Math.exp(-Math.max(0, share * CLIMB - 8.2) * 7) * (share * CLIMB > 8.2 ? 1 : 0),
        );
        Object.assign(shade, { x: 3.2, y: 1.6, wide: 5 });
        return;
      }
      case 'step': {
        // Nobody says anything. Then the boot goes on, and what it leaves stays for good.
        const seconds = share * STEP;
        body.updateMatrixWorld(true);
        firstStep(first, body, seconds, high);
        prints.show((seconds > TOUCHES ? 1 : 0) + (seconds > 5.9 ? 1 : 0));
        this.#bounce(3.2, high(3, 0) + 0.9, 0.5);
        const near = smooth(0.6, 3.6, seconds);
        const print = smooth(5.6, 10.4, seconds);
        const [px, pz] = [PRINT.x, PRINT.z];
        look(
          [
            mix(mix(4.7, 4.15, near), px + 0.12, print),
            mix(0.62, 0.5, near) + 0.34 * print,
            mix(mix(3.5, 2.75, near), pz + 1.25, print),
          ],
          [
            mix(3.2, px + 0.03, near),
            high(px, pz) + mix(mix(0.8, 0.42, near), 0.02, print),
            mix(0.1, pz - 0.12, near),
          ],
          mix(40, 38, print),
          0.0012 * Math.exp(-Math.max(0, seconds - TOUCHES) * 6) * (seconds > TOUCHES ? 1 : 0),
        );
        Object.assign(shade, { x: 3.4, y: 0.6, z: 0.7, wide: 2.6 });
        return;
      }
      case 'said': {
        // One person on a whole world.
        const seconds = share * 9;
        const goes = smooth(0.2, 2.8, seconds);
        if (goes > 0 && goes < 1) first.walk(1.1 * goes, 0.55);
        else first.stand(time * 0.7, 0.3);
        put(first, AFTER.x + 1.15 * goes, AFTER.z + 0.45 * goes, AFTER.turn + 0.25 * goes);
        prints.show(4 + 5 * goes);
        const [ex, ez] = [9.4 + 0.8 * s, 12 + 1.6 * s];
        look([ex, 0.6, ez], [4.1, high(ex, ez) + 3.4, 0], 38);
        return;
      }
      case 'portrait': {
        // One of them has the camera. In the picture are the other one, the flag, and everybody else.
        flagStands();
        besideFlag(first, { x: FLAG.x - 0.56, z: FLAG.z + 0.2, turn: -1.42 }, FLAG, time, high);
        const { toEarth } = set.space.sight;
        const up = Math.atan2(toEarth.y, Math.hypot(toEarth.x, toEarth.z));
        const [x, z] = [FLAG.x - 0.75 + 0.06 * s, FLAG.z + 5.4 - 0.3 * s];
        // As low as it takes to have the Earth over the shoulder.
        const eye = high(x, z) + 0.46;
        const tilt = Math.max(0.12, up - 0.225);
        aimAt(camera, [x, eye, z], [x + 0.8, eye + 10 * Math.tan(tilt), z - 10], 33, 0, time);
        Object.assign(shade, { x: FLAG.x, y: 1, z: FLAG.z, wide: 3.2 });
        return;
      }
      case 'looks': {
        // Over the shoulder, up to where everybody is.
        flagStands();
        first.stand(time * 0.6, 0.12);
        put(first, 10.7, -0.6, Math.PI / 2 + 0.03);
        const { toEarth } = set.space.sight;
        P.copy(toEarth).setY(0).normalize();
        V.set(11 - P.x * 3.3 + 0.85, 0, -0.6 - P.z * (3.3 - 0.35 * s));
        V.y = high(V.x, V.z) + 1.3;
        LOOK.copy(V).addScaledVector(P, 30);
        LOOK.y += 30 * Math.tan(0.19 + 0.02 * s);
        aimAt(camera, [V.x, V.y, V.z], [LOOK.x, LOOK.y, LOOK.z], 40 - 2 * s, 0, time);
        Object.assign(shade, { x: 10.7, z: -0.6, wide: 5 });
        return;
      }
      case 'call': {
        // Beside the open door, with one hand at the helmet.
        flagStands();
        first.stand(time * 0.6, 0.3);
        first.wave(smooth(0.55, 0.7, share) * (1 - smooth(0.92, 1, share)), time);
        put(first, 6.2, -1.2, Math.PI / 2 - 0.1);
        second.stand(time * 0.6 + 3, -0.2);
        put(second, 3.9, 1.9, 0.4);
        look([9.9 - 0.8 * s, 0.75, 6.3], [5.6, 2.7, -1.6], 46);
        return;
      }
      case 'robot': {
        const robot = this.#robot;
        flagStands();
        if (robot) {
          robot.object.visible = true;
          robot.object.position.set(ROBOT.x, high(ROBOT.x, ROBOT.z) + 0.02, ROBOT.z);
          robot.object.rotation.set(0, 2.2, 0);
          // It has waited here, and now it turns its head.
          robot.rover.mast.rotation.y = 1.4 * smooth(0.5, 0.75, share);
        }
        first.stand(time * 0.6, 0.2);
        first.hold(1, 1.05 + 0.03 * Math.sin(time * 2));
        put(first, ROBOT.x - 1.75, ROBOT.z + 0.75, 0.42);
        second.stand(time * 0.6 + 4, -0.1);
        put(second, ROBOT.x - 0.4, ROBOT.z + 2.4, 1.3);
        look(
          [ROBOT.x + 5.4 - s, 1.0, ROBOT.z + 6.2],
          [ROBOT.x - 1.6, 1.35 + high(ROBOT.x, ROBOT.z), ROBOT.z - 0.4],
          42,
        );
        Object.assign(shade, { x: ROBOT.x, y: high(ROBOT.x, ROBOT.z) + 1, z: ROBOT.z, wide: 6.5 });
        return;
      }
      case 'far': {
        // Side by side, and behind them the only house on this world.
        this.#standFar(set, 'plain');
        const goes = share * 5.2;
        first.walk(goes / 1.5, 0.95);
        put(first, 3.6 - goes * 0.2, -3.6 - goes * 0.7, Math.PI / 2 + 0.28);
        second.walk(goes / 1.5 + 0.4, 0.95);
        put(second, 1.3 - goes * 0.2, -1.1 - goes * 0.7, Math.PI / 2 + 0.28);
        look([1.6 - 1.4 * s, 1.15, -17.5 + 0.8 * s], [-4.4, 1.75, 8], 34);
        Object.assign(shade, { x: 1, y: 1, z: -4, wide: 9 });
        return;
      }
      case 'hole': {
        this.#standFar(set, 'tube');
        first.stand(time * 0.5, 0.1);
        first.hold(1, 1.02);
        put(first, -0.7, 0.35, -2.67);
        second.stand(time * 0.5 + 2, 0);
        second.hold(1, 1.0);
        put(second, 3.4, -1.7, -2.67);
        this.#tie(set, second, first);
        const { target } = this.#lamp;
        this.#lamp.position.set(-1.1, high(-0.7, 0.35) + 1.75, 0.55);
        target.position.set(-34, -17, 17);
        target.updateMatrixWorld();
        this.#lamp.intensity = 9000 * smooth(0.2, 0.4, share);
        look([5.4 - 0.6 * s, 1.9 + 0.4 * s, 6.4 - 0.3 * s], [-1.6, 0.5, -0.9], 48);
        Object.assign(shade, { x: 0, y: 1, z: 0, wide: 8 });
        return;
      }
      case 'ice': {
        // Where no morning has ever been. Only the lamp knows what lies here.
        this.#standFar(set, 'crater');
        first.stand(time * 0.5, 0.1);
        first.hold(1, 0.96);
        put(first, 0, 0, 0.2);
        second.stand(time * 0.5 + 2, -0.2);
        put(second, -1.7, 1.7, 0.1);
        const { target } = this.#lamp;
        this.#lamp.position.set(0.25, high(0, 0) + 1.72, 0.05);
        target.position.set(2.5, high(2.5, 0.5), 0.5 + 0.4 * Math.sin(time * 0.35));
        target.updateMatrixWorld();
        this.#lamp.intensity = 20;
        this.#frost.visible = true;
        this.#frost.position.set(ICE.x, 0, ICE.z);
        const { time: now, shown } = this.#frost.material.uniforms;
        if (now) now.value = time;
        if (shown) shown.value = smooth(0.25, 0.6, share);
        look([5.2 - 0.6 * s, 1.15, 4.3 - 0.5 * s], [1.3, 0.85, -0.2], 42);
        set.power = 0.03;
        set.exposure = 0.95;
        Object.assign(shade, { x: 1, y: 1, z: 0, wide: 6 });
        return;
      }
      case 'leaving': {
        // Everything stays as they leave it, for some million years.
        flagStands();
        lander.hatch.rotation.y = 0;
        look([14.6 - 1.4 * s, 1.35, 8.9], [3.3, 2.15, -0.6], 40);
        return;
      }
      case 'rise':
      default: {
        flagStands();
        lander.hatch.rotation.y = 0;
        const t = Math.max(0, share * 10 - 1.4);
        const up = 1.05 * t * t;
        lander.upper.position.y = up;
        lander.upper.position.x = 0.012 * up * t;
        lander.upper.rotation.z = -0.045 * smooth(2.4, 6, t);
        this.#burn('upper', t > 0 ? 1 : 0, time);
        set.now.engine = t > 0 ? 1 : 0;
        // The first second throws everything away that lies loose, and the cloth with it.
        const burst = Math.exp(-t * 0.8) * (t > 0 ? 1 : 0);
        flag.swing(0.004 + 0.32 * burst, time * 2.2);
        dust.group.position.set(0, 1.4, 0);
        if (t > 0) dust.set(Math.max(0, 1 - t / 2.6), time, 1e9);
        // The eye follows for a while. Then it stays with what stays.
        const follows = smooth(0.2, 1, t / 3) * (1 - smooth(4.4, 7.4, t));
        look(
          [15.2, 1.3, 9.8],
          [mix(3, 1.4, follows), 2.5 + Math.min(up, 26) * 0.62 * follows, -0.8],
          mix(42, 47, follows),
          0.002 * burst,
        );
        Object.assign(shade, { x: 3, y: 1, wide: 11 });
      }
    }
  }

  /** The lander, seen from the place that they have walked to. */
  #standFar({ body, ground, lander }: MoonSet, site: MoonSite): void {
    const { x, z } = PLACES_AWAY[site];
    body.position.set(-x, ground.heightAt(-x, -z), -z);
    body.rotation.set(0, 0, 0);
    lander.legs(1);
  }

  /** The rope between two pairs of hands. */
  #tie({ ground }: MoonSet, from: Astronaut, to: Astronaut): void {
    const a = P.copy(from.object.position);
    const b = V.copy(to.object.position);
    for (const one of [a, b]) one.y = ground.heightAt(one.x, one.z) + 1.0;
    b.sub(a);
    const long = b.length();
    this.#rope.visible = true;
    this.#rope.position.copy(a);
    this.#rope.scale.set(1, long, 1);
    this.#rope.quaternion.setFromUnitVectors(Y, b.divideScalar(long));
  }

  /** What they have left on the ground before a view begins, and what they will leave in it. */
  #lay({ prints, ground }: MoonSet, key: MoonBeat): void {
    this.#laid = key;
    prints.clear();
    const add = (i: number, x: number, z: number, turn: number) =>
      prints.add(
        i % 2 ? 'left' : 'right',
        x,
        ground.heightAt(x, z),
        z,
        turn,
        ground.normalAt(x, z),
      );
    /** Steps along a line. */
    const line = (x: number, z: number, turn: number, long: number, gap = 0.72) => {
      for (let d = 0, i = 0; d < long; d += gap, i++) {
        const side = i % 2 ? -0.12 : 0.12;
        add(
          i,
          x + Math.cos(turn) * d + Math.sin(turn) * side,
          z - Math.sin(turn) * d + Math.cos(turn) * side,
          turn,
        );
      }
    };
    /** Ground that somebody has worked on. */
    const trod = (x: number, z: number, wide: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const [a, b] = [((i * 0.618) % 1) * 6.283, (i * 0.7549) % 1];
        const r = 0.3 + wide * Math.sqrt(b);
        add(i, x + Math.cos(a) * r, z + Math.sin(a) * r, i * 1.9);
      }
    };
    const foot = FOOT + 0.05;
    if (key === 'rung') return;
    if (key === 'step' || key === 'said') {
      // The very first one is the left one.
      add(1, PRINT.x, PRINT.z, Math.PI);
      add(0, PRINT.x + 0.04, PRINT.z - 0.27, Math.PI);
      if (key === 'step') return;
      add(1, 3.72, 1.2, AFTER.turn - 0.5);
      add(0, AFTER.x, 0.86, AFTER.turn);
      line(AFTER.x + 0.1, AFTER.z + 0.05, AFTER.turn + 0.2, 1.2, 0.26);
      return;
    }
    if (key === 'far') return line(3.6, -3.6, Math.PI / 2 + 0.28 + Math.PI, 16);
    if (key === 'hole') {
      trod(-0.5, 0.2, 1.4, 22);
      return line(-3.3, 2.3, 0.62 + Math.PI, 14);
    }
    if (key === 'ice') {
      // The ice lies on the ground as it is here.
      const at = this.#frost.geometry.getAttribute('position');
      for (let i = 0; i < at.count; i++)
        at.setY(i, ground.heightAt(ICE.x + at.getX(i), ICE.z + at.getZ(i)) + 0.02);
      at.needsUpdate = true;
      return trod(-0.6, 0.6, 1.6, 26);
    }
    trod(foot + 0.6, 0.3, 1.5, 34);
    trod(FLAG.x - 0.7, FLAG.z - 0.6, 2.2, 52);
    line(foot + 1, 0.6, -0.42, 4.2);
    line(foot + 0.8, 1.2, -0.3, 4.6);
    if (key === 'robot') {
      trod(ROBOT.x - 1.2, ROBOT.z + 1.6, 1.8, 40);
      line(FLAG.x, FLAG.z - 2, 0.75, 8);
    } else if (key === 'leaving' || key === 'rise') {
      line(FLAG.x, FLAG.z - 1, 0.9, 9);
      line(FLAG.x + 1, FLAG.z - 0.6, 0.86, 9);
    }
  }

  dispose(): void {
    for (const flame of Object.values(this.#flames)) flame.mesh.material.dispose();
    this.#frost.material.dispose();
    this.#rope.material.dispose();
    this.#lamp.dispose();
  }
}

/** Where the flag stands, as in the film of the landing, and the robot that came before them. */
const FLAG = { x: 8.4, z: 2.7 } as const;
/** Where the ground is trodden later, beside the foot of the lander. */
const FOOT = 3.98;
/** The patch of ice, from where they stand in the shadow. */
const ICE = { x: 2.5, z: 0.5 } as const;
const ROBOT = { x: 15.5, z: -8.5 } as const;

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const P = new Vector3();
const V = new Vector3();
const LOOK = new Vector3();
const Q = new Quaternion();
/** Nose to nose. */
const UPSIDE = new Quaternion().setFromAxisAngle(X, Math.PI);
const TURN = new Matrix4();
const SPIN = new Matrix4();
/** What of each ball can be seen. */
const EARTH_BELOW = new Euler(0.75, 0.5, 0.35);
const EARTH_FAR = new Euler(0.35, 0.9, 0.2);
const EARTH_NEAR = new Euler(0.3, 2.35, 0.15);
const MOON_NEAR = new Euler(0.15, 2.9, 0.1);
const MOON_BELOW = [
  new Euler(2.2, 0.3, 0.4),
  new Euler(-0.9, 1.1, 0.3),
  new Euler(0.5, 2.3, 1.2),
] as const;

const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const mix = (a: number, b: number, s: number) => a + (b - a) * s;

/** The Sun so many degrees up, and from where: 0 is straight from behind, rad towards the camera. */
function lightFrom(sun: Vector3, up: number, from: number): void {
  const a = (up * Math.PI) / 180;
  sun.set(-Math.cos(a) * Math.cos(from), Math.sin(a), Math.cos(a) * Math.sin(from));
}

/**
 * The Sun so many degrees up, on the left of whoever looks at the Earth. The Earth is lit as it is on
 * the ground later, so it has one phase for the whole way.
 */
function sameSun(sun: Vector3, toEarth: Vector3, up: number, opposite = false): void {
  const long = toEarth.length();
  const way = opposite ? -1 : 1;
  const [x, y, z] = [toEarth.x / long, toEarth.y / long, toEarth.z / long];
  const a = (up * Math.PI) / 180;
  const flat = Math.hypot(x, z);
  const aside = Math.acos(
    Math.max(-1, Math.min(1, (-PHASE * way - y * Math.sin(a)) / (flat * Math.cos(a)))),
  );
  // Left of a way (x, z) is (z, -x).
  const [along, left] = [Math.cos(aside) / flat, Math.sin(aside) / flat];
  sun.set((x * along + z * left) * Math.cos(a), Math.sin(a), (z * along - x * left) * Math.cos(a));
}
/** How far the Sun stands behind whoever looks at the Earth: 1 is a full Earth, and 0 is half of it. */
const PHASE = 0.24;

function aimAt(
  camera: PerspectiveCamera,
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  fov: number,
  shake: number,
  time: number,
): void {
  camera.position.set(...from);
  camera.up.set(0, 1, 0);
  camera.lookAt(...to);
  camera.fov = fov;
  if (shake <= 0) return;
  camera.rotateX(shake * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(shake * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

/** Ice between the grains: each one flashes when the lamp meets it at the right angle. */
function frost(): Points<BufferGeometry, ShaderMaterial> {
  const count = 1100;
  const at = new Float32Array(count * 3);
  const dice = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [a, b] = [((i * 0.618034) % 1) * 6.283, (i * 0.754878) % 1];
    const r = 1.5 * Math.sqrt(b);
    at.set([Math.cos(a) * r, 0.03, Math.sin(a) * r * 0.8], i * 3);
    dice[i] = (i * 0.569841) % 1;
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(at, 3));
  shape.setAttribute('dice', new BufferAttribute(dice, 1));
  const points = new Points(
    shape,
    new ShaderMaterial({
      uniforms: { time: { value: 0 }, shown: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float dice;
        uniform float time, shown;
        varying float bright;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          float turn = sin(time * (0.5 + 1.4 * dice) + dice * 60.0);
          bright = shown * (0.35 + 7.0 * pow(max(0.0, turn), 24.0)) * smoothstep(2.0, 0.5, length(position.xz));
          gl_PointSize = clamp((1.6 + 5.0 * pow(dice, 6.0)) * 5.0 / -p.z, 1.0, 6.0);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying float bright;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0;
          float star = exp(-dot(q, q) * 5.0);
          gl_FragColor = vec4(vec3(0.72, 0.88, 1.0) * star * bright, 0.0);
        }`,
      transparent: true,
      depthWrite: false,
      // It only adds light, so its alpha stays empty.
      premultipliedAlpha: true,
      blending: AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  return points;
}
