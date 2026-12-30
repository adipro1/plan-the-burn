import type { Smoothness } from '../../state/landStore.ts';

/** Longer gaps than this usual that the page was hidden or the laptop slept, ms. */
const GAP = 1000;
/** So many pictures are remembered. A whole launch is about 5500. */
const MOST = 12_000;

/** Notes how long every picture was on the screen, and which view it showed. */
export class FrameMeter {
  // Made once, so that measuring does not leave rubbish to clear away during a flight.
  readonly #times = new Float64Array(MOST);
  readonly #views = new Uint8Array(MOST);
  readonly #names: string[] = [];
  #count = 0;

  add(ms: number, view = ''): void {
    if (ms >= GAP || this.#count >= MOST) return;
    let k = this.#names.indexOf(view);
    if (k < 0) k = this.#names.push(view) - 1;
    this.#times[this.#count] = ms;
    this.#views[this.#count] = k;
    this.#count++;
  }
  clear(): void {
    this.#count = 0;
    this.#names.length = 0;
  }
  get count(): number {
    return this.#count;
  }

  result(): Smoothness | null {
    const length = this.#count;
    if (length < 30) return null;
    const times = this.#times.subarray(0, length);
    const total = times.reduce((a, b) => a + b, 0);
    const slow = times.toSorted((a, b) => b - a).subarray(0, Math.max(1, Math.round(length / 100)));
    return {
      average: (1000 * length) / total,
      slowest: (1000 * slow.length) / slow.reduce((a, b) => a + b, 0),
    };
  }

  /** The views with the longest pictures, worst first: how often a picture came late, and the longest. */
  worst(): { view: string; late: number; longest: number }[] {
    const views = this.#names.map((view) => ({ view, late: 0, longest: 0 }));
    for (let i = 0; i < this.#count; i++) {
      const here = views[this.#views[i] ?? 0];
      const ms = this.#times[i] ?? 0;
      if (!here) continue;
      if (ms > 25) here.late++;
      here.longest = Math.max(here.longest, ms);
    }
    return views
      .filter(({ late }) => late > 0)
      .toSorted((a, b) => b.late - a.late)
      .slice(0, 4);
  }
}

/**
 * Steps of detail. `screen` (the land), `space` (the rocket in space)
 * and `planet` (the globe behind it) are shares of the screen's own pixels in each direction,
 * whatever size the browser gives to a pixel. `grass` is the share of the tufts.
 */
export const STEPS = [
  { screen: 0.62, space: 0.8, planet: 0.4, grass: 0.35 },
  { screen: 0.7, space: 0.9, planet: 0.45, grass: 0.5 },
  { screen: 0.8, space: 1, planet: 0.5, grass: 0.8 },
  { screen: 0.9, space: 1, planet: 0.55, grass: 1 },
  { screen: 1, space: 1, planet: 0.65, grass: 1 },
] as const;

/** The graphics chip may work this long on a picture and still have some room, ms. */
const ROOM = 13.5;

/** Below so many ms for a picture the graphics chip has plenty of time left, ms. */
const IDLE = 6;

/** Chooses the step of detail that this graphics chip can draw without stuttering. */
export class Governor {
  step = 2;
  /** So many of 30 pictures may come late. Without it only the usual picture counts. */
  readonly #late: number;
  #times: number[] = [];
  #good = 0;
  /** A step that was too much is tried again only after a long time. */
  #ceiling: number = STEPS.length - 1;
  #patience = 0;
  #bad = 0;

  constructor(late = Infinity) {
    this.#late = late;
  }

  /**
   * Returns true when the step has changed. `work` is how long the graphics chip itself needs for
   * a picture, ms, or 0 when the browser does not tell.
   */
  add(ms: number, lowest: number, highest: number, work = 0): boolean {
    const before = this.step;
    this.step = Math.min(highest, Math.max(lowest, this.step));
    if (this.step !== before) return true;
    this.#times.push(ms);
    if (this.#times.length < 30) return false;
    // The middle one of 30 pictures: a single hitch does not cost any sharpness.
    const usual = this.#times.toSorted((a, b) => a - b)[15] ?? 0;
    // A chip that is only just too slow misses every third picture, and the usual one looks fine.
    const late = this.#times.filter((one) => one > 25).length > this.#late;
    this.#times.length = 0;
    // A chip that is hardly busy is not what holds the pictures up: fewer dots would not help then.
    const idle = work > 0 && work < IDLE;
    this.#bad = (usual > 18.6 || late) && !idle ? this.#bad + 1 : 0;
    // One slow half second can be a building that appears. Only a lasting one costs sharpness.
    if (this.#bad >= 2 && this.step > lowest) {
      this.#bad = 0;
      this.#ceiling = this.step - 1;
      this.#patience = 0;
      this.#good = 0;
      this.step--;
      return true;
    }
    this.#good = usual < 17.4 && !late ? this.#good + 1 : 0;
    if (++this.#patience > 120) {
      this.#patience = 0;
      this.#ceiling = Math.min(STEPS.length - 1, this.#ceiling + 1);
    }
    if (this.#good >= 6 && this.step < Math.min(highest, this.#ceiling)) {
      // The work grows with the number of pixels, so a step that will not fit is not tried at once.
      // But a chip with little to do also slows down and then looks busy. After ten smooth
      // seconds the step is tried all the same, and taken back if it does not work out.
      const more = (STEPS[this.step + 1]?.screen ?? 1) / (STEPS[this.step]?.screen ?? 1);
      if (work * more * more > ROOM && this.#good < 20) return false;
      this.#good = 0;
      this.step++;
      return true;
    }
    return false;
  }
}

interface TimerExtension {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

/** Asks the graphics chip how long it works on a picture. Chrome and Edge tell, others may not. */
export class ChipClock {
  readonly #gl: WebGL2RenderingContext;
  readonly #timer: TimerExtension | null;
  #query: WebGLQuery | null = null;
  #open = false;
  #wait = 0;
  /** Smoothed, ms. 0 as long as nothing is known. */
  ms = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.#gl = gl;
    this.#timer = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension | null;
  }

  begin(): void {
    const gl = this.#gl;
    if (!this.#timer) return;
    if (this.#query) {
      if (!gl.getQueryParameter(this.#query, gl.QUERY_RESULT_AVAILABLE)) return;
      const ns: unknown = gl.getQueryParameter(this.#query, gl.QUERY_RESULT);
      const broken: unknown = gl.getParameter(this.#timer.GPU_DISJOINT_EXT);
      if (typeof ns === 'number' && ns > 0 && broken !== true) {
        const ms = ns / 1e6;
        this.ms = this.ms ? this.ms + (ms - this.ms) * 0.3 : ms;
      }
      gl.deleteQuery(this.#query);
      this.#query = null;
      // A look every few pictures is enough.
      this.#wait = 6;
    }
    if (this.#wait-- > 0) return;
    this.#query = gl.createQuery();
    if (!this.#query) return;
    gl.beginQuery(this.#timer.TIME_ELAPSED_EXT, this.#query);
    this.#open = true;
  }
  end(): void {
    if (!this.#open || !this.#timer) return;
    this.#gl.endQuery(this.#timer.TIME_ELAPSED_EXT);
    this.#open = false;
  }
}
