import { Vector3, type WebGLRenderer } from 'three';
import { EARTH } from '../../../data/bodies.ts';
import { startEnergy } from '../../../sim/europa/way.ts';
import type { Screen } from '../../land/Screen.ts';
import { Spacewalker } from '../../land/own/orbital/Spacewalker.ts';
import { EarthBall } from '../../mars/voyage/EarthBall.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { type Pass, passAt } from '../../mars/voyage/pass.ts';
import { shipSurface } from '../ship/model.ts';
import { HIGH, type StationKit, StationFilm } from './StationFilm.ts';
import { WHITE_SUN, aim } from './WayFilm.ts';
import { type Path, follow } from './shots.ts';

/** Everybody lets go, the large tank pushes, and the Earth falls away. */
export type LeaveBeat = 'letgo' | 'burns' | 'falls' | 'drops' | 'alone';
export interface LeaveNow {
  beat: LeaveBeat;
  engine: number;
  /** km/s against the Earth, and km over it. */
  speed: number;
  height: number;
}
const SHOTS = line<LeaveBeat>(
  ['letgo', 5.4],
  ['burns', 6.6],
  ['falls', 5.6],
  ['drops', 5],
  ['alone', 5.4],
);
const PATHS = {
  letgo: {
    eye: [
      [6.2, 5.2, 30.5],
      [5.6, 4.8, 29],
    ],
    look: [
      [0, 1.4, 4],
      [3, 0.6, 2],
    ],
    fov: [44, 42],
  },
  burns: {
    eye: [
      [17, -3.4, 24],
      [-44, 4.2, 15],
    ],
    look: [
      [-4, 0, 0],
      [-7, 0.2, 0],
    ],
    fov: [48, 44],
  },
} as const satisfies Record<string, Path>;
/** The pass that leads away from the Earth, from the top of its lowest orbit. */
const LOW = EARTH.radius + HIGH;
const AWAY: Pass = {
  mu: EARTH.mu,
  radius: EARTH.radius,
  low: LOW,
  before: Math.sqrt(EARTH.mu / LOW),
  after: Math.sqrt(startEnergy() + (2 * EARTH.mu) / LOW),
  burns: 1,
};
const SUN = new Vector3(-0.15, 0.62, 0.77).normalize();

export class LeaveScene extends StationFilm<LeaveBeat> {
  readonly now: LeaveNow = { beat: 'letgo', engine: 0, speed: AWAY.before, height: HIGH };
  readonly #earth: EarthBall;
  readonly #suit: Spacewalker;
  readonly #eye = new Vector3();

  private constructor(kit: StationKit, earth: EarthBall, bent: boolean) {
    super(kit, { tank: true });
    this.#earth = this.own(earth);
    earth.sun.copy(SUN);
    earth.turn.setFromAxisAngle(new Vector3(0.3, 1, 0).normalize(), 2.1);
    if (bent) this.ship.bend(1);
    this.station.object.position.set(-2, -3, 24);
    this.station.object.rotation.y = 0.14;
    this.#suit = this.own(new Spacewalker(shipSurface(), kit.livery));
    this.scene.add(this.#suit.object);
    this.reel.set(SHOTS);
  }
  static async make(kit: StationKit, bent: boolean): Promise<LeaveScene> {
    return new LeaveScene(kit, await EarthBall.load(kit.noise), bent);
  }

  protected paint(gl: WebGLRenderer, screen: Screen, seconds: number): void {
    const { shot, share, since } = this.reel.now();
    const beat = shot.key;
    const { ship, now, reel } = this;
    const near = beat === 'letgo' || beat === 'burns';
    ship.update(reel.clock);
    now.beat = beat;
    now.engine =
      beat === 'burns'
        ? smooth(0.1, 0.24, share)
        : beat === 'falls'
          ? 1 - smooth(0.6, 0.72, share)
          : 0;
    this.tankJet?.set(now.engine, reel.clock, -1e9);
    this.#suit.object.visible = beat === 'letgo';
    this.station.object.visible = beat === 'letgo';
    const { root, tank } = ship;
    root.rotation.set(0, 0, 0);
    root.position.set(beat === 'letgo' ? 7 * smooth(0.2, 1.3, share) : 0, 0, 0);
    tank?.position.set(0, 0, 0);
    tank?.rotation.set(0, 0, 0);
    if (tank) tank.visible = beat !== 'alone';
    if (near) {
      const burnt = beat === 'burns' ? smooth(0.14, 1.1, share) : 0;
      now.speed = mix(AWAY.before, AWAY.after, burnt * 0.72);
      now.height = HIGH;
      this.#orbit(gl, screen, beat, share, since, seconds);
      return;
    }
    this.#deep(gl, screen, beat, share, since);
  }

  /** Still beside the station, or just in front of it. */
  #orbit(
    gl: WebGLRenderer,
    screen: Screen,
    beat: 'letgo' | 'burns',
    share: number,
    since: number,
    seconds: number,
  ): void {
    if (beat === 'letgo') {
      const suit = this.#suit;
      suit.pose = since > 1.3 ? 'wave' : 'float';
      suit.update(seconds === 0 ? 1 : seconds, this.reel.clock);
      suit.object.position.set(2.6, 3.2 + 0.08 * Math.sin(this.reel.clock * 0.8), 22.5);
      // It looks after the ship.
      suit.object.rotation.set(0.1, 1.35, 0.06);
    }
    const trembles = this.now.engine * 0.02 * Math.sin(this.reel.clock * 41);
    follow(this.camera, PATHS[beat], share, trembles);
    const shade = beat === 'letgo' ? ([2, 0, 12, 24] as const) : ([-5, 0, 0, 20] as const);
    this.show(gl, screen, seconds, { sun: beat === 'letgo' ? 0.62 : 0.72, shade });
  }

  /** The Earth gets smaller, the tank goes, and the ship is alone. */
  #deep(gl: WebGLRenderer, screen: Screen, beat: LeaveBeat, share: number, since: number): void {
    const { camera, ship, sky } = this;
    // Minutes go by in every second, and later hours.
    const t = {
      falls: () => mix(420, 3600, share ** 1.25),
      drops: () => mix(4200, 6200, share),
      alone: () => mix(26_000, 52_000, share),
    }[beat as 'falls' | 'drops' | 'alone']();
    const state = passAt(AWAY, t);
    const far = Math.hypot(state.x, state.y);
    this.now.speed = Math.hypot(state.vx, state.vy);
    this.now.height = far - EARTH.radius;
    const flies = Math.atan2(state.vy, state.vx);
    ship.root.rotation.z = flies;
    // Everything is seen in the frame of the ship, and then turned with it.
    const s = smooth(0, 1, share);
    const eye = this.#eye;
    let fov = 42;
    if (beat === 'falls') {
      eye.set(mix(15, 21, s), mix(5, 7.5, s), mix(17, 12, s));
      LOOK.set(-5, -0.6, -1.5);
      fov = 46;
    } else if (beat === 'drops') {
      const gone = Math.max(0, since - 0.55);
      ship.tank?.position.set(-1.5 * gone - 0.9 * gone ** 1.7, -0.14 * gone, 0);
      ship.tank?.rotation.set(0, 0.02 * gone, 0.035 * gone ** 1.3);
      eye.set(mix(8.5, 12, s), mix(4.4, 5.4, s), mix(13, 15, s));
      LOOK.set(mix(-4, -7, s), 0, 0);
    } else {
      // Back over the ship: there is everybody, in one small ball.
      eye.set(mix(21, 30, s), mix(3.6, 5.4, s), mix(13, 18, s));
      LOOK.set(mix(-5, -8, s), mix(1.6, 2.4, s), 0);
      fov = 36;
    }
    eye.applyAxisAngle(AXIS, flies);
    LOOK.applyAxisAngle(AXIS, flies);
    aim(camera, eye, LOOK, UP.set(0, 1, 0).applyAxisAngle(AXIS, flies), fov);
    const shade = beat === 'drops' ? 19 : 18;
    // One Sun for both halves of the film, without the turning Earth of the orbit.
    sky.sun.copy(SUN);
    sky.light.color.copy(WHITE_SUN).multiplyScalar(13);
    sky.light.intensity = 1;
    FROM.set(beat === 'alone' ? 0 : -4, 0, 0).applyAxisAngle(AXIS, flies);
    sky.shade(FROM.x, FROM.y, 0, shade);
    this.scene.environmentIntensity = mix(0.85, 0.3, smooth(7000, 60_000, far));
    this.deep.sun.copy(SUN);
    const dots = screen.drawn(true);
    gl.toneMappingExposure = 0.7;
    screen.begin(gl, true);
    this.deep.draw(gl, camera, dots[1], beat === 'alone' ? 0.8 : 0.4);
    EYE.set(state.x / 1000, state.y / 1000, 0).addScaledVector(camera.position, 1e-6);
    this.#earth.draw(gl, camera, EYE, dots, beat === 'falls' ? 0.6 : 1);
    gl.clearDepth();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    screen.end(gl);
  }
}
const AXIS = new Vector3(0, 0, 1);
const LOOK = new Vector3();
const UP = new Vector3();
const EYE = new Vector3();
const FROM = new Vector3();
