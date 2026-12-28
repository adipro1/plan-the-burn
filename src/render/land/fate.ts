import { type Ending, type Moment, TROUBLES } from '../../data/company/troubles.ts';
import type { AscentEvents } from '../../sim/ascent.ts';

/** What the dice and the player have made of a flight, as far as the picture needs it. */
export interface Fate {
  /** Key in the list of troubles, or null for a quiet flight. */
  readonly trouble: string | null;
  /** The player has decided. Until then nobody knows the end. */
  readonly answered: boolean;
  readonly ending: Ending;
  /** The hidden fault that shows, for what it does to the look of the satellite. */
  readonly fault: string | null;
}

export const QUIET: Fate = { trouble: null, answered: true, ending: 'signal', fault: null };

/** Seconds of flight from the question to the end of the rocket. */
const FUSE = 3.4;
/** Around the trouble the film runs slowly, however long the climb is. */
export const TENSE = 5;

/** Mission time at which the trouble shows, s. */
export function troubleAt(trouble: string | null, events: AscentEvents): number {
  const at = trouble === null ? undefined : TROUBLES[trouble]?.at;
  if (!at) return Infinity;
  const times: Readonly<Record<Moment, number>> = {
    low: 14,
    air: 57,
    hull: 96,
    fairing: events.fairing + 0.8,
    climb: events.fairing + 110,
    orbit: events.release + 7,
  };
  return times[at];
}

/** The rocket itself is gone, not only the satellite. */
export const isBlast = (ending: Ending): ending is 'fireball' | 'breakup' | 'burst' =>
  ending === 'fireball' || ending === 'breakup' || ending === 'burst';

/** Mission time at which the rocket bursts, or never. */
export const lossAt = ({ trouble, answered, ending }: Fate, events: AscentEvents): number =>
  answered && isBlast(ending) ? troubleAt(trouble, events) + FUSE : Infinity;
