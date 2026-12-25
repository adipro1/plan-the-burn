import { type Object3D, Vector3 } from 'three';
import { LADDER } from '../craft.ts';
import type { Astronaut } from '../person.ts';

/** Seconds of the way down the ladder, and of the first step. */
export const CLIMB = 9.4;
export const STEP = 11;
/** The first print on the Moon: where the left boot comes down, beside the foot of the lander. */
export const PRINT = { x: 3.1, z: 0.84 } as const;
/** Where the walk goes on after it, and the way that the person looks then. */
export const AFTER = { x: 3.98, z: 1.02, turn: Math.PI + 2.35 } as const;

/** The ladder in the space of the lander: its height, and where it is at a height. */
const LOW = 0.62;
const RUNGS = 6;
const ladderAt = (y: number) =>
  LADDER.x + 0.06 - ((y - LOW) / (LADDER.top - LOW)) * (LADDER.x + 0.06 - 2.55);
const rung = (i: number) => LADDER.top - ((i + 0.5) / RUNGS) * (LADDER.top - LOW);

/** From, until: seconds. Then where it is at the end, and how much higher it is on its way. */
type Move = readonly [from: number, until: number, to: Vector3, lift: number];
interface Track {
  readonly start: Vector3;
  readonly moves: readonly Move[];
}

/** A sole on a rung: the edge of the rung is below the ball of the foot. */
const onRung = (i: number, z: number) => new Vector3(ladderAt(rung(i)) + 0.075, rung(i) + 0.018, z);
/** A hand on the side of the ladder, or higher up on the rail of the porch. */
const onRail = (y: number, z: 1 | -1) =>
  y > LADDER.top + 0.08
    ? new Vector3(2.52 - ((y - 2.05) / 0.7) * 0.05, y, z * 0.4)
    : new Vector3(ladderAt(y), y, z * 0.248);
const PAD = 0.1;
const ON_PAD = [new Vector3(3.17, PAD, 0.2), new Vector3(3.17, PAD, -0.2)] as const;

/** The left side of the person, who looks at the lander, is +z. */
const DOWN: { readonly feet: readonly [Track, Track]; readonly hands: readonly [Track, Track] } = {
  feet: [
    {
      start: onRung(2, 0.105),
      moves: [
        [2.3, 3.5, onRung(4, 0.105), 0.05],
        [5.5, 6.4, onRung(5, 0.105), 0.05],
      ],
    },
    {
      start: onRung(1, -0.105),
      moves: [
        [0.6, 1.8, onRung(3, -0.105), 0.05],
        [3.9, 5.1, onRung(5, -0.105), 0.05],
      ],
    },
  ],
  hands: [
    {
      start: onRail(2.62, 1),
      moves: [
        [1.7, 2.4, onRail(2.2, 1), 0],
        [4.9, 5.6, onRail(1.72, 1), 0],
      ],
    },
    {
      start: onRail(2.5, -1),
      moves: [
        [3.3, 4.0, onRail(1.94, -1), 0],
        [6.3, 6.9, onRail(1.6, -1), 0],
      ],
    },
  ],
};
/** They let go with both feet, and the last bit takes almost a second. */
const FALLS = 7.3;
const HANDS_LOW = [onRail(1.24, 1), onRail(1.12, -1)] as const;

const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** Puts a hand or a foot where it is at this second. */
function follow({ start, moves }: Track, seconds: number, into: Vector3): Vector3 {
  into.copy(start);
  for (const [from, until, to, lift] of moves) {
    if (seconds <= from) break;
    const s = smooth(from, until, seconds);
    into.lerp(to, s);
    into.y += lift * Math.sin(Math.PI * s);
    // Out of the ladder first, and only then down.
    if (lift > 0) into.x += 0.13 * Math.sin(Math.PI * s);
  }
  return into;
}

const vectors = (): [Vector3, Vector3] => [new Vector3(), new Vector3()];
const FEET = vectors();
const HANDS = vectors();
const HIPS = new Vector3();
const UP = new Vector3(0, 1, 0);

/** Hands and feet from the world into the space of the person. */
function pose(
  who: Astronaut,
  turn: number,
  lean: number,
  head: readonly [number, number],
  toes: readonly [number, number] = [0, 0],
): void {
  const { object } = who;
  object.visible = true;
  object.position.set(HIPS.x, 0, HIPS.z);
  object.rotation.set(0, turn, 0);
  for (const at of [...FEET, ...HANDS, HIPS]) at.sub(object.position).applyAxisAngle(UP, -turn);
  who.reach({ hips: HIPS, lean, head, hands: HANDS, feet: FEET, toes });
}

/** The way down. `lander` is what the ladder is fixed to. Returns how high the hips are. */
export function climbDown(who: Astronaut, lander: Object3D, seconds: number): number {
  DOWN.feet.forEach((one, i) => follow(one, seconds, FEET[i] ?? HIPS));
  DOWN.hands.forEach((one, i) => follow(one, seconds, HANDS[i] ?? HIPS));
  const last = rung(RUNGS - 1) + 0.018;
  const since = Math.max(0, seconds - FALLS);
  const fallen = Math.min(last - PAD, 0.81 * since * since);
  const lands = Math.sqrt((last - PAD) / 0.81);
  const share = fallen / (last - PAD);
  if (since > 0) {
    ON_PAD.forEach((at, i) => {
      const foot = FEET[i];
      if (!foot) return;
      const { y } = foot;
      foot.lerp(at, smooth(0, 0.55, since));
      foot.y = y - fallen;
    });
    HANDS_LOW.forEach((at, i) => HANDS[i]?.lerp(at, share));
  }
  const [a, b] = [FEET[0].y, FEET[1].y];
  // The weight hangs on the lower foot. The knees take up what is left of the fall.
  const soft = 0.12;
  const low = -soft * Math.log(Math.exp(-a / soft) + Math.exp(-b / soft));
  const gives = 0.13 * Math.exp(-(since - lands) * 2.4) * smooth(0, 0.22, since - lands);
  HIPS.set(
    (FEET[0].x + FEET[1].x) / 2 + 0.21 - 0.09 * share,
    low + 1.0 - (since > lands ? gives : 0),
    0.05 * (smooth(0.4, 1.2, seconds) - smooth(2, 2.7, seconds) * 2 + smooth(3.6, 4.4, seconds)),
  );
  for (const at of [...FEET, ...HANDS, HIPS]) at.applyMatrix4(lander.matrixWorld);
  const { y } = HIPS;
  const looks = 0.5 * smooth(0.2, 1, seconds) * (1 - smooth(8.4, 9.2, seconds));
  pose(
    who,
    Math.PI,
    0.1 + 0.06 * share,
    [looks, -0.32 * smooth(5, 7, seconds)],
    [0.12 * (1 - share), 0.12 * (1 - share)],
  );
  return y;
}

/** For the photo: straight, one hand at the pole of the flag, and the visor to whoever takes it. */
export function besideFlag(
  who: Astronaut,
  { x, z, turn }: { readonly x: number; readonly z: number; readonly turn: number },
  pole: { readonly x: number; readonly z: number },
  time: number,
  high: (x: number, z: number) => number,
): void {
  const at = (into: Vector3, ahead: number, up: number, right: number) => {
    into.set(ahead, 0, right).applyAxisAngle(UP, turn);
    into.x += x;
    into.z += z;
    into.y = high(into.x, into.z) + up;
  };
  at(FEET[0], 0.05, 0.004, -0.17);
  at(FEET[1], -0.04, 0.004, 0.16);
  HIPS.set(x, Math.min(FEET[0].y, FEET[1].y) + 0.93 + 0.003 * Math.sin(time * 1.5), z);
  HANDS[0].set(pole.x, high(pole.x, pole.z) + 1.42, pole.z);
  at(HANDS[1], 0.24, 0.9, 0.44);
  pose(who, turn, 0.05, [0.06 * Math.sin(time * 0.5), 0.03]);
}

/** Seconds of the step at which the boot touches the ground, and leaves its print. */
export const TOUCHES = 3.5;
export const LEAVES = 6.5;
const FIRST = new Vector3();
const SPOT = new Vector3();

/** One boot goes over the edge of the pad, slowly, into dust where nobody has ever been. */
export function firstStep(
  who: Astronaut,
  lander: Object3D,
  seconds: number,
  high: (x: number, z: number) => number,
): void {
  const ground = (at: Vector3, x: number, z: number) => at.set(x, high(x, z) + 0.004, z);
  const go = (foot: Vector3, from: number, until: number, x: number, z: number, lift: number) => {
    if (seconds <= from) return;
    const s = smooth(from, until, seconds);
    foot.lerp(ground(SPOT, x, z), s);
    foot.y += lift * Math.sin(Math.PI * Math.min(1, s * 1.12));
  };
  const [left, right] = FEET;
  left.copy(ON_PAD[0]).applyMatrix4(lander.matrixWorld);
  right.copy(ON_PAD[1]).applyMatrix4(lander.matrixWorld);
  // Over the edge, and then the last centimetres straight down.
  if (seconds > 0.9) {
    const out = smooth(0.9, 2.7, seconds);
    const from = left.y;
    ground(FIRST, PRINT.x + 0.05, PRINT.z);
    left.lerp(FIRST, out);
    const over = from + 0.13 * smooth(0.9, 1.9, seconds);
    left.y = over + (FIRST.y - over) * smooth(2.0, TOUCHES, seconds);
  }
  go(right, 4.7, 5.9, PRINT.x + 0.09, PRINT.z - 0.27, 0.15);
  const turn = Math.PI + 2.35 * smooth(6.3, 8.6, seconds);
  go(left, LEAVES, 7.8, 3.72, 1.2, 0.13);
  go(right, 7.9, 9.1, 3.98, 0.86, 0.13);
  go(left, 9.1, 10.2, 4.1, 1.1, 0.08);
  // The weight comes over the new foot only when the ground has held it.
  const over = smooth(3.3, 4.8, seconds);
  const free = smooth(6.2, 6.9, seconds);
  const share =
    0.5 + 0.34 * (over * (1 - smooth(5.6, 6.4, seconds)) - smooth(0.4, 1.4, seconds) * (1 - over));
  HIPS.lerpVectors(right, left, share + free * (0.5 - share));
  const reach = left.distanceTo(right);
  HIPS.y = Math.min(left.y, right.y) + 0.955 - 0.16 * Math.min(1, reach) ** 2;
  HIPS.x += 0.1 * (1 - free);
  const lets = [smooth(2.6, 3.6, seconds), smooth(4.4, 5.4, seconds)] as const;
  HANDS_LOW.forEach((rail, i) => {
    const hand = HANDS[i];
    if (!hand) return;
    const side = i === 0 ? -1 : 1;
    // Free in the air, as the stiff suit holds it.
    hand.set(0.3, HIPS.y - 0.02, side * 0.43).applyAxisAngle(UP, turn);
    hand.x += HIPS.x;
    hand.z += HIPS.z;
    SPOT.copy(rail).applyMatrix4(lander.matrixWorld);
    hand.lerp(SPOT, 1 - (lets[i] ?? 1));
  });
  const down = smooth(0.2, 1, seconds) * (1 - smooth(5.6, 7, seconds));
  pose(
    who,
    turn,
    0.12 + 0.1 * down,
    [0.55 * down, -0.42 * down],
    [0.18 * smooth(1, 2, seconds) * (1 - smooth(2.8, TOUCHES, seconds)), 0],
  );
}
