import { describe, expect, it } from 'vitest';
import {
  type HomeChoice,
  type HomePlan,
  endHome,
  homeChoices,
  placeAfter,
  planHome,
} from '../../src/game/company/rocket/home.ts';
import { beatAt, homeFilm } from '../../src/render/land/own/home/schedule.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { homeText } from '../../src/text/home.ts';

const GOOD: HomePlan = {
  craft: 'dummy',
  sign: 'green',
  strength: 1,
  shield: 1,
  wind: 3,
  sea: 'calm',
  held: 30,
  looks: 'breathes',
};
const WAYS = ['steep', 'middle', 'flat'] as const;
const LINES = ['cut', 'wait'] as const;
const every: HomeChoice[] = WAYS.flatMap((way) => LINES.map((line) => ({ way, line })));

describe('the way home of the capsule', () => {
  it('hides everything at once, with the same number of dice every time', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const [a, b] = [createRandom(seed), createRandom(seed)];
      let count = 0;
      planHome(() => (count++, a()));
      const plan = planHome(b);
      let other = 0;
      planHome(() => (other++, 0.999));
      expect(count).toBe(other);
      expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
    }
  });

  it('comes to the same end for the same answers', () => {
    const plan = planHome(createRandom(9));
    for (const choice of every) expect(endHome(plan, choice)).toEqual(endHome(plan, choice));
  });

  it('asks twice, and says honestly what each answer brings', () => {
    const first = homeChoices(GOOD);
    if (first?.ask !== 'way') throw new Error('It has to ask for the way first.');
    const [steep, middle, flat] = first.options;
    expect(steep?.push).toBeGreaterThan(middle?.push ?? 99);
    expect(steep?.heat).toBeGreaterThan(middle?.heat ?? 1e9);
    expect(middle?.heat).toBeGreaterThan(flat?.heat ?? 1e9);
    expect(flat?.strays).toBeGreaterThan(middle?.strays ?? 1e9);
    expect(endHome(GOOD, { way: 'steep', line: 'wait' }).push).toBeCloseTo(steep?.push ?? 0, 1);
    const second = homeChoices(GOOD, { way: 'middle' });
    if (second?.ask !== 'line') throw new Error('It has to ask for the parachute next.');
    for (const { key, lands } of second.options)
      expect(endHome(GOOD, { way: 'middle', line: key }).touchdown).toBeCloseTo(lands, 0);
    expect(homeChoices(GOOD, { way: 'middle', line: 'cut' })).toBeNull();
  });

  it('promises nothing for waiting once a line can be seen', () => {
    const never: HomePlan = { ...GOOD, held: null, looks: 'across' };
    const question = homeChoices(never, { way: 'middle' });
    if (question?.ask !== 'line') throw new Error('It has to ask for the parachute.');
    const waits = question.options.find(({ key }) => key === 'wait');
    expect(waits?.worst).toBeNull();
    expect(endHome(never, { way: 'middle', line: 'wait' }).touchdown).toBeCloseTo(
      waits?.lands ?? 0,
      0,
    );
  });

  it('rewards the answer that fits the sign', () => {
    const weak: HomePlan = { ...GOOD, sign: 'pressure', strength: 0.8 };
    expect(endHome(weak, { way: 'steep', line: 'wait' }).outcome).toBe('success');
    expect(endHome(weak, { way: 'flat', line: 'wait' }).outcome).not.toBe('success');
    const thin: HomePlan = { ...GOOD, sign: 'tile', shield: 0.45 };
    expect(endHome(thin, { way: 'steep', line: 'wait' }).story).toBe('burnt');
    expect(endHome(thin, { way: 'flat', line: 'wait' }).outcome).toBe('success');
    const never: HomePlan = { ...GOOD, held: null, looks: 'across' };
    expect(endHome(never, { way: 'middle', line: 'cut' }).story).toBe('splash');
    expect(endHome(never, { way: 'middle', line: 'wait' }).story).toBe('hard');
    expect(endHome({ ...never, sea: 'rough' }, { way: 'middle', line: 'wait' }).story).toBe('sunk');
  });

  it('is mostly won by who reads the signs, and seldom lost by them', () => {
    const random = createRandom(5);
    const ends = { success: 0, partial: 0, lost: 0 };
    for (let i = 0; i < 80; i++) {
      const plan = planHome(random);
      const way = { pressure: 'steep', tile: 'flat', green: 'middle' }[plan.sign] as 'steep';
      const line = plan.sea === 'rough' && plan.looks === 'breathes' ? 'wait' : 'cut';
      ends[endHome(plan, { way, line }).outcome]++;
    }
    expect(ends.success).toBeGreaterThan(56);
    expect(ends.success).toBeLessThan(78);
    expect(ends.lost).toBeLessThan(5);
  });

  it('has a film without gaps for every end, and words for each', () => {
    const plans: HomePlan[] = [
      GOOD,
      { ...GOOD, strength: 0.5 },
      { ...GOOD, strength: 0.6 },
      { ...GOOD, strength: 0.8 },
      { ...GOOD, shield: 0.45 },
      { ...GOOD, held: null, sea: 'rough' },
    ];
    const seen = new Set<string>();
    for (const plan of plans)
      for (const choice of every) {
        const { story, land } = endHome(plan, choice);
        seen.add(story);
        const film = homeFilm(plan, choice, land !== null);
        expect(film.asks).toBe(Infinity);
        expect(film.lasts).toBeLessThan(80);
        let end = 0;
        for (const beat of film.beats) {
          expect(beat.start).toBeCloseTo(end, 6);
          expect(beat.lasts).toBeGreaterThan(2);
          expect(beat.to).toBeGreaterThan(beat.from);
          end = beat.start + beat.lasts;
        }
        expect(beatAt(film, 1e9).beat).toBe(film.beats.at(-1));
        expect(homeText.story[story]).toHaveLength(2);
      }
    for (const story of [
      'soft',
      'splash',
      'late',
      'field',
      'far',
      'burnt',
      'hard',
      'sunk',
      'adrift',
    ])
      expect(seen).toContain(story);
  });

  it('knows how far the Earth has turned below it', () => {
    const { latitude, longitude } = placeAfter(0);
    expect(Math.abs(latitude)).toBeLessThan(60);
    expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
  });
});
