import {
  armKit,
  CENTRE,
  centreKit,
  DONE,
  ROUND,
} from '../../src/render/land/training/centreKit.ts';
import { describe, expect, it } from 'vitest';
import {
  ASTRONAUTS,
  CREW,
  EXAMS,
  QUESTIONS,
  SITUATIONS,
  SKILLS,
  type Situation,
} from '../../src/data/company/astronauts.ts';
import {
  type Astronaut,
  buildCentre,
  cameBack,
  centreOf,
  chemistry,
  corpsOf,
  findCause,
  flightsStopped,
  griefOf,
  isReady,
  newAstronaut,
  setMortal,
} from '../../src/game/company/astronauts/crew.ts';
import {
  answerLetters,
  ask,
  beginChoice,
  invite,
  letThemIn,
  stopTalking,
  take,
} from '../../src/game/company/astronauts/choose.ts';
import { fateOf, reactionOf, tryCall } from '../../src/game/company/astronauts/react.ts';
import { isCorps, mendAstronauts } from '../../src/game/company/astronauts/save.ts';
import {
  answerExam,
  answerSecret,
  astronautHandlers,
  beginExam,
  closeExam,
  passWeek,
  sendTo,
  testIn,
} from '../../src/game/company/astronauts/train.ts';
import { handlers, startCompany } from '../../src/game/company/company.ts';
import { act, advance, clone } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import type { Company } from '../../src/game/company/state.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { astronautText, astronauts } from '../../src/text/astronauts.ts';

const EVERYBODY = Object.keys(ASTRONAUTS);
const all = { ...handlers, ...astronautHandlers };

function must(company: Company, change: Change): Company {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}
const why = (company: Company, change: Change) => {
  const result = act(company, change);
  return result.ok ? null : result.why;
};
const begin = (seed = 1) => {
  const company = startCompany('Test', 'normal', seed);
  company.money = 100;
  return company;
};
/** An agency with these three and a finished training centre. */
function withCrew(people: readonly string[], seed = 1): Company {
  const company = begin(seed);
  const corps = corpsOf(company);
  corps.crew = people.map((one) => newAstronaut(one, []));
  corps.written = [...people];
  corps.centre = 0;
  return company;
}
const crewOf = (company: Company) => corpsOf(company).crew;
const one = (company: Company, person: string) =>
  crewOf(company).find((other) => other.person === person) as Astronaut;

const half = () => 0.5;
const best = (person: Astronaut, situation: Situation) =>
  Math.max(...reactionOf(person, situation, half).calls.map(({ exact }) => exact));
/** Plays one test, always with the best offer or always with the worst. */
function play(people: readonly string[], seed: number, clever: boolean, tests = 0, more = 0) {
  let company = withCrew(people, seed);
  corpsOf(company).tests = tests;
  for (const { skills } of crewOf(company))
    for (const skill of SKILLS) skills[skill] = Math.min(10, skills[skill] + more);
  company = must(company, beginExam);
  for (let i = 0; i < 20 && corpsOf(company).exam?.end === null; i++) {
    const offers = corpsOf(company).exam?.offers ?? [];
    const by = offers.toSorted(
      (a, b) => b.exact - b.seconds * 0.012 - (a.exact - a.seconds * 0.012),
    );
    const chosen = clever ? by[0] : by.at(-1);
    company = must(company, answerExam(chosen?.person ?? null));
  }
  return company;
}

/** How often somebody passes, by thinking or by always taking the worst. */
function rate(clever: boolean, more = 0, tests: readonly number[] = [1, 2, 3, 4]): number {
  let passed = 0;
  const games = 400;
  for (let seed = 0; seed < games; seed++) {
    const people = EVERYBODY.slice(seed % 12, (seed % 12) + 3);
    const company = play(people, seed, clever, tests[seed % tests.length], more);
    if (corpsOf(company).exam?.end !== 'failed') passed++;
  }
  return passed / games;
}

describe('the fourteen people', () => {
  it('have all their words', () => {
    expect(EVERYBODY).toHaveLength(14);
    expect(Object.keys(astronauts).toSorted()).toEqual(EVERYBODY.toSorted());
    for (const person of EVERYBODY) {
      const words = astronauts[person] as (typeof astronauts)[string];
      expect(Object.keys(words.answers)).toEqual([...QUESTIONS]);
      const lines =
        JSON.stringify(words) + words.friend('X') + words.quarrel('X') + words.loss('X');
      expect(lines).not.toMatch(/—|–|\b[A-Z]{4,}\b/);
    }
  });

  it('like and dislike people who exist, and never the same one', () => {
    for (const [person, { likes, rubs }] of Object.entries(ASTRONAUTS)) {
      for (const other of [...likes, ...rubs]) expect(EVERYBODY).toContain(other);
      expect([...likes, ...rubs]).not.toContain(person);
      for (const other of likes) expect(chemistry(person, other)).toBe(1);
    }
  });

  it('have different flaws, and words for every call that can be offered', () => {
    expect(new Set(Object.values(ASTRONAUTS).map(({ flaw }) => flaw)).size).toBe(14);
    for (const [situation, { calls }] of Object.entries(SITUATIONS))
      expect(Object.keys(astronautText.calls[situation as Situation]).toSorted()).toEqual(
        [...calls].toSorted(),
      );
  });
});

describe('choosing', () => {
  it('goes from nine letters to three people', () => {
    let company = must(begin(), beginChoice());
    const { letters } = corpsOf(company).choice as { letters: string[] };
    expect(new Set(letters).size).toBe(9);
    expect(why(company, letThemIn)).toBe('astronaut-nobody-invited');
    for (const person of letters.slice(0, 5)) company = must(company, invite(person));
    expect(why(company, invite(letters[5] as string))).toBe('astronaut-chairs-full');
    company = must(company, letThemIn);
    const [first = '', second = '', third = ''] = letters;
    company = must(company, ask(first, 'why'));
    company = must(company, ask(first, 'wrong'));
    expect(why(company, ask(first, 'home'))).toBe('astronaut-asked-enough');
    company = must(company, stopTalking);
    expect(why(company, take([first, second]))).toBe('astronaut-three');
    expect(why(company, take([first, first, second]))).toBe('astronaut-three');
    company = must(company, take([first, second, third]));
    expect(one(company, first).known).toEqual(['first', 'flaw']);
    expect(one(company, second).known).toEqual([]);
    company = must(company, answerLetters('hand'));
    expect(corpsOf(company).choice).toBeNull();
    expect(why(company, beginChoice())).toBe('astronaut-no-choice');
    company = advance(company, company.day + 40, all);
    const thanks = corpsOf(company).talk.find(({ kind }) => kind === 'thanks');
    expect(letters.slice(3)).toContain(thanks?.person);
  });

  it('offers the others again only if they got a real answer', () => {
    for (const way of ['hand', 'print'] as const) {
      let company = must(begin(3), beginChoice());
      const letters = corpsOf(company).choice?.letters ?? [];
      const mine = letters.slice(0, 3);
      for (const person of mine) company = must(company, invite(person));
      company = must(must(company, letThemIn), stopTalking);
      company = must(must(company, take(mine)), answerLetters(way));
      corpsOf(company).crew.pop();
      company = must(company, beginChoice());
      expect(corpsOf(company).choice?.letters).toHaveLength(way === 'hand' ? 9 : 5);
      expect(corpsOf(company).choice?.places).toBe(1);
    }
  });
});

describe('training', () => {
  it('costs money, takes sixty days and shows three steps', () => {
    let company = must(begin(), buildCentre());
    expect(company.money).toBe(88);
    const steps = new Set([centreOf(company)?.step]);
    for (let day = 5; day <= 60; day += 5) {
      company = advance(company, day, all);
      steps.add(centreOf(company)?.step);
    }
    expect([...steps]).toEqual([1, 2, 3, 0]);
  });

  it('teaches each skill at its station and makes tired', () => {
    let company = withCrew(['ines', 'emil', 'priya']);
    company = must(company, sendTo('ines', 'centrifuge'));
    company = must(company, sendTo('emil', 'pool'));
    company = must(company, sendTo('priya', 'simulator'));
    const before = clone(company);
    passWeek(company);
    expect(one(company, 'ines').skills.nerve).toBeGreaterThan(one(before, 'ines').skills.nerve);
    expect(one(company, 'emil').skills.hands).toBeGreaterThan(one(before, 'emil').skills.hands);
    expect(one(company, 'priya').skills.pilot).toBeGreaterThan(one(before, 'priya').skills.pilot);
    expect(one(company, 'emil').tired).toBeGreaterThan(0.1);
    company = must(company, sendTo('emil', 'rest'));
    passWeek(company);
    expect(one(company, 'emil').tired).toBe(0);
  });

  it('hurts only people who said weeks before that they are tired', () => {
    const company = withCrew(['odile']);
    one(company, 'odile').station = 'centrifuge';
    let told = Infinity;
    for (let week = 0; week < 12 && isReady(one(company, 'odile')); week++) {
      passWeek(company);
      if (company.notices.some(({ kind }) => kind === 'astronaut-tired'))
        told = Math.min(told, week);
      company.day += 7;
    }
    expect(one(company, 'odile').status).toBe('hurt');
    expect(told).toBeLessThan(5);
    const later = advance(company, company.day + 30, all);
    expect(one(later, 'odile').status).toBe('ready');
  });

  it('makes friends of people who like each other, and enemies of the others', () => {
    const company = withCrew(['wanjiru', 'callum', 'tariq']);
    for (let week = 0; week < 8; week++) {
      for (const person of crewOf(company)) {
        person.station = 'pool';
        person.tired = 0;
      }
      passWeek(company);
    }
    const kinds = company.notices.map(({ kind, values }) => `${kind} ${String(values['other'])}`);
    expect(kinds).toContain('astronaut-friends callum');
    expect(kinds).toContain('astronaut-quarrel tariq');
  });

  it('brings every secret of the ground to light, and an answer ends it', () => {
    for (const person of EVERYBODY) {
      const { at, weeks = 0 } = (ASTRONAUTS[person] as (typeof ASTRONAUTS)[string]).secret;
      let company = withCrew([person]);
      if (at === 'back') cameBack(company, person, 'proud');
      else {
        one(company, person).station = at as 'pool';
        for (let week = 0; week < weeks; week++) {
          expect(corpsOf(company).tells).toBeNull();
          one(company, person).tired = 0;
          passWeek(company);
        }
      }
      expect(corpsOf(company).tells).toBe(person);
      const gone = must(company, answerSecret('leave'));
      expect(crewOf(gone)).toHaveLength(0);
      company = must(company, answerSecret('stay'));
      expect(one(company, person).secret).toBe('told');
    }
  });

  it('gives the same weeks for the same dice, whatever the speed of time', () => {
    const start = withCrew(['maren', 'davi', 'kenji'], 9);
    start.calendar.push({ id: 9999, day: 7, type: 'astronaut-week', about: 0 });
    start.calendar.sort((a, b) => a.day - b.day);
    const quick = advance(start, 27, all);
    let slow = start;
    for (let day = 1; day <= 27; day++) slow = advance(slow, day, all);
    expect(slow.astronauts).toEqual(quick.astronauts);
  });
});

describe('how somebody reacts', () => {
  it('is better with a calm head, and worse with a secret nobody knows', () => {
    const callum = newAstronaut('callum', []);
    const hidden = best(callum, 'splash');
    callum.secret = 'told';
    expect(best(callum, 'splash')).toBeGreaterThan(hidden + 0.2);
    const tired = { ...callum, tired: 0.9 };
    expect(best(tired, 'splash')).toBeLessThan(best(callum, 'splash'));
    const trained = { ...callum, skills: { ...callum.skills, nerve: 10, hands: 9 } };
    expect(best(trained, 'splash')).toBeGreaterThan(best(callum, 'splash'));
  });

  it('gives everybody something to do in every situation, at most three things', () => {
    const calls = new Set<string>();
    for (const person of EVERYBODY)
      for (const situation of Object.keys(SITUATIONS) as Situation[]) {
        const reaction = reactionOf(newAstronaut(person, []), situation, half);
        expect(reaction.calls.length).toBeGreaterThan(0);
        expect(reaction.calls.length).toBeLessThanOrEqual(3);
        expect(reaction.calls.map(({ call }) => call)).toContain(reaction.first);
        calls.add(reaction.first);
        for (const { exact } of reaction.calls) expect(exact).toBeGreaterThanOrEqual(0.1);
      }
    // Not everybody does the same.
    expect(calls.size).toBeGreaterThanOrEqual(5);
  });

  it('keeps its odds', () => {
    const dice = createRandom(4);
    const ends = Array.from({ length: 4000 }, () => tryCall(0.6, dice));
    expect(ends.filter((end) => end === 'well').length / 4000).toBeCloseTo(0.6, 1);
  });
});

describe('danger', () => {
  const worst = { danger: 1, warned: true, escape: false, spare: false };
  const person = newAstronaut('davi', []);

  it('never kills anybody without a warning, or with the switch off', () => {
    const dice = createRandom(8);
    for (let i = 0; i < 500; i++) {
      expect(fateOf({ ...worst, warned: false }, person, true, dice)).not.toBe('lost');
      expect(fateOf(worst, person, false, dice)).not.toBe('lost');
    }
    expect(fateOf(worst, person, true, () => 0.1)).toBe('lost');
    expect(fateOf(worst, person, false, () => 0.1)).toBe('retired');
  });

  it('is much smaller with an escape rocket and a spare parachute', () => {
    const count = (risk: typeof worst) => {
      const dice = createRandom(5);
      return Array.from({ length: 2000 }, () => fateOf(risk, person, true, dice)).filter(
        (fate) => fate === 'lost',
      ).length;
    };
    expect(count({ ...worst, escape: true, spare: true })).toBeLessThan(count(worst) / 3);
  });

  it('stops the flights after a loss, until the cause is known and it was quiet for a while', () => {
    let company = withCrew(['ines', 'davi', 'odile']);
    const money = company.money;
    cameBack(company, 'ines', 'lost', 'heat-shield');
    expect(company.money).toBe(money);
    expect(crewOf(company).map((other) => other.person)).toEqual(['davi', 'odile']);
    expect(corpsOf(company).lost[0]).toMatchObject({ person: 'ines', cause: 'heat-shield' });
    expect(griefOf(company)?.about).toBe('ines');
    expect(flightsStopped(company)).toBe('astronaut-cause-open');
    company = must(company, findCause());
    expect(flightsStopped(company)).toBe('astronaut-silence');
    company.day += CREW.silence;
    expect(flightsStopped(company)).toBeNull();
  });

  it('keeps everybody alive with the switch off, but they do not fly any more', () => {
    const company = must(withCrew(['ines']), setMortal(false));
    cameBack(company, 'ines', 'lost');
    expect(one(company, 'ines')).toMatchObject({ status: 'grounded', until: null });
    expect(corpsOf(company).lost).toHaveLength(0);
  });
});

describe('the test in the simulator', () => {
  it('is worth thinking about', () => {
    const [good, bad] = [rate(true), rate(false)];
    expect(good).toBeGreaterThan(0.55);
    expect(good).toBeLessThan(0.95);
    expect(bad).toBeLessThan(good - 0.25);
  });

  it('shows something new about people, and cannot be done again at once', () => {
    let company = play(['bogdan', 'priya', 'maren'], 2, true);
    expect(corpsOf(company).exam?.seen.length).toBeGreaterThan(0);
    company = must(company, closeExam);
    expect(testIn(company)).toBe(28);
    expect(why(company, beginExam)).toBe('astronaut-no-test');
  });

  it('goes on without an answer', () => {
    const company = must(must(withCrew(['tariq', 'callum']), beginExam), answerExam(null));
    expect(corpsOf(company).exam?.said[0]).toMatchObject({ person: 'callum', alone: true });
  });

  it('rewards training, in each of the four tests', () => {
    for (const tests of Object.keys(EXAMS).keys())
      expect(rate(true, 3, [tests])).toBeGreaterThan(rate(true, 0, [tests]) + 0.1);
  });
});

describe('saves', () => {
  it('keeps what is right and drops what is broken', () => {
    let company = must(must(begin(), beginChoice()), buildCentre());
    expect(isCorps(JSON.parse(JSON.stringify(company.astronauts)))).toBe(true);
    company = withCrew(['ines', 'davi']);
    company = must(company, beginExam);
    const copy = clone(company);
    mendAstronauts(copy);
    expect(copy.astronauts).toEqual(company.astronauts);
    const exam = clone(company);
    Object.assign(corpsOf(exam).exam ?? {}, { key: 'dragon' });
    mendAstronauts(exam);
    expect(exam.astronauts?.exam).toBeNull();
    expect(exam.astronauts?.crew).toHaveLength(2);
    const broken = clone(company);
    one(broken, 'davi').skills.nerve = Number.NaN;
    broken.calendar.push({ id: 1, day: 9, type: 'astronaut-week', about: 0 });
    mendAstronauts(broken);
    expect(broken.astronauts).toBeUndefined();
    expect(broken.calendar.some(({ type }) => type.startsWith('astronaut-'))).toBe(false);
  });
});

describe('the training centre on the land', () => {
  it.each([1, 2, 3, DONE])('stays on its plot and is not too heavy, step %i', (step) => {
    const shape = centreKit(step).shape();
    shape.computeBoundingBox();
    const box = shape.boundingBox!;
    expect(Math.max(-box.min.x, box.max.x)).toBeLessThanOrEqual(CENTRE.wide / 2 + 0.1);
    expect(Math.max(-box.min.z, box.max.z)).toBeLessThanOrEqual(CENTRE.deep / 2 + 0.1);
    // One draw call, and about as many corners as another finished building.
    expect(shape.getAttribute('position').count).toBeLessThan(90_000);
  });
  it('has room for the arm to turn', () => {
    const shape = armKit().shape();
    shape.computeBoundingSphere();
    const places = shape.getAttribute('position');
    let far = 0;
    for (let i = 0; i < places.count; i++)
      far = Math.max(far, Math.hypot(places.getX(i), places.getZ(i)));
    expect(far).toBeLessThan(ROUND.r - 0.4);
  });
});
