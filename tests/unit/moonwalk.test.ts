import { describe, expect, it } from 'vitest';
import { PADS } from '../../src/data/company/rockets.ts';
import { LONGS, MOONSHIP, MOONWALK_JOBS } from '../../src/data/company/moonwalk.ts';
import { ASTRONAUTS } from '../../src/data/company/astronauts.ts';
import { corpsOf, newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import { startCompany } from '../../src/game/company/company.ts';
import { type CapsuleDesign, capsuleMass } from '../../src/game/company/rocket/capsule.ts';
import { type RocketPlan, bodyOf, goalOf } from '../../src/game/company/rocket/design.ts';
import {
  LONGEST_WORDS,
  type MoonwalkPlan,
  type MoonwalkQuestion,
  bookMoonwalk,
  cleanWords,
  endMoonwalk,
  flyMoonwalk,
  isMoonMemory,
  isMoonwalkAnswer,
  moonWarnings,
  moonshipWeights,
  moonwalkChoices,
  planMoonwalk,
} from '../../src/game/company/rocket/moonwalk.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import { shoreFilm, walkFilm } from '../../src/render/moon/walk/film.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { mostPayload } from '../../src/sim/rocketSearch.ts';
import { massOfRocket } from '../../src/sim/rocketEquation.ts';

const SHIP: CapsuleDesign = {
  seats: 3,
  air: 12,
  shield: 50,
  escape: true,
  spare: true,
  windows: 2,
};
const people = ['ines', 'priya', 'kenji'];
const launch = (more: Partial<Parameters<typeof planMoonwalk>[0]> = {}) => ({
  design: SHIP,
  crew: people.map((person) => ({ ...newAstronaut(person, []), tests: 1 })),
  tried: true,
  robot: 'plain' as const,
  bonds: {},
  mortal: true,
  ...more,
});
const plan = (seed: number, more = {}) => planMoonwalk(launch(more), createRandom(seed));

/** Says one thing after the other until nobody asks any more. */
function play(of: MoonwalkPlan, say: (question: MoonwalkQuestion) => string) {
  const said: string[] = [];
  for (let i = 0; i < 40; i++) {
    const next = moonwalkChoices(of, said);
    if (!next) return { said, end: endMoonwalk(of, said), state: flyMoonwalk(of, said) };
    said.push(say(next));
  }
  throw new Error('It never ends.');
}
const careful = ({ ask, options, crew }: MoonwalkQuestion) =>
  ask === 'site'
    ? 'plain'
    : (options.find(({ key, warns }) => key === crew && !warns)?.key ?? crew);
const reckless = ({ ask, options, crew }: MoonwalkQuestion) =>
  options.find(({ warns }) => warns)?.key ??
  { site: 'crater', brake: 'late', alarm: 'go', radar: 'trust', dust: 'down' }[ask as string] ??
  crew;

const ends = (mortal: boolean) =>
  Array.from({ length: 60 }, (_, i) => play(plan(i + 1, { mortal }), reckless).end);
const launchWith = (pilot: number) =>
  launch({
    crew: people.map((person) => {
      const one = newAstronaut(person, []);
      return { ...one, tests: 1, skills: { ...one.skills, pilot } };
    }),
  });
const sure = (pilot: number) =>
  Array.from({ length: 12 }, (_, i) => {
    const of = planMoonwalk(launchWith(pilot), createRandom(i + 1));
    // Inês has it in her hands, so she stays above.
    const { state } = play(of, (one) => (one.ask === 'stays' ? 'ines' : careful(one)));
    return state.flight?.plan.drift ?? 0;
  }).reduce((sum, drift) => sum + drift, 0);
describe('what it weighs', () => {
  it('lets two flights bring everything into orbit that the way there and back needs', () => {
    const { push, needs, tugs } = moonshipWeights({ ...SHIP, shield: 60, air: 13, windows: 3 });
    expect(push).toBeGreaterThan(needs);
    expect(Math.min(...tugs)).toBeGreaterThan(0);
    expect(capsuleMass(SHIP)).toBeLessThan(3200);
  });
  it('can be carried by the largest rocket on the largest pad', () => {
    const rocket: RocketPlan = {
      stages: [
        { engine: 'gannet', count: 9, width: 'huge', tank: 24 },
        { engine: 'gannet', count: 1, width: 'wide', tank: 15 },
      ],
      booster: null,
      fins: false,
      nose: 'large-fairing',
    };
    const body = bodyOf(rocket, MOONSHIP.payload);
    expect(mostPayload(body, goalOf('low'))).toBeGreaterThan(MOONSHIP.payload * 1.05);
    expect(massOfRocket(body)).toBeLessThan(PADS[3].holds);
    for (const { payload } of Object.values(MOONWALK_JOBS)) expect(payload).toBe(MOONSHIP.payload);
  });
});

describe('a landing with people', () => {
  it('knows what everybody longs for', () => {
    expect(Object.keys(LONGS).toSorted()).toEqual(Object.keys(ASTRONAUTS).toSorted());
  });
  it('ends the same way for the same answers', () => {
    for (let seed = 1; seed < 12; seed++) {
      const { said, end } = play(plan(seed), careful);
      expect(endMoonwalk(JSON.parse(JSON.stringify(plan(seed))) as MoonwalkPlan, said)).toEqual(
        end,
      );
    }
  });
  it('brings a careful crew down and home', () => {
    let walked = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const { end } = play(plan(seed), careful);
      expect(end.outcome).not.toBe('lost');
      if (end.story === 'walked') walked++;
    }
    expect(walked).toBeGreaterThan(20);
  });
  it('never loses anybody without a warning, whatever is said', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const random = createRandom(seed + 5000);
      const of = plan(seed);
      expect(of.warned).toEqual([]);
      const { end, state } = play(of, ({ ask, options }) =>
        ask === 'words' ? 'own:Hello' : (options[Math.floor(random() * options.length)]?.key ?? ''),
      );
      if (end.outcome === 'lost') expect(state.landing?.ignored).toBe(true);
    }
  });
  it('can lose people who went on after a warning, but not with the switch off', () => {
    const all = ends(true);
    const alone = all.filter(({ story }) => story === 'alone');
    expect(alone.length).toBeGreaterThan(0);
    for (const { people: fates, stays } of alone)
      expect(fates.find(({ person }) => person === stays)?.fate).not.toBe('lost');
    expect(ends(false).every(({ outcome }) => outcome !== 'lost')).toBe(true);
  });
  it('lets everybody turn round, with honour', () => {
    const near = play(plan(3), (one) => (one.ask === 'go' ? 'home' : one.crew)).end;
    expect([near.story, near.outcome]).toEqual(['near', 'partial']);
    const turned = play(plan(3), (one) => (one.ask === 'site' ? 'home' : one.crew)).end;
    expect(turned.story).toBe('turned');
    expect(turned.people.every(({ fate }) => fate === 'fine')).toBe(true);
  });
  it('takes the words of the player, but nothing that cannot be spoken', () => {
    const of = plan(4);
    const said: string[] = [];
    let question = moonwalkChoices(of, said);
    while (question && question.ask !== 'words') {
      said.push(careful(question));
      question = moonwalkChoices(of, said);
    }
    if (!question) throw new Error('Nobody asked for words.');
    expect(isMoonwalkAnswer(question, 'own:We are here, Gran.')).toBe(true);
    expect(isMoonwalkAnswer(question, 'say:2')).toBe(true);
    for (const bad of [
      'own:',
      'own: x',
      'own:a\nb',
      `own:${'x'.repeat(LONGEST_WORDS + 1)}`,
      'say:9',
      4,
    ])
      expect(isMoonwalkAnswer(question, bad)).toBe(false);
    expect(cleanWords('  Hello\n\tMoon <b> ')).toBe('Hello Moon b');
    expect(endMoonwalk(of, [...said, 'own:We are here, Gran.']).words).toBe(
      'own:We are here, Gran.',
    );
  });
  it('says what could kill them on the way home', () => {
    expect(moonWarnings(launch())).toEqual([]);
    expect(moonWarnings(launch({ design: { ...SHIP, shield: 20 } }))).toContain('thin-shield');
    expect(moonWarnings(launch({ design: { ...SHIP, air: 9 } }))).toContain('little-air');
    expect(moonWarnings(launch({ design: { ...SHIP, spare: false } }))).toContain('no-spare');
    expect(moonWarnings(launch({ robot: null }))).toContain('no-robot');
  });
  it('makes a steady hand worth something: a trained pilot sees the stone under the dust', () => {
    expect(sure(9)).toBeLessThan(sure(1));
  });
});

/** Every question of a careful flight. */
const asks = (seed: number, more = {}) => {
  const all: MoonwalkQuestion[] = [];
  play(plan(seed, more), (one) => (all.push(one), careful(one)));
  return all;
};

describe('what an answer costs', () => {
  it('puts a price on every idea, and never promises that it works', () => {
    const master = people.map((person) => ({
      ...newAstronaut(person, []),
      tests: 3,
      drilled: { dock: 2, engine: 2, return: 2 },
      skills: { pilot: 10, hands: 10, science: 10, nerve: 10 },
    }));
    for (let seed = 1; seed < 12; seed++)
      for (const crew of [launch().crew, master])
        for (const { ask, options } of asks(seed, { crew }))
          for (const { price, exact } of options) {
            if (ask === 'dock' || ask === 'lift' || ask === 'down') expect(price).toBeDefined();
            if (exact !== undefined) expect(exact).toBeLessThanOrEqual(0.92);
          }
  });
  it('lets a scrape at the first meeting be felt over the Moon', () => {
    const of = plan(3);
    const docked = (dock: number) => ({ ...of, tries: { ...of.tries, dock } });
    const [well, badly] = [docked(0), docked(0.999)].map((one) => {
      const said: string[] = [];
      let next = moonwalkChoices(one, said);
      while (next && next.ask !== 'brake') {
        said.push(careful(next));
        next = moonwalkChoices(one, said);
      }
      return next;
    });
    expect(badly?.toll.fuel).toBeGreaterThan(well?.toll.fuel ?? 0);
    expect(badly?.options[1]?.left).toBeLessThan((well?.options[1]?.left ?? 0) - 30);
    expect(badly?.air).toBeLessThan(well?.air ?? 0);
  });
  it('brings a careful crew home every time, and lets most of them walk', () => {
    const all = Array.from({ length: 60 }, (_, i) =>
      play(plan(i + 1), (one) =>
        one.options.some(({ exact }) => exact !== undefined)
          ? (one.options.toSorted((a, b) => (b.exact ?? 0) - (a.exact ?? 0))[0]?.key ?? one.crew)
          : one.ask === 'spot'
            ? (one.options.find(({ key, warns }) => !warns && key !== 'abort')?.key ?? 'abort')
            : careful(one),
      ),
    );
    const walked = all.filter(({ end }) => end.story === 'walked').length / all.length;
    expect(all.every(({ end }) => end.outcome !== 'lost')).toBe(true);
    expect(walked).toBeGreaterThan(0.7);
    expect(walked).toBeLessThan(0.95);
  });
  it('leaves the landing of a flight that began under the old rules as it was', () => {
    const { spilt: _, ...moon } = plan(5).moon;
    const old = { ...plan(5), moon };
    const { state, said } = play(old, careful);
    expect(state.toll.fuel).toBe(0);
    expect(state.landing?.flight.plan.spilt).toBeUndefined();
    expect(moonwalkChoices(old, said.slice(0, -1))).not.toBeNull();
  });
});

describe('the film of it', () => {
  it('stops at every question, and goes on from there with every answer', () => {
    for (let seed = 1; seed < 10; seed++) {
      const of = plan(seed);
      const { said } = play(of, careful);
      let before = walkFilm(of, []);
      for (const [i, choice] of said.entries()) {
        const asked = moonwalkChoices(of, said.slice(0, i));
        expect(before.ask).toBe(asked?.ask);
        const after = walkFilm(of, [...said.slice(0, i), choice]);
        expect(after.film.lasts).toBeGreaterThanOrEqual(before.film.lasts);
        // What has been seen stays as it was seen.
        expect(after.film.beats.slice(0, before.film.beats.length).map(({ key }) => key)).toEqual(
          before.film.beats.map(({ key }) => key),
        );
        before = after;
      }
      expect(before.ask).toBe(null);
      expect(shoreFilm(of, said).beats.length).toBeGreaterThan(0);
    }
  });
  it('ends with an empty sea when nobody comes home, and with the beach when they do', () => {
    const last = (of: MoonwalkPlan, say: typeof careful) =>
      shoreFilm(of, play(of, say).said).beats.at(-1)?.key;
    expect(last(plan(2), careful)).toBe('beach');
    const thin = plan(2, { design: { ...SHIP, shield: 10 } });
    expect(play(thin, careful).end.story).toBe('lost');
    expect(last(thin, careful)).toBe('shore');
  });
});

describe('what stays of it', () => {
  it('is written into the agency once, and survives being saved', () => {
    const company = startCompany('Aurora', 'normal', 1);
    corpsOf(company).crew = people.map((person) => newAstronaut(person, []));
    const of = plan(2);
    const { end } = play(of, careful);
    expect(end.story).toBe('walked');
    bookMoonwalk(company, of, end);
    expect(isMoonMemory(company.moonwalk)).toBe(true);
    expect(company.moonwalk?.first).toBe(end.first);
    expect(corpsOf(company).crew.every(({ flights }) => flights === 1)).toBe(true);
    expect(readSave(writeSave({ company, seen: 0 }))?.company.moonwalk).toEqual(company.moonwalk);
    const broken = { ...company, moonwalk: { ...company.moonwalk, words: 'own:<b>' } };
    expect(
      readSave(writeSave({ company: broken as typeof company, seen: 0 }))?.company.moonwalk,
    ).toBe(undefined);
  });
});
