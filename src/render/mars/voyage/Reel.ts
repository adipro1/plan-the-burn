/** One view of a film. */
export interface Shot<Key extends string> {
  readonly key: Key;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
}

/** The clock of a film: which view it shows, and whether it waits for an answer. */
export class Reel<Key extends string, Take extends Shot<Key> = Shot<Key>> {
  shots: readonly Take[] = [];
  /** The second at which it waits for an answer, or Infinity. */
  asks = Infinity;
  seconds = 0;
  /** Seconds that never stop, for everything that flutters. */
  clock = 0;
  frozen = false;
  #told = false;
  #onAsk: (() => void) | undefined;
  #onEnd: (() => void) | undefined;
  /** Called once when the film waits for an answer, and once when it is over. */
  listen(onAsk?: () => void, onEnd?: () => void): void {
    this.#onAsk = onAsk;
    this.#onEnd = onEnd;
  }

  get lasts(): number {
    const last = this.shots.at(-1);
    return last ? last.start + last.lasts : 0;
  }
  /** The film as far as it is decided. It goes on where it is. */
  set(shots: readonly Take[], asks = Infinity): void {
    this.shots = shots;
    this.asks = asks;
    this.#told = false;
  }
  now(): { readonly shot: Take; readonly share: number; readonly since: number } {
    const shot = this.shots.findLast(({ start }) => start <= this.seconds) ?? this.shots[0];
    if (!shot) throw new Error('A film without a view.');
    const since = Math.max(0, this.seconds - shot.start);
    return { shot, since, share: Math.min(1, since / shot.lasts) };
  }
  /** Where a view begins, or null if this film does not have it. */
  find(key: Key): Take | null {
    return this.shots.find((one) => one.key === key) ?? null;
  }
  run(seconds: number): void {
    if (this.frozen) return;
    this.clock += seconds;
    this.seconds = Math.min(this.lasts, this.asks, this.seconds + seconds);
  }
  /** After the picture was drawn: says once that it waits or that it is over. */
  tell(): void {
    if (this.frozen || this.#told) return;
    if (this.seconds >= this.asks) {
      this.#told = true;
      this.#onAsk?.();
    } else if (this.seconds >= this.lasts) {
      this.#told = true;
      this.#onEnd?.();
    }
  }
  /** To the next question, to the last view, or out of it. */
  skip(): void {
    const last = this.shots.at(-1);
    if (this.asks < Infinity) this.seconds = this.asks;
    else if (last) this.seconds = this.seconds >= last.start ? this.lasts : last.start;
  }
  /** Stands still at one moment, for looking at it. */
  show(seconds: number): void {
    this.seconds = this.clock = seconds;
    this.frozen = true;
  }
}

/** Puts views one after the other. */
export function line<Key extends string>(
  ...parts: readonly (readonly [key: Key, lasts: number])[]
): Shot<Key>[] {
  let start = 0;
  return parts.map(([key, lasts]) => {
    const shot = { key, start, lasts };
    start += lasts;
    return shot;
  });
}

export const smooth = (from: number, to: number, x: number): number => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
export const mix = (a: number, b: number, s: number): number => a + (b - a) * s;
