import type { Nature } from './moments.ts';

/** The people who wrote a letter, and everything that training and danger do to them. */

export const SKILLS = ['pilot', 'hands', 'science', 'nerve'] as const;
export type Skill = (typeof SKILLS)[number];

/** Where somebody spends a week in the training centre. */
export const STATIONS = ['centrifuge', 'pool', 'simulator', 'rest'] as const;
export type Station = (typeof STATIONS)[number];

/** What can be asked in the interview. */
export const QUESTIONS = ['why', 'red', 'wrong', 'home'] as const;
export type Question = (typeof QUESTIONS)[number];

/** What somebody is good at. Each does something in the rules. */
export interface StrengthInfo {
  /** Added to how exact a call is, from 0 to 1. */
  readonly exact?: number;
  /** Factor on the time a call takes. */
  readonly pace?: number;
  /** Factor on how much a week of training tires. */
  readonly strain?: number;
  /** Factor on what one or all stations teach. */
  readonly learns?: Partial<Record<Station, number>>;
  /** Added to every friendship that grows, a week. */
  readonly warmth?: number;
  /** Taken from the fear in a situation. */
  readonly calm?: number;
  /** A call that nobody else has, or that others only have with a lot of training. */
  readonly offers?: Call;
}
export const STRENGTHS = {
  steady: { exact: 0.08 },
  careful: { exact: 0.1, pace: 1.12 },
  quick: { pace: 0.75 },
  tireless: { strain: 0.65 },
  learner: { learns: { centrifuge: 1.3, pool: 1.3, simulator: 1.3 } },
  swimmer: { learns: { pool: 1.6 } },
  brave: { calm: 0.25 },
  peacemaker: { warmth: 0.06 },
  cabin: { calm: 0.08, strain: 0.85 },
  lander: { offers: 'hand' },
  listener: { offers: 'ear' },
  head: { offers: 'head' },
  voice: { offers: 'help' },
} as const satisfies Readonly<Record<string, StrengthInfo>>;
export type Strength = keyof typeof STRENGTHS;

/** What somebody is bad at. */
export interface FlawInfo {
  readonly exact?: number;
  readonly pace?: number;
  readonly strain?: number;
  readonly warmth?: number;
  readonly fear?: number;
  /** A call that this person never makes. */
  readonly never?: Call;
  /** The call that this person makes before anybody has said anything. */
  readonly first?: Call;
  /** After a mistake the mood falls so much further. */
  readonly broods?: number;
}
export const FLAWS = {
  alone: { never: 'help' },
  slow: { pace: 1.3 },
  'own-way': { never: 'book', first: 'bold' },
  'white-lies': { exact: -0.04 },
  'goes-back': { pace: 1.15 },
  noise: { fear: 0.12 },
  stays: { pace: 1.2 },
  'show-off': { exact: -0.07, first: 'bold' },
  bossy: { warmth: -0.05 },
  talks: { pace: 1.2 },
  temper: { warmth: -0.05, fear: 0.05 },
  hesitates: { pace: 1.35 },
  tires: { strain: 1.35 },
  'self-blame': { broods: 0.2 },
} as const satisfies Readonly<Record<string, FlawInfo>>;
export type Flaw = keyof typeof FLAWS;

/** Something that goes wrong while people are on board, on the ground in the simulator or above. */
export interface SituationInfo {
  readonly skill: Skill;
  /** How frightening it is, 0 to 1. Nerve stands against it. */
  readonly fear: number;
  /** What can be done about it at all. */
  readonly calls: readonly Call[];
}
export const SITUATIONS = {
  launch: { skill: 'nerve', fear: 0.5, calls: ['book', 'bold', 'help'] },
  engine: { skill: 'pilot', fear: 0.55, calls: ['book', 'hand', 'ear', 'head', 'bold', 'help'] },
  spin: { skill: 'pilot', fear: 0.65, calls: ['book', 'hand', 'head', 'bold', 'help'] },
  smoke: { skill: 'hands', fear: 0.6, calls: ['book', 'hand', 'ear', 'bold', 'help'] },
  leak: { skill: 'hands', fear: 0.7, calls: ['book', 'hand', 'ear', 'bold', 'help'] },
  dark: { skill: 'science', fear: 0.4, calls: ['book', 'hand', 'head', 'bold'] },
  weightless: { skill: 'nerve', fear: 0.2, calls: ['book', 'hand', 'bold', 'help'] },
  injury: { skill: 'hands', fear: 0.4, calls: ['book', 'hand', 'bold', 'help'] },
  dock: { skill: 'pilot', fear: 0.35, calls: ['book', 'hand', 'head', 'bold', 'help'] },
  outside: { skill: 'hands', fear: 0.6, calls: ['book', 'hand', 'bold', 'help'] },
  return: { skill: 'nerve', fear: 0.7, calls: ['book', 'hand', 'head', 'bold', 'help'] },
  splash: { skill: 'hands', fear: 0.45, calls: ['book', 'hand', 'bold', 'help'] },
  moon: { skill: 'pilot', fear: 0.8, calls: ['book', 'hand', 'head', 'bold', 'help'] },
} as const satisfies Readonly<Record<string, SituationInfo>>;
export type Situation = keyof typeof SITUATIONS;

/**
 * What somebody can do about it. `needs` is the skill from which on it is offered to everybody; the
 * skill `own` is the one that the situation asks for. `exact` counts for skill 0, `more` for each
 * point of it, and `seconds` is how long it takes with a clear head.
 */
export const CALLS = ['book', 'hand', 'ear', 'head', 'bold', 'help'] as const;
export type Call = (typeof CALLS)[number];
interface CallInfo {
  readonly skill: Skill | 'own';
  readonly needs: number;
  readonly exact: number;
  readonly more: number;
  readonly seconds: number;
}
export const CALL_INFOS: Readonly<Record<Call, CallInfo>> = {
  /** The checklist, line by line. */
  book: { skill: 'science', needs: 0, exact: 0.7, more: 0.02, seconds: 27 },
  /** By hand. */
  hand: { skill: 'own', needs: 4, exact: 0.4, more: 0.055, seconds: 15 },
  /** Hears what is wrong. */
  ear: { skill: 'hands', needs: 99, exact: 0.72, more: 0.02, seconds: 13 },
  /** Works it out. */
  head: { skill: 'science', needs: 6, exact: 0.42, more: 0.06, seconds: 18 },
  /** The quick and wild way. */
  bold: { skill: 'nerve', needs: 5, exact: 0.28, more: 0.045, seconds: 8 },
  /** Asks the ground. */
  help: { skill: 'nerve', needs: 0, exact: 0.72, more: 0.01, seconds: 23 },
};
/** Whoever has it as a strength does it so much better. */
export const GIFTED = { exact: 0.12, pace: 0.8 } as const;

/** What somebody does not say. */
export interface SecretInfo {
  /** Where it comes out: a station of the training centre, or a moment of a flight. */
  readonly at: Station | Situation | 'back';
  /** Weeks at that station before it can no longer be hidden. */
  readonly weeks?: number;
  /** What it makes worse, by how much, as long as nobody knows. */
  readonly hurts: readonly Situation[];
  readonly by: number;
  /** What the town says about the agency if it comes out and the person stays. */
  readonly fame?: number;
}

export interface AstronautInfo {
  readonly age: number;
  readonly nature: Nature;
  readonly strengths: readonly [Strength, Strength];
  readonly flaw: Flaw;
  readonly secret: SecretInfo;
  readonly skills: Readonly<Record<Skill, number>>;
  /** Who this one gets on with, and who not. It is enough if one of the two says so. */
  readonly likes: readonly string[];
  readonly rubs: readonly string[];
}

const skills = (pilot: number, hands: number, science: number, nerve: number) => ({
  pilot,
  hands,
  science,
  nerve,
});

/** Fourteen of about 4000. Everybody has two strengths, a flaw and something they hide. */
export const ASTRONAUTS: Readonly<Record<string, AstronautInfo>> = {
  ines: {
    age: 34,
    nature: 'grumbler',
    strengths: ['lander', 'steady'],
    flaw: 'alone',
    secret: { at: 'centrifuge', weeks: 3, hurts: ['weightless', 'splash'], by: 0.25 },
    skills: skills(6, 4, 2, 6),
    likes: ['bogdan', 'kenji'],
    rubs: ['callum', 'obinna'],
  },
  bogdan: {
    age: 52,
    nature: 'optimist',
    strengths: ['tireless', 'careful'],
    flaw: 'slow',
    secret: { at: 'centrifuge', weeks: 4, hurts: ['launch', 'return'], by: 0.3 },
    skills: skills(5, 4, 3, 5),
    likes: ['ines', 'obinna'],
    rubs: ['maren'],
  },
  wanjiru: {
    age: 29,
    nature: 'daredevil',
    strengths: ['brave', 'quick'],
    flaw: 'own-way',
    secret: { at: 'simulator', weeks: 3, hurts: ['engine', 'spin'], by: 0.25 },
    skills: skills(7, 3, 3, 6),
    likes: ['callum', 'soledad'],
    rubs: ['tariq', 'zofia'],
  },
  emil: {
    age: 41,
    nature: 'optimist',
    strengths: ['steady', 'peacemaker'],
    flaw: 'white-lies',
    secret: { at: 'pool', weeks: 4, hurts: ['injury', 'outside'], by: 0.35 },
    skills: skills(2, 7, 5, 3),
    likes: ['zofia', 'davi'],
    rubs: ['soledad'],
  },
  soledad: {
    age: 38,
    nature: 'worrier',
    strengths: ['tireless', 'brave'],
    flaw: 'goes-back',
    secret: { at: 'rest', weeks: 3, hurts: ['outside', 'injury'], by: 0.2 },
    skills: skills(3, 5, 3, 7),
    likes: ['wanjiru', 'odile'],
    rubs: ['emil', 'priya'],
  },
  kenji: {
    age: 45,
    nature: 'perfectionist',
    strengths: ['listener', 'steady'],
    flaw: 'noise',
    secret: { at: 'simulator', weeks: 4, hurts: ['smoke', 'leak'], by: 0.2 },
    skills: skills(2, 7, 4, 4),
    likes: ['ines', 'odile'],
    rubs: ['obinna'],
  },
  priya: {
    age: 31,
    nature: 'dreamer',
    strengths: ['head', 'learner'],
    flaw: 'stays',
    secret: { at: 'rest', weeks: 2, hurts: ['weightless'], by: 0.2 },
    skills: skills(3, 4, 7, 4),
    likes: ['maren', 'obinna'],
    rubs: ['soledad'],
  },
  callum: {
    age: 27,
    nature: 'daredevil',
    strengths: ['brave', 'quick'],
    flaw: 'show-off',
    secret: { at: 'pool', weeks: 2, hurts: ['splash'], by: 0.45 },
    skills: skills(5, 5, 2, 7),
    likes: ['wanjiru', 'davi'],
    rubs: ['ines'],
  },
  zofia: {
    age: 48,
    nature: 'grumbler',
    strengths: ['cabin', 'peacemaker'],
    flaw: 'bossy',
    secret: { at: 'rest', weeks: 3, hurts: [], by: 0 },
    skills: skills(3, 6, 3, 6),
    likes: ['emil', 'tariq'],
    rubs: ['wanjiru'],
  },
  obinna: {
    age: 36,
    nature: 'optimist',
    strengths: ['head', 'voice'],
    flaw: 'talks',
    secret: { at: 'rest', weeks: 1, hurts: [], by: 0, fame: 0.02 },
    skills: skills(3, 3, 7, 4),
    likes: ['bogdan', 'priya'],
    rubs: ['kenji', 'ines'],
  },
  maren: {
    age: 26,
    nature: 'grumbler',
    strengths: ['swimmer', 'quick'],
    flaw: 'temper',
    secret: { at: 'simulator', weeks: 2, hurts: ['engine', 'dark'], by: 0.25 },
    skills: skills(3, 7, 2, 6),
    likes: ['priya', 'davi'],
    rubs: ['bogdan', 'odile'],
  },
  tariq: {
    age: 33,
    nature: 'worrier',
    strengths: ['voice', 'careful'],
    flaw: 'hesitates',
    secret: { at: 'centrifuge', weeks: 2, hurts: ['launch', 'return'], by: 0.25 },
    skills: skills(5, 3, 6, 3),
    likes: ['zofia', 'bogdan'],
    rubs: ['wanjiru'],
  },
  odile: {
    age: 61,
    nature: 'dreamer',
    strengths: ['careful', 'cabin'],
    flaw: 'tires',
    secret: { at: 'simulator', weeks: 5, hurts: ['dock', 'dark'], by: 0.25 },
    skills: skills(2, 3, 8, 6),
    likes: ['kenji', 'soledad'],
    rubs: ['maren'],
  },
  davi: {
    age: 30,
    nature: 'worrier',
    strengths: ['tireless', 'quick'],
    flaw: 'self-blame',
    secret: { at: 'back', hurts: [], by: 0, fame: -0.03 },
    skills: skills(4, 6, 2, 5),
    likes: ['callum', 'emil'],
    rubs: ['tariq'],
  },
};

/** What a week at a station does. Skills grow slower the higher they are. */
export const WEEKS: Readonly<
  Record<Station, { readonly gains: Partial<Record<Skill, number>>; readonly tires: number }>
> = {
  centrifuge: { gains: { nerve: 0.5, pilot: 0.15 }, tires: 0.17 },
  pool: { gains: { hands: 0.5, nerve: 0.12 }, tires: 0.13 },
  simulator: { gains: { pilot: 0.42, science: 0.26 }, tires: 0.1 },
  rest: { gains: {}, tires: -0.36 },
};

export const CREW = {
  /** Letters on the table, how many can be invited, and how many of the four questions each gets. */
  letters: 9,
  invited: 5,
  questions: 2,
  taken: 3,
  /** M a month for each. People pay badly at first, so do you. */
  salary: 0.03,
  /** From here on somebody is tired and says so, and from here on they get hurt. */
  tired: 0.6,
  worn: 0.9,
  /** Weeks at home after getting hurt in training. */
  hurt: 3,
  /** From -1 to 1: from here on two are friends, or do not talk any more. */
  friends: 0.5,
  enemies: -0.4,
  /** M and days: the training centre. */
  centre: { cost: 12, days: 60, steps: 3, /** M a month. */ upkeep: 0.25 },
  /** Days of quiet after a loss, and how long the others talk about it. */
  silence: 90,
  /** Days after it in which nobody is asked for anything. */
  mourning: 14,
  grief: 240,
} as const;

/** What a test in the simulator is about: three things that go wrong, one after the other. */
export interface ExamInfo {
  /** Seconds until it is over. */
  readonly time: number;
  readonly steps: readonly [Situation, Situation, Situation];
}
export const EXAMS = {
  smoke: { time: 74, steps: ['smoke', 'dark', 'injury'] },
  spin: { time: 70, steps: ['engine', 'spin', 'dock'] },
  leak: { time: 68, steps: ['leak', 'dark', 'return'] },
  sea: { time: 66, steps: ['return', 'leak', 'splash'] },
} as const satisfies Readonly<Record<string, ExamInfo>>;
export type ExamKey = keyof typeof EXAMS;
export const EXAM = {
  /** Days until the next test. */
  every: 28,
  tires: 0.12,
  /** Each test that somebody has passed makes the same situation so much easier, up to twice. */
  drilled: 0.05,
  /** Seconds that a mistake costs besides the time it took. */
  mistake: 6,
} as const;
