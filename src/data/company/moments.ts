import type { TeamName } from '../../game/company/state.ts';

/** What a choice does. Everything is shown to the player before the choice, in a few words. */
export interface Effect {
  /** M, positive for income. */
  readonly money?: number;
  /** Added to the tiredness, from -1 to 1. */
  readonly tired?: readonly [TeamName | 'all', number];
  /** Days that the satellite in the hall is finished later. Negative is sooner. */
  readonly days?: number;
  /** The same for the building that is being built. */
  readonly works?: number;
  /** Change of the hidden faults in the satellites being made, as a share. */
  readonly faults?: number;
  /** Change of what new jobs pay for a year, as a share. */
  readonly fame?: number;
  /** Share of the rest of the running research that is done at once, or lost if negative. */
  readonly research?: number;
  /** What the leader of a team learns, as a share of what is still to learn. */
  readonly learns?: readonly [TeamName, number];
  /** People who join a team. */
  readonly joins?: readonly [TeamName, number];
}
export interface End extends Effect {
  /** How likely, compared with the other ends. */
  readonly odds?: number;
}
export interface Choice {
  /** Happens at once and for sure. */
  readonly now?: Effect;
  /** One of these happens. A single one is certain. */
  readonly ends: readonly End[];
  /** Days until the end is known, or 0 for at once. */
  readonly after?: number;
}

export type Nature =
  'optimist' | 'daredevil' | 'worrier' | 'perfectionist' | 'dreamer' | 'miser' | 'grumbler';

/** What has to be true for a moment. The rules know how to look it up. */
export type Need =
  | 'hall-busy'
  | 'waiting-for-parts'
  | 'on-rocket'
  | 'building'
  | 'researching'
  | 'engineer'
  | 'free-desk'
  | 'just-won'
  | 'just-lost'
  | 'tired'
  | 'poor'
  | 'signed';

export interface MomentInfo {
  readonly needs: readonly Need[];
  /** It belongs to the first success of one of these rocket jobs, and comes in the days after it. */
  readonly after?: readonly string[];
  /** Who would say something like this, the best one first. */
  readonly bold: readonly Nature[];
  readonly wary: readonly Nature[];
  readonly choices: readonly [Choice, Choice];
}

/** The first choice is always the wild one. Over many games both are worth about the same. */
export const MOMENTS: Readonly<Record<string, MomentInfo>> = {
  // The great days of chapter 2. Nobody loses anything on them.
  'nose-cone': {
    needs: [],
    after: ['weather-balloon'],
    bold: ['dreamer', 'optimist', 'daredevil'],
    wary: ['perfectionist', 'worrier', 'grumbler', 'miser'],
    choices: [{ ends: [{ fame: 0.03 }] }, { ends: [{ learns: ['engineering', 0.12] }] }],
  },
  beacon: {
    needs: [],
    after: ['first-orbit'],
    bold: ['optimist', 'daredevil', 'dreamer'],
    wary: ['grumbler', 'perfectionist', 'worrier', 'miser'],
    choices: [
      { ends: [{ fame: 0.05, tired: ['all', 0.1] }] },
      { ends: [{ tired: ['all', -0.3] }] },
    ],
  },
  norman: {
    needs: [],
    after: ['there-and-back'],
    bold: ['miser', 'optimist', 'daredevil'],
    wary: ['perfectionist', 'worrier', 'dreamer', 'grumbler'],
    choices: [{ ends: [{ money: 0.3 }] }, { ends: [{ learns: ['assembly', 0.15] }] }],
  },
  touch: {
    needs: [],
    after: ['lost-satellite', 'sweeping'],
    bold: ['optimist', 'daredevil', 'miser'],
    wary: ['perfectionist', 'worrier', 'dreamer', 'grumbler'],
    choices: [{ ends: [{ fame: 0.04 }] }, { ends: [{ learns: ['engineering', 0.12] }] }],
  },
  lamp: {
    needs: [],
    after: ['station'],
    bold: ['dreamer', 'optimist', 'daredevil'],
    wary: ['miser', 'grumbler', 'worrier', 'perfectionist'],
    choices: [{ ends: [{ fame: 0.05 }] }, { ends: [{ tired: ['all', -0.25] }] }],
  },
  chair: {
    needs: [],
    after: ['docking'],
    bold: ['dreamer', 'optimist', 'daredevil'],
    wary: ['grumbler', 'worrier', 'miser', 'perfectionist'],
    choices: [{ ends: [{ fame: 0.05 }] }, { ends: [{ tired: ['all', -0.35] }] }],
  },
  pink: {
    needs: ['hall-busy'],
    bold: ['optimist', 'daredevil', 'miser'],
    wary: ['perfectionist', 'grumbler', 'worrier'],
    choices: [{ ends: [{ money: 0.4, faults: 0.3 }] }, { ends: [{ fame: 0.02 }] }],
  },
  weekend: {
    needs: ['hall-busy'],
    bold: ['daredevil', 'miser', 'perfectionist'],
    wary: ['grumbler', 'worrier', 'optimist', 'dreamer'],
    choices: [
      { ends: [{ days: -5, tired: ['assembly', 0.25] }] },
      { ends: [{ tired: ['assembly', -0.2] }] },
    ],
  },
  goat: {
    needs: ['hall-busy'],
    bold: ['optimist', 'daredevil', 'miser'],
    wary: ['perfectionist', 'worrier', 'grumbler'],
    choices: [{ ends: [{ faults: 0.2 }] }, { ends: [{ money: -0.08, days: 3 }] }],
  },
  shed: {
    needs: ['engineer'],
    bold: ['daredevil', 'dreamer', 'optimist'],
    wary: ['worrier', 'miser', 'grumbler', 'perfectionist'],
    choices: [
      {
        ends: [
          { odds: 6, learns: ['engineering', 0.25] },
          { odds: 4, money: -0.25, learns: ['engineering', 0.05] },
        ],
      },
      { ends: [{ tired: ['engineering', -0.25] }] },
    ],
  },
  school: {
    needs: ['on-rocket'],
    bold: ['dreamer', 'optimist'],
    wary: ['worrier', 'perfectionist', 'grumbler', 'miser'],
    choices: [
      {
        ends: [
          { odds: 7, fame: 0.05 },
          { odds: 3, money: -0.12 },
        ],
      },
      { ends: [{ tired: ['all', -0.15] }] },
    ],
  },
  cousin: {
    needs: ['free-desk'],
    bold: ['optimist', 'dreamer'],
    wary: ['perfectionist', 'miser', 'grumbler', 'worrier'],
    choices: [
      {
        ends: [
          { odds: 5, joins: ['assembly', 1], tired: ['assembly', -0.1] },
          { odds: 5, joins: ['assembly', 1], money: -0.15 },
        ],
      },
      { ends: [{ learns: ['assembly', 0.12] }] },
    ],
  },
  camera: {
    needs: ['hall-busy'],
    bold: ['optimist', 'daredevil', 'dreamer'],
    wary: ['grumbler', 'worrier', 'perfectionist', 'miser'],
    choices: [{ ends: [{ fame: 0.05, days: 4 }] }, { ends: [{ faults: -0.1 }] }],
  },
  suit: {
    needs: ['poor'],
    bold: ['optimist', 'miser', 'daredevil'],
    wary: ['worrier', 'grumbler', 'perfectionist'],
    choices: [
      {
        now: { money: 0.6 },
        after: 60,
        ends: [
          { odds: 6, fame: 0.02 },
          { odds: 4, money: -0.9 },
        ],
      },
      { ends: [{ fame: 0.04 }] },
    ],
  },
  overnight: {
    needs: ['researching'],
    bold: ['daredevil', 'dreamer', 'optimist'],
    wary: ['worrier', 'perfectionist', 'grumbler', 'miser'],
    choices: [
      {
        ends: [
          { odds: 5, research: 0.35 },
          { odds: 5, research: -0.15, money: -0.1 },
        ],
      },
      { ends: [{ research: 0.12 }] },
    ],
  },
  cake: {
    needs: ['just-won'],
    bold: ['optimist', 'dreamer', 'daredevil'],
    wary: ['miser', 'perfectionist', 'grumbler', 'worrier'],
    choices: [
      { ends: [{ money: -0.1, tired: ['all', -0.3] }] },
      { ends: [{ learns: ['engineering', 0.12] }] },
    ],
  },
  sea: {
    needs: ['just-lost'],
    bold: ['optimist', 'dreamer', 'daredevil'],
    wary: ['perfectionist', 'grumbler', 'worrier', 'miser'],
    choices: [
      { ends: [{ money: -0.12, tired: ['all', -0.3] }] },
      { ends: [{ learns: ['engineering', 0.12], tired: ['engineering', 0.15] }] },
    ],
  },
  sheep: {
    needs: ['hall-busy'],
    bold: ['miser', 'optimist', 'dreamer'],
    wary: ['worrier', 'perfectionist', 'grumbler'],
    choices: [
      {
        ends: [
          { odds: 6, money: 0.18 },
          { odds: 4, money: 0.18, days: 5, faults: 0.1 },
        ],
      },
      { ends: [{ faults: -0.12 }] },
    ],
  },
  bank: {
    needs: ['signed'],
    bold: ['miser', 'optimist', 'daredevil'],
    wary: ['grumbler', 'dreamer', 'perfectionist'],
    choices: [{ ends: [{ money: 0.45, fame: -0.05 }] }, { ends: [{ fame: 0.02 }] }],
  },
  screws: {
    needs: ['waiting-for-parts'],
    bold: ['perfectionist', 'worrier'],
    wary: ['miser', 'daredevil', 'grumbler', 'optimist'],
    choices: [{ ends: [{ money: -0.1, faults: -0.25 }] }, { ends: [{ days: -3 }] }],
  },
  rival: {
    needs: ['engineer'],
    bold: ['optimist', 'dreamer', 'worrier'],
    wary: ['miser', 'grumbler', 'daredevil'],
    choices: [
      { ends: [{ money: -0.12, learns: ['engineering', 0.08] }] },
      {
        ends: [
          { odds: 6, tired: ['engineering', -0.15] },
          { odds: 4, tired: ['engineering', 0.35] },
        ],
      },
    ],
  },
  fortune: {
    needs: ['on-rocket'],
    bold: ['worrier', 'dreamer', 'optimist'],
    wary: ['perfectionist', 'miser', 'grumbler', 'daredevil'],
    choices: [{ ends: [{ money: -0.1, tired: ['all', -0.2] }] }, { ends: [{ fame: 0.02 }] }],
  },
  storm: {
    needs: ['building'],
    bold: ['daredevil', 'perfectionist', 'optimist'],
    wary: ['worrier', 'grumbler', 'miser'],
    choices: [
      {
        ends: [
          { odds: 6, works: -5 },
          { odds: 4, money: -0.15, works: 3 },
        ],
      },
      { ends: [{ works: 2, tired: ['assembly', -0.2] }] },
    ],
  },
  auction: {
    needs: [],
    bold: ['optimist', 'daredevil', 'dreamer'],
    wary: ['miser', 'worrier', 'grumbler', 'perfectionist'],
    choices: [
      {
        now: { money: -0.25 },
        after: 9,
        ends: [
          { odds: 5, money: 0.55 },
          { odds: 5, tired: ['all', -0.05] },
        ],
      },
      { ends: [{ fame: 0.03 }] },
    ],
  },
  shirts: {
    needs: [],
    bold: ['optimist', 'dreamer', 'miser'],
    wary: ['grumbler', 'worrier', 'perfectionist', 'miser'],
    choices: [
      {
        now: { money: -0.15 },
        after: 25,
        ends: [
          { odds: 5, money: 0.35, fame: 0.02 },
          { odds: 5, money: 0.05 },
        ],
      },
      { ends: [{ faults: -0.08, tired: ['assembly', -0.1] }] },
    ],
  },
  student: {
    needs: ['researching'],
    bold: ['dreamer', 'optimist', 'daredevil'],
    wary: ['perfectionist', 'grumbler', 'worrier', 'miser'],
    choices: [
      {
        after: 14,
        ends: [
          { odds: 4, research: 0.4 },
          { odds: 6, research: -0.08 },
        ],
      },
      { ends: [{ research: 0.1 }] },
    ],
  },
  kittens: {
    needs: ['hall-busy'],
    bold: ['dreamer', 'optimist', 'worrier'],
    wary: ['perfectionist', 'miser', 'daredevil', 'grumbler'],
    choices: [
      { ends: [{ days: 5, fame: 0.05 }] },
      {
        ends: [
          { odds: 6, tired: ['all', -0.1] },
          { odds: 4, tired: ['assembly', 0.2] },
        ],
      },
    ],
  },
  coffee: {
    needs: ['tired'],
    bold: ['optimist', 'daredevil', 'perfectionist', 'dreamer'],
    wary: ['miser', 'grumbler', 'worrier'],
    choices: [
      { ends: [{ money: -0.2, tired: ['all', -0.35] }] },
      { ends: [{ tired: ['all', -0.05] }] },
    ],
  },
  form: {
    needs: ['signed'],
    bold: ['daredevil', 'optimist', 'dreamer'],
    wary: ['worrier', 'perfectionist', 'miser', 'grumbler'],
    choices: [
      {
        after: 20,
        ends: [
          { odds: 7, tired: ['all', -0.05] },
          { odds: 3, money: -0.3 },
        ],
      },
      { ends: [{ tired: ['all', 0.1], faults: -0.15 }] },
    ],
  },
  rock: {
    needs: ['researching'],
    bold: ['dreamer', 'optimist', 'daredevil'],
    wary: ['miser', 'worrier', 'perfectionist', 'grumbler'],
    choices: [
      {
        now: { money: -0.12 },
        after: 7,
        ends: [
          { odds: 4, research: 0.35, fame: 0.03 },
          { odds: 6, learns: ['research', 0.08] },
        ],
      },
      { ends: [{ research: 0.08 }] },
    ],
  },
  parrot: {
    needs: ['engineer'],
    bold: ['optimist', 'dreamer', 'daredevil'],
    wary: ['perfectionist', 'grumbler', 'miser', 'worrier'],
    choices: [
      {
        ends: [
          { odds: 6, fame: 0.05, tired: ['all', -0.05] },
          { odds: 4, fame: 0.02, tired: ['all', 0.12] },
        ],
      },
      { ends: [{ money: 0.15 }] },
    ],
  },
  vote: {
    needs: ['hall-busy'],
    bold: ['optimist', 'dreamer', 'daredevil'],
    wary: ['perfectionist', 'worrier', 'grumbler', 'miser'],
    choices: [{ ends: [{ fame: 0.06, days: 4 }] }, { ends: [{ days: -2, faults: -0.05 }] }],
  },
  gull: {
    needs: ['on-rocket'],
    bold: ['daredevil', 'miser', 'grumbler'],
    wary: ['dreamer', 'worrier', 'optimist', 'perfectionist'],
    choices: [
      {
        ends: [
          { odds: 6, tired: ['all', -0.1] },
          { odds: 4, fame: -0.03, money: -0.1 },
        ],
      },
      { ends: [{ money: -0.12, fame: 0.05 }] },
    ],
  },
  welding: {
    needs: ['free-desk'],
    bold: ['daredevil', 'optimist', 'perfectionist'],
    wary: ['miser', 'grumbler', 'worrier'],
    choices: [
      { ends: [{ money: -0.2, learns: ['assembly', 0.35] }] },
      { ends: [{ learns: ['assembly', 0.1], tired: ['assembly', -0.1] }] },
    ],
  },
  microwave: {
    needs: ['researching'],
    bold: ['daredevil', 'miser', 'dreamer'],
    wary: ['perfectionist', 'worrier', 'optimist', 'grumbler'],
    choices: [
      {
        ends: [
          { odds: 6, research: 0.25 },
          { odds: 4, research: 0.05, money: -0.1 },
        ],
      },
      { ends: [{ money: -0.25, research: 0.3 }] },
    ],
  },
  interview: {
    needs: ['just-won'],
    bold: ['optimist', 'daredevil', 'miser'],
    wary: ['grumbler', 'worrier', 'perfectionist', 'dreamer'],
    choices: [
      { ends: [{ fame: 0.07, tired: ['all', 0.2] }] },
      { ends: [{ tired: ['all', -0.25] }] },
    ],
  },
  video: {
    needs: ['just-lost'],
    bold: ['miser', 'daredevil', 'optimist'],
    wary: ['perfectionist', 'worrier', 'dreamer', 'grumbler'],
    choices: [{ ends: [{ money: 0.4, fame: -0.04 }] }, { ends: [{ fame: 0.05 }] }],
  },
  duck: {
    needs: ['building'],
    bold: ['dreamer', 'optimist', 'worrier'],
    wary: ['miser', 'grumbler', 'perfectionist', 'daredevil'],
    choices: [
      { ends: [{ works: 5, fame: 0.06 }] },
      {
        ends: [
          { odds: 7, works: -2 },
          { odds: 3, works: 2, tired: ['all', 0.1] },
        ],
      },
    ],
  },
  gloves: {
    needs: ['waiting-for-parts'],
    bold: ['miser', 'optimist', 'daredevil'],
    wary: ['perfectionist', 'worrier', 'grumbler'],
    choices: [
      {
        after: 12,
        ends: [
          { odds: 6, money: 0.45 },
          { odds: 4, money: 0.05 },
        ],
      },
      { ends: [{ faults: -0.2 }] },
    ],
  },
  fair: {
    needs: ['signed'],
    bold: ['daredevil', 'optimist', 'dreamer'],
    wary: ['worrier', 'miser', 'grumbler', 'perfectionist'],
    choices: [
      {
        ends: [
          { odds: 7, money: 0.3, fame: 0.03 },
          { odds: 3, money: 0.3, fame: -0.05 },
        ],
      },
      { ends: [{ fame: 0.03 }] },
    ],
  },
  naps: {
    needs: ['tired'],
    bold: ['optimist', 'daredevil', 'dreamer'],
    wary: ['grumbler', 'worrier', 'miser', 'perfectionist'],
    choices: [
      {
        ends: [
          { odds: 6, money: -0.15, tired: ['all', -0.4] },
          { odds: 4, money: -0.15, tired: ['all', -0.05] },
        ],
      },
      { ends: [{ tired: ['all', -0.2], days: 2 }] },
    ],
  },
  foil: {
    needs: ['hall-busy'],
    bold: ['miser', 'daredevil', 'optimist'],
    wary: ['perfectionist', 'worrier', 'grumbler'],
    choices: [
      { ends: [{ money: 0.25, faults: 0.25 }] },
      { ends: [{ money: -0.12, faults: -0.25 }] },
    ],
  },
  ghost: {
    needs: [],
    bold: ['miser', 'optimist', 'dreamer'],
    wary: ['grumbler', 'worrier', 'perfectionist', 'daredevil'],
    choices: [
      { ends: [{ money: 0.35, tired: ['all', 0.15] }] },
      { ends: [{ tired: ['all', -0.1], faults: -0.08 }] },
    ],
  },
  film: {
    needs: ['hall-busy'],
    bold: ['daredevil', 'miser', 'optimist'],
    wary: ['worrier', 'perfectionist', 'grumbler'],
    choices: [
      {
        ends: [
          { odds: 6, money: 0.35 },
          { odds: 4, money: 0.35, faults: 0.4, days: 6 },
        ],
      },
      { ends: [{ faults: -0.1 }] },
    ],
  },
};
