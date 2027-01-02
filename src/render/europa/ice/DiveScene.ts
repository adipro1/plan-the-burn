import { Vector3, type WebGLRenderer } from 'three';
import { type Dive, PLACES, type Place } from '../../../game/company/europa/tour.ts';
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

/** Seconds until the radar begins. */
export const FALLS = 8.5;
const SKIMS = 6.5;
const ANSWERS = 3.4;
/** Seconds of flight at which it begins, skims, and comes near. */
const [START, NEAR] = [-2900, -130];
const SUN = new Vector3(-0.4, 0.25, 0.88).normalize();
/** Half of Jupiter's width in the sky of Europa, radians: 69,911 km at 670,900 km. */
const JUPITER = 0.1044;

/** Camera views: from behind for the fall, from the side, from above, and from ahead. */
const VIEWS = {
  far: { yaw: 3, horizon: 0.5, fov: 21.5, far: 138, x: -0.5, y: -0.44 },
  behind: { yaw: 16, horizon: 0.3, fov: 46, far: 46, x: -0.3, y: 0.1 },
  behindLow: { yaw: 12, horizon: 0.36, fov: 54, far: 42, x: -0.26, y: 0.14 },
  beside: { yaw: -34, horizon: 0.42, fov: 50, far: 45, x: 0.24, y: 0.16 },
  besideEnd: { yaw: -50, horizon: 0.5, fov: 52, far: 42, x: 0.14, y: 0.06 },
  over: { yaw: -14, horizon: 0.96, fov: 58, far: 43, x: -0.18, y: -0.02 },
  overEnd: { yaw: 20, horizon: 0.5, fov: 54, far: 38, x: -0.28, y: -0.08 },
  ahead: { yaw: -158, horizon: 0.2, fov: 46, far: 50, x: 0.3, y: 0.24 },
  aheadEnd: { yaw: -140, horizon: 0.06, fov: 42, far: 37, x: 0.16, y: 0.3 },
  close: { yaw: -136, horizon: -0.3, fov: 36, far: 34, x: 0.02, y: 0.34 },
  closeEnd: { yaw: -124, horizon: -0.42, fov: 34, far: 31, x: 0.02, y: 0.36 },
} satisfies Record<string, View>;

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

  constructor(kit: WayKit, place: Place, low: boolean) {
    const over = jupiterOver(place);
    // Seen from high above, and a bit beside the way, so that both balls fit into the first view.
    const up = 0.07 + Math.max(-0.06, Math.min(0.06, over * 0.15));
    super(kit, {
      moon: 'europa',
      ground: PLACES[place].kind,
      radius: EUROPA.radius,
      sun: SUN,
      jupiter: new Vector3(Math.cos(up), Math.sin(up), 0.12).normalize(),
      wide: JUPITER,
    });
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

  #set(dive: Dive | null, asks: boolean, saves: number): void {
    const answers = asks || (dive !== null && dive.trouble !== null);
    const middle = FALLS + SKIMS;
    const extra = answers ? ANSWERS : 0;
    this.reel.set(
      line<DiveBeat>(
        ['falls', FALLS],
        ['skims', SKIMS],
        ...(answers ? [['answers', ANSWERS] as const] : []),
        ['lowest', 8.5],
        ['leaves', 6],
        ['saves', saves],
      ),
      asks ? middle : Infinity,
    );
    const fast = this.#fast;
    const near = -fast * 4.6;
    this.#knots = [
      { at: FALLS, t: NEAR, fast: 46 },
      { at: middle, t: answers ? near - fast * 1.6 : near, fast: answers ? 2.5 : fast },
      ...(answers ? [{ at: middle + extra, t: near, fast }] : []),
      { at: middle + extra + 8.5, t: fast * 4.2, fast: fast * 1.15 },
      { at: middle + extra + 14.5, t: 270, fast: 46 },
      { at: middle + extra + 22, t: 690, fast: 60 },
    ];
    this.#answers = answers;
  }
  /** Waits for an answer in the middle, or goes on with what came of it. `saves`: seconds of the end. */
  tell(dive: Dive | null, asks: boolean, saves = 6): void {
    this.#set(dive, asks, saves);
  }

  /** Second of the flight that the film shows. */
  #time(): number {
    const { seconds, clock } = this.reel;
    const middle = FALLS + SKIMS;
    if (seconds < FALLS) return START * Math.exp((Math.log(NEAR / START) * seconds) / FALLS);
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
    const end: View = this.#low ? VIEWS.behindLow : VIEWS.behind;
    if (beat === 'falls') blend(view, VIEWS.far, end, share ** 1.5 * (1.9 - 0.9 * share));
    else if (beat === 'skims') blend(view, end, VIEWS.beside, s);
    else if (beat === 'answers') blend(view, VIEWS.beside, VIEWS.besideEnd, s);
    else if (beat === 'lowest') blend(view, VIEWS.over, VIEWS.overEnd, s);
    else if (beat === 'leaves') blend(view, VIEWS.ahead, VIEWS.aheadEnd, s);
    else blend(view, VIEWS.close, VIEWS.closeEnd, s);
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
