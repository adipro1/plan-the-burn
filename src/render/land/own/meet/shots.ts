import type { MeetKind } from '../../../../game/company/rocket/meet.ts';

/** How long each part of the meeting is on the screen, s. Parts that are not here run in true time. */
const SECONDS: Readonly<Record<string, number>> = {
  far: 6,
  glide: 7,
  sunrise: 6.5,
  recover: 3.6,
  restart: 5.5,
  spins: 3.2,
  watch: 5,
  along: 5,
  breaks: 4,
  passes: 5.5,
  hit: 5.5,
  dodge: 6,
  silence: 3,
  waits: 5.5,
  close: 6.5,
  round: 8,
  turn: 5,
  last: 12,
  missed: 5.5,
  back: 5,
  leave: 5.5,
  held: 5,
  crooked: 5,
  lift: 9,
  pull: 11,
  evening: 7,
  lamps: 9,
  joined: 7,
  tumbles: 5.5,
  leaves: 5,
  unfold: 7.5,
  'try-shake': 4,
  'try-spin': 5.5,
  'try-warm': 6,
  unfolded: 7,
  half: 6,
  eye: 8,
  'half-eye': 6.5,
};

/** The finale has the last metres in true time, and so has everything that is thrown. */
export function secondsOf(key: string, kind: MeetKind, real: number, net: boolean): number {
  if (key === 'last' && (kind === 'dock' || net)) return real;
  if (key === 'missed' && net) return 3.5;
  if (key === 'held' && kind === 'dock') return 6.5;
  return SECONDS[key] ?? real;
}

/** What a view is told about the two craft. Lengths in m, along x. */
export interface Stand {
  /** Middle of the craft that comes, and of the other one. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly there: number;
  /** Where they touch. */
  readonly port: number;
  /** Half the size of each. */
  readonly here: number;
  readonly other: number;
  /** The front of the craft that comes. */
  readonly nose: number;
  readonly kind: MeetKind;
  readonly net: boolean;
}
/** Where a camera stands, what it looks at, and how wide it sees. */
export interface Eye {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
  /** It sits on the craft that comes, and shows its cross. */
  aims: boolean;
}

const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const soft = (s: number) => s * s * (3 - 2 * s);

function put(
  eye: Eye,
  x: number,
  y: number,
  z: number,
  lookX: number,
  lookY: number,
  lookZ: number,
  fov: number,
): void {
  Object.assign(eye, { x, y, z, lookX, lookY, lookZ, fov, aims: false });
}

/** Behind the craft that comes and over it: it is large, and the other one is a dot ahead. */
function behind(eye: Eye, s: Stand, share: number, near = 1): void {
  const d = s.here * near;
  put(
    eye,
    s.x - d * (3.0 - 0.3 * share),
    s.y + d * (1.25 - 0.1 * share),
    s.z + d * (1.5 + 0.25 * share),
    s.x + 60,
    s.y - 13,
    s.z - 9,
    46,
  );
}

/** From above, so that the Earth runs by below both. */
function above(eye: Eye, s: Stand, share: number): void {
  const d = s.here;
  put(
    eye,
    s.x - d * 0.9 + share * d * 0.7,
    s.y + d * 3.1,
    s.z + d * (1.7 - 0.5 * share),
    s.x + d * 0.7,
    s.y,
    s.z - d * 0.15,
    42,
  );
}

/** From the other craft back to the one that comes. */
function towards(eye: Eye, s: Stand, share: number): void {
  const d = Math.max(1.6, s.other);
  put(
    eye,
    s.there + d * (1.5 + 0.2 * share),
    d * (0.95 + 0.1 * share),
    d * (1.55 - 0.15 * share),
    s.there - d * 2.2,
    -d * 0.12,
    -d * 0.35,
    44,
  );
}

/** Both from the side, with the Earth below them. */
function beside(eye: Eye, s: Stand, share: number, room = 1): void {
  const left = s.x - s.here * 0.8;
  const right = s.there + s.other * 0.9;
  const wide = Math.max(4.5, right - left) * room;
  const middle = (left + right) / 2;
  const far = wide * 0.93;
  put(
    eye,
    middle - far * (0.16 - 0.08 * share),
    far * 0.33,
    far * 0.94,
    middle,
    -far * 0.035,
    0,
    42,
  );
}

/** Close to where they touch. */
function touch(eye: Eye, s: Stand, share: number, near = 1): void {
  const d = Math.max(1.5, Math.min(s.here, s.other) * 1.15) * near;
  put(
    eye,
    s.port - d * (0.75 - 0.15 * share),
    d * (0.62 + 0.05 * share),
    d * (1.75 + 0.12 * share),
    s.port - 0.1 * d,
    -0.04 * d,
    0,
    40,
  );
}

/** The other craft alone. */
function other(eye: Eye, s: Stand, share: number, near = 1): void {
  const d = Math.max(1.1, s.other) * near;
  put(
    eye,
    s.there - d * (1.7 - 0.25 * share),
    d * (0.95 + 0.1 * share),
    d * 2.15,
    s.there,
    -d * 0.12,
    0,
    42,
  );
}

/** What the camera of the craft sees. */
function aim(eye: Eye, s: Stand): void {
  put(eye, s.nose + 0.05, s.y + 0.02, s.z, s.nose + 40, s.y + 0.02 - 1.6, s.z, 50);
  eye.aims = true;
}

/** Sets the camera for a part of the meeting. `share` runs from 0 to 1. */
export function look(eye: Eye, key: string, asks: string | null, share: number, s: Stand): void {
  const calm = s.kind === 'dock';
  switch (asks ?? key) {
    case 'far':
    case 'pace':
      if (s.kind === 'station' || (s.nose >= s.port - 0.1 && s.kind === 'telescope'))
        beside(eye, s, share, 1.12);
      else behind(eye, s, share, s.kind === 'telescope' ? 1.35 : 1);
      return;
    case 'glide':
    case 'restart':
      above(eye, s, share);
      return;
    case 'sun':
    case 'sunrise':
    case 'silence':
    case 'waits':
      if ((asks ?? key) === 'waits') towards(eye, s, share);
      else aim(eye, s);
      return;
    case 'stuck':
    case 'recover':
      put(
        eye,
        s.x - s.here * 1.7,
        s.y + s.here * 0.75,
        s.z + s.here * 1.75,
        s.x + s.here * 0.3,
        s.y - s.here * 0.1,
        s.z,
        44,
      );
      return;
    case 'spins':
    case 'watch':
    case 'along':
      other(eye, s, share, key === 'along' ? 1.25 : 1.05);
      return;
    case 'breaks':
      other(eye, s, share, 1.5);
      return;
    case 'passes':
    case 'hit':
    case 'dodge':
      put(
        eye,
        s.x + s.here * 2.4,
        s.y + s.here * 0.6,
        s.z + s.here * 2.4,
        s.x + s.here * 0.35,
        s.y,
        s.z + s.here * 0.2,
        46,
      );
      return;
    case 'close':
    case 'back':
    case 'round':
      if (key === 'round' && share < 0.55) above(eye, s, share);
      else towards(eye, s, share);
      return;
    case 'last': {
      if (s.net) {
        beside(eye, s, share, 0.98);
        return;
      }
      // From the side, then through the camera, and the contact from near by.
      const cut = calm ? [0.2, 0.68] : [0.12, 0.6];
      if (share < (cut[0] ?? 0)) beside(eye, s, share, 0.96);
      else if (share < (cut[1] ?? 1)) aim(eye, s);
      else touch(eye, s, share - 0.6, calm ? 0.95 : 1.1);
      return;
    }
    case 'grab':
    case 'turn':
    case 'again':
      beside(eye, s, share);
      return;
    case 'missed':
    case 'leave':
      beside(eye, s, share, 1.12);
      return;
    case 'held':
    case 'crooked':
      touch(eye, s, share + 0.4, s.net ? 1.3 : calm ? 0.95 : 1.1);
      return;
    case 'joined':
      beside(eye, s, share, 1.05 + 0.1 * share);
      return;
    case 'lift': {
      const d = (s.here + s.other) * 1.1;
      const out = 1 + 0.35 * soft(share);
      put(
        eye,
        s.port - d * (1.35 - 0.5 * share),
        d * 0.5 * out,
        d * 1.25 * out,
        s.port,
        -d * 0.06,
        0,
        42,
      );
      return;
    }
    case 'pull': {
      const d = (s.here + s.other) * 1.15 + (s.net ? 3 : 0);
      if (s.net) {
        // The net hangs on a long cord. By now the craft is on the other side.
        const swings = soft(Math.min(1, share / 0.34));
        const middle = s.port - 3.2 + 6.4 * swings;
        put(eye, middle - d * 0.2, d * (0.42 + 0.1 * share), d * 1.05, middle, -d * 0.05, 0, 42);
        return;
      }
      put(eye, s.port - d * 0.5, d * (0.62 + 0.2 * share), d * 1.35, s.port, -d * 0.05, 0, 42);
      return;
    }
    case 'evening':
    case 'lamps': {
      // One long, slow move, from the port out until the whole station hangs over the night.
      const t = key === 'evening' ? share * 0.45 : 0.45 + share * 0.55;
      const d = mix(6.4, 13.5, soft(t));
      const turn = mix(-0.35, -0.62, t);
      put(
        eye,
        mix(s.port, s.there, t) + Math.sin(turn) * d,
        d * mix(0.26, 0.3, t),
        Math.cos(turn) * d,
        mix(s.port, s.there - 0.7, t),
        -d * 0.075,
        0,
        44,
      );
      return;
    }
    case 'push':
    case 'lets-go':
      touch(eye, s, share, s.kind === 'station' ? 1.75 : 2.1);
      return;
    case 'leaves':
    case 'tumbles':
      put(
        eye,
        s.there + s.other * 2.2,
        s.other * 0.9,
        s.other * 1.9,
        s.there - s.other * 0.6,
        -s.other * 0.15,
        0,
        44,
      );
      return;
    case 'unfold':
    case 'wing':
    case 'loosen':
    case 'try-shake':
    case 'try-spin':
    case 'try-warm':
    case 'stays':
    case 'unfolded':
    case 'half': {
      if (s.kind === 'telescope' && s.other < 3 && s.port < -2) {
        eyeView(eye, s, share);
        return;
      }
      const wide = s.kind === 'station' ? 13.5 : 9;
      const out = key === 'unfolded' || key === 'half' ? 1 + 0.16 * soft(share) : 1;
      put(
        eye,
        s.there - wide * 0.62 * out,
        wide * 0.42 * out,
        wide * (0.72 - 0.06 * share) * out,
        s.there + wide * 0.02,
        -wide * 0.05,
        0,
        44,
      );
      return;
    }
    default:
      eyeView(eye, s, share);
  }
}

/** The eye of the telescope from the front, so that everybody sees its cover and the mirror. */
function eyeView(eye: Eye, s: Stand, share: number): void {
  put(
    eye,
    s.x - 4.6 + 0.35 * share,
    s.y + 0.95,
    s.z + 3.1 - 0.5 * share,
    s.x + 0.2,
    s.y - 0.1,
    s.z,
    42,
  );
}
