import type { TeamName } from '../../game/company/state.ts';
import type { Nature } from './moments.ts';

/** What a trait can change. Every number is a factor, so 1 means no difference. */
export interface Effects {
  /** How much the team gets done. */
  readonly pace: number;
  /** Hidden faults in what engineering designs. Lower is better. */
  readonly faults: number;
  /** How quickly too much work wears the team out. */
  readonly strain: number;
  /** How quickly the leader learns from flights. */
  readonly learning: number;
  /** How much a team gains from being larger than four people. */
  readonly crowd: number;
}

/** Each trait changes one thing clearly, so that one sentence can explain it. */
export const TRAITS = {
  careful: { faults: 0.7 },
  quick: { pace: 1.2 },
  tireless: { strain: 0.5 },
  curious: { learning: 1.6 },
  organised: { crowd: 1.4 },
  hasty: { faults: 1.35 },
  slow: { pace: 0.85 },
  demanding: { strain: 1.7 },
  stubborn: { learning: 0.5 },
  loner: { crowd: 0.6 },
} as const satisfies Record<string, Partial<Effects>>;
export type Trait = keyof typeof TRAITS;

export interface LeaderInfo {
  readonly team: TeamName;
  /** M a month. */
  readonly salary: number;
  readonly strength: Trait;
  readonly weakness: Trait;
  /** Experience on the first day, from 0 to 1. */
  readonly experience: number;
  /** How they see the world. It shows in what they say and in what they want to do. */
  readonly nature: Nature;
  /** Key of the picture. */
  readonly portrait: string;
}

/** All of them are invented. Careful and hasty only matter in engineering, so only engineers are. */
export const LEADERS: Readonly<Record<string, LeaderInfo>> = {
  'mira-okonjo': person(
    'engineering',
    0.026,
    'careful',
    'slow',
    0.25,
    'perfectionist',
    'portrait-01',
  ),
  'tomas-lindqvist': person('engineering', 0.02, 'quick', 'hasty', 0.2, 'daredevil', 'portrait-02'),
  'yuki-haranobe': person(
    'engineering',
    0.017,
    'tireless',
    'loner',
    0.15,
    'worrier',
    'portrait-03',
  ),
  'farid-benmansour': person(
    'engineering',
    0.036,
    'organised',
    'stubborn',
    0.5,
    'miser',
    'portrait-04',
  ),

  'lupe-carranza': person(
    'assembly',
    0.024,
    'quick',
    'demanding',
    0.25,
    'daredevil',
    'portrait-05',
  ),
  'anselm-grube': person('assembly', 0.018, 'tireless', 'slow', 0.3, 'grumbler', 'portrait-06'),
  'noa-peretti': person('assembly', 0.015, 'curious', 'loner', 0.1, 'dreamer', 'portrait-07'),
  'kofi-adomako': person('assembly', 0.032, 'organised', 'stubborn', 0.45, 'miser', 'portrait-08'),

  'sunniva-dahlberg': person('research', 0.028, 'quick', 'loner', 0.3, 'daredevil', 'portrait-09'),
  'ravi-chandrasen': person('research', 0.016, 'curious', 'slow', 0.15, 'dreamer', 'portrait-10'),
  'elif-karaduman': person(
    'research',
    0.04,
    'organised',
    'demanding',
    0.5,
    'perfectionist',
    'portrait-11',
  ),

  'mateo-ibarrola': person(
    'operations',
    0.022,
    'tireless',
    'stubborn',
    0.35,
    'grumbler',
    'portrait-12',
  ),
  'hana-novotna': person('operations', 0.03, 'quick', 'demanding', 0.35, 'worrier', 'portrait-13'),
  'tala-whitcombe': person('operations', 0.016, 'curious', 'slow', 0.1, 'dreamer', 'portrait-14'),

  'ines-falkenrath': person(
    'engineering',
    0.022,
    'careful',
    'demanding',
    0.2,
    'optimist',
    'portrait-15',
  ),
  'dariush-navabi': person('assembly', 0.027, 'quick', 'loner', 0.3, 'worrier', 'portrait-16'),
  'petra-oyelaran': person('research', 0.02, 'tireless', 'slow', 0.3, 'grumbler', 'portrait-17'),
  'luca-winterhalter': person(
    'research',
    0.024,
    'quick',
    'stubborn',
    0.2,
    'optimist',
    'portrait-18',
  ),
  'amina-soltvedt': person(
    'operations',
    0.034,
    'organised',
    'slow',
    0.5,
    'perfectionist',
    'portrait-19',
  ),
  'otis-marchetti': person(
    'operations',
    0.019,
    'tireless',
    'loner',
    0.2,
    'optimist',
    'portrait-20',
  ),
};

/** They hear of the agency later, so none of them is among the first who apply. */
export const LATER: ReadonlySet<string> = new Set([
  'ines-falkenrath',
  'dariush-navabi',
  'petra-oyelaran',
  'luca-winterhalter',
  'amina-soltvedt',
  'otis-marchetti',
]);

function person(
  team: TeamName,
  salary: number,
  strength: Trait,
  weakness: Trait,
  experience: number,
  nature: Nature,
  portrait: string,
): LeaderInfo {
  return { team, salary, strength, weakness, experience, nature, portrait };
}
