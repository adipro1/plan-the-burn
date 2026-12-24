import {
  Color,
  CustomBlending,
  Group,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  OneFactor,
  PlaneGeometry,
  type Quaternion,
  ShaderMaterial,
  type Texture,
  Vector3,
  ZeroFactor,
} from 'three';
import { LAND, PAD } from '../../data/land.ts';
import { type Ascent, type AscentState, airDensity } from '../../sim/ascent.ts';
import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import { loadSatellite, openWings } from '../craft/Satellite.ts';
import type { PartModel, SatelliteKit } from '../craft/Satellite.ts';
import { craftMaterial, loadFolds } from '../craftMaterials.ts';
import { loadBuilding } from './Buildings.ts';
import { Flame } from './Flame.ts';
import { loadModel } from './load.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';

/** Heights on the rocket, m above the foot of the booster. */
const UPPER_AT = 28.6;
const FAIRING_AT = 31;
const SATELLITE_AT = 5.42;
/** The engines light this long before the rocket is let go, s. */
export const IGNITION = -2.8;
/** The arms of the tower swing away, s. */
const ARMS_AWAY = -6.5;

const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** A round shine that keeps a least size on the screen, so a far flame can still be seen. */
export function createGlare(): Mesh<PlaneGeometry, ShaderMaterial> {
  const glare = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: {
        size: { value: 30 },
        least: { value: 0.02 },
        color: { value: new Color(1, 0.6, 0.28) },
        power: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform float size;
        uniform float least;
        varying vec2 at;
        void main() {
          at = position.xy;
          vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          middle.xy += position.xy * max(size, -middle.z * least);
          middle.z += 3.0;
          gl_Position = projectionMatrix * middle;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float power;
        varying vec2 at;
        void main() {
          float r = length(at);
          float light = 0.020 / (r * r + 0.012) * pow(max(1.0 - r, 0.0), 2.0);
          gl_FragColor = vec4(color * light * power, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    }),
  );
  glare.frustumCulled = false;
  glare.renderOrder = 7;
  glare.visible = false;
  return glare;
}

/** The rented rocket with everything that comes off it, and the pad it stands on. */
/** What goes wrong on a flight, as far as it can be seen on the rocket and the satellite. */
export interface Mishap {
  /** Seconds that one half of the shell hangs on, and whether it hits the satellite. */
  readonly shellHangs: number;
  readonly shellHits: boolean;
  /** Mission time between which the engines cough. */
  readonly rough: readonly [from: number, to: number];
  /** One wing stays folded until this many seconds after the release. */
  readonly wingOpens: number;
  /** How fast the satellite turns after the release, rad/s, and when that ends, s. */
  readonly spin: number;
  readonly spinEnds: number;
  /** Mission time from which on nothing burns any more. */
  readonly over: number;
}
export const NO_MISHAP: Mishap = {
  shellHangs: 0,
  shellHits: false,
  rough: [Infinity, Infinity],
  wingOpens: 0,
  spin: 0,
  spinEnds: Infinity,
  over: Infinity,
};

export class Launcher {
  /** Booster, upper stage, fairing and satellite. Its origin is the foot of the booster. */
  readonly rocket = new Group();
  readonly pad = new Group();
  readonly #booster = new Group();
  readonly #upper = new Group();
  readonly #satellite = new Group();
  /** The model of the upper stage. */
  #stage: Object3D | null = null;
  readonly #halves: Object3D[] = [];
  #kit: SatelliteKit | null = null;
  #wings: PartModel['wings'] = [];
  readonly #arms: Object3D[] = [];
  readonly #fire: Flame;
  readonly #jet: Flame;
  readonly glare = createGlare();
  /** Where the fire leaves the engines, m, in the scene of the rocket. */
  readonly nozzle = new Vector3();
  /** What the camera looks at in space: the stage that flies on, and in the end the satellite. */
  readonly focus = new Vector3();
  power = 0;
  /** Close to the rocket the shine would hide it. */
  shine = 1;
  /** What goes wrong on this flight. */
  mishap: Mishap = NO_MISHAP;

  constructor(noise: Texture) {
    this.#fire = new Flame(noise, 1.75, false, 5);
    this.#jet = new Flame(noise, 0.6, true, 1.5);
    this.#booster.add(this.#fire.mesh, this.glare);
    this.#fire.mesh.position.y = 0.6;
    this.glare.position.y = -5;
    this.#upper.add(this.#jet.mesh, this.#satellite);
    this.#upper.position.y = UPPER_AT;
    this.#satellite.position.y = SATELLITE_AT;
    this.rocket.add(this.#booster, this.#upper);
  }

  async load(): Promise<void> {
    const [booster, half, deck, upper, kit, tower, folds] = await Promise.all([
      loadBuilding('booster'),
      loadBuilding('fairing'),
      loadBuilding('deck'),
      loadModel('upper'),
      loadSatellite(),
      loadModel('tower'),
      loadFolds(),
    ]);
    this.#booster.add(booster);
    for (const turn of [0, Math.PI]) {
      const one = turn ? half.clone() : half;
      one.rotation.y = turn;
      const holder = new Group();
      holder.add(one);
      holder.position.y = FAIRING_AT;
      this.#halves.push(holder);
      this.#upper.add(holder);
      holder.position.y -= UPPER_AT;
    }
    const dress = (model: Object3D) =>
      model.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const { name } = part.material as { name: string };
        part.material = craftMaterial(name.replace(/\.\d+$/, ''), folds);
        part.castShadow = part.receiveShadow = true;
      });
    dress(upper);
    this.#upper.add(upper);
    this.#stage = upper;
    this.#kit = kit;
    // Everything is on board until the first design is known, so that nothing is new later.
    this.showParts([...Object.keys(PARTS), 'small-satellite-light'], true);
    // The pad.
    deck.position.set(PAD.at[0], PAD.level, PAD.at[1]);
    tower.position.copy(deck.position);
    const paint = makeOutdoor(new MeshLambertMaterial({ vertexColors: true }));
    tower.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.material = paint;
      part.castShadow = part.receiveShadow = true;
      if (part.name.startsWith('arm')) this.#arms.push(part);
    });
    this.pad.add(deck, tower);
  }

  /** Shows the satellite with exactly the body and the parts that the player has chosen. */
  showParts(design: readonly string[], cargo: boolean): void {
    const kit = this.#kit;
    if (!kit) return;
    const body = design.find((key) => key in BODIES) ?? 'small-satellite';
    const parts = design.filter((key) => key in PARTS).map((key) => kit.part(key));
    this.#wings = parts.flatMap(({ wings }) => wings);
    this.#satellite.clear();
    this.#satellite.add(
      kit.body(body, design.includes('insulating-foil'), design.includes('pink')).object,
      ...parts.map(({ object }) => object),
      ...(cargo ? [kit.cargo()] : []),
    );
    const { mask } = this.#satellite.layers;
    this.#satellite.traverse((part) => (part.layers.mask = mask));
  }

  /** After a blast only the front part is left. It flies on by itself. */
  breakUp(at: Vector3, turn: Quaternion, whole: boolean): void {
    this.#booster.visible = false;
    this.#upper.visible = whole;
    this.#upper.position.set(0, -4, 0);
    this.rocket.position.copy(at);
    this.rocket.quaternion.copy(turn);
    this.rocket.updateMatrixWorld();
  }

  /** The satellite is thrown off its stage when that bursts under it. */
  throwOff(since: number): void {
    this.#booster.visible = false;
    for (const part of this.#upper.children) if (part !== this.#satellite) part.visible = false;
    this.#satellite.position.y = SATELLITE_AT + 9 * since;
    this.#satellite.position.x = 2.2 * since;
    this.#satellite.rotation.set(1.9 * since, 0.5 * since, 0.9 * since);
    this.rocket.updateMatrixWorld();
  }

  /**
   * Puts every part where it belongs at one moment. `s` is the flight at that time; before
   * lift-off `t` is negative and the rocket stands still.
   */
  pose(t: number, s: AscentState, { events }: Ascent, time: number, floor: number): void {
    const { rocket, mishap } = this;
    rocket.rotation.set(0, 0, -s.lean);
    this.#upper.position.set(0, UPPER_AT, 0);
    this.#upper.visible = true;
    // What is still inside the rocket need not be drawn.
    if (this.#stage) this.#stage.visible = t > events.boosterCutoff - 2;
    this.#satellite.visible = t > events.fairing - 0.5;
    // Irregular, as an engine that gets too little fuel.
    const [roughFrom, roughTo] = mishap.rough;
    const cough =
      t > roughFrom && t < roughTo
        ? 0.62 + 0.38 * Math.sin(time * 23) * Math.sin(time * 9.7 + 1) - 0.2 * Math.sin(time * 61)
        : 1;
    const thin = 1 - Math.min(1, (airDensity(s.altitude) / 1.225) ** 0.42 * 1.02);
    const lit =
      smooth(IGNITION, IGNITION + 1.6, t) * (1 - smooth(0, 0.35, t - events.boosterCutoff));
    this.power =
      t >= mishap.over ? 0 : lit * cough * (t < 0 ? 0.75 + 0.25 * lit : s.throttle * 0.6 + 0.4);
    this.#fire.set({ power: this.power, thin, time }, floor);
    this.glare.visible = this.power > 0.01;
    const { power, size } = this.glare.material.uniforms;
    if (power)
      power.value =
        this.shine *
        this.power *
        (1.5 - 1.42 * Math.min(1, thin * 1.25)) *
        (0.95 + 0.05 * Math.sin(time * 47));
    if (size) size.value = 34;

    // The booster lets go: springs push first, then the upper stage pulls away.
    const free = Math.max(0, t - events.separation);
    const burning = Math.max(0, t - events.upperIgnition);
    const upperPull = 6.4;
    const gap = 1.35 * free + 0.5 * upperPull * burning * burning;
    this.#booster.visible = gap < 9000;
    this.#booster.position.set(-0.004 * free * free, -gap, 0.12 * free);
    this.#booster.rotation.set(0.006 * free, 0.01 * free, 0.011 * free + 0.0016 * free * free);
    const jet =
      t >= mishap.over
        ? 0
        : cough * smooth(0, 0.5, burning) * (1 - smooth(0, 0.2, t - events.upperCutoff));
    this.#jet.set({ power: jet * (1 + 2.5 * Math.exp(-burning * 5)), thin: 1, time });

    // The two shells swing outwards and stay behind.
    this.#halves.forEach((half, i) => {
      const side = i ? 1 : -1;
      half.visible = t - events.fairing < 60;
      // The half that hangs on is held at its upper end and swings around it.
      const late = i ? mishap.shellHangs : 0;
      const hangs = Math.min(Math.max(0, t - events.fairing), late);
      const open = Math.max(0, t - events.fairing - late);
      const swung = i && late > 0 ? 0.13 * Math.sin(hangs * 2.4) * smooth(0, 1, hangs) : 0;
      half.position.set(
        0,
        FAIRING_AT - UPPER_AT - 0.5 * upperPull * open * open * 0.16,
        side * 3.1 * open,
      );
      half.rotation.x = side * (0.42 * open + 0.03 * open * open) + swung;
    });

    // The satellite floats off, unfolds its wings and turns them to the Sun.
    const alone = Math.max(0, t - events.release);
    this.#satellite.position.set(0, SATELLITE_AT + 0.55 * alone, 0);
    // A knock from the shell leaves it crooked, and once it is free it turns head over heels.
    const knock = mishap.shellHits
      ? 0.2 * smooth(0, 0.25, t - events.fairing - mishap.shellHangs - 0.35)
      : 0;
    const turning = mishap.spin * Math.min(alone, mishap.spinEnds + spinDown(alone, mishap));
    this.#satellite.rotation.set(knock + turning, 0.035 * alone, turning * 0.42 - knock * 0.6);
    openWings(
      this.#wings,
      (hinge, wing) => (alone - 3 - hinge * 1.1 - (wing ? mishap.wingOpens : 0)) / 3.2,
    );
    this.#upper.rotation.set(0, 0, 0);

    const away = smooth(ARMS_AWAY, ARMS_AWAY + 4.5, t);
    for (const arm of this.#arms) arm.rotation.y = 1.35 * away;

    rocket.updateMatrixWorld();
    this.nozzle.set(0, 0.6, 0).applyMatrix4(this.#booster.matrixWorld);
    this.focus.set(0, 3 + (SATELLITE_AT + 0.55 * alone - 2) * smooth(0, 6, alone), 0);
    this.focus.applyMatrix4(this.#upper.matrixWorld);
    if (floor > -1e8 && this.power > 0) {
      outdoor.fireAt.value.copy(this.nozzle);
      outdoor.fireAt.value.y -= 5;
      outdoor.fireColor.value
        .setRGB(1, 0.56, 0.24)
        .multiplyScalar(
          19 * this.power * (0.93 + 0.07 * Math.sin(time * 31) * Math.sin(time * 53)),
        );
    } else outdoor.fireColor.value.setRGB(0, 0, 0);
  }
}

/** A spin that is stopped runs out within two seconds. */
const spinDown = (alone: number, { spinEnds }: Mishap) =>
  alone > spinEnds ? 1 - Math.exp(-(alone - spinEnds)) : 0;

export const PAD_FOOT = new Vector3(PAD.at[0], PAD.level + PAD.mount, PAD.at[1]);
export const LAND_MIDDLE = new Vector3(0, LAND.level, 0);
