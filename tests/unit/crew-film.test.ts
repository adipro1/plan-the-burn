import { describe, expect, it } from 'vitest';
import { ASTRONAUTS, CALL_INFOS, SITUATIONS } from '../../src/data/company/astronauts.ts';
import { ORBIT_TROUBLES } from '../../src/data/company/capsules.ts';
import { newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import {
  type CapsuleDesign,
  FIRST_CAPSULE,
  escapeFlight,
  warningsOf,
} from '../../src/game/company/rocket/capsule.ts';
import {
  type CrewPlan,
  type Lift,
  crewChoices,
  endCrew,
  planCrew,
} from '../../src/game/company/rocket/crewFlight.ts';
import { bodyOf, goalOf } from '../../src/game/company/rocket/design.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import {
  type CrewFilm,
  climbFilm,
  crewBeatAt,
  crewFilm,
  morningFilm,
  testFilm,
} from '../../src/render/land/own/crew/schedule.ts';
import { filmOf } from '../../src/render/land/own/orbitPlan.ts';
import { THINGS } from '../../src/render/land/own/crew/things.ts';
import { flyRocket } from '../../src/sim/rocketAscent.ts';
import { planLean } from '../../src/sim/rocketSearch.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { astronautText } from '../../src/text/astronauts.ts';
import { crewText, flyers } from '../../src/text/crewFlight.ts';

const planned = (
  seed: number,
  design: Partial<CapsuleDesign> = {},
  lift: Lift = { how: 'orbit' },
  people: readonly string[] = ['ines'],
  days = 1,
): CrewPlan => {
  const crew = people.map((person) => newAstronaut(person, []));
  const risk = { design: { ...FIRST_CAPSULE, ...design }, days, dummy: false, escape: false };
  return planCrew(
    { risk, crew, lift, warned: warningsOf(risk, crew), mortal: true },
    createRandom(seed),
  );
};
/** Every flight with its two calls made by the crew. */
const played = (plan: CrewPlan) => {
  const calls: string[] = [];
  for (let next = crewChoices(plan, calls); next; next = crewChoices(plan, calls))
    calls.push(next.crew);
  return { calls, film: crewFilm(plan, calls), end: endCrew(plan, calls) };
};
const keys = (film: CrewFilm) => film.beats.map(({ key }) => key);
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('the film of a flight with people', () => {
  it('asks two questions and goes on where it stopped', () => {
    const plan = planned(3);
    const first = crewFilm(plan, []);
    const next = crewChoices(plan, []);
    expect(next).not.toBeNull();
    expect(first.asks).toBeLessThan(first.lasts);
    expect(first.end).toBeNull();
    const second = crewFilm(plan, [next?.crew ?? '']);
    // What was already seen stays exactly where it was, also after a reload.
    expect(second.beats.slice(0, first.beats.length)).toEqual(first.beats);
    expect(second.asks).toBeGreaterThan(first.asks);
    const { film } = played(plan);
    expect(film.beats.slice(0, second.beats.length)).toEqual(second.beats);
    expect(film.asks).toBe(Infinity);
    expect(film.end).not.toBeNull();
  });

  it('has no gap and no beat without time, whatever happens', () => {
    const lifts: Lift[] = [
      { how: 'orbit' },
      { how: 'low', height: 24, speed: 0, climb: Math.PI / 2 },
      { how: 'low', height: 9000, speed: 400, climb: 1.1 },
      { how: 'high', height: 110_000, speed: 4200, climb: 0.2 },
    ];
    for (const lift of lifts)
      for (const seed of SEEDS.slice(0, 7))
        for (const people of [[], ['ines'], ['ines', 'davi', 'maren']]) {
          const { film } = played(
            planned(seed, { shield: 30, spare: false, escape: seed % 2 > 0 }, lift, people),
          );
          let now = 0;
          for (const beat of film.beats) {
            expect(beat.start).toBeCloseTo(now, 6);
            expect(beat.lasts).toBeGreaterThan(0);
            expect(beat.to, `${beat.key} runs backwards`).toBeGreaterThan(beat.from);
            now += beat.lasts;
          }
          expect(film.lasts).toBeCloseTo(now, 6);
          expect(crewBeatAt(film, film.lasts + 5).share).toBe(1);
        }
  }, 30_000);

  it('never shows a loss, a boat or a parade when somebody did not come back', () => {
    let lost = 0;
    for (const seed of SEEDS) {
      const { film, end } = played(planned(seed, { shield: 25, spare: false }));
      const gone = end.people.some(({ fate }) => fate === 'lost');
      const seen = keys(film);
      expect(seen.includes('shore')).toBe(gone);
      if (!gone) continue;
      lost++;
      for (const never of ['gone', 'boat', 'parade', 'splash'] as const)
        expect(seen).not.toContain(never);
      expect(seen.slice(-2)).toEqual(['hush', 'shore']);
    }
    expect(lost).toBeGreaterThan(0);
  }, 30_000);

  it('shows the test of the escape rocket in about 15 seconds', () => {
    for (const late of [false, true]) {
      const { lasts } = testFilm(escapeFlight({ design: FIRST_CAPSULE, late }));
      expect(lasts).toBeGreaterThan(12);
      expect(lasts).toBeLessThan(18);
    }
  });

  it('never shows a break twice with a capsule on top, and ends when it flies alone', () => {
    const sample = SAMPLES.find(({ key }) => key === 'large');
    if (!sample) throw new Error('No large rocket.');
    const goal = goalOf('low');
    const body = bodyOf(sample.plan, sample.payload);
    const { lean } = planLean(body, goal);
    const burst = { kind: 'explosion', stage: 0, after: 40 } as const;
    for (const failures of [[], [burst]]) {
      const flight = flyRocket(body, goal, lean, { failures, record: true });
      const whole = filmOf(flight, goal);
      const film = climbFilm(whole);
      const seen = film.beats.map(({ key }) => key);
      for (const never of ['again', 'why', 'round', 'sunrise']) expect(seen).not.toContain(never);
      expect(seen.at(-1)).toBe(failures.length > 0 ? 'loss' : 'release');
      expect(film.lossAt).toBe(whole.lossAt);
      film.beats.reduce((now, beat) => {
        expect(beat.start).toBeCloseTo(now, 6);
        return now + beat.lasts;
      }, 0);
    }
  });

  it('gives the dummy no farewell', () => {
    expect(keys(morningFilm(0))).toEqual(['dawn', 'hatch', 'town']);
    expect(keys(morningFilm(1))).toContain('wave');
  });
});

describe('the words of a flight with people', () => {
  it('has a wish, a thing and its shape for each of them', () => {
    for (const person of Object.keys(ASTRONAUTS)) {
      const words = flyers[person];
      expect(words, person).toBeDefined();
      for (const line of Object.values(words ?? { missing: '' })) {
        expect(line).not.toBe('');
        expect(line.split(' ').length, line).toBeLessThan(23);
      }
      expect(THINGS[person], person).toBeDefined();
    }
  });

  it('has a name for everything somebody may offer to do', () => {
    for (const trouble of ORBIT_TROUBLES) {
      const words: Partial<Record<string, string>> = astronautText.calls[trouble];
      for (const call of SITUATIONS[trouble].calls)
        expect(words[call], `${trouble} ${call}`).toBeTruthy();
      expect(crewText.went).toHaveProperty(trouble);
    }
    for (const call of Object.keys(CALL_INFOS)) expect(crewText.down.calls).toHaveProperty(call);
  });
});
