import {
  CREW,
  EXAM,
  EXAMS,
  type ExamKey,
  SITUATIONS,
  type Situation,
  type Skill,
  type Station,
  WEEKS,
} from '../../../data/company/astronauts.ts';
import { book, roll, schedule, tell } from '../engine.ts';
import type { Change, Handlers } from '../engine.ts';
import { addFame } from '../fame.ts';
import type { Company } from '../state.ts';
import {
  type Astronaut,
  type Corps,
  type Exam,
  type ExamStep,
  type Known,
  areEnemies,
  areFriends,
  bondOf,
  centreOf,
  changeBond,
  cheer,
  chemistry,
  corpsOf,
  flawOf,
  infoOf,
  isReady,
  learnAbout,
  personAt,
  say,
  share,
  stayHome,
  strengthsOf,
} from './crew.ts';
import { reactionOf, tryCall } from './react.ts';

/** Weeks in the training centre, and the test in its simulator. */

export function sendTo(person: string, station: Station): Change {
  return (company) => {
    const one = company.astronauts?.crew.find((other) => other.person === person);
    if (!one || !isReady(one)) return 'astronaut-away';
    if (centreOf(company)?.step !== 0) return 'astronaut-no-centre';
    one.station = station;
    return null;
  };
}

export const astronautHandlers: Handlers = {
  'astronaut-week'(company) {
    passWeek(company);
    schedule(company, company.day + 7, 'astronaut-week');
  },
  'astronaut-centre'(company) {
    tell(company, 'astronaut-centre', {}, true);
  },
  'astronaut-back'(company, place) {
    const person = personAt(place);
    const one = corpsOf(company).crew.find((other) => other.person === person);
    if (!one || one.until === null || company.day < one.until) return;
    Object.assign(one, { status: 'ready', until: null, tired: 0.1 });
    tell(company, 'astronaut-back', { person: one.person });
  },
  'astronaut-letter'(company, luck) {
    const { answered, written } = corpsOf(company);
    const free = answered.filter((one) => !written.includes(one));
    const person = free[luck % free.length];
    if (!person) return;
    say(company, person, 'thanks');
    tell(company, 'astronaut-letter', { person });
  },
};

/** Everything that happens in seven days. */
export function passWeek(company: Company): void {
  const corps = corpsOf(company);
  corps.weeks++;
  if (corps.weeks % 4 === 0 && corps.crew.length > 0)
    book(company, 'salaries', -CREW.salary * corps.crew.length);
  if (centreOf(company)?.step !== 0) return;
  const here = corps.crew.filter(isReady);
  const news = meet(company, corps, here);
  for (const one of here) news.push(...train(company, corps, one, here));
  // One line a week is enough. What has happened comes before what is always the same.
  if (news.length === 0 && here.length > 0) {
    const one = here[corps.weeks % here.length];
    if (one && one.station !== 'rest')
      say(company, one.person, 'training', { pick: corps.weeks % 2 === 0 ? 0 : 1 });
  }
  for (const speak of news.slice(0, 1)) speak();
  const teller = here.find(
    (one) => one.secret === 'hidden' && comesOut(one) && corps.tells === null,
  );
  if (teller) {
    corps.tells = teller.person;
    tell(company, 'astronaut-secret', { person: teller.person }, true);
  }
}

const comesOut = ({ person, weeks }: Astronaut): boolean => {
  const { at, weeks: needed = Infinity } = infoOf(person).secret;
  return (weeks[at as Station] ?? 0) >= needed;
};

/** Friends in the same room, and people who should not be in the same room. */
function meet(company: Company, corps: Corps, here: readonly Astronaut[]): (() => void)[] {
  const news: (() => void)[] = [];
  here.forEach((a, i) => {
    for (const b of here.slice(i + 1)) {
      if (a.station !== b.station) continue;
      const before = bondOf(corps, a.person, b.person);
      const warmth = [a, b].reduce(
        (sum, { person }) =>
          sum +
          strengthsOf(person).reduce((all, { warmth: by = 0 }) => all + by, 0) +
          (flawOf(person).warmth ?? 0),
        0,
      );
      const like = chemistry(a.person, b.person);
      // On the sofa even people who do not get on find out that they both like cake.
      const by = a.station === 'rest' ? 0.08 + 0.05 * like : like > 0 ? 0.13 * like : 0.12 * like;
      const now = changeBond(corps, a.person, b.person, by + warmth);
      const about = { person: a.person, other: b.person };
      if (before < CREW.friends && now >= CREW.friends) {
        cheer(a, 0.1);
        cheer(b, 0.1);
        tell(company, 'astronaut-friends', about);
        news.push(() => say(company, a.person, 'friend', { about: b.person }));
      }
      if (before > CREW.enemies && now <= CREW.enemies) {
        cheer(a, -0.15);
        cheer(b, -0.15);
        tell(company, 'astronaut-quarrel', about);
        news.push(() => say(company, a.person, 'quarrel', { about: b.person }));
      }
    }
  });
  return news;
}

/** What one week does to one person, without doing it. */
export function weekFor(
  corps: Corps,
  one: Astronaut,
  station: Station = one.station,
): { readonly gains: Partial<Record<Skill, number>>; readonly tires: number } {
  const { gains, tires } = WEEKS[station];
  const together = corps.crew.filter(
    (other) => other !== one && isReady(other) && other.station === station,
  );
  const cross = together.some(({ person }) => areEnemies(corps, one.person, person));
  const happy = together.some(({ person }) => areFriends(corps, one.person, person));
  const gifts = strengthsOf(one.person);
  const teaches =
    gifts.reduce((product, { learns }) => product * (learns?.[station] ?? 1), 1) *
    (cross ? 0.6 : 1) *
    (0.8 + 0.25 * one.mood) *
    (1 - 0.8 * Math.max(0, one.tired - 0.5));
  const strain =
    gifts.reduce((product, { strain: by = 1 }) => product * by, 1) *
    (flawOf(one.person).strain ?? 1) *
    (cross ? 1.2 : 1) *
    (happy ? 0.85 : 1);
  return {
    gains: Object.fromEntries(
      Object.entries(gains).map(([skill, by]) => [
        skill,
        // What somebody knows already is not new any more.
        by * teaches * ((10 - one.skills[skill as Skill]) / 6),
      ]),
    ),
    tires: tires > 0 ? tires * strain : tires,
  };
}

function train(
  company: Company,
  corps: Corps,
  one: Astronaut,
  here: readonly Astronaut[],
): (() => void)[] {
  const { person, station } = one;
  const { gains, tires } = weekFor(corps, one);
  const before = one.tired;
  for (const [skill, by] of Object.entries(gains) as [Skill, number][])
    one.skills[skill] = Math.min(10, one.skills[skill] + by);
  one.tired = share(one.tired + tires);
  one.weeks[station] = (one.weeks[station] ?? 0) + 1;
  if (station === 'rest') cheer(one, 0.07);
  else if (one.tired > CREW.tired) cheer(one, -0.06);
  // Nobody gets hurt without having said weeks before that it is too much.
  if (one.tired >= CREW.worn && before >= CREW.tired) {
    cheer(one, -0.15);
    stayHome(company, one, 'hurt', CREW.hurt * 7);
    for (const other of here)
      if (other !== one && areFriends(corps, person, other.person)) cheer(other, -0.08);
    tell(company, 'astronaut-hurt', { person }, true);
    return [() => say(company, person, 'hurt')];
  }
  if (one.tired >= CREW.tired && before < CREW.tired) {
    tell(company, 'astronaut-tired', { person }, true);
    return [() => say(company, person, 'tired')];
  }
  return [];
}

/** What the player says to somebody who has told them something. */
export function answerSecret(how: 'stay' | 'leave'): Change {
  return (company) => {
    const corps = corpsOf(company);
    const one = corps.crew.find(({ person }) => person === corps.tells);
    if (!one) return 'astronaut-no-secret';
    corps.tells = null;
    if (how === 'stay') {
      one.secret = 'told';
      learnAbout(one, 'secret');
      cheer(one, 0.2);
      const { fame } = infoOf(one.person).secret;
      if (fame) addFame(company, fame);
      return null;
    }
    corps.crew = corps.crew.filter((other) => other !== one);
    for (const other of corps.crew)
      cheer(other, areFriends(corps, one.person, other.person) ? -0.35 : -0.15);
    return null;
  };
}

/** Days until the simulator can be used for a test, 0 for now. */
export function testIn(company: Company): number {
  const tested = company.astronauts?.tested ?? null;
  return tested === null ? 0 : Math.max(0, Math.ceil(tested + EXAM.every - company.day));
}

export const beginExam: Change = (company) => {
  const corps = corpsOf(company);
  if (centreOf(company)?.step !== 0) return 'astronaut-no-centre';
  if (corps.exam || testIn(company) > 0) return 'astronaut-no-test';
  const here = corps.crew.filter(isReady);
  if (here.length === 0) return 'astronaut-too-few';
  const keys = Object.keys(EXAMS) as ExamKey[];
  const key = keys[corps.tests % keys.length] as ExamKey;
  corps.exam = {
    key,
    // The first one is meant to be understood.
    left: EXAMS[key].time + (corps.tests === 0 ? 10 : 0),
    step: 0,
    out: [],
    offers: [],
    said: [],
    end: null,
    seen: [],
  };
  corps.tested = company.day;
  corps.tests++;
  offer(company, corps, corps.exam);
  return null;
};

export const troubleOf = ({ key, step }: Exam): Situation =>
  EXAMS[key].steps[Math.min(2, step)] ?? EXAMS[key].steps[2];

/** Each of them says what they would do. The dice for how they feel are thrown now. */
function offer(company: Company, { crew }: Corps, exam: Exam): void {
  const situation = troubleOf(exam);
  exam.offers = crew.filter(isReady).flatMap((one) => {
    const { calls, first, stress } = reactionOf(one, situation, () => roll(company));
    const mine = calls.find(({ call }) => call === first);
    return mine && !exam.out.includes(one.person) ? [{ person: one.person, stress, ...mine }] : [];
  });
}

/** One of them does what they have offered. Null: nobody has said anything, so the boldest acts. */
export function answerExam(person: string | null): Change {
  return (company) => {
    const corps = corpsOf(company);
    const { exam, crew } = corps;
    if (!exam || exam.end !== null) return 'nothing-to-answer';
    const chosen =
      person === null
        ? exam.offers.toSorted((a, b) => a.seconds - b.seconds)[0]
        : exam.offers.find((one) => one.person === person);
    const one = crew.find((other) => other.person === chosen?.person);
    if (!chosen || !one) return 'nothing-to-answer';
    const end = tryCall(chosen.exact, () => roll(company));
    exam.said.push({ ...chosen, step: exam.step, end, ...(person === null && { alone: true }) });
    exam.left -= chosen.seconds + (end === 'well' ? 0 : EXAM.mistake);
    if (end === 'badly') {
      exam.out.push(chosen.person);
      cheer(one, -0.05 - (flawOf(one.person).broods ?? 0));
    } else {
      const situation = troubleOf(exam);
      const { skill } = SITUATIONS[situation];
      one.skills[skill] = Math.min(10, one.skills[skill] + 0.2);
      one.skills.nerve = Math.min(10, one.skills.nerve + 0.1);
      exam.step++;
      exam.out = [];
    }
    if (exam.left <= 0) exam.end = 'failed';
    else if (exam.step > 2) exam.end = exam.left < 6 ? 'close' : 'passed';
    else {
      offer(company, corps, exam);
      // All of them have tried. Then it begins again with whoever is still standing.
      if (exam.offers.length === 0) {
        exam.out = [];
        offer(company, corps, exam);
      }
    }
    if (exam.end) finishExam(company, corps, exam);
    return null;
  };
}

function finishExam(company: Company, corps: Corps, exam: Exam): void {
  const passed = exam.end !== 'failed';
  exam.offers = [];
  for (const one of corps.crew.filter(isReady)) {
    const mine = exam.said.filter(({ person }) => person === one.person);
    one.tired = share(one.tired + EXAM.tires);
    cheer(one, passed ? 0.1 : -0.08);
    if (passed) one.tests++;
    for (const { step, end } of mine) {
      const situation = EXAMS[exam.key].steps[step];
      if (situation && end !== 'badly') one.drilled[situation] = (one.drilled[situation] ?? 0) + 1;
    }
    const seen = seenIn(one, mine);
    if (seen && learnAbout(one, seen)) exam.seen.push({ person: one.person, what: seen });
  }
  const best = exam.said.toReversed().find(({ end }) => (end === 'badly') !== passed);
  if (best) say(company, best.person, passed ? 'praise' : 'slip');
}

/** People show who they are when it gets serious: a gift by using it, a flaw by a mistake. */
function seenIn({ person, known }: Astronaut, mine: readonly ExamStep[]): Known | null {
  if (mine.length === 0) return null;
  const gifts = strengthsOf(person);
  const used = gifts.findIndex(({ offers }) => mine.some(({ call }) => call === offers));
  const names: Known[] = ['first', 'second'];
  const slipped = mine.some(({ end }) => end !== 'well') || flawOf(person).first !== undefined;
  const order: Known[] = [
    ...(used >= 0 ? names.slice(used, used + 1) : []),
    ...(slipped ? (['flaw'] as const) : []),
    ...names,
    'flaw',
  ];
  return order.find((one) => !known.includes(one)) ?? null;
}

export const closeExam: Change = (company) => {
  const corps = corpsOf(company);
  if (!corps.exam?.end) return 'nothing-to-answer';
  corps.exam = null;
  return null;
};
