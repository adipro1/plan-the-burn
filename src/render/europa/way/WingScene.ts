import {
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Screen } from '../../land/Screen.ts';
import { Spacewalker } from '../../land/own/orbital/Spacewalker.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { STUCK } from './MeetScene.ts';
import { type StationKit, StationFilm } from './StationFilm.ts';
import { shipSurface } from '../ship/model.ts';
import { type Path, follow } from './shots.ts';

/** The jammed wing: somebody goes out and pulls it free, or the engines shake it. */
export type WingBeat = 'out' | 'pulls' | 'ready' | 'shakes' | 'opens' | 'whole';
export interface WingNow {
  beat: WingBeat;
  engine: number;
  /** Whether the wing moves, 0 to 1. */
  moves: number;
  /** How often somebody has pulled. */
  pulls: number;
  bends: boolean;
}
const WALK = line<WingBeat>(['out', 6.4], ['pulls', 5], ['opens', 4.6], ['whole', 5.2]);
const SHAKE = line<WingBeat>(['ready', 3], ['shakes', 6], ['opens', 4.6], ['whole', 5.6]);
const VIEWS: Readonly<
  Record<WingBeat, Path & { readonly shade: readonly [number, number, number, number] }>
> = {
  out: {
    eye: [
      [7.4, 4.6, -1.2],
      [6.2, 4.4, -5.4],
    ],
    look: [
      [-0.4, 0.9, -2.8],
      [-0.5, 0.6, -7.4],
    ],
    fov: [44, 40],
    shade: [-0.5, 0, -5.5, 8],
  },
  pulls: {
    eye: [
      [4.6, 2.6, -11.6],
      [3.9, 2.2, -11.2],
    ],
    look: [
      [-0.5, 0.5, -8.1],
      [-0.5, 0.5, -8.1],
    ],
    fov: [38, 34],
    shade: [-0.5, 0, -7.5, 5.5],
  },
  ready: {
    eye: [
      [13, 6.5, -17],
      [12, 5.8, -16],
    ],
    look: [
      [-3, 0, -3.5],
      [-3, 0, -3.5],
    ],
    fov: [44, 43],
    shade: [-3, 0, -4, 18],
  },
  shakes: {
    eye: [
      [7.4, 3.9, -14.4],
      [6.6, 3.5, -13.4],
    ],
    look: [
      [-1, 0.6, -5.6],
      [-1, 0.6, -6.2],
    ],
    fov: [44, 40],
    shade: [-1, 0, -6, 13],
  },
  opens: {
    eye: [
      [8.5, 6.4, -20.5],
      [10.5, 7.6, -23],
    ],
    look: [
      [-0.8, 0, -7.4],
      [-0.6, 0, -8.2],
    ],
    fov: [44, 45],
    shade: [-0.5, 0, -7, 13],
  },
  whole: {
    eye: [
      [26, 9.5, -20],
      [30, 12, -12],
    ],
    look: [
      [-3, -1.2, -2],
      [-4, -1.4, -1],
    ],
    fov: [45, 46],
    shade: [-2, 0, 0, 20],
  },
};
const LINKS = 20;
/** s of the pulls, in their view. */
const PULLS = [1.0, 2.3, 3.7] as const;

export class WingScene extends StationFilm<WingBeat> {
  readonly now: WingNow = { beat: 'out', engine: 0, moves: 0, pulls: 0, bends: false };
  readonly #well: boolean;
  readonly #walks: boolean;
  readonly #suit: Spacewalker | null = null;
  readonly #rope: InstancedMesh | null = null;
  #puffed = 0;

  constructor(kit: StationKit, answer: 'walk' | 'shake', well: boolean) {
    super(kit, { tank: true, wing: STUCK, antenna: true });
    this.#well = well;
    this.#walks = answer === 'walk';
    this.station.object.position.set(-34, 5.5, 40);
    this.station.object.rotation.y = -0.5;
    this.reel.set(this.#walks ? WALK : SHAKE);
    if (!this.#walks) return;
    this.#suit = new Spacewalker(shipSurface(), kit.livery);
    this.#rope = new InstancedMesh(
      new CylinderGeometry(0.014, 0.014, 1, 6).rotateX(Math.PI / 2),
      this.own(new MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.6 })),
      LINKS,
    );
    this.#rope.castShadow = true;
    this.#rope.frustumCulled = false;
    this.own(this.#rope);
    this.own(this.#suit);
    this.scene.add(this.#suit.object, this.#rope);
  }

  protected paint(gl: WebGLRenderer, screen: Screen, seconds: number): void {
    const { shot, share, since } = this.reel.now();
    const beat = shot.key;
    const { ship, now } = this;
    const { clock } = this.reel;
    now.beat = beat;
    now.pulls = beat === 'pulls' ? PULLS.filter((at) => since >= at).length : 0;
    // It lets go, runs to its end, and swings there for a moment.
    const opened = beat === 'opens' ? smooth(0.06, 0.74, share) : beat === 'whole' ? 1 : 0;
    let wing = mix(STUCK, 1, opened);
    let trembles = 0;
    if (beat === 'pulls')
      for (const at of PULLS) {
        const after = since - at;
        if (after <= 0) continue;
        trembles += 0.018 * Math.exp(-after * 3) * Math.sin(after * 17);
        wing = Math.min(0.53, wing + 0.008);
      }
    const ended = beat === 'opens' ? (share - 0.74) * shot.lasts : -1;
    if (ended > 0) trembles += 0.012 * Math.exp(-ended * 1.6) * Math.sin(ended * 9);
    // Short pushes, each in its own rhythm, until something gives way.
    const pulse = beat === 'shakes' ? Math.max(0, Math.sin(since * 5.2)) ** 4 : 0;
    now.engine = pulse * smooth(0, 0.12, share);
    if (beat === 'shakes')
      trembles +=
        0.024 * smooth(0, 0.3, share) * Math.sin(since * 13.1) + 0.007 * Math.sin(since * 31);
    now.moves = beat === 'opens' && share < 0.76 ? 1 : beat === 'shakes' ? 0.5 : 0;
    now.bends = !this.#well && ((beat === 'opens' && share > 0.6) || beat === 'whole');
    ship.setWing(wing);
    ship.bend(
      this.#well ? 0 : beat === 'whole' ? 1 : beat === 'opens' ? smooth(0.5, 0.66, share) : 0,
    );
    ship.shake(trembles);
    ship.update(clock);
    // The poles of the radar come out at last.
    ship.setAntenna(beat === 'whole' ? smooth(0.06, 0.6, share) : 0);
    ship.root.rotation.set(0.25 * trembles, 0, 0.12 * trembles);
    this.jet.set(0, clock, -1e9);
    this.tankJet?.set(now.engine * 0.35, clock, -1e9);
    this.#jets(pulse, seconds);
    this.#walk(beat, share, since, seconds);
    const view = VIEWS[beat];
    follow(this.camera, view, share, beat === 'shakes' ? trembles * 0.9 : 0);
    const total = this.reel.seconds / this.reel.lasts;
    this.show(gl, screen, seconds, { sun: mix(0.55, 0.92, total), shade: view.shade });
  }

  #jets(pulse: number, seconds: number): void {
    this.#puffed -= seconds;
    if (pulse < 0.6 || this.#puffed > 0 || seconds === 0) return;
    this.#puffed = 0.5;
    for (const y of [-1, 1])
      for (const z of [-1, 1])
        this.puffs.jet(FROM.set(-2.34, y * 1.1, z * 1.1), TO.set(0, y * 0.8, z * 0.6), 1);
  }

  /** From the body along the arm to the hinge, on a yellow line. */
  #walk(beat: WingBeat, share: number, since: number, seconds: number): void {
    const suit = this.#suit;
    const rope = this.#rope;
    if (!suit || !rope) return;
    const { ship } = this;
    const { object } = suit;
    object.visible = rope.visible = true;
    // The hinge between the second and the third panel is the one that holds.
    ship.spot(HINGE, 2, 1.15, 0, 0);
    const goes = beat === 'out' ? smooth(0, 1, share) : 1;
    HAND.set(0.3, 0.95, -1.55);
    FROM.copy(HINGE).add(TO.set(0.1, 0.62, 0.34));
    object.position.lerpVectors(HAND, FROM, goes);
    object.position.y += 0.5 * Math.sin(goes * Math.PI);
    let back = 0;
    if (beat === 'pulls')
      for (const at of PULLS)
        back +=
          0.14 * Math.max(0, Math.sin((since - at) * 3.1)) * (since > at && since < at + 1 ? 1 : 0);
    if (beat === 'opens') back = 0.9 * smooth(0.02, 0.4, share);
    if (beat === 'whole') back = 0.9;
    object.position.add(TO.set(0.55 * back, 0.75 * back, 0.5 * back));
    if (beat === 'opens' || beat === 'whole') {
      // It stays where it was when the wing runs away from under its hands.
      object.position.set(0.95, 1.5 + 0.06 * Math.sin(this.reel.clock), -5.9);
      object.position.lerp(FROM.set(2.1, 1.9, -5.6), smooth(0, 0.7, beat === 'whole' ? 1 : share));
    }
    // Outwards on the way, then down to the hinge, and at the end it looks after the wing.
    const climbs = beat === 'out' && share < 0.9;
    X.set(climbs ? -0.25 : -0.45, climbs ? -0.72 : -0.8, climbs ? -0.45 : -0.35);
    HEAD.set(climbs ? 0 : 0.1, climbs ? 0.35 : 0.45, climbs ? -0.9 : -0.85);
    if (beat === 'opens' || beat === 'whole') {
      X.set(-0.35, -0.2, -0.9);
      HEAD.set(0, 1, -0.2);
    }
    X.normalize();
    Z.crossVectors(X, HEAD).normalize();
    HEAD.crossVectors(Z, X);
    TURN.setFromRotationMatrix(BASIS.makeBasis(X, HEAD, Z));
    object.quaternion.slerp(TURN, seconds === 0 ? 1 : 1 - Math.exp(-seconds * 3));
    suit.pose = climbs
      ? 'climb'
      : beat === 'pulls' || beat === 'out'
        ? 'pull'
        : share > 0.45 || beat === 'whole'
          ? 'wave'
          : 'float';
    suit.update(seconds === 0 ? 1 : seconds, this.reel.clock);
    // The line, with a slow bow in it.
    HAND.set(-0.1, 1.02, -1.1);
    TO.set(-0.05, -0.15, 0.1).applyQuaternion(object.quaternion).add(object.position);
    FROM.copy(HAND);
    const slack = 0.16 * HAND.distanceTo(TO);
    for (let i = 1; i <= LINKS; i++) {
      const s = i / LINKS;
      const bow = Math.sin(s * Math.PI) * slack;
      NEXT.lerpVectors(HAND, TO, s);
      NEXT.y += bow * (0.8 + 0.1 * Math.sin(this.reel.clock * 0.7 + s * 5));
      NEXT.x += bow * 0.5 * Math.sin(s * 6 + this.reel.clock * 0.4);
      HINGE.addVectors(FROM, NEXT).multiplyScalar(0.5);
      X.subVectors(NEXT, FROM);
      const long = X.length();
      TURN.setFromUnitVectors(AHEAD, X.multiplyScalar(1 / Math.max(1e-5, long)));
      rope.setMatrixAt(i - 1, BASIS.compose(HINGE, TURN, SIZE.set(1, 1, long * 1.03)));
      FROM.copy(NEXT);
    }
    rope.instanceMatrix.needsUpdate = true;
  }
}
const FROM = new Vector3();
const TO = new Vector3();
const HAND = new Vector3();
const HINGE = new Vector3();
const NEXT = new Vector3();
const HEAD = new Vector3();
const X = new Vector3();
const Z = new Vector3();
const SIZE = new Vector3();
const AHEAD = new Vector3(0, 0, 1);
const TURN = new Quaternion();
const BASIS = new Matrix4();
