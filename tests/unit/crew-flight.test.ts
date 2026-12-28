import { HEADLAND } from '../../src/data/company/buildings.ts';
import { describe, expect, it } from 'vitest';
import { ASTRONAUTS } from '../../src/data/company/astronauts.ts';
import { CREW_JOBS, type Warning } from '../../src/data/company/capsules.ts';
import { corpsOf, newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import { startCompany } from '../../src/game/company/company.ts';
import { act } from '../../src/game/company/engine.ts';
import {
  type CapsuleDesign,
  type CrewRisk,
  FIRST_CAPSULE,
  capsuleMass,
  capsuleOf,
  chanceHome,
  escapeFlight,
  fitCapsule,
  isCapsule,
  saveCapsule,
  tryEscape,
  warningsOf,
} from '../../src/game/company/rocket/capsule.ts';
import {
  type CrewPlan,
  type Lift,
  bookCrew,
  crewChoices,
  endCrew,
  flightAway,
  liftOf,
  planCrew,
  planOfCompany,
} from '../../src/game/company/rocket/crewFlight.ts';
import { flyRocket } from '../../src/sim/rocketAscent.ts';
import { createRandom } from '../../src/sim/rng.ts';

const ORBIT: Lift = { how: 'orbit' };
const LOW: Lift = { how: 'low', height: 9000, speed: 400, climb: 1.1 };
const HIGH: Lift = { how: 'high', height: 110_000, speed: 4200, climb: 0.2 };
const trained = (person: string) => {
  const one = newAstronaut(person, []);
  one.weeks.simulator = 3;
  one.tests = 1;
  return one;
};
/** Back at home without a scratch. */
const WELL: ReadonlySet<string> = new Set(['proud', 'fine', 'scared']);
const risk = (design: Partial<CapsuleDesign> = {}, more: Partial<CrewRisk> = {}): CrewRisk => ({
  design: { ...FIRST_CAPSULE, ...design },
  days: 1,
  dummy: true,
  escape: true,
  ...more,
});
const launch = (
  what: CrewRisk,
  lift: Lift = ORBIT,
  people: readonly string[] = ['ines'],
  mortal = true,
) => {
  const crew = people.map(trained);
  return { risk: what, crew, lift, warned: warningsOf(what, crew), mortal };
};
/** Takes the best idea every time. */
const best = (plan: CrewPlan) => {
  const said: string[] = [];
  for (let next = crewChoices(plan); next; next = crewChoices(plan, said))
    said.push(next.options[0]?.key ?? '');
  return endCrew(plan, said);
};
const worst = (plan: CrewPlan) => {
  const said: string[] = [];
  for (let next = crewChoices(plan); next; next = crewChoices(plan, said))
    said.push(next.options.toSorted((a, b) => a.exact - b.exact)[0]?.key ?? '');
  return endCrew(plan, said);
};

const offers = (person: string) => {
  const plan = planCrew(launch(risk(), ORBIT, [person]), createRandom(4));
  const one = crewChoices(plan);
  expect(one?.ask).toBe('above');
  expect(one?.options.some(({ key }) => key === one.crew)).toBe(true);
  const two = crewChoices(plan, [one?.crew ?? '']);
  expect(two?.ask).toBe('down');
  expect(crewChoices(plan, [one?.crew ?? '', two?.crew ?? ''])).toBeNull();
  return JSON.stringify(two?.options.map(({ call }) => call));
};
const flightTo = (end: 'exploded' | 'orbit') =>
  ({ end, events: [], time: 60, samples: [] }) as unknown as ReturnType<typeof flyRocket>;

describe('the crew capsule', () => {
  it('weighs about 1200 kg for one and 2600 kg for three', () => {
    expect(capsuleMass(FIRST_CAPSULE)).toBeGreaterThan(1050);
    expect(capsuleMass(FIRST_CAPSULE)).toBeLessThan(1250);
    const three = capsuleMass({ ...FIRST_CAPSULE, seats: 3, air: 9 });
    expect(three).toBeGreaterThan(2400);
    expect(three).toBeLessThan(2800);
  });

  it('trades weight for the chance to come home, part by part', () => {
    const full = risk();
    for (const less of [{ escape: false }, { spare: false }, { shield: 10 }, { air: 1 }]) {
      const poor = risk(less);
      expect(capsuleMass(poor.design)).toBeLessThan(capsuleMass(full.design));
      expect(chanceHome(poor)).toBeLessThan(chanceHome(full));
    }
    expect(chanceHome(risk({}, { dummy: false, escape: false }))).toBeLessThan(chanceHome(full));
    expect(chanceHome(full)).toBeGreaterThan(0.9);
    expect(chanceHome(full)).toBeLessThan(0.99);
  });

  it('shows the chance that a flight really has', () => {
    const everybody = Object.keys(ASTRONAUTS);
    for (const [design, more] of [
      [{}, {}],
      [{ escape: false }, {}],
      [{ shield: 10, spare: false }, { dummy: false }],
      [{ air: 1 }, {}],
    ] as const) {
      const what = risk(design, more);
      let home = 0;
      const flights = 260;
      const dice = createRandom(17);
      for (let i = 0; i < flights; i++) {
        const broken = dice() > 0.9;
        const lift = !broken ? ORBIT : dice() < 0.85 ? LOW : HIGH;
        const { people } = best(
          planCrew(launch(what, lift, [everybody[i % everybody.length] ?? '']), dice),
        );
        if (people.every(({ fate }) => WELL.has(fate))) home++;
      }
      expect(Math.abs(home / flights - chanceHome(what))).toBeLessThan(0.06);
    }
  }, 30_000);

  it('warns of everything that could kill, and of nothing else that is harmless', () => {
    expect(warningsOf(risk(), [trained('ines')])).toEqual([]);
    const said = (design: Partial<CapsuleDesign>, more: Partial<CrewRisk> = {}) =>
      warningsOf(risk(design, more), [trained('ines')]);
    expect(said({ escape: false })).toEqual(['no-escape'] satisfies Warning[]);
    expect(said({ spare: false })).toEqual(['no-spare']);
    expect(said({ air: 1 })).toEqual(['little-air']);
    expect(said({ shield: 10 })).toEqual(['thin-shield']);
    expect(said({}, { dummy: false })).toContain('no-dummy');
    expect(said({}, { escape: false })).toContain('no-escape-test');
    expect(warningsOf(risk(), [newAstronaut('ines', [])])).toEqual(['untrained']);
  });

  it('is saved, mended and thrown away when it is broken', () => {
    const company = startCompany('Test', 'normal', 3);
    expect(capsuleOf(company).design).toEqual(FIRST_CAPSULE);
    const changed = act(company, saveCapsule({ ...FIRST_CAPSULE, shield: 999, air: -4 }));
    if (!changed.ok) throw new Error(changed.why);
    expect(changed.company.capsule?.design).toEqual(
      fitCapsule({ ...FIRST_CAPSULE, shield: 60, air: 1 }),
    );
    expect(isCapsule(changed.company.capsule)).toBe(true);
    expect(isCapsule({ design: { seats: 1 }, dummy: [], escape: [] })).toBe(false);
  });

  it('tries its escape rocket from the pad once and learns from it', () => {
    const none = { ...startCompany('Test', 'normal', 3), money: 20 };
    // It goes off on the pad, so there has to be one.
    expect(act(none, tryEscape()).ok).toBe(false);
    const company = {
      ...none,
      buildings: [
        ...none.buildings,
        { id: 900, plot: HEADLAND, kind: 'pad' as const, level: 1 as const, works: null },
      ],
    };
    const tried = act(company, tryEscape());
    if (!tried.ok) throw new Error(tried.why);
    // The insurance pays for the first time with these seats, and only then.
    expect(tried.company.money).toBeGreaterThan(20);
    const again = act(tried.company, tryEscape());
    expect(again.ok && again.company.money < tried.company.money).toBe(true);
    expect(tried.company.capsule?.escape).toEqual([1]);
    const { test } = tried.company.capsule ?? {};
    if (!test) throw new Error('No test.');
    const flight = escapeFlight(test);
    expect(flight.highest).toBeGreaterThan(400);
    expect(flight.touchdown).toBeLessThan(9);
    expect(flight.strongestPush).toBeGreaterThan(8);
  });
});

describe('a flight with people', () => {
  it('hides everything at once, as plain data, and always ends the same way', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const plan = planCrew(launch(risk()), createRandom(seed));
      expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
      expect(best(plan)).toEqual(best(JSON.parse(JSON.stringify(plan)) as CrewPlan));
    }
  });

  it('asks twice, and what is offered depends on who sits there', () => {
    expect(offers('ines')).not.toEqual(offers('obinna'));
  });

  it('lets each of three say their own best idea', () => {
    const three = risk({ seats: 3, air: 10 }, { days: CREW_JOBS['week-above']?.days ?? 7 });
    const plan = planCrew(launch(three, ORBIT, ['ines', 'kenji', 'priya']), createRandom(8));
    const { options } = crewChoices(plan) ?? { options: [] };
    expect(options.length).toBeGreaterThan(1);
    expect(new Set(options.map(({ person }) => person)).size).toBe(options.length);
    expect(best(plan).people).toHaveLength(3);
  });

  it('never kills anybody without a warning, whatever the dice and the player do', () => {
    const dice = createRandom(99);
    for (const lift of [ORBIT, LOW, HIGH])
      for (let i = 0; i < 250; i++) {
        const plan = planCrew({ ...launch(risk(), lift), warned: [] }, dice);
        const end = worst(plan);
        expect(end.outcome).not.toBe('lost');
        expect(['burnt', 'fell', 'air', 'alone']).not.toContain(end.story);
      }
  }, 60_000);

  it('kills nobody with the switch off, even in the worst capsule', () => {
    const poor = risk(
      { escape: false, spare: false, shield: 10, air: 1 },
      { dummy: false, escape: false },
    );
    const dice = createRandom(5);
    let bad = 0;
    for (const lift of [ORBIT, LOW, HIGH])
      for (let i = 0; i < 150; i++) {
        const { people, story } = worst(planCrew(launch(poor, lift, ['ines'], false), dice));
        expect(people.every(({ fate }) => fate !== 'lost')).toBe(true);
        expect(['burnt', 'air']).not.toContain(story);
        if (people.some(({ fate }) => fate === 'retired')) bad++;
      }
    expect(bad).toBeGreaterThan(0);
    // The same with the switch on is not harmless.
    const lost = Array.from({ length: 150 }, () => worst(planCrew(launch(poor), dice)).outcome);
    expect(lost).toContain('lost');
  }, 60_000);

  it('pulls the capsule out of a broken rocket', () => {
    const plan = { ...planCrew(launch(risk(), LOW), createRandom(3)), late: false };
    expect(endCrew(plan)).toMatchObject({ story: 'escaped', outcome: 'partial' });
    expect(crewChoices(plan)).toBeNull();
    expect(flightAway(plan)?.highest).toBeGreaterThan(9500);
    const alone = planCrew(launch(risk({ escape: false }), LOW), createRandom(3));
    expect(endCrew(alone).story).toBe('alone');
    expect(endCrew(planCrew(launch(risk(), HIGH), createRandom(3))).story).toBe('high');
  });

  it('reads from the flight of the rocket where the capsule left it', () => {
    expect(liftOf(flightTo('orbit'), 37)).toEqual({ how: 'orbit' });
    expect(liftOf(flightTo('exploded'), 37)).toMatchObject({ how: 'low', height: 20 });
  });

  it('sends the dummy first and mends what it has found', () => {
    const company = startCompany('Test', 'normal', 3);
    corpsOf(company).crew = [trained('ines')];
    const plan = planOfCompany(company, 'dummy-first', ['ines'], ORBIT, createRandom(2));
    expect(plan.crew).toEqual([]);
    expect(crewChoices(plan)).toBeNull();
    const flawed = { ...plan, shield: 0.4, tied: true };
    expect(endCrew(flawed).found).toEqual(['shield', 'parachute']);
    bookCrew(company, flawed, endCrew(flawed));
    expect(capsuleOf(company).dummy).toEqual([1]);
    const first = planOfCompany(company, 'first-human', ['ines'], ORBIT, createRandom(2));
    expect(first.warned).not.toContain('no-dummy');
    bookCrew(company, first, best(first));
    expect(corpsOf(company).crew[0]?.flights).toBe(1);
  });
});
