import type { Smoothness } from '../../state/landStore.ts';

/** Longer gaps than this usual that the page was hidden or the laptop slept, ms. */
const GAP = 1000;

/** Notes how long every picture was on the screen. */
export class FrameMeter {
  #times: number[] = [];

  add(ms: number): void {
    if (ms < GAP) this.#times.push(ms);
  }
  clear(): void {
    this.#times = [];
  }
  get count(): number {
    return this.#times.length;
  }

  result(): Smoothness | null {
    const { length } = this.#times;
    if (length < 30) return null;
    const total = this.#times.reduce((a, b) => a + b, 0);
    const slow = this.#times
      .toSorted((a, b) => b - a)
      .slice(0, Math.max(1, Math.round(length / 100)));
    return {
      average: (1000 * length) / total,
      slowest: (1000 * slow.length) / slow.reduce((a, b) => a + b, 0),
    };
  }
}

/** Steps of detail: sharpness of the whole picture, of the planet behind the rocket, and grass. */
export const STEPS = [
  { screen: 0.55, planet: 0.45, grass: 0.35 },
  { screen: 0.67, planet: 0.5, grass: 0.5 },
  { screen: 0.8, planet: 0.55, grass: 0.8 },
  { screen: 1, planet: 0.6, grass: 1 },
  { screen: 1.5, planet: 0.7, grass: 1 },
] as const;

/** Chooses the step of detail that this graphics chip can draw without stuttering. */
export class Governor {
  step = 2;
  #times: number[] = [];
  #good = 0;
  /** A step that was too much is tried again only after a long time. */
  #ceiling: number = STEPS.length - 1;
  #patience = 0;

  /** Returns true when the step has changed. */
  add(ms: number, lowest: number, highest: number): boolean {
    const before = this.step;
    this.step = Math.min(highest, Math.max(lowest, this.step));
    if (this.step !== before) return true;
    this.#times.push(ms);
    if (this.#times.length < 30) return false;
    // The middle one of 30 pictures: a single hitch does not cost any sharpness.
    const usual = this.#times.toSorted((a, b) => a - b)[15] ?? 0;
    this.#times = [];
    if (usual > 18.6 && this.step > lowest) {
      this.#ceiling = this.step - 1;
      this.#patience = 0;
      this.#good = 0;
      this.step--;
      return true;
    }
    this.#good = usual < 17.4 ? this.#good + 1 : 0;
    if (++this.#patience > 120) {
      this.#patience = 0;
      this.#ceiling = Math.min(STEPS.length - 1, this.#ceiling + 1);
    }
    if (this.#good >= 6 && this.step < Math.min(highest, this.#ceiling)) {
      this.#good = 0;
      this.step++;
      return true;
    }
    return false;
  }
}
