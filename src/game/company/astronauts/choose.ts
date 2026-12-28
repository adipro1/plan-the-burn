import { ASTRONAUTS, CREW, QUESTIONS, type Question } from '../../../data/company/astronauts.ts';
import { book, roll, schedule } from '../engine.ts';
import type { Change } from '../engine.ts';
import { addFame } from '../fame.ts';
import type { Company } from '../state.ts';
import {
  type Choice,
  type Corps,
  type Known,
  corpsOf,
  draw,
  hasRetired,
  newAstronaut,
} from './crew.ts';

/** From 4000 letters to three people. */

/** What the answer to each question tells about somebody. */
export const TELLS: Readonly<Record<Question, Known>> = {
  why: 'first',
  red: 'second',
  wrong: 'flaw',
  home: 'riddle',
};

/** How the others hear about it. M, what people say about the agency, and how tired the team gets. */
export const WAYS = {
  hand: { cost: 0, fame: 0.03, tired: 0.12 },
  launch: { cost: 0.2, fame: 0.04, tired: 0 },
  print: { cost: 0, fame: -0.02, tired: 0 },
} as const;
export type Way = keyof typeof WAYS;

const choiceOf = (company: Company, step: Choice['step']): Choice | null => {
  const choice = company.astronauts?.choice;
  return choice?.step === step ? choice : null;
};

/** Free places in the crew. Whoever does not fly any more keeps none. */
export const freePlaces = ({ crew }: Pick<Corps, 'crew'>): number =>
  CREW.taken - crew.filter((one) => !hasRetired(one)).length;

/** The letters come onto the table. */
export function beginChoice(): Change {
  return (company) => {
    const corps = corpsOf(company);
    const places = freePlaces(corps);
    const known = [...corps.crew, ...corps.lost].map(({ person }) => person);
    const others = Object.keys(ASTRONAUTS).filter((one) => !known.includes(one));
    const fresh = others.filter((one) => !corps.written.includes(one));
    // Once everybody has had an answer, whoever got a no writes again.
    const free = fresh.length >= places ? fresh : others;
    if (corps.choice || places <= 0 || free.length === 0) return 'astronaut-no-choice';
    const letters = draw(company, free, CREW.letters);
    // They lie on the table in the order of the post.
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(roll(company) * (i + 1));
      [letters[i], letters[j]] = [letters[j] as string, letters[i] as string];
    }
    corps.choice = { step: 'letters', letters, invited: [], asked: {}, places };
    return null;
  };
}

/** Invites somebody, or cancels that. */
export function invite(person: string, on = true): Change {
  return (company) => {
    const choice = choiceOf(company, 'letters');
    if (!choice?.letters.includes(person)) return 'astronaut-no-choice';
    const others = choice.invited.filter((one) => one !== person);
    if (on && others.length >= CREW.invited) return 'astronaut-chairs-full';
    choice.invited = on ? [...others, person] : others;
    return null;
  };
}

/** How many have to come, so that every place can be filled. */
export const fewest = ({ places, letters }: Choice): number => Math.min(places, letters.length);

export const letThemIn: Change = (company) => {
  const choice = choiceOf(company, 'letters');
  if (!choice) return 'astronaut-no-choice';
  if (choice.invited.length < fewest(choice)) return 'astronaut-nobody-invited';
  choice.step = 'talks';
  return null;
};

export function ask(person: string, question: Question): Change {
  return (company) => {
    const choice = choiceOf(company, 'talks');
    if (!choice?.invited.includes(person) || !QUESTIONS.includes(question))
      return 'astronaut-no-choice';
    const asked = choice.asked[person] ?? [];
    if (asked.includes(question) || asked.length >= CREW.questions) return 'astronaut-asked-enough';
    choice.asked[person] = [...asked, question];
    return null;
  };
}

export const knownFrom = (choice: Choice, person: string): Known[] =>
  (choice.asked[person] ?? []).map((question) => TELLS[question]);

/** The last visitor has left. */
export const stopTalking: Change = (company) => {
  const choice = choiceOf(company, 'talks');
  if (!choice) return 'astronaut-no-choice';
  choice.step = 'choice';
  return null;
};

/** These join. The crew begins its first week. */
export function take(people: readonly string[]): Change {
  return (company) => {
    const choice = choiceOf(company, 'choice');
    if (!choice) return 'astronaut-no-choice';
    const fits = people.every((one) => choice.invited.includes(one));
    if (!fits || new Set(people).size !== people.length || people.length !== fewest(choice))
      return 'astronaut-three';
    const corps = corpsOf(company);
    if (corps.crew.length === 0 && !company.calendar.some(({ type }) => type === 'astronaut-week'))
      schedule(company, company.day + 7, 'astronaut-week');
    corps.crew.push(...people.map((one) => newAstronaut(one, knownFrom(choice, one))));
    corps.written.push(...people);
    choice.step = 'others';
    return null;
  };
}

/** Whoever gets a real letter may write back, and would come if a place is free. */
export function answerLetters(way: Way): Change {
  return (company) => {
    const corps = corpsOf(company);
    const choice = choiceOf(company, 'others');
    const info = WAYS[way];
    if (!choice || !info) return 'astronaut-no-choice';
    if (company.money < info.cost) return 'not-enough-money';
    book(company, 'crew', -info.cost);
    addFame(company, info.fame);
    const team = company.teams.operations;
    team.tired = Math.min(1, team.tired + info.tired);
    const others = choice.letters.filter((one) => !corps.written.includes(one));
    if (way === 'print') corps.written.push(...others);
    else {
      corps.answered = [...new Set([...corps.answered, ...others])];
      schedule(company, company.day + 30, 'astronaut-letter', Math.floor(roll(company) * 1000));
    }
    corps.choice = null;
    return null;
  };
}
