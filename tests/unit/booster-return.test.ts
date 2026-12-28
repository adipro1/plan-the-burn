import { describe, expect, it } from 'vitest';
import { EARTH } from '../../src/data/bodies.ts';
import {
  PERFECT,
  type ReturnEventKind,
  type ReturnFlight,
  type ReturnLuck,
  type ReturnPlace,
  type ReturnStage,
  type ReturnStart,
  enginesDown,
  flyBack,
  keepFor,
  liftAtLanding,
  orderReturn,
  returnAt,
  staysUp,
} from '../../src/sim/boosterReturn.ts';

/** The first stage of a Falcon 9 with what is commonly said about it: 22 t, 9 Merlins at 40 to 100 %. */
const FALCON: ReturnStage = {
  mass: 22200,
  propellant: 0,
  engines: 9,
  thrust: 914_000,
  seaThrust: 845_000,
  isp: 311,
  leastThrottle: 0.4,
  length: 42,
  width: 3.66,
  middle: 14,
  foot: 9,
};
/** Speed against the ground in km/s, climb in rad, height in km. */
const startAt = (speed: number, climb: number, altitude: number): ReturnStart => {
  const latitude = 28.5;
  const spin = ((2 * Math.PI) / 86164.1) * Math.cos((latitude * Math.PI) / 180);
  const r = EARTH.radius + altitude;
  const t = 145;
  const turn = 70 / r + spin * t;
  const [up, on] = [speed * Math.sin(climb), speed * Math.cos(climb) + r * spin];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { t, x: r * c, y: r * s, vx: up * c - on * s, vy: up * s + on * c, latitude };
};
/** 8350 km/h on JCSAT-14, 6650 km/h on CRS-8, and a little less where it flew home. */
const HEAVY = startAt(8350 / 3600, 0.42, 66);
const LIGHT = startAt(6650 / 3600, 0.6, 66);
const HOME = startAt(1.65, 0.75, 64);

function fly(start: ReturnStart, place: ReturnPlace, luck: Partial<ReturnLuck> = {}) {
  const kept = keepFor(FALCON, start, place) ?? 0;
  const stage = { ...FALCON, propellant: kept };
  const orders = orderReturn(stage, start, place);
  if (!orders) throw new Error('There has to be a way.');
  return {
    kept,
    orders,
    flight: flyBack(stage, start, orders, { ...PERFECT, ...luck }, true),
  };
}
const at = (flight: ReturnFlight, kind: ReturnEventKind) =>
  returnAt(flight.samples, flight.events.find((one) => one.kind === kind)?.t ?? 0);

describe('a first stage comes back', () => {
  const heavy = fly(HEAVY, 'ship');
  const light = fly(LIGHT, 'ship');
  const home = fly(HOME, 'field');

  it('stands softly in the middle on a perfect day', () => {
    for (const { flight } of [heavy, light, home]) {
      expect(flight.end).toBe('down');
      expect(flight.dry).toBe(false);
      expect(flight.touchdown.sinks).toBeLessThan(3);
      expect(Math.abs(flight.touchdown.along)).toBeLessThan(1);
      expect(Math.abs(flight.touchdown.miss)).toBeLessThan(2);
    }
  });

  it('comes down where a Falcon 9 does: 500 to 700 km out, after 7 to 9 minutes', () => {
    expect(heavy.orders.target / 1000).toBeGreaterThan(500);
    expect(heavy.orders.target / 1000).toBeLessThan(700);
    for (const { flight } of [heavy, light, home]) {
      expect(145 + flight.time).toBeGreaterThan(7 * 60);
      expect(145 + flight.time).toBeLessThan(9 * 60);
    }
    expect(Math.abs(home.orders.target)).toBeLessThan(5);
  });

  it('brakes between 70 and 40 km, longer the faster it was', () => {
    expect(at(heavy.flight, 'entry').altitude).toBeLessThan(70);
    expect(at(heavy.flight, 'entry-off').altitude).toBeGreaterThan(40);
    expect(heavy.orders.entry).toBeGreaterThan(light.orders.entry);
    expect(heavy.orders.entry).toBeGreaterThan(10);
    expect(heavy.orders.entry).toBeLessThan(40);
  });

  it('lands on one engine that burns for about 20 to 30 seconds from a few kilometres up', () => {
    const { altitude, sinks, t } = at(heavy.flight, 'landing');
    expect(altitude).toBeGreaterThan(1);
    expect(altitude).toBeLessThan(5);
    expect(sinks).toBeGreaterThan(180);
    expect(sinks).toBeLessThan(330);
    expect(heavy.flight.time - t).toBeGreaterThan(14);
    expect(heavy.flight.time - t).toBeLessThan(35);
    expect(enginesDown(FALCON, FALCON.mass)).toBe(1);
    // Even at its lowest the engine is stronger than the weight: no hovering.
    expect(liftAtLanding(FALCON)).toBeGreaterThan(1.2);
  });

  it('keeps 3 to 8 % of its 411 t for a ship and about twice as much for the coast', () => {
    expect(heavy.kept / 411_000).toBeGreaterThan(0.03);
    expect(heavy.kept / 411_000).toBeLessThan(0.08);
    expect(home.kept).toBeGreaterThan(1.5 * heavy.kept);
    expect(home.kept / 411_000).toBeLessThan(0.16);
  });

  it('crashes when the engine lights late, not at all, or the height is measured wrong', () => {
    expect(fly(HEAVY, 'ship', { late: 4.5 }).flight.touchdown.sinks).toBeGreaterThan(15);
    expect(fly(HEAVY, 'ship', { dark: true }).flight.touchdown.sinks).toBeGreaterThan(120);
    const wrong = fly(HEAVY, 'ship', { bias: 5 }).flight.touchdown.sinks;
    expect(wrong).toBeGreaterThan(5);
  });

  it('steers against wind with its fins, and misses the ship when they stick', () => {
    const wind = { high: 25, wind: 6 };
    expect(Math.abs(fly(HEAVY, 'ship', wind).flight.touchdown.miss)).toBeLessThan(10);
    expect(
      Math.abs(fly(HEAVY, 'ship', { ...wind, stiff: 11 }).flight.touchdown.miss),
    ).toBeGreaterThan(Math.abs(fly(HEAVY, 'ship', wind).flight.touchdown.miss));
  });

  it('gets too hot without its entry burn', () => {
    const stage = { ...FALCON, propellant: heavy.kept };
    const flight = flyBack(stage, HEAVY, { ...heavy.orders, entry: 0 });
    expect(flight.strongestHeat).toBeGreaterThan(1.3 * heavy.flight.strongestHeat);
  });

  it('is the same every time', () => {
    expect(fly(LIGHT, 'ship').flight).toEqual(light.flight);
  });

  it('falls over when it slides or leans too far, and sooner on short legs', () => {
    expect(staysUp(FALCON, { along: 0.5, tilt: 0.02 })).toBe(true);
    expect(staysUp(FALCON, { along: 12, tilt: 0 })).toBe(false);
    expect(staysUp(FALCON, { along: 0, tilt: 0.7 })).toBe(false);
    const falls = (foot: number) => {
      let along = 0;
      while (staysUp({ ...FALCON, foot }, { along, tilt: 0.05 }, 0.03) && along < 50) along += 0.1;
      return along;
    };
    expect(falls(5)).toBeLessThan(falls(9));
  });
});
