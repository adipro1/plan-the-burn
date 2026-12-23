/** The four people who talk to the player. Each speaks only about their own field. */
export type Speaker = 'marlow' | 'reyes' | 'brandt' | 'lindqvist';

/** The moments in a flight at which somebody has something to say, and who that is. */
export const SPEAKERS = {
  arrival: 'marlow',
  retry: 'marlow',
  waiting: 'reyes',
  closed: 'reyes',
  'climbs-too-high': 'reyes',
  ignition: 'brandt',
  'ignition-back': 'brandt',
  cutoff: 'lindqvist',
  good: 'marlow',
  falls: 'reyes',
  'too-low': 'reyes',
  'too-high': 'brandt',
  briefing: 'marlow',
  'first-burn': 'reyes',
  'second-burn': 'reyes',
  'on-target': 'marlow',
  'on-target-down': 'marlow',
  'way-ahead': 'lindqvist',
  'job-good': 'marlow',
  'job-falls': 'marlow',
  'job-low': 'reyes',
  'job-high': 'reyes',
  'job-empty': 'brandt',
  'job-shallow': 'reyes',
} as const satisfies Record<string, Speaker>;

export type Moment = keyof typeof SPEAKERS;

export interface Call {
  readonly moment: Moment;
  readonly speaker: Speaker;
  readonly text: string;
}

/** A call stays at least this long before the next one replaces it, s. */
export const SHORTEST_CALL = 1.9;

/**
 * Decides which radio call is shown. There is never more than one, none is said twice in a
 * flight, and a new call waits until the one before could be read. Only the newest waits.
 */
export class Radio {
  #said = new Set<Moment>();
  #current: Call | null = null;
  #since = -Infinity;
  #next: Call | null = null;

  get current(): Call | null {
    return this.#current;
  }

  say(moment: Moment, text: string): void {
    if (this.#said.has(moment)) return;
    this.#said.add(moment);
    this.#next = { moment, speaker: SPEAKERS[moment], text };
  }

  /** Call this regularly with a running time in seconds. */
  update(now: number): Call | null {
    if (this.#next && (!this.#current || now - this.#since >= SHORTEST_CALL)) {
      this.#current = this.#next;
      this.#next = null;
      this.#since = now;
    }
    return this.#current;
  }

  /** Ends the call on the screen. Nothing that was said comes back. */
  clear(): void {
    this.#current = null;
    this.#next = null;
  }

  /** A new flight starts, so everything may be said again. */
  reset(): void {
    this.#said.clear();
    this.#current = null;
    this.#next = null;
    this.#since = -Infinity;
  }
}
