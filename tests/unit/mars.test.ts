import { describe, expect, it } from 'vitest';
import {
  type MarsPlan,
  type MarsSite,
  MARS_CRAFT,
  endMars,
  flyMars,
  planMars,
} from '../../src/game/company/rocket/mars.ts';
import { MarsLand } from '../../src/render/mars/heights.ts';
import { marsBeatAt, marsFilm } from '../../src/render/mars/schedule.ts';
import { EDGE, Entry, MARS_GRAVITY } from '../../src/sim/mars/entry.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { marsLevels } from '../../src/ui/audio/mars.ts';
import { marsCall, marsCaption, marsCosts, marsEndText, marsTitle } from '../../src/text/mars.ts';

const planOf = (seed: number): MarsPlan => planMars(createRandom(seed * 7919));
/** Landings with calls by chance, to the end. */
const flights = Array.from({ length: 60 }, (_, i) => {
  const random = createRandom(i + 500);
  const plan = planOf(i + 1);
  const said: string[] = [];
  const calls = [];
  for (;;) {
    const { next, end } = flyMars(plan, said);
    if (end) return { plan, said, end, calls };
    if (!next) throw new Error('Neither a question nor an end.');
    calls.push(next);
    said.push(next.options[Math.floor(random() * next.options.length)]?.key ?? '');
  }
});

/** Reads the signs, as a careful player would. */
const careful = (plan: MarsPlan, site: MarsSite) => {
  const said: string[] = [site];
  for (;;) {
    const { next, end } = flyMars(plan, said);
    if (end) return end;
    if (!next) throw new Error('Neither a question nor an end.');
    const { ask, sign, spot } = next;
    const steep = spot && (spot.slope > 13 || spot.stone > 0.4);
    said.push(
      {
        site: '',
        open: sign === 'thin' ? 'book' : 'late',
        lines: sign === 'turning' ? 'wait' : 'spin',
        shield: sign === 'one' ? 'again' : 'shake',
        radar: sign === 'shield' ? 'camera' : 'radar',
        spot: steep ? 'move' : 'take',
        swing: sign === 'much' ? 'calm' : 'down',
      }[ask],
    );
  }
};
/** How often a way of playing ends well. */
const share = (play: (plan: MarsPlan) => { outcome: string }) => {
  let good = 0;
  for (let seed = 1; seed <= 40; seed++) if (play(planOf(seed)).outcome === 'success') good++;
  return good / 40;
};

describe('the fall through the air of Mars', () => {
  it('is about as hot and as hard as for real rovers', () => {
    const flight = new Entry(MARS_CRAFT).enter(({ speed }) => speed < 410);
    const most = (key: 'heat' | 'push') => Math.max(...flight.path.map((one) => one[key]));
    // Real heavy rovers: around 100 W/cm² at most, 9 to 15 g, and the parachute at about 10 km.
    expect(most('heat') / 1e4).toBeGreaterThan(25);
    expect(most('heat') / 1e4).toBeLessThan(120);
    expect(most('push')).toBeGreaterThan(6);
    expect(most('push')).toBeLessThan(16);
    expect(flight.h).toBeGreaterThan(8000);
    expect(flight.h).toBeLessThan(17000);
    expect(flight.path[0]?.h ?? 0).toBeLessThanOrEqual(EDGE);
  });

  it('feels the gravity of Mars while it hovers', () => {
    const { plan, said } = flights.find(({ end }) => end.outcome === 'success') ?? {};
    if (!plan || !said) throw new Error('No good landing.');
    const { path, parts } = flyMars(plan, said);
    const hover = parts.find(({ key }) => key === 'hover');
    const last = path.findLast(({ t }) => t <= (hover?.to ?? 0));
    expect(last?.push).toBeCloseTo(MARS_GRAVITY / 9.80665, 1);
  });

  it('never has a jump, and never burns more than it carries', () => {
    for (const { plan, said } of flights.slice(0, 25)) {
      const { path } = flyMars(plan, said);
      path.forEach((one, i) => {
        const before = path[i - 1];
        if (!before) return;
        expect(one.t).toBeGreaterThanOrEqual(before.t);
        expect(Math.abs(one.h - before.h)).toBeLessThan(6000 * Math.max(0.02, one.t - before.t));
        expect(one.propellant).toBeLessThanOrEqual(before.propellant + 1e-9);
        expect(one.propellant).toBeGreaterThanOrEqual(0);
      });
    }
  });
});

describe('a landing on Mars', () => {
  it('ends the same way for the same calls', () => {
    for (const { plan, said, end } of flights) expect(endMars(plan, said)).toEqual(end);
  });

  it('does not change what was seen when another answer comes', () => {
    for (const { plan, said } of flights.slice(0, 20))
      said.forEach((_, i) => {
        const [before, after] = [
          flyMars(plan, said.slice(0, i)),
          flyMars(plan, said.slice(0, i + 1)),
        ];
        const last = before.path.length - 1;
        if (last >= 0) expect(after.path[last]).toEqual(before.path[last]);
      });
  });

  it('goes on by itself when nobody answers', () => {
    for (let seed = 1; seed < 40; seed++) expect(endMars(planOf(seed), []).story).toBeTruthy();
  });

  it('is worth thinking about', () => {
    for (const site of ['plain', 'dunes', 'river'] as const) {
      const thinks = share((plan) => careful(plan, site));
      expect(thinks).toBeGreaterThan(0.5);
      expect(thinks).toBeGreaterThan(share((plan) => endMars(plan, [site])));
    }
  }, 30000);
});

describe('the film of it', () => {
  it('has no gaps, and ends as the landing ended', () => {
    for (const { plan, said, end } of flights) {
      const film = marsFilm(plan, said);
      let at = 0;
      for (const { start, lasts, from, to } of film.beats) {
        expect(start).toBeCloseTo(at, 6);
        expect(lasts).toBeGreaterThan(0);
        expect(to).toBeGreaterThanOrEqual(from);
        at += lasts;
      }
      expect(at).toBeCloseTo(film.lasts, 6);
      expect(film.lasts).toBeLessThan(125);
      expect(film.beats.at(-1)?.key).toBe(end.outcome === 'lost' ? 'gone' : 'photo');
      // It touches the ground in the film when it does in the flight.
      const { t } = marsBeatAt(film, film.lands);
      expect(t).toBeCloseTo(film.flight.path.at(-1)?.t ?? 0, 1);
    }
  });

  it('goes on where it asked', () => {
    for (const { plan, said } of flights)
      said.forEach((_, i) => {
        const [before, after] = [
          marsFilm(plan, said.slice(0, i)),
          marsFilm(plan, said.slice(0, i + 1)),
        ];
        expect(before.asks).toBeLessThan(before.lasts);
        expect(after.lasts).toBeGreaterThan(before.lasts);
        expect(after.beats.slice(0, before.beats.length)).toEqual(before.beats);
      });
  });

  it('has words for everything', () => {
    for (const { calls, end, plan, said } of flights) {
      for (const call of calls) {
        const { says, sign, choice } = marsCall(call);
        expect(says).not.toBe('');
        if (call.ask !== 'site') expect(sign).not.toBe('');
        for (const option of call.options) {
          expect(choice(option.key)[0]).not.toBe(option.key);
          for (const { text } of marsCosts(option, 720)) expect(text).not.toMatch(/NaN|undefined/);
        }
      }
      expect(marsTitle(end)).not.toBe('');
      expect(marsEndText(end)).not.toMatch(/NaN|undefined|Infinity/);
      for (const { key } of marsFilm(plan, said).beats)
        expect(marsCaption(key, end)).toBeTypeOf('string');
    }
  });
});

/** m that somebody would climb on a straight walk of 600 m. */
const wild = (site: MarsSite) => {
  const land = new MarsLand(site, []);
  let climbs = 0;
  for (let x = -300; x < 300; x += 3)
    climbs += Math.max(0, land.heightAt(x + 3, 0, 2) - land.heightAt(x, 0, 2));
  return climbs;
};

describe('the ground of Mars', () => {
  it('is as steep under the wheels as the landing found it', () => {
    for (const site of ['plain', 'dunes', 'river'] as const) {
      const flat = { x: 0, z: 0, slope: 9, towards: 2.3, long: 0, wide: 0.9 };
      const land = new MarsLand(site, [flat]);
      const [dx, dz] = [Math.cos(2.3) * 2.5, Math.sin(2.3) * 2.5];
      const drop = land.heightAt(-dx, -dz, 0.5) - land.heightAt(dx, dz, 0.5);
      expect((Math.atan(drop / 5) * 180) / Math.PI).toBeGreaterThan(6);
      expect((Math.atan(drop / 5) * 180) / Math.PI).toBeLessThan(12);
    }
  });
  it('has dunes only where there are dunes, and a cliff at the river', () => {
    expect(wild('dunes')).toBeGreaterThan(wild('plain') * 2);
    const river = new MarsLand('river', []);
    expect(river.heightAt(0, -420, 1) - river.heightAt(0, 0, 1)).toBeGreaterThan(40);
  });
});

describe('the sound of the landing', () => {
  const now = {
    beat: 'fly',
    seconds: 40,
    height: 200,
    speed: 30,
    push: 0.4,
    fuel: 0.5,
    engine: 0.6,
    heat: 0,
    thick: 0.1,
  } as const;
  it('is never louder than it was mixed, and steps back while the player thinks', () => {
    for (const engine of [0, 0.4, 1])
      for (const heat of [0, 2e5, 9e5])
        for (const thick of [0, 0.5, 1]) {
          const loud = marsLevels({ ...now, engine, heat, thick }, 60, false);
          const calm = marsLevels({ ...now, engine, heat, thick }, 60, true);
          for (const [name, level] of Object.entries(loud)) {
            expect(level, name).toBeLessThanOrEqual(1);
            expect(calm[name as keyof typeof calm], name).toBeLessThanOrEqual(level * 0.5);
          }
        }
  });
  it('leaves only the wind when the engines are gone', () => {
    const after = marsLevels(
      { ...now, beat: 'still', seconds: 70, engine: 0, thick: 0 },
      60,
      false,
    );
    expect(after['mars-wind']).toBeGreaterThan(1);
    expect(after['mars-engine'] + after['mars-fire'] + after['mars-creak']).toBe(0);
  });
});
