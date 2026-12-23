import type { Outcome, TestKind } from '../../game/company/state.ts';

/** How a flight ends, for the eye and the ear. */
export type Ending =
  | 'signal'
  | 'weak'
  | 'silence'
  /** The satellite turns head over heels and never points its antenna home. */
  | 'tumble'
  /** The rocket bursts low over the bay. */
  | 'fireball'
  /** The air tears it apart, high up. */
  | 'breakup'
  /** The upper engine bursts where there is no air and no sound. */
  | 'burst';

/** The moment of the flight in which it happens. */
export type Moment = 'low' | 'air' | 'hull' | 'fairing' | 'climb' | 'orbit';

export interface Choice {
  readonly key: string;
  /** Chance of the good end, before the crew, the tests and the luck of the day change it. */
  readonly chance: number;
  readonly good: Outcome;
  readonly bad: Outcome;
  /** How a lost flight ends after this choice. */
  readonly ending?: Ending;
}

export interface Trouble {
  /** `fault`: a hidden fault of the satellite shows. `rocket`: the rented rocket. `scare`: nothing. */
  readonly from: 'fault' | 'rocket' | 'scare';
  readonly at: Moment;
  /** The hidden faults that look like this. */
  readonly faults?: readonly string[];
  /** What was broken on the rocket. */
  readonly cause?: string;
  /** A test of the satellite that makes it sturdier against this. */
  readonly helps?: TestKind;
  readonly choices: readonly Choice[];
  /** What happens if nobody decides. */
  readonly idle: Omit<Choice, 'key'>;
}

const full = (key: string, chance: number, bad: Outcome, ending?: Ending): Choice => ({
  key,
  chance,
  good: 'success',
  bad,
  ...(ending && { ending }),
});
/** Gives up a part of the result to keep the rest. */
const safe = (key: string, chance: number, ending?: Ending): Choice => ({
  key,
  chance,
  good: 'partial',
  bad: 'lost',
  ...(ending && { ending }),
});
const idle = (chance: number, bad: Outcome, ending?: Ending): Omit<Choice, 'key'> => ({
  chance,
  good: 'success',
  bad,
  ...(ending && { ending }),
});

export const TROUBLES: Readonly<Record<string, Trouble>> = {
  // The rented rocket.
  'engine-pressure': {
    from: 'rocket',
    at: 'low',
    cause: 'cracked-pipe',
    choices: [
      full('shut', 0.95, 'lost', 'fireball'),
      full('push', 0.76, 'lost', 'fireball'),
      safe('throttle', 0.97, 'fireball'),
    ],
    idle: idle(0.55, 'lost', 'fireball'),
  },
  shaking: {
    from: 'rocket',
    at: 'air',
    cause: 'loose-strut',
    helps: 'shaking',
    choices: [
      full('soften', 0.94, 'lost', 'breakup'),
      full('push', 0.79, 'lost', 'breakup'),
      safe('crawl', 0.97, 'breakup'),
    ],
    idle: idle(0.58, 'lost', 'breakup'),
  },
  'stuck-shell': {
    from: 'rocket',
    at: 'fairing',
    cause: 'dead-bolt',
    choices: [full('fire', 0.94, 'lost', 'tumble'), full('swing', 0.82, 'lost', 'tumble')],
    idle: idle(0.6, 'lost', 'tumble'),
  },
  'rough-engine': {
    from: 'rocket',
    at: 'climb',
    cause: 'bad-injector',
    choices: [
      full('restart', 0.93, 'lost', 'burst'),
      full('push', 0.77, 'lost', 'burst'),
      safe('gentle', 0.97, 'burst'),
    ],
    idle: idle(0.57, 'lost', 'burst'),
  },

  // Nothing is wrong, but nobody knows that yet. Keeping calm always works.
  gauge: {
    from: 'scare',
    at: 'low',
    choices: [full('trust', 1, 'success'), full('shut', 0.88, 'partial')],
    idle: idle(1, 'success'),
  },
  blackout: {
    from: 'scare',
    at: 'hull',
    choices: [full('wait', 1, 'success'), full('switch', 0.9, 'partial')],
    idle: idle(1, 'success'),
  },
  slosh: {
    from: 'scare',
    at: 'climb',
    choices: [full('let', 1, 'success'), full('steer', 0.88, 'partial')],
    idle: idle(1, 'success'),
  },
  'late-call': {
    from: 'scare',
    at: 'orbit',
    choices: [full('wait', 1, 'success'), full('restart', 0.9, 'partial')],
    idle: idle(1, 'success'),
  },

  // A hidden fault of the satellite shows, and sometimes it can still be saved.
  'no-answer': {
    from: 'fault',
    at: 'orbit',
    faults: ['loose-plug', 'loose-cable', 'computer-crash'],
    choices: [full('restart', 0.24, 'lost', 'silence'), safe('orbit', 0.45, 'silence')],
    idle: idle(0.08, 'lost', 'silence'),
  },
  'hot-radio': {
    from: 'fault',
    at: 'orbit',
    faults: ['hot-radio'],
    choices: [full('shade', 0.26, 'lost', 'silence'), safe('whisper', 0.5, 'silence')],
    idle: idle(0.06, 'lost', 'silence'),
  },
  'stuck-wing': {
    from: 'fault',
    at: 'orbit',
    faults: ['stuck-panel'],
    choices: [
      full('sun', 0.22, 'partial'),
      full('spin', 0.42, 'lost', 'tumble'),
      { key: 'leave', chance: 1, good: 'partial', bad: 'partial' },
    ],
    idle: idle(0.03, 'partial'),
  },
  spinning: {
    from: 'fault',
    at: 'orbit',
    faults: ['lost-direction'],
    choices: [full('magnets', 0.22, 'partial'), full('kick', 0.42, 'lost', 'tumble')],
    idle: idle(0.03, 'partial'),
  },
  blurry: {
    from: 'fault',
    at: 'orbit',
    faults: ['foggy-lens', 'shifted-lens'],
    choices: [
      full('bake', 0.24, 'partial'),
      full('refocus', 0.2, 'partial'),
      { key: 'art', chance: 1, good: 'partial', bad: 'partial' },
    ],
    idle: idle(0.03, 'partial'),
  },
  cold: {
    from: 'fault',
    at: 'orbit',
    faults: ['cold-battery'],
    choices: [full('sun', 0.24, 'partial'), full('heater', 0.2, 'partial')],
    idle: idle(0.03, 'partial'),
  },
  rattle: {
    from: 'fault',
    at: 'orbit',
    faults: ['loose-screws', 'noisy-receiver', 'stiff-joint'],
    choices: [
      full('shake', 0.24, 'partial'),
      { key: 'leave', chance: 1, good: 'partial', bad: 'partial' },
    ],
    idle: idle(0.03, 'partial'),
  },
  'cold-engine': {
    from: 'fault',
    at: 'orbit',
    faults: ['frozen-valve', 'cracked-nozzle', 'leaking-tank'],
    choices: [full('warm', 0.24, 'lost', 'silence'), safe('drift', 0.45, 'silence')],
    idle: idle(0.05, 'lost', 'silence'),
  },
};

/** What was broken, for every loss that has a story: the three parts that the crew suspects. */
export interface Case {
  readonly suspects: readonly [string, string, string];
  readonly guilty: string;
  /** Where the readings go wrong: while it shook, in the cold, in the heat, or on its own. */
  readonly trace: 'jump' | 'heat' | 'cold' | 'sink' | 'wobble' | 'spike';
  /** What helps the next time. */
  readonly cure: TestKind | 'crew';
}

export const CASES: Readonly<Record<string, Case>> = {
  'loose-cable': {
    suspects: ['battery', 'radio', 'computer'],
    guilty: 'battery',
    trace: 'jump',
    cure: 'shaking',
  },
  'loose-plug': {
    suspects: ['battery', 'radio', 'panels'],
    guilty: 'radio',
    trace: 'jump',
    cure: 'shaking',
  },
  'hot-radio': {
    suspects: ['radio', 'panels', 'battery'],
    guilty: 'radio',
    trace: 'heat',
    cure: 'vacuum',
  },
  'computer-crash': {
    suspects: ['radio', 'computer', 'battery'],
    guilty: 'computer',
    trace: 'heat',
    cure: 'vacuum',
  },
  'stuck-panel': {
    suspects: ['computer', 'panels', 'battery'],
    guilty: 'panels',
    trace: 'sink',
    cure: 'shaking',
  },
  'lost-direction': {
    suspects: ['steering', 'radio', 'panels'],
    guilty: 'steering',
    trace: 'wobble',
    cure: 'shaking',
  },
  'broken-cargo': {
    suspects: ['cargo', 'battery', 'panels'],
    guilty: 'cargo',
    trace: 'jump',
    cure: 'shaking',
  },
  'spoiled-cargo': {
    suspects: ['radio', 'cargo', 'battery'],
    guilty: 'cargo',
    trace: 'cold',
    cure: 'vacuum',
  },
  'frozen-valve': {
    suspects: ['tank', 'valve', 'nozzle'],
    guilty: 'valve',
    trace: 'cold',
    cure: 'vacuum',
  },
  'cracked-nozzle': {
    suspects: ['nozzle', 'valve', 'tank'],
    guilty: 'nozzle',
    trace: 'spike',
    cure: 'firing',
  },
  'leaking-tank': {
    suspects: ['valve', 'nozzle', 'tank'],
    guilty: 'tank',
    trace: 'sink',
    cure: 'shaking',
  },
  'cracked-pipe': {
    suspects: ['pipe', 'fins', 'computer'],
    guilty: 'pipe',
    trace: 'sink',
    cure: 'crew',
  },
  'loose-strut': {
    suspects: ['pipe', 'strut', 'computer'],
    guilty: 'strut',
    trace: 'wobble',
    cure: 'crew',
  },
  'dead-bolt': {
    suspects: ['computer', 'nozzle', 'bolt'],
    guilty: 'bolt',
    trace: 'spike',
    cure: 'crew',
  },
  'bad-injector': {
    suspects: ['injector', 'bolt', 'fins'],
    guilty: 'injector',
    trace: 'wobble',
    cure: 'crew',
  },
};
