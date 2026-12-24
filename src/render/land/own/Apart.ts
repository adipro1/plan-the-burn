import { type Group, Quaternion, Vector3 } from 'three';
import type { RocketFlight } from '../../../sim/rocketAscent.ts';
import type { Piece, RocketModel } from '../../rocket/buildRocket.ts';
import { failuresOf } from './orbitPlan.ts';

/**
 * How the parts of a rocket let go of each other on the way to an orbit: boosters, stages, the two
 * shells of the nose, and the payload. Everything follows from the second of the flight.
 */
export interface Part {
  readonly piece: Piece;
  readonly kind: 'stage' | 'booster' | 'top';
  readonly number: number;
  /** Which way half of a fairing falls off, or 0. */
  readonly shell: number;
  /** How the part is turned while the rocket is whole. */
  readonly turn: Quaternion;
}

export const partsOf = (rocket: RocketModel): Part[] =>
  [...rocket.pieces.values()].map((piece) => ({
    piece,
    kind: piece.key.startsWith('stage')
      ? 'stage'
      : piece.key.startsWith('booster')
        ? 'booster'
        : 'top',
    number: Number(/\d+/.exec(piece.key)?.[0] ?? 1) - 1,
    shell: piece.key === 'fairing-a' ? 1 : piece.key === 'fairing-b' ? -1 : 0,
    turn: piece.group.quaternion.clone(),
  }));

/** Seconds of the flight at which something lets go. Infinity for never. */
export interface Partings {
  readonly boosters: number;
  /** The end of each stage, from the ground up. */
  readonly stages: readonly number[];
  readonly shell: number;
  /** Where it should have parted, but one bolt or one lock has held. */
  readonly jam: number;
  readonly jammed: number;
  readonly stiff: number;
  readonly release: number;
}

export function partingsOf(flight: RocketFlight, release = Infinity): Partings {
  const at = (kind: string) => flight.events.find((one) => one.kind === kind)?.t ?? Infinity;
  const failures = failuresOf(flight);
  const failed = (kind: string) => failures.find((one) => one.kind === kind);
  return {
    boosters: at('boosters-away'),
    stages: flight.events.filter(({ kind }) => kind === 'separation').map(({ t }) => t),
    shell: at('fairing-away'),
    jam: failed('stuck-joint')?.t ?? Infinity,
    jammed: failed('stuck-joint')?.stage ?? 0,
    stiff: failed('stuck-fairing')?.t ?? Infinity,
    release,
  };
}

const HELD = 0.045;
/** How far the free side of the joint has jumped open, rad. It shakes for a moment. */
export const gapeOf = (since: number): number =>
  since <= 0 ? 0 : HELD * (1 - Math.exp(-3.4 * since) * Math.cos(17 * since));

const TURN = new Quaternion();
const AXIS = new Vector3();
const SPOT = new Vector3();
const MOVE = new Vector3();
const HINGE = new Vector3();

/** Turns a part around a point of the rocket, and moves it. */
function swing(group: Group, part: Part, hinge: Vector3, axis: Vector3, angle: number): void {
  TURN.setFromAxisAngle(axis, angle);
  group.quaternion.copy(TURN).multiply(part.turn);
  group.position
    .copy(SPOT.copy(part.piece.home).sub(hinge).applyQuaternion(TURN))
    .add(hinge)
    .add(MOVE);
}

/** Puts one part where it is at this second, and says whether it can still be seen. */
export function letGo(part: Part, t: number, when: Partings, joint: number, wide: number): boolean {
  const { piece, kind, number, shell } = part;
  const { group, home } = piece;
  group.position.copy(home);
  group.quaternion.copy(part.turn);
  MOVE.set(0, 0, 0);
  if (kind === 'booster') {
    const since = t - when.boosters;
    if (since <= 0) return true;
    const out = Math.hypot(home.x, home.z) || 1;
    const [dx, dz] = [home.x / out, home.z / out];
    // Each one a little different, or it looks like a machine.
    const own = 1 + 0.16 * Math.sin(number * 2.3 + 0.7);
    MOVE.set(dx, 0, dz).multiplyScalar(2.3 * since + 0.7 * since * since);
    MOVE.y = -(0.8 * since + 3.6 * since * since) * own;
    HINGE.copy(home).setY(home.y + 2);
    swing(group, part, HINGE, AXIS.set(dz, 0, -dx), (0.1 * since + 0.2 * since * since) * own);
    return since < 14;
  }
  if (kind === 'stage') {
    const since = t - (when.stages[number] ?? Infinity);
    if (since > 0) {
      // Springs push first. Then the upper engine pulls away, and its fire hits what is left.
      const hit = Math.max(0, since - 1.55);
      MOVE.set(0.05 * hit * hit, -(1.5 * since + 2.1 * hit * hit), 0.1 * since);
      HINGE.copy(home).setY((home.y + joint) / 2);
      swing(group, part, HINGE, AXIS.set(0.35, 0, 0.94), -(0.022 * since + 0.085 * hit * hit));
      return since < 40;
    }
  }
  // One bolt has held: everything above it leans over and stays.
  if (t > when.jam && (kind === 'top' || number > when.jammed)) {
    HINGE.set(-wide, joint, 0);
    swing(group, part, HINGE, AXIS.set(0, 0, 1), -gapeOf(t - when.jam));
    if (shell === 0) return true;
    return true;
  }
  if (shell === 0) return true;
  const turn = 1.75 + (shell < 0 ? Math.PI : 0);
  const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
  AXIS.set(dz, 0, -dx);
  HINGE.set(dx * wide, home.y, dz * wide);
  if (t > when.stiff) {
    // The locks of one half open, the ones of the other do not.
    const gape = gapeOf(t - when.stiff);
    swing(group, part, HINGE, AXIS, gape * (shell > 0 ? 2.1 : 0.12));
    return true;
  }
  const since = t - when.shell;
  if (since <= 0) return true;
  // It opens around its foot like a shell, and then both halves swing away and stay behind.
  const free = Math.max(0, since - 1.1);
  MOVE.set(dx, 0, dz).multiplyScalar(1.7 * free);
  MOVE.y = -(0.3 * free + 1.5 * free * free);
  swing(group, part, HINGE, AXIS, 0.16 * since * since + 0.16 * since);
  return since < 25;
}
