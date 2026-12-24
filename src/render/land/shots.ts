import { type PerspectiveCamera, Vector3 } from 'three';
import type { Ascent, AscentState } from '../../sim/ascent.ts';
import { MEADOW } from '../../data/land.ts';
import type { Blast, BlastKind } from './Blast.ts';
import { PAD_FOOT } from './Launcher.ts';

/** One view of the launch. */
export interface Shot {
  /** Mission time at which it begins, s. */
  readonly from: number;
  /** Seconds of flight per second at the start and at the end of the view. */
  readonly pace: readonly [start: number, end: number];
  /** `land`: drawn with the island, m from the player's land. `space`: with the globe, m around the rocket. */
  readonly place: 'land' | 'space';
  /** The rocket is drawn over everything else, for cameras that fly along with it. */
  readonly along?: boolean;
  /** Seen from behind the people on the meadow, who are dark against the sky. */
  readonly crowd?: boolean;
  /** Shows an earlier moment again, from this mission time on and at this speed. */
  readonly replay?: { readonly from: number; readonly pace: number };
  readonly exposure: number;
  /** Puts the camera. `share` runs from 0 to 1 over the view, `at` is the foot of the rocket. */
  readonly aim: (camera: PerspectiveCamera, view: ShotView) => void;
}

export interface ShotView {
  readonly t: number;
  readonly share: number;
  readonly state: AscentState;
  /** Foot of the rocket and the way its nose points. */
  readonly at: Vector3;
  readonly nose: Vector3;
  readonly focus: Vector3;
  readonly time: number;
  readonly power: number;
}

const LOOK = new Vector3();
const EYE = new Vector3();
const SIDE = new Vector3();

/** Stands `far` metres from the point looked at. Level 0 is the horizon; turn 0 looks north, a quarter turn west. */
function around(far: number, turn: number, level: number): Vector3 {
  return EYE.set(
    Math.sin(turn) * Math.cos(level) * far,
    Math.sin(level) * far,
    Math.cos(turn) * Math.cos(level) * far,
  ).add(LOOK);
}

const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const ease = (s: number) => s * s * (3 - 2 * s);

function put(
  camera: PerspectiveCamera,
  eye: Vector3,
  look: Vector3,
  fov: number,
  shake = 0,
  time = 0,
) {
  camera.position.copy(eye);
  camera.up.set(0, 1, 0);
  camera.lookAt(look);
  if (shake > 0) {
    // The air shakes the camera. The strength is the angle, so it looks the same in every lens.
    const s = (shake * fov) / 40;
    camera.rotateX(s * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
    camera.rotateY(s * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
  }
  camera.fov = fov;
}

/** The launch, view by view. All of them show the flight that was calculated. */
export function launchShots({ events }: Ascent, places = 0): Shot[] {
  const pad = PAD_FOOT;
  // Which of three places each camera takes. The first launch has the first of each.
  const pick = <const T>(n: number, ...of: readonly [T, T, T]): T => {
    const dice = places === 0 ? 0 : ((places * 61.7 + n * 0.37) % 1) * 3;
    return of[Math.min(2, Math.floor(dice))] ?? of[0];
  };
  const [first, engines, away, rise] = [
    // Straight across, close and low under the nose, or from far through a long lens.
    pick(1, [58, 66, 34, 0], [34, 47, 46, 3], [122, 139, 17, 0]),
    pick(2, [17, 27, 36], [27, 19, 34], [30, 48, 24]),
    pick(3, [150, 185, 34, 40], [60, 236, 32, 40], [215, 96, 32, 38]),
    pick(4, [2.75, 2.15], [1.25, 0.6], [3.5, 2.6]),
  ] as const;
  const hull = pick(5, 0.55, -0.6, 0.15);
  const [apart, shells, climb, orbit] = [
    pick(6, [0.75, 0.2], [-0.15, 0.4], [0.35, -0.25]),
    pick(7, [0.95, 0.35], [0.1, 0.7], [0.6, -0.1]),
    pick(8, [0.5, -0.5], [-0.35, 0.45], [0.9, 0.1]),
    pick(9, [0.15, 0.85], [0.8, 0.2], [-0.25, 0.4]),
  ] as const;
  return [
    {
      // The whole rocket in the morning light, while the arms swing back.
      from: -9,
      pace: [1, 1],
      place: 'land',
      exposure: 0.5,
      aim: (camera, { share, time }) => {
        const [x, z, , up] = first;
        const near = mix(1, 0.9, share);
        EYE.set(pad.x + x * near, pad.y - 3.4, pad.z + z * near);
        LOOK.set(pad.x - 3, pad.y + mix(19, 21, share) + up, pad.z);
        put(camera, EYE, LOOK, first[2], 0, time);
      },
    },
    {
      // Close to the engines when they light.
      from: -3.6,
      pace: [1, 1],
      place: 'land',
      exposure: 0.42,
      aim: (camera, { t, at, time, power }) => {
        EYE.set(pad.x + engines[0], pad.y + 1.6, pad.z + engines[1]);
        LOOK.set(pad.x - 1, pad.y + 3.5 + Math.max(0, at.y - pad.y) * 0.8, pad.z);
        put(camera, EYE, LOOK, engines[2], 0.0016 * power * (t < 1.4 ? 1 : 0.7), time);
      },
    },
    {
      from: 2.2,
      pace: [1, 1.2],
      place: 'land',
      exposure: 0.44,
      aim: (camera, { at, share, time }) => {
        EYE.set(pad.x + away[0], pad.y - 2, pad.z + away[1]);
        LOOK.copy(at).y += mix(10, 2, share);
        put(camera, EYE, LOOK, mix(away[2], away[3], share), 0.0006, time);
      },
    },
    {
      // Seen over the heads of the guests on the player's own land, across the bay.
      from: 8.5,
      pace: [1.5, 2.6],
      place: 'land',
      crowd: true,
      exposure: 0.5,
      aim: (camera, { at, share }) => {
        // Just above the heads, so that the phones reach up into the picture.
        EYE.set(MEADOW.eye[0], 24.45, MEADOW.eye[1]);
        // The lens opens as the rocket climbs, so that ground and trail both stay in the picture.
        const high = Math.max(0, at.y - 60);
        LOOK.set(mix(at.x + 150, at.x + 420, share), 60 + high * 0.62, at.z);
        put(camera, EYE, LOOK, mix(16, 42, ease(share)));
      },
    },
    {
      // Beside the rocket as the island falls away.
      from: 33,
      pace: [3, 7],
      place: 'land',
      along: true,
      exposure: 0.46,
      aim: (camera, { at, nose, share, time }) => {
        LOOK.copy(at).addScaledVector(nose, mix(13, 4, share));
        around(mix(95, 140, share), mix(rise[0], rise[1], ease(share)), mix(0.42, 0.2, share));
        put(camera, EYE, LOOK, 36, 0.0004, time);
      },
    },
    {
      // A camera on the hull looks back down. The sky turns black.
      from: 74,
      pace: [9, 18],
      place: 'space',
      along: true,
      exposure: 0.42,
      aim: (camera, { at, nose, share, time, power }) => {
        SIDE.set(0, 0, -1).applyAxisAngle(nose, hull);
        EYE.copy(at).addScaledVector(nose, 26.2).addScaledVector(SIDE, 3.1);
        LOOK.copy(at)
          .addScaledVector(nose, -6)
          .addScaledVector(SIDE, mix(9, 16, share));
        put(camera, EYE, LOOK, 62, 0.0007 * power * (1 - share), time);
        camera.up.copy(SIDE);
        camera.lookAt(LOOK);
      },
    },
    {
      // The engines stop and the booster falls behind.
      from: events.boosterCutoff - 1.8,
      pace: [1.3, 1.8],
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { at, nose, share }) => {
        LOOK.copy(at).addScaledVector(nose, mix(24, 31, ease(Math.min(1, share * 1.4))));
        around(mix(34, 28, share), mix(apart[0], apart[1], share), mix(0.42, 0.16, share));
        put(camera, EYE, LOOK, 38);
      },
    },
    {
      // The shells open and the satellite sees space for the first time.
      from: events.fairing - 2.6,
      pace: [1.2, 1.8],
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { focus, nose, share }) => {
        LOOK.copy(focus).addScaledVector(nose, 1.6);
        around(mix(17, 23, share), mix(shells[0], shells[1], share), mix(0.3, 0.1, share));
        put(camera, EYE, LOOK, 40);
      },
    },
    {
      // The long climb, sped up.
      from: events.fairing + 6.5,
      pace: [25, 75],
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { focus, nose, share }) => {
        LOOK.copy(focus).addScaledVector(nose, mix(-2, 3, share));
        around(mix(27, 18, share), mix(climb[0], climb[1], share), mix(0.05, 0.24, share));
        put(camera, EYE, LOOK, 42);
      },
    },
    {
      from: events.upperCutoff - 2.5,
      pace: [1.8, 3.2],
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { focus, share }) => {
        LOOK.copy(focus);
        around(mix(15, 13, share), mix(-0.5, -0.1, share), mix(0.24, 0.13, share));
        put(camera, EYE, LOOK, 40);
      },
    },
    {
      // The satellite floats off, in silence.
      from: events.release - 1.4,
      pace: [1, 1],
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { focus, nose, share }) => {
        // Between the two, so that the empty stage does not hide behind the numbers.
        LOOK.copy(focus).addScaledVector(nose, mix(-1.2, -2.2, ease(Math.min(1, share * 2))));
        LOOK.x -= 0.9;
        LOOK.y += 0.3;
        around(
          mix(9.5, 13.5, ease(Math.min(1, share * 2))),
          mix(orbit[0], orbit[1], ease(share)),
          mix(0.34, 0.12, share),
        );
        put(camera, EYE, LOOK, 40);
      },
    },
  ];
}

/** Sound needs this long from the pad to the player's land, a little more from higher up, s. */
export const BANG_LATE = 9.4;
/** How long the end of a rocket is watched, and then watched again, s. */
const WATCHED: Readonly<Record<BlastKind, number>> = { fireball: 12.5, breakup: 9, burst: 6.5 };
const AGAIN = 8.5;
const SLOW = 0.36;
/** The replay starts a moment before it happens. */
const BEFORE = 0.7;

export const lossEnd = (kind: BlastKind, at: number): number => at + WATCHED[kind] + AGAIN;
export const replayAt = (kind: BlastKind, at: number): number => at + WATCHED[kind];
/** Seconds of the replay after which it happens again. */
export const REPLAY_LEAD = BEFORE / SLOW;

/** The views from the moment on in which the rocket is lost, and the replay from the best place. */
export function lossShots(
  kind: BlastKind,
  at: number,
  before: readonly Shot[],
  blast: Blast,
): Shot[] {
  const again = {
    from: replayAt(kind, at),
    pace: [1, 1],
    replay: { from: at - BEFORE, pace: SLOW },
  } as const;
  const { middle, at: spot } = blast;
  if (kind === 'fireball') {
    const last = before.findLast(({ from }) => from <= at);
    return [
      {
        // Still from the player's land, in complete silence. Then the sound arrives.
        from: at,
        pace: [1, 1],
        place: 'land',
        exposure: last?.exposure ?? 0.5,
        aim: (camera, { t, share, time }) => {
          const since = t - at;
          EYE.set(35, 26.2, 12);
          LOOK.set(middle.x + 60, Math.max(170, middle.y - 40), middle.z);
          const hit = since > BANG_LATE ? Math.exp(-(since - BANG_LATE) * 2.4) : 0;
          put(camera, EYE, LOOK, mix(22, 25, ease(share)), 0.006 * hit, time);
        },
      },
      {
        ...again,
        place: 'land',
        exposure: 0.42,
        aim: (camera, { share }) => {
          // From a boat off the island.
          EYE.set(spot.x + mix(300, 230, share), 60, spot.z + mix(290, 330, share));
          LOOK.copy(middle).y += 10;
          put(camera, EYE, LOOK, mix(40, 46, share));
        },
      },
    ];
  }
  if (kind === 'breakup')
    return [
      {
        from: at,
        pace: [1, 1],
        place: 'land',
        exposure: 0.44,
        aim: (camera, { share }) => {
          LOOK.copy(middle);
          around(mix(330, 760, ease(share)), mix(2.3, 2.0, share), mix(0.1, -0.12, share));
          put(camera, EYE, LOOK, 46);
        },
      },
      {
        ...again,
        place: 'land',
        exposure: 0.44,
        aim: (camera, { t, share, at: foot, nose }) => {
          // Along with the rocket, and then with what is left of it.
          if (t < at) LOOK.copy(foot).addScaledVector(nose, 35);
          else LOOK.copy(middle);
          around(mix(230, 420, share), mix(-0.7, -0.35, share), mix(-0.3, -0.16, share));
          put(camera, EYE, LOOK, 52);
        },
      },
    ];
  return [
    {
      from: at,
      pace: [1, 1],
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { focus, share }) => {
        LOOK.copy(focus);
        around(mix(24, 34, ease(share)), mix(0.4, 0.15, share), mix(0.12, 0.2, share));
        put(camera, EYE, LOOK, 44);
      },
    },
    {
      ...again,
      place: 'space',
      along: true,
      exposure: 0.36,
      aim: (camera, { focus, share }) => {
        LOOK.copy(focus);
        around(mix(40, 30, share), mix(-0.7, -0.3, share), mix(0.32, 0.18, share));
        put(camera, EYE, LOOK, 40);
      },
    },
  ];
}

/** Mission time at which the picture stops: the satellite is free and has called home. */
export const launchEnd = ({ events }: Ascent) => events.release + 12.5;

export function shotAt(
  shots: readonly Shot[],
  t: number,
  end: number,
): { shot: Shot; share: number } {
  let i = 0;
  while (i + 1 < shots.length && (shots[i + 1]?.from ?? Infinity) <= t) i++;
  const shot = shots[i];
  if (!shot) throw new Error('No view.');
  const until = shots[i + 1]?.from ?? end;
  return { shot, share: Math.min(1, Math.max(0, (t - shot.from) / (until - shot.from))) };
}

/** How fast the flight runs in this moment, seconds of flight per second. */
export const paceAt = ({ pace }: Shot, share: number) => mix(pace[0], pace[1], share);
