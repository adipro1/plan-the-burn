import { Color, PerspectiveCamera, type Texture, Vector3, type WebGLRenderer } from 'three';
import type { MarsKind } from '../../../data/company/mars.ts';
import type { Screen } from '../../land/Screen.ts';
import type { Livery } from '../../rocket/looks.ts';
import { MARS_RADIUS } from '../../../sim/mars/entry.ts';
import { EarthBall } from './EarthBall.ts';
import { line, mix, smooth } from './Reel.ts';
import { SpaceFilm, type SpaceKit, spaceKit } from './SpaceFilm.ts';
import { WayLine } from './WayLine.ts';
import { type SwingPass, burnsAt, leavesTo, passAt } from './pass.ts';

/** The Earth comes near, rushes by below, the way bends, and Mars lies ahead. */
export type SwingBeat = 'comes' | 'past' | 'bends' | 'away';
export interface SwingNow {
  beat: SwingBeat;
  /** km over the Earth, and km/s past it. */
  height: number;
  speed: number;
  /** How strongly the engine burns, 0 to 1. */
  engine: number;
}
const SHOTS = line<SwingBeat>(['comes', 2.8], ['past', 3], ['bends', 3.2], ['away', 3.8]);
/** s around the lowest point that the line shows, for a low swing. A high one takes longer. */
const LINE = [-9000, 9000] as const;
/** Closer together where it is fast. */
const spread = (share: number) => (1 + Math.sign(share - 0.5) * Math.abs(2 * share - 1) ** 1.7) / 2;
/** The share of the picture's dots in each direction that the Earth gets while it fills the view. */
const SOFTER = 0.5;
/** Mars is drawn a little larger than it is, so that it is a dot. km away from the craft. */
const MARS = 9e5;

const SUN = new Vector3(-0.3, 0.55, 0.75).normalize();
const LIGHT = new Color(1, 0.965, 0.91);
const AXIS = new Vector3(0, 0, 1);

export class SwingScene extends SpaceFilm<SwingBeat> {
  readonly now: SwingNow = { beat: 'comes', height: 0, speed: 0, engine: 0 };
  readonly #earth: EarthBall;
  readonly #line: WayLine;
  readonly pass: SwingPass;
  readonly #chart = new PerspectiveCamera(38, 16 / 9, 0.1, 400);
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  /** Where the way comes from and goes to, rad from the way at the lowest point. */
  readonly #comes: number;
  readonly #leaves: number;
  /** How much larger than a low swing it is, and how much longer it takes. */
  readonly #wide: number;
  readonly #slow: number;

  private constructor(kit: SpaceKit, kind: MarsKind, earth: EarthBall, pass: SwingPass) {
    super(kit, kind);
    this.#earth = earth;
    earth.sun.copy(SUN);
    // Below the lowest point lies the Atlantic, with Africa and Europe ahead.
    earth.turn.setFromAxisAngle(new Vector3(1, 0, 0), 0.95);
    this.pass = pass;
    this.#wide = pass.low / 6620;
    this.#slow = this.#wide ** 1.5;
    this.reel.set(SHOTS);
    const [from, to] = [LINE[0] * this.#slow, LINE[1] * this.#slow];
    const { vx, vy } = passAt(pass, from);
    this.#comes = Math.atan2(vy, vx);
    this.#leaves = leavesTo(pass);
    const first = passAt(this.pass, from);
    this.#line = new WayLine(
      pass.radius / 1000,
      (share) => this.#at(from + spread(share) * (to - from)),
      spread,
      (share) => {
        const t = share * (to - from);
        return [(first.x + first.vx * t) / 1000, (first.y + first.vy * t) / 1000];
      },
    );
  }
  /** The air still reaches up here and takes its share, as `flyVoyage` counts it. */
  get hot(): boolean {
    return this.pass.height < 200;
  }
  static async make(
    gl: WebGLRenderer,
    noise: Texture,
    livery: Livery,
    kind: MarsKind,
    pass: SwingPass,
  ): Promise<SwingScene> {
    const [kit, earth] = await Promise.all([spaceKit(gl, noise, livery), EarthBall.load(noise)]);
    return new SwingScene(kit, kind, earth, pass);
  }

  #at(t: number): readonly [number, number] {
    const { x, y } = passAt(this.pass, t);
    return [x / 1000, y / 1000];
  }
  /** The seconds of the flight that a moment of the film shows. Far away they go faster. */
  #time(beat: SwingBeat, share: number): number {
    const at = {
      comes: () => mix(-7600, -1700, 1 - (1 - share) ** 1.6),
      past: () => mix(-620, 480, share) / Math.sqrt(this.#slow),
      bends: () => mix(500, 8600, share ** 1.2),
      away: () => mix(22000, 60000, share),
    }[beat];
    return at() * this.#slow;
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { shot, share } = this.reel.now();
    const beat = shot.key;
    const { clock } = this.reel;
    const { camera, ship } = this;
    const t = this.#time(beat, share);
    const state = passAt(this.pass, t);
    const far = Math.hypot(state.x, state.y);
    const engine = beat === 'past' && burnsAt(this.pass, t) ? 0.8 : 0;
    Object.assign(this.now, {
      beat,
      engine,
      height: far - this.pass.radius,
      speed: Math.hypot(state.vx, state.vy),
    });
    const flies = Math.atan2(state.vy, state.vx);
    const { object } = ship;
    object.rotation.set(0.05 * Math.sin(clock * 0.5), 0, flies);
    ship.dish.rotation.set(0.35, 0, 0.5);
    ship.fire(engine, clock);
    this.shine(SUN, LIGHT, 13.5);
    // What the Earth sends back: much of it when it fills half of the view.
    const near = Math.min(1, (this.pass.radius / far) ** 2 * 1.3);
    this.light.position.set(state.x, state.y, 0).normalize();
    this.light.color.setRGB(0.1, 0.12, 0.17);
    this.light.groundColor.setRGB(0.5, 0.74, 1.05).multiplyScalar(0.12 + 2.6 * near);
    this.scene.environmentIntensity = 0.35 + 0.55 * near;

    const s = smooth(0, 1, share);
    // Beside the Earth, up is away from the ground, and else it goes with the craft.
    const lean = beat === 'past' ? Math.atan2(state.y, state.x) - Math.PI / 2 : flies;
    const { far: back } = ship;
    if (beat === 'comes') {
      this.#eye.set(mix(-1.75, -1.5, s), mix(0.72, 0.6, s), mix(1.15, 1.0, s));
      this.#look.set(1.1, 0.02, -0.34);
      camera.fov = 42;
    } else if (beat === 'past') {
      // The higher it is, the more the view looks down, so that the Earth stays in it.
      const low = Math.min(1, 0.9 * Math.acos(this.pass.radius / far));
      this.#eye.set(mix(-1.05, -0.45, share), 2 * Math.sin(low), 2 * Math.cos(low));
      this.#look.set(mix(0.5, 0.2, share), -0.24 - 0.5 * low, 0);
      camera.fov = 48;
    } else {
      // From in front of it, with the Earth behind, around to where Mars lies ahead.
      const a = mix(0.3, Math.PI - 0.36, smooth(0.14, 0.84, share));
      this.#eye.set(Math.cos(a) * 1.9, 0.34, Math.sin(a) * 1.9);
      this.#look.set(-Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3);
      camera.fov = 42;
    }
    camera.position.copy(this.#eye.multiplyScalar(back)).applyAxisAngle(AXIS, lean);
    camera.up.set(0, 1, 0).applyAxisAngle(AXIS, lean);
    camera.lookAt(this.#look.multiplyScalar(back).applyAxisAngle(AXIS, lean));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Mars runs ahead of the Earth around the Sun, on the side to which the craft leaves.
    this.sky.toMars.set(Math.cos(this.#leaves), Math.sin(this.#leaves), 0).multiplyScalar(MARS);
    const dots = screen.drawn(true);
    screen.begin(gl, true);
    gl.toneMappingExposure = 0.66;
    if (beat === 'bends') this.#drawChart(gl, camera.aspect, share, t, dots);
    else {
      this.sky.draw(gl, camera, MARS - MARS_RADIUS / 1000, true);
      EYE.set(state.x / 1000, state.y / 1000, 0).addScaledVector(camera.position, 1e-6);
      this.#earth.draw(gl, camera, EYE, dots, beat === 'past' ? SOFTER : 1);
      gl.shadowMap.needsUpdate = true;
      gl.render(this.scene, camera);
    }
    screen.end(gl);
  }

  /** The whole way from the side, with the Earth in the middle. */
  #drawChart(
    gl: WebGLRenderer,
    aspect: number,
    share: number,
    t: number,
    dots: readonly [number, number],
  ): void {
    const camera = this.#chart;
    camera.aspect = aspect;
    // The way comes in level, so that everybody sees how it bends.
    camera.up.set(0, 1, 0).applyAxisAngle(AXIS, this.#comes);
    const large = this.#wide ** 0.75;
    const [x, y] = [mix(-7, -12, share), mix(3, -9, share)];
    camera.position
      .set(x + 4, y - 12, mix(58, 84, smooth(0, 1, share)))
      .multiplyScalar(large)
      .applyAxisAngle(AXIS, this.#comes);
    camera.lookAt(LOOK.set(x, y, 0).multiplyScalar(large).applyAxisAngle(AXIS, this.#comes));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.sky.draw(gl, camera, MARS - MARS_RADIUS / 1000, true);
    this.#earth.draw(gl, camera, camera.position, dots);
    const [from, to] = [LINE[0] * this.#slow, LINE[1] * this.#slow];
    this.#line.draw(gl, camera, (t - from) / (to - from), this.#at(t), dots[1]);
  }

  override dispose(): void {
    this.#earth.dispose();
    this.#line.dispose();
    super.dispose();
  }
}

const EYE = new Vector3();
const LOOK = new Vector3();
