import { type PerspectiveCamera, Vector3 } from 'three';
import type { Ascent, AscentState } from '../../sim/ascent.ts';
import { MEADOW } from '../../data/land.ts';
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
export function launchShots({ events }: Ascent): Shot[] {
  const pad = PAD_FOOT;
  return [
    {
      // The whole rocket in the morning light, while the arms swing back.
      from: -9,
      pace: [1, 1],
      place: 'land',
      exposure: 0.5,
      aim: (camera, { share, time }) => {
        EYE.set(pad.x + mix(58, 52, share), pad.y - 3.4, pad.z + mix(66, 60, share));
        LOOK.set(pad.x - 3, pad.y + mix(19, 21, share), pad.z);
        put(camera, EYE, LOOK, 34, 0, time);
      },
    },
    {
      // Close to the engines when they light.
      from: -3.6,
      pace: [1, 1],
      place: 'land',
      exposure: 0.42,
      aim: (camera, { t, at, time, power }) => {
        EYE.set(pad.x + 17, pad.y + 1.6, pad.z + 27);
        LOOK.set(pad.x - 1, pad.y + 3.5 + Math.max(0, at.y - pad.y) * 0.8, pad.z);
        put(camera, EYE, LOOK, 36, 0.0016 * power * (t < 1.4 ? 1 : 0.7), time);
      },
    },
    {
      from: 2.2,
      pace: [1, 1.2],
      place: 'land',
      exposure: 0.44,
      aim: (camera, { at, share, time }) => {
        EYE.set(pad.x + 150, pad.y - 2, pad.z + 185);
        LOOK.copy(at).y += mix(10, 2, share);
        put(camera, EYE, LOOK, mix(34, 40, share), 0.0006, time);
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
        around(mix(95, 140, share), mix(2.75, 2.15, ease(share)), mix(0.42, 0.2, share));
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
        SIDE.set(0, 0, -1).applyAxisAngle(nose, 0.55);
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
        around(mix(34, 28, share), mix(0.75, 0.2, share), mix(0.42, 0.16, share));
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
        around(mix(17, 23, share), mix(0.95, 0.35, share), mix(0.3, 0.1, share));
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
        around(mix(27, 18, share), mix(0.5, -0.5, share), mix(0.05, 0.24, share));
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
        LOOK.copy(focus).addScaledVector(nose, mix(0.4, 0.2, share));
        around(mix(8.5, 9.5, share), mix(0.15, 0.85, ease(share)), mix(0.34, 0.12, share));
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
