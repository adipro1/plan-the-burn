import { describe, expect, it } from 'vitest';
import {
  MOON_CRAFTS,
  type MoonChoice,
  type MoonPlan,
  type MoonQuestion,
  endMoon,
  flyMoon,
  flyUp,
  moonChoices,
  moonWeight,
  planMoon,
} from '../../src/game/company/rocket/moon.ts';
import {
  Descent,
  type Lander,
  MOON_GRAVITY,
  ORBIT_SPEED,
  climb,
  inOrbit,
  momentAt,
  standAfter,
} from '../../src/sim/moon/descent.ts';
import { massAfter, moonWay, wayAt } from '../../src/sim/moon/way.ts';
import { createRandom } from '../../src/sim/rng.ts';

describe('the way to the Moon', () => {
  const way = moonWay();
  it('needs the pushes that real flights needed', () => {
    // Apollo flights left the Earth with 3.05 to 3.15 km/s, and braked with 0.89 km/s.
    // Chang'e 3 braked with 0.81 km/s into 100 km.
    expect(way.leaving).toBeGreaterThan(3050);
    expect(way.leaving).toBeLessThan(3200);
    expect(way.arriving).toBeGreaterThan(780);
    expect(way.arriving).toBeLessThan(920);
    // Apollo took 3.2 days, Chang'e 3 took 4.6.
    expect(way.days).toBeGreaterThan(3);
    expect(way.days).toBeLessThan(5);
  });
  it('ends in a round orbit 100 km up', () => {
    expect(way.path.over).toBeNull();
    expect(way.lowest).toBeGreaterThan(90);
    expect(way.highest).toBeLessThan(110);
    expect(way.fastest).toBeCloseTo(2.45, 1);
  });
  it('tells how far away both are', () => {
    expect(wayAt(0).fromEarth).toBeCloseTo(6578, -2);
    expect(wayAt(1).fromMoon).toBeLessThan(1900);
    expect(wayAt(0.3).fromEarth).toBeLessThan(wayAt(0.6).fromEarth);
  });
  it('halves a mass as the rocket equation says', () => {
    expect(massAfter(1000, 340 * 9.80665 * Math.LN2, 340)).toBeCloseTo(500, 6);
  });
});

const APOLLO: Lander = { dry: 7327, propellant: 7913, thrust: 45040, least: 0.1, isp: 311 };
const land = (lander: Lander, most: number) =>
  new Descent(lander)
    .steer({ h: 2200, vh: -45, vx: 75 }, most)
    .approach({ h: 100, vh: 0, vx: 0 }, 80)
    .sink();

describe('the descent', () => {
  it('starts with the speed of the real orbit', () => {
    // Apollo 11 began at 15 km with 1695 m/s.
    expect(ORBIT_SPEED).toBeGreaterThan(1685);
    expect(ORBIT_SPEED).toBeLessThan(1700);
    expect(MOON_GRAVITY).toBeCloseTo(1.624, 2);
  });
  it('brings the lander of Apollo down as it really flew', () => {
    const flight = land(APOLLO, 0.925);
    expect(flight.down).toBe(true);
    // 480 km over the ground, in 9 to 12.5 minutes, with a little propellant left.
    expect(flight.x / 1000).toBeGreaterThan(420);
    expect(flight.x / 1000).toBeLessThan(520);
    expect(flight.t).toBeGreaterThan(9 * 60);
    expect(flight.t).toBeLessThan(12.6 * 60);
    expect(flight.propellant).toBeGreaterThan(200);
    expect(flight.propellant).toBeLessThan(1200);
  });
  it("brings Chang'e 3 down in the time that it took", () => {
    // 2900 kg in the low orbit, 1200 kg empty, 7.5 kN, 720 s until the ground.
    const flight = land({ dry: 1200, propellant: 1700, thrust: 7500, least: 0.2, isp: 310 }, 0.78);
    expect(flight.t).toBeGreaterThan(600);
    expect(flight.t).toBeLessThan(800);
    expect(flight.dry).toBe(false);
  });
  it('touches the ground softly, and falls the last metre', () => {
    const last = land(APOLLO, 0.925).path.at(-1);
    expect(last?.vh).toBeGreaterThan(-3);
    expect(last?.vh).toBeLessThan(-1.7);
    expect(Math.abs(last?.vx ?? 1)).toBeLessThan(0.2);
  });
  it('costs more the softer it brakes', () => {
    const [hard = 0, soft = 0] = [1, 0.6].map((most) => land(APOLLO, most).left);
    expect(hard).toBeGreaterThan(soft);
  });
  it('falls when nothing is left in the tanks', () => {
    const flight = land({ ...APOLLO, propellant: 5600 }, 0.925);
    flight.fall(400);
    expect(flight.dry).toBe(true);
    expect(flight.path.at(-1)?.vh).toBeLessThan(-7);
  });
  it('keeps the energy of a fall', () => {
    const flight = new Descent(APOLLO, { h: 100, vx: 0 }).fall(60);
    expect(-flight.vh).toBeCloseTo(Math.sqrt(2 * MOON_GRAVITY * 100), 0);
  });
  it('flies the upper half of Apollo back up in seven minutes', () => {
    const up = climb(
      new Descent(
        { dry: 2347, propellant: 2353, thrust: 15600, least: 1, isp: 311 },
        { h: 0.01, vx: 0 },
      ),
    );
    expect(inOrbit(up)).toBe(true);
    // It really burned for 435 s, and had about 200 kg left.
    expect(up.t).toBeGreaterThan(380);
    expect(up.t).toBeLessThan(460);
    expect(up.propellant).toBeGreaterThan(80);
    expect(up.propellant).toBeLessThan(320);
  });
  it('can be read at any moment', () => {
    const { path } = land(APOLLO, 0.925);
    const [a, b] = [momentAt(path, 100.05), momentAt(path, 100.1)];
    expect(a.h).toBeGreaterThan(b.h);
    expect(momentAt(path, 1e9).h).toBe(0);
  });
});

describe('four feet on the ground', () => {
  const feet = { reach: 1.35, middle: 0.95 };
  /** m/s to the side at which it falls over. */
  const side = (slope: number) => {
    let v = 0;
    while (!standAfter(feet, { slope, stone: 0, side: v, fall: 2 }).over) v += 0.05;
    return v;
  };
  it('leans with the slope and with a stone', () => {
    const flat = standAfter(feet, { slope: 0, stone: 0, side: 0.1, fall: 2 });
    expect(flat).toEqual({ tilt: 0, over: false });
    expect(standAfter(feet, { slope: 0.1, stone: 0.3, side: 0, fall: 2 }).tilt).toBeGreaterThan(
      0.2,
    );
  });
  it('falls over when it slides too fast, sooner on a slope', () => {
    expect(side(0)).toBeGreaterThan(0.8);
    expect(side(0)).toBeLessThan(1.6);
    expect(side(0.25)).toBeLessThan(side(0));
  });
});

type Player = (question: MoonQuestion, random: () => number) => MoonChoice;
const crew: Player = ({ crew: usual }) => usual;
const anything: Player = ({ options }, random) =>
  options[Math.floor(random() * options.length)]?.key ?? '';
/** Reads the signs, as a careful player does. */
const careful =
  (site: string): Player =>
  ({ ask, engine, alarm, map, drifts, leans, most, options }) => {
    if (ask === 'site') return site;
    if (ask === 'brake') return engine === 'weak' ? 'early' : 'book';
    if (ask === 'alarm') return alarm === 'again' ? 'restart' : 'go';
    if (ask === 'radar') return map > 100 ? 'look' : 'trust';
    if (ask === 'dust') return drifts === 'aside' ? 'hold' : 'down';
    const move = options.find(({ key }) => key === 'move');
    return leans <= most || !move?.left ? 'take' : 'move';
  };
function play(plan: MoonPlan, player: Player, seed: number): MoonChoice[] {
  const random = createRandom(seed);
  const said: MoonChoice[] = [];
  for (;;) {
    const { next } = flyMoon(plan, said);
    if (!next) return said;
    expect(said.length).toBeLessThan(7);
    said.push(player(next, random));
  }
}
const COUNT = 90;
const share = (player: Player, outcome: string, craft: 'robot' | 'crew' = 'robot') =>
  Array.from({ length: COUNT }, (_, i) => {
    const plan = planMoon(createRandom(i * 7 + 1), craft);
    return endMoon(plan, play(plan, player, i)).outcome === outcome;
  }).filter(Boolean).length / COUNT;

describe('the calls of a landing', () => {
  it('throws the same number of dice every time', () => {
    const counts = new Set(
      Array.from({ length: 30 }, (_, i) => {
        const random = createRandom(i);
        let thrown = 0;
        planMoon(() => {
          thrown += 1;
          return random();
        });
        return thrown;
      }),
    );
    expect(counts.size).toBe(1);
  });
  it('is plain data, and the same calls end the same way', () => {
    const plan = planMoon(createRandom(5));
    const saved = JSON.parse(JSON.stringify(plan)) as MoonPlan;
    const said = play(plan, careful('tube'), 1);
    expect(endMoon(saved, said)).toEqual(endMoon(plan, said));
    expect(JSON.parse(JSON.stringify(endMoon(plan, said)))).toEqual(endMoon(plan, said));
  });
  it('asks three to six times, one after the other', () => {
    for (let i = 0; i < 40; i++) {
      const plan = planMoon(createRandom(i));
      const said = play(plan, careful('crater'), i);
      expect(said.length).toBeGreaterThanOrEqual(3);
      expect(moonChoices(plan)?.ask).toBe('site');
      expect(moonChoices(plan, said.slice(0, 1))?.ask).toBe('brake');
      expect(moonChoices(plan, said)).toBeNull();
    }
  });
  it('rewards whoever reads the signs, and rough ground is harder', { timeout: 30000 }, () => {
    const [plain, tube, crater] = ['plain', 'tube', 'crater'].map((site) =>
      share(careful(site), 'success'),
    ) as [number, number, number];
    expect(plain).toBeGreaterThan(0.8);
    expect(tube).toBeGreaterThan(crater);
    expect(crater).toBeGreaterThan(0.5);
    expect(share(anything, 'success')).toBeLessThan(crater - 0.12);
    expect(share(crew, 'success')).toBeLessThan(crater - 0.12);
    expect(share(careful('plain'), 'lost')).toBeLessThan(0.05);
  });
  it('spends propellant on every detour', () => {
    const plan: MoonPlan = { ...planMoon(createRandom(3)), surprise: 'boulders' };
    const spot = moonChoices(plan, ['crater', 'book']);
    const [take, move] = ['take', 'move'].map(
      (key) => spot?.options.find((one) => one.key === key)?.left ?? 0,
    ) as [number, number];
    expect(take).toBeGreaterThan(move + 15);
    const brake = moonChoices(plan, ['plain'])?.options.map(({ left }) => left ?? 0) ?? [];
    expect(brake).toEqual(brake.toSorted((a, b) => b - a));
  });
  it('lets a crew turn back over the ground, but not the robot', () => {
    for (const craft of ['robot', 'crew'] as const) {
      const plan: MoonPlan = { ...planMoon(createRandom(3), craft), surprise: 'boulders' };
      const keys = moonChoices(plan, ['plain', 'book'])?.options.map(({ key }) => key);
      expect(keys?.includes('abort')).toBe(craft === 'crew');
    }
    const plan: MoonPlan = { ...planMoon(createRandom(3), 'crew'), surprise: 'boulders' };
    const end = endMoon(plan, ['plain', 'book', 'abort']);
    expect(end.story).toBe('aborted');
    expect(end.returns).toBe(true);
  });
  it('brings the crew back up from the ground', () => {
    expect(inOrbit(flyUp())).toBe(true);
    expect(flyUp().propellant).toBeLessThan(MOON_CRAFTS.crew.upper?.propellant ?? 0);
  });
  it('weighs what the rockets of the game can carry', () => {
    // The largest rocket of chapter 2 brings 3 t into an orbit.
    expect(moonWeight('robot').all).toBeLessThan(3000);
    expect(moonWeight('crew').lander).toBeLessThan(5000);
  });
});
