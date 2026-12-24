import { describe, expect, it } from 'vitest';
import {
  type MeetChoice,
  type MeetFlight,
  type MeetKind,
  type MeetPlan,
  endMeet,
  flyMeet,
  meetChoices,
  planMeet,
} from '../../src/game/company/rocket/meet.ts';
import { lengthOf } from '../../src/sim/meeting.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { callText, captionOf, endText } from '../../src/text/meet.ts';

const KINDS: readonly (readonly [MeetKind, number])[] = [
  ['rescue', 1],
  ['junk', 1],
  ['telescope', 1],
  ['telescope', 2],
  ['telescope', 3],
  ['station', 1],
  ['dock', 1],
];
const plans = (kind: MeetKind, leg: number, count: number): MeetPlan[] =>
  Array.from({ length: count }, (_, i) => planMeet(kind, createRandom(i * 13 + leg), 0, leg));

type Player = (flight: MeetFlight, random: () => number) => MeetChoice;
/** Takes the best chance, and listens to the crew where nobody knows one. */
const careful: Player = ({ next }) => {
  const can = next?.options.filter(({ possible }) => possible) ?? [];
  // Warmth helps with everything that comes after it.
  if (next?.key === 'wing' || next?.key === 'cover') return 'warm';
  const known = can.filter(({ chance }) => chance !== null);
  const best = known.toSorted((a, b) => (b.chance ?? 0) - (a.chance ?? 0))[0];
  return (next?.key === 'breaks' ? null : best?.key) ?? next?.crew ?? '';
};
const hasty: Player = ({ next }) => next?.options.find(({ possible }) => possible)?.key ?? '';
const anything: Player = ({ next }, random) => {
  const can = next?.options.filter(({ possible }) => possible) ?? [];
  return can[Math.floor(random() * can.length)]?.key ?? '';
};

function playAll(plan: MeetPlan, player: Player, seed = 1): [MeetFlight, MeetChoice[]] {
  const random = createRandom(seed);
  const said: MeetChoice[] = [];
  for (;;) {
    const flight = flyMeet(plan, said);
    if (flight.end) return [flight, said];
    expect(said.length).toBeLessThan(16);
    said.push(player(flight, random));
  }
}
const share = (kind: MeetKind, leg: number, player: Player, outcome: string) => {
  const all = plans(kind, leg, 200);
  return all.filter((plan, i) => playAll(plan, player, i)[0].end?.outcome === outcome).length / 200;
};

/** What the crew says to the first way to dock. */
const withSkill = (skill: number) =>
  flyMeet(planMeet('dock', createRandom(4), skill), ['steady', 'wait']).next?.options[0]?.chance ??
  0;
const heights = (kind: MeetKind) =>
  plans(kind, 1, 150).map((plan, i) => playAll(plan, hasty, i)[0].end);

describe('a meeting', () => {
  it.each(KINDS)('of the kind %s, flight %i, always comes to an end', (kind, leg) => {
    for (const [i, plan] of plans(kind, leg, 60).entries()) {
      const [{ end, sections, track }, said] = playAll(plan, anything, i);
      expect(end).not.toBeNull();
      expect(meetChoices(plan, said)).toEqual([]);
      expect(endMeet(plan, said)).toEqual(end);
      expect(said.length).toBeGreaterThanOrEqual(2);
      // One section begins where the other ends, and the last one is the end of the way.
      let last = 0;
      for (const { from, to, gas, battery } of sections) {
        expect(from).toBe(last);
        expect(to).toBeGreaterThanOrEqual(from);
        expect(gas).toBeGreaterThanOrEqual(0);
        expect(battery).toBeLessThanOrEqual(1);
        last = to;
      }
      expect(last).toBe(track.end);
    }
  });

  it('survives a save, and is the same again', () => {
    for (const [kind, leg] of KINDS)
      for (const plan of plans(kind, leg, 8)) {
        const again = JSON.parse(JSON.stringify(plan)) as MeetPlan;
        const [flight, said] = playAll(plan, careful);
        expect(flyMeet(again, said)).toEqual(flight);
      }
  });

  it('never changes what has been shown when the player answers', () => {
    for (const [kind, leg] of KINDS)
      for (const plan of plans(kind, leg, 8)) {
        const [whole, said] = playAll(plan, anything, 3);
        for (let i = 0; i < said.length; i++) {
          const part = flyMeet(plan, said.slice(0, i));
          expect(part.end).toBeNull();
          expect(whole.sections.slice(0, part.sections.length)).toEqual(part.sections);
          const { arcs } = part.track;
          expect(whole.track.arcs.slice(0, arcs.length)).toEqual(arcs);
        }
      }
  });

  it('never moves in jumps', () => {
    for (const [kind, leg] of KINDS)
      for (const plan of plans(kind, leg, 4)) {
        const [{ track }] = playAll(plan, anything, 5);
        for (let t = 1; t < track.end; t += 1) {
          const [a, b] = [track.at(t - 1).place, track.at(t).place];
          expect(lengthOf({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })).toBeLessThan(2);
        }
      }
  });

  it('lets the crew decide when nobody says anything', () => {
    for (const [kind, leg] of KINDS)
      for (const plan of plans(kind, leg, 20)) expect(endMeet(plan, []).minutes).toBeGreaterThan(1);
  });

  it('always leaves something to say, and the crew only says what is possible', () => {
    for (const [kind, leg] of KINDS)
      for (const [i, plan] of plans(kind, leg, 40).entries()) {
        const said: MeetChoice[] = [];
        const random = createRandom(i);
        for (;;) {
          const flight = flyMeet(plan, said);
          if (!flight.next) break;
          const can = meetChoices(plan, said);
          expect(can.length).toBeGreaterThan(0);
          expect(can).toContain(flight.next.crew);
          said.push(anything(flight, random));
        }
      }
  });
});

describe('the calls', () => {
  it('make quick cost gas and slow cost battery', () => {
    for (const [kind, leg] of KINDS) {
      const [plan] = plans(kind, leg, 1);
      const call = plan && flyMeet(plan, []).next;
      const [quick, slow] =
        call?.key === 'push'
          ? [call.options[1], call.options[0]]
          : [call?.options[0], call?.options[2]];
      expect(quick?.gas).toBeLessThan(slow?.gas ?? 0);
      expect(quick?.battery).toBeGreaterThan(slow?.battery ?? 1);
    }
  });

  it('say the truth about their chances', () => {
    // Many flights go in at once, and as many of them must work as the crew has said.
    let said = 0;
    let held = 0;
    for (const plan of plans('telescope', 2, 600)) {
      const { next } = flyMeet(plan, ['steady', 'on']);
      const now = next?.options.find(({ key }) => key === 'now');
      if (plan.surprise !== 'sun' || next?.key !== 'grab' || !now) continue;
      said += now.chance ?? 0;
      const { sections } = flyMeet(plan, ['steady', 'on', 'now']);
      if (sections.some(({ key }) => key === 'held')) held += 1;
    }
    expect(held / said).toBeGreaterThan(0.9);
    expect(held / said).toBeLessThan(1.1);
  });

  it('do not tell beforehand if something will hit', () => {
    const plan = plans('junk', 1, 40).find(({ surprise }) => surprise === 'breaks');
    if (!plan) throw new Error('Nothing breaks.');
    const seen = [0.1, 0.99].map((value) => {
      const luck = plan.luck.map(() => value);
      return flyMeet({ ...plan, luck }, ['steady']).next;
    });
    expect(seen[0]).toEqual(seen[1]);
  });

  it('let the Sun climb out of the picture', () => {
    const plan = plans('rescue', 1, 40).find(({ surprise }) => surprise === 'sun');
    if (!plan) throw new Error('No Sun.');
    const chance = (choice: string) =>
      flyMeet(plan, ['quick', choice]).next?.options.find(({ key }) => key === 'now')?.chance ?? 0;
    expect(chance('wait')).toBeGreaterThan(chance('on') + 0.1);
  });
});

describe('what comes of it', () => {
  it('is good for whoever is careful, and open for whoever is not', () => {
    for (const [kind, leg] of KINDS) {
      expect(share(kind, leg, careful, 'success')).toBeGreaterThan(0.85);
      const quick = share(kind, leg, hasty, 'success');
      expect(quick).toBeGreaterThan(0.25);
      expect(quick).toBeLessThan(0.85);
    }
  });

  it('is never a disaster for a station: its wing opens, or half of the power is there', () => {
    expect(share('station', 1, anything, 'lost')).toBe(0);
  });

  it('gets better with experience', () => {
    expect(withSkill(3)).toBeGreaterThan(withSkill(0) + 0.05);
  });

  it('is a height that follows from the propellant', () => {
    for (const end of heights('rescue')) {
      if (end?.outcome === 'success') expect(end.height).toBeCloseTo(750, 1);
      if (end?.outcome === 'partial') {
        expect(end.height).toBeGreaterThan(600);
        expect(end.height).toBeLessThan(740);
      }
      if (end?.outcome === 'lost') expect(end.height).toBeNull();
    }
    for (const end of heights('junk')) {
      if (end?.outcome === 'success') expect(end.height).toBeLessThan(80);
      if (end?.outcome === 'partial') expect(end.height).toBeGreaterThan(150);
    }
  });
});

describe('the words', () => {
  it('are there for every call, every way out and every ending, and stay short', () => {
    for (const [kind, leg] of KINDS)
      for (const [i, plan] of plans(kind, leg, 60).entries()) {
        const [flight, said] = playAll(plan, anything, i);
        for (let n = 0; n < said.length; n++) {
          const { next, tool } = flyMeet(plan, said.slice(0, n));
          if (!next) throw new Error('No call.');
          const words = callText(kind, next.key, plan.junk);
          expect(words.says.split(' ').length).toBeLessThan(10);
          for (const option of next.options)
            for (const part of words.choice(option, tool)) expect(part).toMatch(/^[A-Z]/);
        }
        for (const { key } of flight.sections) {
          expect(typeof captionOf(kind, key, plan.junk, leg)).toBe('string');
        }
        if (flight.end) expect(endText(kind, flight.end)).toMatch(/^[A-Z].*\.$/);
      }
  });
});
