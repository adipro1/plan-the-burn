import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Mesh,
  OneFactor,
  PerspectiveCamera,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type WebGLRenderer,
  ZeroFactor,
} from 'three';
import { BRAKE } from '../../../game/company/europa/voyage.ts';
import { PULL, RADIUS, arrivalSpeed, brakeAt } from '../../../sim/europa/way.ts';
import type { Screen } from '../../land/Screen.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { WayLine } from '../../mars/voyage/WayLine.ts';
import { type Pass, passAt } from '../../mars/voyage/pass.ts';
import { planetMirror } from './Deep.ts';
import { WHITE_SUN, WayFilm, type WayKit, aim } from './WayFilm.ts';
import { type Jupiter, buildJupiter } from './jupiter.ts';

/** Jupiter, the long braking, an engine that coughs, and the first round. */
export type BrakeBeat = 'huge' | 'turns' | 'burns' | 'coughs' | 'catches' | 'gasps' | 'orbit';
export interface BrakeNow {
  beat: BrakeBeat;
  /** km over the clouds. */
  height: number;
  /** Share of the braking that is done, 0 to 1. */
  done: number;
  /** How strongly the engine burns, 0 to 1, and how often it has coughed. */
  engine: number;
  coughs: number;
}
export type Sign = 'even' | 'rough';
export interface Start {
  readonly key: string;
  readonly well: boolean;
}
const BEFORE: readonly [BrakeBeat, number][] = [
  ['huge', 6.4],
  ['turns', 4.6],
  ['burns', 5.4],
  ['coughs', 3.6],
];
/** s into the coughing at which the film waits. */
const ASKS = 2.6;
/** Share of the braking before the first cough, and after the last one that is shown. */
const STOPS = [0.34, 0.37] as const;
const SUN = new Vector3(-0.5, 0.74, 0.36).normalize();
/** km from the middle of Jupiter, and the radius of the moon Io. */
const IO = { away: 421_800, radius: 1822 } as const;
/** s that the engine burns, and s before the lowest point at which each view begins and ends. */
const BURNS = 6600;
const TIMES: Readonly<Record<BrakeBeat, readonly [number, number]>> = {
  huge: [-92_000, -43_000],
  turns: [-11_500, -7600],
  burns: [-3300, -1300],
  coughs: [-1300, -1050],
  catches: [-1050, 3200],
  gasps: [-1050, 3700],
  orbit: [9000, 15_000],
};
/** Seconds of the flight that the line of the way shows, on each side of the lowest point. */
const SHOWN = { near: 190_000, far: 340_000 } as const;

/**
 * A view of the ship against Jupiter. `away` in m and `fov` in degrees: from far away and with a long
 * lens the planet gets huge. `planet` is where its middle lies and `ship` where the ship is, as shares
 * of half the height of the picture.
 */
interface View {
  readonly away: readonly [number, number];
  readonly fov: readonly [number, number];
  readonly planet: readonly [x: number, y: number];
  readonly ship: readonly [x: number, y: number];
}
const VIEWS: Readonly<Record<BrakeBeat, View>> = {
  huge: { away: [150, 130], fov: [17, 15], planet: [0.5, 0.08], ship: [-0.52, -0.2] },
  turns: { away: [66, 60], fov: [25, 24], planet: [0.55, 0.15], ship: [-0.3, -0.1] },
  burns: { away: [64, 54], fov: [26, 25], planet: [-0.25, 0.2], ship: [0.2, -0.12] },
  coughs: { away: [42, 39], fov: [25, 24], planet: [-0.45, 0.25], ship: [0.1, 0.04] },
  catches: { away: [58, 74], fov: [25, 24], planet: [0.35, 0.16], ship: [-0.1, -0.1] },
  gasps: { away: [56, 74], fov: [25, 24], planet: [0.35, 0.16], ship: [-0.1, -0.1] },
  orbit: { away: [92, 120], fov: [21, 19], planet: [0.38, 0.1], ship: [-0.42, -0.24] },
};

export class BrakeScene extends WayFilm<BrakeBeat> {
  readonly now: BrakeNow = { beat: 'huge', height: 0, done: 0, engine: 0, coughs: 0 };
  readonly #near: boolean;
  readonly #sign: Sign;
  readonly #pass: Pass;
  readonly #jupiter: Jupiter;
  readonly #far = new Scene();
  readonly #eyes = new PerspectiveCamera(40, 16 / 9, 2, 20_000);
  readonly #io: Mesh;
  readonly #specks: Points<BufferGeometry, ShaderMaterial>;
  #line: WayLine | null = null;
  #start: Start | null = null;
  #coughing = false;
  #covered = 0;
  #covers = false;

  constructor(kit: WayKit, near: boolean, sign: Sign, answer: Start | null, bent: boolean) {
    super(kit);
    this.#near = near;
    this.#sign = sign;
    const radii = near ? BRAKE.near : BRAKE.far;
    const low = radii * RADIUS.jupiter;
    const before = Math.sqrt(arrivalSpeed() ** 2 + (2 * PULL.jupiter) / low);
    this.#pass = {
      mu: PULL.jupiter,
      radius: RADIUS.jupiter,
      low,
      before,
      after: before - brakeAt(radii),
      burns: BURNS,
    };
    if (bent) this.ship.bend(1);
    this.#jupiter = this.own(buildJupiter(RADIUS.jupiter / 1000));
    this.#jupiter.sun.copy(SUN);
    // Its north is up in the picture, and the way of the ship lies over its belts.
    this.#jupiter.mesh.rotation.set(Math.PI / 2, near ? 2.5 : 2.3, 0);
    this.#io = new Mesh(
      this.own(new SphereGeometry(IO.radius / 1000, 32, 20)),
      this.own(moonPaint()),
    );
    this.#far.add(this.#jupiter.mesh, this.#io);
    this.scene.environment = this.own(
      planetMirror(kit.gl, new Color(0.86, 0.6, 0.42), new Vector3(0, -1, 0.1), SUN),
    );
    this.#specks = this.#radiation();
    this.scene.add(this.#specks);
    if (answer) this.decide(answer);
    else {
      this.#lineFor(true);
      const shots = line<BrakeBeat>(...BEFORE);
      this.reel.set(shots, (shots.at(-1)?.start ?? 0) + ASKS);
    }
  }

  /** What came of the answer. The film goes on where it waited. */
  decide(start: Start): void {
    this.#start = start;
    this.#lineFor(start.well);
    this.reel.set(
      line<BrakeBeat>(...BEFORE, start.well ? ['catches', 5.8] : ['gasps', 7.6], ['orbit', 8.6]),
    );
  }
  /** A card lies over the lower half, so the ship moves up. */
  cover(on: boolean): void {
    this.#covers = on;
  }

  /** The way round Jupiter, and in dashes the one without an engine. A poor start ends wider. */
  #lineFor(well: boolean): void {
    this.#line?.dispose();
    const real = this.#orbit(well);
    const free = { ...real, after: real.before };
    const at = (pass: Pass) => (share: number) => {
      const { x, y } = passAt(pass, timeAt(share, this.#near));
      return [x / 1000, y / 1000] as const;
    };
    this.#line = new WayLine(RADIUS.jupiter / 1000, at(real), (share) => share, at(free));
  }
  #orbit(well: boolean): Pass {
    const { before, after } = this.#pass;
    return { ...this.#pass, after: well ? after : mix(before, after, 0.9) };
  }

  /** Coughs: like a clock, or without any rhythm. 1 burns, 0 is out. */
  #flickers(clock: number): number {
    if (this.#sign === 'even') {
      const beat = (clock % 0.8) / 0.8;
      return 1 - 0.86 * smooth(0, 0.07, beat) * (1 - smooth(0.2, 0.42, beat));
    }
    // Long gaps, short ones, and sometimes two at once.
    const wild =
      Math.sin(clock * 3.1) + Math.sin(clock * 5.17 + 1.3) + 0.9 * Math.sin(clock * 8.9 + 4.1);
    return mix(0.06, 0.95, smooth(-0.5, 0.45, wild)) * (0.86 + 0.14 * Math.sin(clock * 31));
  }
  #engine(beat: BrakeBeat, share: number, clock: number): number {
    if (beat === 'burns') return smooth(0.06, 0.14, share);
    if (beat === 'coughs') return this.#flickers(clock);
    if (beat === 'catches') {
      // Off, a cold start, and then all of it. Or it finds its breath by itself.
      if (this.#start?.key === 'again')
        return share < 0.05 ? 0.3 : smooth(0.36, 0.41, share) * (1 - smooth(0.93, 0.95, share));
      const calm = smooth(0.1, 0.34, share);
      return mix(this.#flickers(clock), 1, calm) * (1 - smooth(0.93, 0.95, share));
    }
    if (beat === 'gasps') {
      const calm = smooth(0.56, 0.68, share);
      return mix(this.#flickers(clock) * 0.8, 1, calm) * (1 - smooth(0.95, 0.965, share));
    }
    return 0;
  }

  protected paint(gl: WebGLRenderer, screen: Screen, seconds: number): void {
    const { shot, share } = this.reel.now();
    const beat = shot.key;
    const { now, ship, camera } = this;
    const { clock } = this.reel;
    const [from, to] = TIMES[beat];
    const t = mix(from, to, share);
    const pass = beat === 'orbit' ? this.#orbit(this.#start?.well ?? true) : this.#pass;
    const state = passAt(pass, t);
    const far = Math.hypot(state.x, state.y);
    now.beat = beat;
    now.height = far - RADIUS.jupiter;
    now.engine = this.#engine(beat, share, clock);
    now.done = {
      huge: 0,
      turns: 0,
      burns: STOPS[0] * smooth(0.1, 1, share),
      coughs: mix(...STOPS, share),
      catches: mix(STOPS[1], 1, smooth(0.3, 0.95, share)),
      gasps: mix(STOPS[1], 1, smooth(0.12, 0.965, share) ** 1.5),
      orbit: 1,
    }[beat];
    const out = now.engine < 0.35 && (beat === 'coughs' || beat === 'catches' || beat === 'gasps');
    if (out && !this.#coughing && seconds > 0) now.coughs++;
    this.#coughing = out;

    // The moon and its shadow move on as they do in the sky.
    const a = Math.atan2(state.y, state.x);
    const moves =
      beat === 'huge' ? mix(-0.17, -0.02, share) : beat === 'orbit' ? mix(0.5, 0.42, share) : 2.4;
    this.#io.position
      .set(Math.cos(a + moves), Math.sin(a + moves), -0.03)
      .setLength(IO.away / 1000);
    this.#shade();
    // It spins once in ten hours, and the red spot with it.
    const spun = beat === 'huge' ? a - Math.PI / 2 + 0.25 * share : 0;
    this.#jupiter.mesh.rotation.y = (this.#near ? 2.5 : 2.3) + spun;
    this.#jupiter.drift(0.002 + clock * 0.00003);

    screen.begin(gl, true);
    gl.toneMappingExposure = 0.7;
    const dots = screen.drawn(true);
    if (beat === 'orbit' && share < 0.56) {
      this.#drawChart(gl, share / 0.56, dots[1]);
      screen.end(gl);
      return;
    }
    const flies = Math.atan2(state.vy, state.vx);
    const turned =
      beat === 'huge' ? 0 : beat === 'turns' ? smooth(0.1, 0.92, share) : beat === 'orbit' ? 0 : 1;
    const shakes = beat === 'coughs' || beat === 'gasps' ? (1 - now.engine) * 0.012 : 0;
    ship.root.quaternion
      .setFromAxisAngle(NORTH, flies + shakes * Math.sin(clock * 27))
      // The cells look at the Sun all the time, also while it turns round.
      .multiply(ROLL.setFromAxisAngle(AHEAD, 0.6 + 0.03 * Math.sin(clock * 0.35)))
      .multiply(ROLL.setFromAxisAngle(UP, Math.PI * turned));
    ship.shake(shakes * 0.5 * Math.sin(clock * 19));
    ship.update(clock);
    this.jet.set(now.engine, clock, -1e9);
    this.#aim(beat, share, state, now.engine, seconds);
    this.shine(SUN, WHITE_SUN, 9.5, ship.root.position, 18);
    this.light.position.set(state.x, state.y, 0).normalize();
    this.light.color.setRGB(0.11, 0.12, 0.16);
    const near = (RADIUS.jupiter / far) * 2.4;
    this.light.groundColor.setRGB(0.95, 0.68, 0.48).multiplyScalar(0.25 + near);
    this.scene.environmentIntensity = 0.75;
    this.#speckle(beat, clock);

    this.deep.draw(gl, camera, dots[1], 0.55, 5.2);
    this.#eyes.quaternion.copy(camera.quaternion);
    this.#eyes.position.set(state.x / 1000, state.y / 1000, 0);
    this.#drawFar(gl, camera);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    screen.end(gl);
  }

  /** The planet through the same lens as the ship, but in units of 1000 km. */
  #drawFar(gl: WebGLRenderer, camera: PerspectiveCamera): void {
    const eyes = this.#eyes;
    eyes.fov = camera.fov;
    eyes.aspect = camera.aspect;
    eyes.view = camera.view;
    eyes.updateProjectionMatrix();
    eyes.updateMatrixWorld();
    gl.render(this.#far, eyes);
    gl.clearDepth();
  }

  /** Where the shadow of the moon falls on the clouds. */
  #shade(): void {
    const { shadow } = this.#jupiter;
    const [r, io] = [RADIUS.jupiter / 1000, this.#io.position];
    const along = io.dot(SUN);
    const inside = along * along - io.lengthSq() + r * r;
    if (along < 0 || inside < 0) {
      shadow.w = 0;
      return;
    }
    FALLS.copy(io).addScaledVector(SUN, -(along - Math.sqrt(inside)));
    FALLS.normalize();
    shadow.set(FALLS.x, FALLS.y, FALLS.z, IO.radius / RADIUS.jupiter);
  }

  #aim(
    beat: BrakeBeat,
    share: number,
    state: ReturnType<typeof passAt>,
    engine: number,
    seconds: number,
  ): void {
    const view = VIEWS[beat];
    const s = mix(share, smooth(0, 1, share), 0.6);
    const fov = mix(view.fov[0], view.fov[1], s) * (this.#near && beat !== 'huge' ? 1.12 : 1);
    // At nine radii the planet is smaller. A longer lens brings it back, but not all the way.
    const lens = this.#near || beat === 'huge' ? 1 : 0.72;
    const away = mix(view.away[0], view.away[1], s) / lens;
    this.#covered +=
      ((this.#covers ? 1 : 0) - this.#covered) * (seconds > 0 ? 1 - Math.exp(-seconds * 3.5) : 1);
    const half = Math.tan((fov * lens * Math.PI) / 360);
    const lifts = this.#covered * 0.42;
    BACK.set(-state.x, -state.y, 0).normalize();
    SIDE.crossVectors(BACK, NORTH);
    LOOK.copy(BACK)
      .addScaledVector(SIDE, -view.planet[0] * half)
      .addScaledVector(NORTH, -(view.planet[1] + lifts * 0.6) * half)
      .normalize();
    const reach = away * half;
    EYE.copy(LOOK)
      .multiplyScalar(-away)
      .addScaledVector(SIDE, -view.ship[0] * reach)
      .addScaledVector(NORTH, -(view.ship[1] + lifts) * reach);
    const trembles = engine * 0.0011 * away * half;
    EYE.addScaledVector(NORTH, trembles * Math.sin(this.reel.clock * 47));
    LOOK.multiplyScalar(away).add(EYE);
    aim(this.camera, EYE, LOOK, NORTH, fov * lens);
  }

  /** The bend from above: in dashes past Jupiter for ever, and as a line round it. */
  #drawChart(gl: WebGLRenderer, share: number, high: number): void {
    const camera = this.#eyes;
    camera.aspect = this.camera.aspect;
    camera.view = null;
    camera.fov = 34;
    const wide = this.#near ? 1 : 1.25;
    const s = smooth(0, 1, share);
    camera.up.copy(NORTH);
    camera.position
      .set(mix(-120, 260, s), mix(1450, 1750, s), mix(1150, 1500, s))
      .multiplyScalar(wide);
    camera.lookAt(LOOK.set(mix(40, 190, s), mix(40, -210, s), 0).multiplyScalar(wide));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.deep.draw(gl, camera, high, 0.55, 5.2);
    gl.render(this.#far, camera);
    const at = mix(0.28, 0.9, mix(share, s, 0.5));
    const { x, y } = passAt(this.#orbit(this.#start?.well ?? true), timeAt(at, this.#near));
    this.now.height = Math.hypot(x, y) - RADIUS.jupiter;
    this.#line?.draw(gl, camera, at, [x / 1000, y / 1000], high * 1.7);
  }

  /** Radiation cannot be seen, but every camera out here shows it: as white dots, never twice the same. */
  #radiation(): Points<BufferGeometry, ShaderMaterial> {
    const count = 90;
    const place = new Float32Array(count * 3).map((_, i) => (i * 0.754877) % 1);
    const shape = this.own(new BufferGeometry());
    shape.setAttribute('position', new BufferAttribute(place, 3));
    const points = new Points(
      shape,
      this.own(
        new ShaderMaterial({
          uniforms: { frame: { value: 0 }, much: { value: 0 } },
          vertexShader: /* glsl */ `
            uniform float frame;
            uniform float much;
            varying float light;
            float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main() {
              vec2 at = vec2(dice(position.xy + frame), dice(position.yz + frame * 1.7)) * 2.0 - 1.0;
              light = step(dice(position.zx + frame * 2.3), much) * (0.25 + 0.75 * dice(position.xz - frame));
              gl_Position = vec4(light > 0.0 ? at : vec2(2.0), 0.0, 1.0);
              gl_PointSize = 1.5 + 2.0 * light;
            }`,
          fragmentShader:
            'varying float light; void main() { gl_FragColor = vec4(vec3(0.8, 0.85, 1.0) * light, 0.0); }',
          blending: CustomBlending,
          blendSrc: OneFactor,
          blendDst: OneFactor,
          blendSrcAlpha: ZeroFactor,
          blendDstAlpha: OneFactor,
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      ),
    );
    points.frustumCulled = false;
    points.renderOrder = 9;
    return points;
  }
  #speckle(beat: BrakeBeat, clock: number): void {
    const { uniforms } = this.#specks.material;
    const { frame, much } = uniforms;
    if (frame) frame.value = Math.floor(clock * 14) % 997;
    if (much) much.value = beat === 'huge' || beat === 'orbit' ? 0 : this.#near ? 0.55 : 0.06;
  }

  override dispose(): void {
    this.#line?.dispose();
    super.dispose();
  }
}
/** Seconds of the flight at a share of the line. Close to Jupiter it has more dots. */
const timeAt = (share: number, near: boolean): number => {
  const s = share * 2 - 1;
  return Math.sign(s) * Math.abs(s) ** 1.7 * (near ? SHOWN.near : SHOWN.far);
};

/** Io: yellow, with dark spots, half in the light. */
const moonPaint = () =>
  new ShaderMaterial({
    uniforms: { sun: { value: SUN } },
    vertexShader: /* glsl */ `
      varying vec3 n;
      void main() {
        n = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sun;
      varying vec3 n;
      void main() {
        vec3 p = normalize(n);
        float spots = sin(p.x * 9.0 + 2.0 * sin(p.y * 7.0)) * sin(p.y * 11.0 + p.z * 6.0);
        vec3 color = mix(vec3(0.95, 0.80, 0.42), vec3(0.62, 0.38, 0.20), smoothstep(0.35, 0.8, spots));
        gl_FragColor = vec4(color * max(0.0, dot(p, sun)) * 1.5, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });

const NORTH = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const AHEAD = new Vector3(1, 0, 0);
const ROLL = new Quaternion();
const BACK = new Vector3();
const SIDE = new Vector3();
const LOOK = new Vector3();
const EYE = new Vector3();
const FALLS = new Vector3();
