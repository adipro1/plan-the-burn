import { Vector3, type WebGLRenderer } from 'three';
import { type Dive, PLACES, PLACE_KEYS, type Place } from '../../../game/company/europa/tour.ts';
import type { Screen } from '../../land/Screen.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import type { WayKit } from '../way/WayFilm.ts';
import { IceFilm, type View, blend } from './IceFilm.ts';
import { EUROPA, HEIGHTS, type Knot, flyby, jupiterOver, passAt, through } from './flyby.ts';

/** It falls, it skims, it may get into trouble, it is lowest, it leaves, and the finds are saved. */
export type DiveBeat = 'falls' | 'skims' | 'answers' | 'lowest' | 'leaves' | 'saves';
export interface DiveNow {
  beat: DiveBeat;
  share: number;
  /** km over the ground, and km/s. */
  height: number;
  speed: number;
  /** 0 to 1: how near to the lowest point. */
  close: number;
  /** Seconds that the question has been waiting. */
  waits: number;
}

const ANSWERS = 3.4;
/** Seconds of flight at which it begins, skims, and comes near. */
const [START, NEAR] = [-2900, -130];
const SUN = new Vector3(-0.4, 0.25, 0.88).normalize();
/** Half of Jupiter's width in the sky of Europa, radians: 69,911 km at 670,900 km. */
const JUPITER = 0.1044;

/** From where a dive is seen: two views for each part of it. `lower` is the second one of a low dive. */
interface Eyes {
  readonly falls: readonly [View, View];
  readonly lower: View;
  readonly beside: readonly [View, View];
  readonly lowest: readonly [View, View];
  readonly leaves: readonly [View, View];
  readonly saves: readonly [View, View];
}
/** Jupiter behind the ice. Then from the right, against the Sun. Then from so near that one could touch it. */
const EYES: readonly Eyes[] = [
  {
    falls: [
      { yaw: 3, horizon: 0.5, fov: 21.5, far: 138, x: -0.5, y: -0.44 },
      { yaw: 16, horizon: 0.3, fov: 46, far: 46, x: -0.3, y: 0.1 },
    ],
    lower: { yaw: 12, horizon: 0.36, fov: 54, far: 42, x: -0.26, y: 0.14 },
    beside: [
      { yaw: -34, horizon: 0.42, fov: 50, far: 45, x: 0.24, y: 0.16 },
      { yaw: -50, horizon: 0.5, fov: 52, far: 42, x: 0.14, y: 0.06 },
    ],
    lowest: [
      { yaw: -14, horizon: 0.96, fov: 58, far: 43, x: -0.18, y: -0.02 },
      { yaw: 20, horizon: 0.5, fov: 54, far: 38, x: -0.28, y: -0.08 },
    ],
    leaves: [
      { yaw: -158, horizon: 0.2, fov: 46, far: 50, x: 0.3, y: 0.24 },
      { yaw: -140, horizon: 0.06, fov: 42, far: 37, x: 0.16, y: 0.3 },
    ],
    saves: [
      { yaw: -136, horizon: -0.3, fov: 36, far: 34, x: 0.02, y: 0.34 },
      { yaw: -124, horizon: -0.42, fov: 34, far: 31, x: 0.02, y: 0.36 },
    ],
  },
  {
    falls: [
      { yaw: 92, horizon: 0.3, fov: 34, far: 84, x: -0.42, y: -0.1 },
      { yaw: 64, horizon: 0.3, fov: 48, far: 46, x: -0.26, y: 0.14 },
    ],
    lower: { yaw: 58, horizon: 0.36, fov: 54, far: 42, x: -0.24, y: 0.14 },
    beside: [
      { yaw: 118, horizon: 0.36, fov: 50, far: 46, x: -0.22, y: 0.2 },
      { yaw: 134, horizon: 0.42, fov: 50, far: 42, x: -0.12, y: 0.1 },
    ],
    lowest: [
      { yaw: 4, horizon: 2.5, fov: 58, far: 50, x: 0.04, y: 0.16 },
      { yaw: 24, horizon: 1.25, fov: 56, far: 42, x: 0.24, y: 0.02 },
    ],
    leaves: [
      { yaw: 128, horizon: -0.5, fov: 62, far: 40, x: 0.34, y: -0.06 },
      { yaw: 126, horizon: -0.82, fov: 60, far: 36, x: 0.26, y: -0.04 },
    ],
    saves: [
      { yaw: 66, horizon: -0.34, fov: 34, far: 56, x: 0.08, y: 0.34 },
      { yaw: 58, horizon: -0.44, fov: 32, far: 54, x: 0.04, y: 0.36 },
    ],
  },
  {
    falls: [
      { yaw: -30, horizon: 0.06, fov: 36, far: 17, x: 0.5, y: -0.16 },
      { yaw: -22, horizon: 0.34, fov: 46, far: 42, x: 0.28, y: 0.1 },
    ],
    lower: { yaw: -16, horizon: 0.4, fov: 54, far: 40, x: 0.26, y: 0.12 },
    beside: [
      { yaw: -82, horizon: 0.44, fov: 50, far: 46, x: 0.22, y: 0.18 },
      { yaw: -104, horizon: 0.5, fov: 52, far: 42, x: 0.16, y: 0.08 },
    ],
    lowest: [
      { yaw: -176, horizon: 0.72, fov: 58, far: 44, x: 0.16, y: 0.04 },
      { yaw: -148, horizon: 0.5, fov: 54, far: 38, x: 0.24, y: -0.04 },
    ],
    leaves: [
      { yaw: 24, horizon: 0.3, fov: 42, far: 52, x: -0.3, y: 0.1 },
      { yaw: 8, horizon: -0.1, fov: 30, far: 62, x: -0.42, y: 0.02 },
    ],
    saves: [
      { yaw: 6, horizon: -0.3, fov: 27, far: 70, x: -0.4, y: 0.24 },
      { yaw: 3, horizon: -0.38, fov: 24, far: 74, x: -0.36, y: 0.28 },
    ],
  },
];

/** When a question comes: still high up, between the two, or right over the ice. */
type Moment = 'early' | 'middle' | 'late';
const MOMENTS: readonly Moment[] = ['middle', 'late', 'early'];
/** Seconds of each part. Whoever has seen two dives does not need all of it again. */
const LONG = { falls: 8.5, skims: 6.5, lowest: 8.5, leaves: 6 } as const;
const SHORT = { falls: 5.5, skims: 4.5, lowest: 6, leaves: 4 } as const;

export class DiveScene extends IceFilm<DiveBeat> {
  readonly now: DiveNow = { beat: 'falls', share: 0, height: 0, speed: 0, close: 0, waits: 0 };
  readonly #pass;
  readonly #low: boolean;
  /** Seconds of film for one of flight where it is lowest. */
  readonly #fast: number;
  #knots: readonly Knot[] = [];
  #answers = false;
  #waited = 0;
  #last = { clock: 0, t: 0 };

  readonly #eyes: Eyes;
  readonly #moment: Moment;
  readonly #lasts: { falls: number; skims: number; lowest: number; leaves: number };
  /** Second at which a question comes. */
  #middle = 0;

  /** `number` from 1. With the place it says how this dive is seen, and when something happens. */
  constructor(kit: WayKit, place: Place, low: boolean, number: number) {
    const over = jupiterOver(place);
    const turn = number + PLACE_KEYS.indexOf(place);
    // Seen from high above, and a bit beside the way, so that both balls fit into the first view.
    const up = 0.07 + Math.max(-0.06, Math.min(0.06, over * 0.15));
    const jupiter = new Vector3(Math.cos(up), Math.sin(up), 0.12).normalize();
    super(kit, {
      moon: 'europa',
      ground: PLACES[place].kind,
      radius: EUROPA.radius,
      sun: SUN,
      jupiter,
      wide: JUPITER,
      // Not on every dive, so that it stays something to find.
      ...(turn % 2 === 0 ? { io: new Vector3(1, up + 0.075, -0.055).normalize() } : {}),
    });
    this.#eyes = EYES[(number - 1) % 3] ?? EYES[0]!;
    this.#moment = MOMENTS[turn % 3] ?? 'middle';
    this.#lasts = { ...(number > 2 ? SHORT : LONG) };
    if (this.#moment === 'late') {
      this.#lasts.skims += 2;
      this.#lasts.lowest -= 1.5;
    }
    const [north, east] = PLACES[place].at;
    this.ice.place(north / 57.3, east / 57.3, 0);
    // Every place of a kind has another part of the ground. The long crack always lies below.
    const kind = PLACES[place].kind;
    this.ice.from.set(40 + ((north * 7 + east * 3) % 200), kind === 'crack' ? 73 : 62);
    this.#low = low;
    this.#pass = flyby(low ? HEIGHTS.low : HEIGHTS.high);
    this.#fast = low ? 7 : 11;
    this.ship.turnWings(0.5);
    this.ship.dish.rotation.set(0.3, 0, -0.4);
    this.#set(null, false, 6);
  }

  /** Second at which the radar begins to draw. */
  get draws(): number {
    return this.#lasts.falls;
  }

  #set(dive: Dive | null, asks: boolean, saves: number): void {
    const answers = asks || (dive !== null && dive.trouble !== null);
    const early = this.#moment === 'early';
    const { falls, skims, lowest, leaves } = this.#lasts;
    const middle = (this.#middle = early ? falls : falls + skims);
    const answered = answers ? [['answers', ANSWERS] as const] : [];
    this.reel.set(
      line<DiveBeat>(
        ['falls', falls],
        ...(early ? answered : []),
        ['skims', skims],
        ...(early ? [] : answered),
        ['lowest', lowest],
        ['leaves', leaves],
        ['saves', saves],
      ),
      asks ? middle : Infinity,
    );
    const fast = this.#fast;
    const near = -fast * (this.#moment === 'late' ? 2.6 : 4.6);
    const down = falls + skims + (answers ? ANSWERS : 0);
    const knots: Knot[] = [{ at: falls, t: NEAR, fast: early && answers ? 5 : 300 / skims }];
    if (answers && early) knots.push({ at: middle + ANSWERS, t: NEAR + 24, fast: 12 });
    else if (answers) knots.push({ at: middle, t: near - fast * 1.6, fast: 2.5 });
    knots.push(
      { at: down, t: near, fast },
      { at: down + lowest, t: near + lowest * fast * 1.035, fast: fast * 1.15 },
      { at: down + lowest + leaves, t: 270, fast: 46 },
      { at: down + lowest + leaves + 7.5, t: 690, fast: 60 },
    );
    this.#knots = knots;
    this.#answers = answers;
  }
  /** Waits for an answer in the middle, or goes on with what came of it. `saves`: seconds of the end. */
  tell(dive: Dive | null, asks: boolean, saves = 6): void {
    this.#set(dive, asks, saves);
  }

  /** Second of the flight that the film shows. */
  #time(): number {
    const { seconds, clock } = this.reel;
    const middle = this.#middle;
    const { falls } = this.#lasts;
    if (seconds < falls) return START * Math.exp((Math.log(NEAR / START) * seconds) / falls);
    const t = through(this.#knots, seconds);
    if (!this.#answers) return t;
    // While the question waits, the ice still creeps by. Afterwards the film makes up for it.
    if (seconds >= this.reel.asks) this.#waited += Math.max(0, clock - this.#last.clock);
    this.now.waits = this.#waited;
    const crept = this.#fast * 1.5 * (1 - Math.exp(-this.#waited / 9));
    return t + crept * (1 - smooth(middle, middle + ANSWERS, seconds));
  }

  #view(beat: DiveBeat, share: number): void {
    const s = smooth(0, 1, share);
    const { view } = this.sight;
    const { falls, lower, beside, lowest, leaves, saves } = this.#eyes;
    const end = this.#low ? lower : falls[1];
    if (beat === 'falls') blend(view, falls[0], end, share ** 1.5 * (1.9 - 0.9 * share));
    else if (this.#moment === 'early' && beat === 'answers') blend(view, end, end, 0);
    else if (beat === 'skims') blend(view, end, beside[0], s);
    else if (beat === 'answers') blend(view, beside[0], beside[1], s);
    else if (beat === 'lowest') blend(view, lowest[0], lowest[1], s);
    else if (beat === 'leaves') blend(view, leaves[0], leaves[1], s);
    else blend(view, saves[0], saves[1], s);
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { now, reel, ice } = this;
    const { shot, share } = reel.now();
    const t = this.#time();
    const state = passAt(this.#pass, t);
    const far = Math.hypot(state.x, state.y);
    const high = far - EUROPA.radius;
    now.beat = shot.key;
    now.share = share;
    now.height = high;
    now.speed = Math.hypot(state.vx, state.vy);
    now.close = Math.exp(-((t / (this.#fast * 5)) ** 2));
    // Everything that goes by while the picture is open gets a little soft.
    const passed = reel.clock - this.#last.clock;
    const runs = passed > 0 && passed < 0.2 ? (Math.abs(t - this.#last.t) / passed) * FAST_BLUR : 0;
    this.#last.clock = reel.clock;
    this.#last.t = t;
    ice.set('runs', runs);
    ice.set('near', 1 - smooth(900, 3200, high));
    const over = Math.atan2(state.x, state.y);
    screen.begin(gl, true);
    const { sight } = this;
    sight.x = state.x;
    sight.y = state.y;
    // It looks where it flies, and beside the ground it keeps its tools down.
    sight.lean = -over * (1 - smooth(200, 760, Math.abs(t)));
    this.#view(shot.key, share);
    sight.below = Math.min(1, (EUROPA.radius / far) ** 2 * 1.1) * (t > 300 ? 0.5 : 1);
    sight.power = mix(2.05, 1.1, smooth(300, 6200, high));
    sight.shake = (this.#low ? 1 : 0.35) * now.close;
    this.show(gl, screen);
    screen.end(gl);
  }
}
/** km/s, and the part of a second that the picture is open. */
const FAST_BLUR = 4.5 / 110;
