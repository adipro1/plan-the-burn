import {
  ASTRONAUTS,
  type AstronautInfo,
  type Call,
  CREW,
  type ExamKey,
  type FlawInfo,
  FLAWS,
  type Question,
  type Situation,
  type Skill,
  type Station,
  type StrengthInfo,
  STRENGTHS,
} from '../../../data/company/astronauts.ts';
import { book, roll, schedule, tell } from '../engine.ts';
import type { Change, Refusal } from '../engine.ts';
import type { Company } from '../state.ts';

/**
 * The people who fly: who they are, how they feel, who gets on with whom.
 *
 * What joining this part has to do (nothing of it is done yet):
 * 1. company.ts: spread `astronautHandlers` (train.ts) into `handlers`. Without that `advance` stops
 *    at the first week, and save.ts throws away a game that has such entries in its calendar.
 * 2. save.ts: call `mendAstronauts(company)` (astronauts/save.ts) beside the check of the hangar and
 *    before `isCompany` looks at the calendar.
 * 3. land: the centre has a place of its own, like the launch pad, and is not in `buildings`. Its
 *    state is `centreOf(company)`: null, or { ready, step } with step 1 to 3 while it is built and 0
 *    when it is done. Draw it with `TrainingCentre` (render/land/training): add `group` to the
 *    middle of a flat place of 60 x 42 m whose front looks south, call `show(step)` when the state
 *    changes and `move(seconds)` in every picture, and draw the shadows again when `changed` is
 *    true. `spinning` and `flying` say whether somebody trains there (`week` of the astronauts).
 *    Make it before the first look at the land, so that nothing stutters. If it should count as a
 *    building, let `buildCentre` add one instead. money.ts: its upkeep (none yet).
 * 4. AgencyApp: a screen 'astronauts' with `<Astronauts company act onClose />` (ui/astronauts),
 *    loaded when it is needed, where `act` is `doIt` of the store. It chooses its own scene from the
 *    state. `corps.tells` and `corps.exam` wait for an answer: open the screen when one is set, and
 *    hold the time. `LostCard` (SecretCard.tsx) is what is shown after a loss.
 * 5. guide.ts: `beginChoice()` when chapter 3 begins, then `buildCentre()`, then the first test.
 * 6. text/agency.ts: words for the notices `astronaut-*` (astronautText.notices, values.person and
 *    values.other hold keys, `firstName` makes names of them) and for the refusals.
 * 7. settings: the switch `mortal` (`setMortal`, words in astronautText.mortal).
 * 8. flights: `reactionOf` and `tryCall` while it flies, then `cameBack(person, fate, cause)` for
 *    everybody on board, and `flightsStopped(company)` before any launch with people.
 * 9. render/land: `corps.lost` is the memorial on the headland.
 */

/** What the player has found out about somebody. */
export type Known = 'first' | 'second' | 'flaw' | 'riddle' | 'secret';

export interface Astronaut {
  readonly person: string;
  /** 0 to 10 */
  skills: Record<Skill, number>;
  /** 0 fresh, 1 worn out. */
  tired: number;
  /** 0 unhappy, 1 happy. */
  mood: number;
  /** `grounded` without a day means for ever. */
  status: 'ready' | 'hurt' | 'grounded';
  /** Day from which on the person can train and fly again. */
  until: number | null;
  /** Where the next week is spent. */
  station: Station;
  /** Weeks spent at each station. */
  weeks: Partial<Record<Station, number>>;
  known: Known[];
  secret: 'hidden' | 'told';
  flights: number;
  /** Tests passed, and how often each trouble was handled in one. */
  tests: number;
  drilled: Partial<Record<Situation, number>>;
}

/** The letters on the table and what became of them. */
export interface Choice {
  step: 'letters' | 'talks' | 'choice' | 'others';
  letters: string[];
  invited: string[];
  asked: Record<string, Question[]>;
  /** Free places in the crew. */
  places: number;
}

export type TalkKind =
  'training' | 'tired' | 'hurt' | 'praise' | 'slip' | 'friend' | 'quarrel' | 'loss' | 'thanks';
/** Something that somebody has said. */
export interface Talk {
  readonly day: number;
  readonly person: string;
  readonly kind: TalkKind;
  readonly about?: string;
  /** Which of two lines. */
  readonly pick?: 0 | 1;
}

/** One person's idea in a test, with its true odds. */
export interface Offer {
  readonly person: string;
  readonly call: Call;
  readonly exact: number;
  readonly seconds: number;
  /** 0 to 1 */
  readonly stress: number;
}
export interface ExamStep extends Offer {
  readonly step: number;
  readonly end: CallEnd;
  /** Nobody asked the player. */
  readonly alone?: true;
}
export type CallEnd = 'well' | 'half' | 'badly';
export interface Exam {
  readonly key: ExamKey;
  /** Seconds. */
  left: number;
  /** 0 to 2, and 3 when all is done. */
  step: number;
  /** Who has tried this one already. */
  out: string[];
  offers: Offer[];
  said: ExamStep[];
  end: 'passed' | 'close' | 'failed' | null;
  /** What the player has learned about them. */
  seen: { readonly person: string; readonly what: Known }[];
}

export interface Lost {
  readonly person: string;
  readonly day: number;
  /** Key of what it was. */
  readonly cause: string;
  readonly flights: number;
}

export interface Corps {
  choice: Choice | null;
  crew: Astronaut[];
  /** Whose letters have been read and answered. */
  written: string[];
  /** Who got a real answer and would still come. */
  answered: string[];
  /** Friendship of two, -1 to 1. The key is both names in order, with a line between them. */
  bonds: Record<string, number>;
  /** The day on which the training centre is ready. Null: nobody has ordered one. */
  centre: number | null;
  weeks: number;
  /** The last things that were said, newest last. */
  talk: Talk[];
  /** Somebody who wants to tell the player something. */
  tells: string | null;
  exam: Exam | null;
  /** Day of the last test, and how many there were. */
  tested: number | null;
  tests: number;
  lost: Lost[];
  /** What killed somebody and has not been explained yet. */
  open: string | null;
}

const TALKS = 12;

/** The people of the agency. A new part of an older save begins empty. */
export function corpsOf(company: Company): Corps {
  company.astronauts ??= {
    choice: null,
    crew: [],
    written: [],
    answered: [],
    bonds: {},
    centre: null,
    weeks: 0,
    talk: [],
    tells: null,
    exam: null,
    tested: null,
    tests: 0,
    lost: [],
    open: null,
  };
  return company.astronauts;
}

export const infoOf = (person: string): AstronautInfo => {
  const info = ASTRONAUTS[person];
  if (!info) throw new Error(`Nobody is called ${person}.`);
  return info;
};
export const strengthsOf = (person: string): readonly [StrengthInfo, StrengthInfo] => {
  const [a, b] = infoOf(person).strengths;
  return [STRENGTHS[a], STRENGTHS[b]];
};
export const flawOf = (person: string): FlawInfo => FLAWS[infoOf(person).flaw];

export function newAstronaut(person: string, known: readonly Known[]): Astronaut {
  return {
    person,
    skills: { ...infoOf(person).skills },
    tired: 0,
    mood: 0.8,
    status: 'ready',
    until: null,
    station: 'rest',
    weeks: {},
    known: [...known],
    secret: 'hidden',
    flights: 0,
    tests: 0,
    drilled: {},
  };
}

export const isReady = ({ status }: Astronaut): boolean => status === 'ready';
export const share = (value: number): number => Math.min(1, Math.max(0, value));
export const cheer = (one: Astronaut, by: number): void => {
  one.mood = share(one.mood + by);
};
export const learnAbout = (one: Astronaut, what: Known): boolean => {
  if (one.known.includes(what)) return false;
  one.known.push(what);
  return true;
};

const pair = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const bondOf = ({ bonds }: Pick<Corps, 'bonds'>, a: string, b: string): number =>
  bonds[pair(a, b)] ?? 0;
export function changeBond(corps: Corps, a: string, b: string, by: number): number {
  const now = Math.min(1, Math.max(-1, bondOf(corps, a, b) + by));
  corps.bonds[pair(a, b)] = now;
  return now;
}
export const areFriends = (corps: Pick<Corps, 'bonds'>, a: string, b: string) =>
  bondOf(corps, a, b) >= CREW.friends;
export const areEnemies = (corps: Pick<Corps, 'bonds'>, a: string, b: string) =>
  bondOf(corps, a, b) <= CREW.enemies;

/** 1 for people who like each other, -1 for people who do not, a little warmth for the others. */
export function chemistry(a: string, b: string): number {
  const [one, two] = [infoOf(a), infoOf(b)];
  if (one.rubs.includes(b) || two.rubs.includes(a)) return -1;
  return one.likes.includes(b) || two.likes.includes(a) ? 1 : 0.35;
}

export function say(
  company: Company,
  person: string,
  kind: TalkKind,
  more: Pick<Talk, 'about' | 'pick'> = {},
): void {
  const { talk } = corpsOf(company);
  talk.push({ day: company.day, person, kind, ...more });
  if (talk.length > TALKS) talk.shift();
}

/** The training centre: null, or its day, with the picture of the building site from 1 to 3. */
export function centreOf(company: Company): { ready: number; step: 0 | 1 | 2 | 3 } | null {
  const ready = company.astronauts?.centre ?? null;
  if (ready === null) return null;
  const { days, steps } = CREW.centre;
  const left = ready - company.day;
  if (left <= 0) return { ready, step: 0 };
  return {
    ready,
    step: Math.min(steps, Math.max(1, Math.ceil((1 - left / days) * steps))) as 1 | 2 | 3,
  };
}
export function buildCentre(): Change {
  return (company) => {
    const corps = corpsOf(company);
    if (corps.centre !== null) return 'nothing-to-answer';
    const { cost, days } = CREW.centre;
    if (company.money < cost) return 'not-enough-money';
    book(company, 'building', -cost);
    corps.centre = company.day + days;
    schedule(company, corps.centre, 'astronaut-centre');
    return null;
  };
}

/** Whether astronauts can die. The player decides, at any time. */
export const isMortal = ({ mortal }: Company): boolean => mortal !== false;
export function setMortal(on: boolean): Change {
  return (company) => {
    company.mortal = on;
    return null;
  };
}

/** Why nobody flies at the moment, or null. */
export function flightsStopped(company: Company): Refusal | null {
  const { astronauts: corps } = company;
  if (!corps) return null;
  if (corps.open !== null) return 'astronaut-cause-open';
  const last = corps.lost.at(-1);
  return last && company.day < last.day + CREW.silence ? 'astronaut-silence' : null;
}
/** The cause of a loss is found, so that it cannot happen the same way again. */
export function findCause(): Change {
  return (company) => {
    const corps = corpsOf(company);
    if (corps.open === null) return 'nothing-to-answer';
    corps.open = null;
    return null;
  };
}

export type Fate = 'proud' | 'fine' | 'scared' | 'hurt' | 'retired' | 'lost';

/**
 * Somebody comes back from a flight, or does not. A scare keeps them on the ground for a while, an
 * injury for longer. No money is booked here for anything of it.
 */
export function cameBack(company: Company, person: string, fate: Fate, cause = 'accident'): void {
  const corps = corpsOf(company);
  const one = corps.crew.find((other) => other.person === person);
  if (!one) return;
  if (fate === 'lost' && isMortal(company)) {
    corps.crew = corps.crew.filter((other) => other !== one);
    corps.lost.push({ person, day: company.day, cause, flights: one.flights + 1 });
    corps.open = cause;
    if (corps.tells === person) corps.tells = null;
    for (const other of corps.crew) {
      cheer(other, areFriends(corps, person, other.person) ? -0.6 : -0.4);
      say(company, other.person, 'loss', { about: person });
    }
    return;
  }
  one.flights++;
  const { secret } = infoOf(person);
  if (secret.at === 'back' && one.secret === 'hidden' && corps.tells === null) {
    corps.tells = person;
    tell(company, 'astronaut-secret', { person }, true);
  }
  switch (fate) {
    case 'proud':
      cheer(one, 0.3);
      one.skills.nerve = Math.min(10, one.skills.nerve + 0.6);
      return;
    case 'fine':
      cheer(one, 0.2);
      return;
    case 'scared':
      cheer(one, -0.2);
      return stayHome(company, one, 'grounded', 42);
    case 'hurt':
      cheer(one, -0.3);
      return stayHome(company, one, 'hurt', 120);
    case 'retired':
    case 'lost':
      one.status = 'grounded';
      one.until = null;
      cheer(one, -0.3);
  }
}

/** At home until a day. Whoever does not fly any more stays there. */
export function stayHome(
  company: Company,
  one: Astronaut,
  status: 'hurt' | 'grounded',
  days: number,
): void {
  if (one.status === 'grounded' && one.until === null) return;
  one.status = status;
  one.until = Math.max(one.until ?? 0, company.day + days);
  one.station = 'rest';
  schedule(company, one.until, 'astronaut-back', EVERYBODY.indexOf(one.person));
}
/** The calendar knows people by their place in the list of everybody. */
const EVERYBODY = Object.keys(ASTRONAUTS);
export const personAt = (place: number): string | undefined => EVERYBODY[place];

/** Somebody of the crew who still talks about whoever was lost, or null after some months. */
export function griefOf(company: Company): Talk | null {
  const corps = company.astronauts;
  const last = corps?.lost.at(-1);
  if (!corps || !last || company.day > last.day + CREW.grief || corps.crew.length === 0)
    return null;
  const who = corps.crew[Math.floor((company.day - last.day) / 7) % corps.crew.length];
  return who ? { day: company.day, person: who.person, kind: 'loss', about: last.person } : null;
}

/** Takes some of a list by chance, in the order of the list. */
export function draw<T>(company: Company, from: readonly T[], count: number): T[] {
  const left = [...from];
  while (left.length > count) left.splice(Math.floor(roll(company) * left.length), 1);
  return left;
}
