import { describe, expect, it } from 'vitest';
import { newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import {
  type WalkFlight,
  type WalkKind,
  type WalkPlan,
  SITES,
  endWalk,
  flyWalk,
  isDark,
  orbitOf,
  planWalk,
  walkChoices,
} from '../../src/game/company/orbital/spacewalk.ts';
import { createRandom } from '../../src/sim/rng.ts';

const KINDS = Object.keys(SITES) as WalkKind[];
const plans = (person: string, count: number, hands?: number): WalkPlan[] =>
  Array.from({ length: count }, (_, i) => {
    const one = newAstronaut(person, []);
    if (hands !== undefined) one.skills.hands = hands;
    return planWalk(
      KINDS[i % KINDS.length] as WalkKind,
      one,
      newAstronaut('kenji', []),
      createRandom(i * 17 + 3),
    );
  });
type Player = (flight: WalkFlight, random: () => number) => string;
/** Never more than the suit can give, and the best chance where hands decide. */
const careful: Player = ({ next }) => {
  if (!next) return '';
  if (next.key === 'line') return 'hooks';
  const safe = next.options.filter(({ air, battery }) => Math.min(air, battery) > 0.1);
  const from = safe.length ? safe : next.options;
  if (next.key === 'bolt' || next.key === 'drift')
    return next.options.toSorted((a, b) => (b.chance ?? 0) - (a.chance ?? 0))[0]?.key ?? '';
  return from.find(({ key }) => key !== 'home')?.key ?? 'home';
};
const WILD: Readonly<Record<string, string>> = {
  line: 'free',
  glove: 'on',
  sun: 'light',
  late: 'finish',
  far: 'further',
};
const wild: Player = ({ next }) => WILD[next?.key ?? ''] ?? next?.options.at(-1)?.key ?? '';
const anything: Player = ({ next }, random) =>
  next?.options[Math.floor(random() * next.options.length)]?.key ?? '';

function play(plan: WalkPlan, player: Player, seed = 1): [WalkFlight, string[]] {
  const random = createRandom(seed);
  const said: string[] = [];
  for (;;) {
    const flight = flyWalk(plan, said);
    if (flight.end) return [flight, said];
    expect(said.length).toBeLessThan(9);
    said.push(player(flight, random));
  }
}
const all = (person: string, player: Player, hands?: number, count = 240) =>
  plans(person, count, hands).map((plan, i) => play(plan, player, i)[0]);
const share = (flights: WalkFlight[], what: (one: WalkFlight) => boolean) =>
  flights.filter(what).length / flights.length;

describe('a spacewalk', () => {
  it('always ends, asks three to seven times, and is the same twice', () => {
    for (const [i, plan] of plans('emil', 160).entries()) {
      const [flight, said] = play(plan, anything, i);
      expect(said.length).toBeGreaterThan(0);
      expect(endWalk(plan, said)).toEqual(flight.end);
      expect(flyWalk(JSON.parse(JSON.stringify(plan)) as WalkPlan, said)).toEqual(flight);
      let last = 0;
      for (const one of flight.sections) {
        expect(one.from).toBeGreaterThanOrEqual(last - 1);
        expect(one.to).toBeGreaterThan(one.from);
        last = one.key === 'ask' ? one.from : one.to;
      }
    }
  });

  it('knows how long day and night are up there', () => {
    const { round, night } = orbitOf(410);
    expect(round).toBeCloseTo(92.7, 0);
    expect(night).toBeCloseTo(36, 0);
    const plan = plans('emil', 1)[0] as WalkPlan;
    expect(isDark(plan, plan.sunset - 1)).toBe(false);
    expect(isDark(plan, plan.sunset + 1)).toBe(true);
    expect(isDark(plan, plan.sunset + night + 1)).toBe(false);
  });

  it('only takes air and battery, and gives nothing back', () => {
    for (const flight of all('davi', anything, undefined, 80))
      for (const { start, end } of flight.sections) {
        expect(end.air).toBeLessThanOrEqual(start.air);
        expect(end.battery).toBeLessThanOrEqual(start.battery);
        expect(end.done).toBeGreaterThanOrEqual(start.done);
      }
  });

  it('brings a careful crew home every time, and mostly with the work done', () => {
    const flights = all('emil', careful);
    expect(share(flights, ({ end }) => end?.fate === 'lost' || end?.fate === 'hurt')).toBe(0);
    expect(share(flights, ({ end }) => end?.outcome === 'success')).toBeGreaterThan(0.6);
  });

  it('is much harder without good hands', () => {
    const good = share(all('davi', careful, 8), ({ end }) => end?.outcome === 'success');
    const poor = share(all('davi', careful, 2), ({ end }) => end?.outcome === 'success');
    expect(good).toBeGreaterThan(poor + 0.12);
  });

  it('can cost a life, but only after somebody has said so aloud', () => {
    const flights = all('callum', wild, undefined, 600);
    const lost = flights.filter(({ end }) => end?.fate === 'lost');
    expect(lost.length).toBeGreaterThan(0);
    expect(lost.length / flights.length).toBeLessThan(0.2);
    for (const plan of plans('callum', 200)) {
      const [flight] = play({ ...plan, mortal: false }, wild);
      expect(flight.end?.fate).not.toBe('lost');
    }
    // Whoever never takes an answer that was warned of loses nobody.
    const heeds: Player = (flight, random) => {
      const { next } = flight;
      const able = next?.options.filter(({ key }) => key !== next.warns) ?? [];
      return able[Math.floor(random() * able.length)]?.key ?? '';
    };
    for (const one of all('callum', heeds, 1, 400)) expect(one.end?.fate).not.toBe('lost');
  });

  it('tells honestly what will be left', () => {
    // Whoever goes home at once has as much left as was said.
    let checked = 0;
    for (const plan of plans('emil', 200)) {
      const flight = flyWalk(plan, ['hooks']);
      const said = ['hooks'];
      let now = flight;
      while (now.next && !now.next.options.some(({ key }) => key === 'home')) {
        said.push(careful(now, () => 0));
        now = flyWalk(plan, said);
      }
      const home = now.next?.options.find(({ key }) => key === 'home');
      if (!home) continue;
      const { end } = flyWalk(plan, [...said, 'home']);
      expect(Math.abs((end?.air ?? 0) - home.air)).toBeLessThan(0.035);
      checked++;
    }
    expect(checked).toBeGreaterThan(80);
  });

  it('offers what the person can do', () => {
    const plan = plans('emil', 40).find(({ trouble, far }) => trouble === 'bolt' && !far);
    if (!plan) throw new Error('No such plan.');
    expect(walkChoices(plan, []).map(({ key }) => key)).toEqual(['line', 'hooks', 'free']);
  });
});
