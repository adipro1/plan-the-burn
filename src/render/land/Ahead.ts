/**
 * Work in small steps: it may stop wherever it yields and go on in a later picture. Where it yields
 * 'wait' it always does.
 */
export type Steps<Result = void> = Generator<'wait' | undefined, Result, void>;

/** Does all of it at once. */
export function finish<Result>(steps: Steps<Result>): Result {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** Prepares what will be needed soon, a little in every picture, so that no picture comes late. */
export class Ahead {
  readonly #work: Steps[] = [];

  add(steps: Steps): void {
    this.#work.push(steps);
  }

  get busy(): boolean {
    return this.#work.length > 0;
  }

  /** Goes on for about so long, ms. */
  run(time: number): void {
    const until = performance.now() + time;
    for (let steps = this.#work[0]; steps; steps = this.#work[0]) {
      for (let next = steps.next(); !next.done; next = steps.next())
        if (next.value === 'wait' || performance.now() >= until) return;
      this.#work.shift();
    }
  }
}
