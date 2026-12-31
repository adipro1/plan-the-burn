/**
 * Lands on Mars, bounces, touches an asteroid and drives, many times, and prints how it ends:
 * `node scripts/mars.ts [flights] [landing|bounce|touch|drive]`. Once with somebody who follows the
 * signs, once with whoever never answers, and once with a gambler.
 */
import { type DriveQuestion, driveOn, planDrive } from '../src/game/company/mars/drive.ts';
import {
  type BounceQuestion,
  endBounce,
  flyBounce,
  planBounce,
} from '../src/game/company/mars/bounce.ts';
import { type TouchQuestion, flyTouch, planTouch } from '../src/game/company/mars/asteroid.ts';
import type { RoverDesign } from '../src/game/company/mars/rover.ts';
import {
  type MarsKnown,
  type MarsPlan,
  type MarsQuestion,
  BACK,
  HIGHEST,
  STEEPEST,
  endMars,
  flyMars,
  planMars,
} from '../src/game/company/rocket/mars.ts';
import { createRandom } from '../src/sim/rng.ts';

const flights = Number(process.argv[2] ?? 100);
const only = process.argv[3];
const SITES = ['plain', 'dunes', 'river'] as const;
type Random = () => number;
type Player<Question> = (question: Question, random: Random) => string;
const any = (options: readonly { readonly key: string }[], random: Random) =>
  options[Math.floor(random() * options.length)]?.key ?? '';

/** Plays one after the other and says how often each story came. */
function count<End>(
  play: (seed: number, random: Random) => End,
  story: (end: End) => string,
  times = flights,
): readonly [ends: End[], stories: string] {
  const ends = Array.from({ length: times }, (_, i) => play(i + 1, createRandom(i + 5001)));
  const often: Record<string, number> = {};
  for (const end of ends) often[story(end)] = (often[story(end)] ?? 0) + 100 / times;
  const list = Object.entries(often).toSorted(([, a], [, b]) => b - a);
  return [ends, list.map(([name, share]) => `${name} ${share.toFixed(0)}%`).join(', ')];
}
/** Asks a player until there is an end. */
function ask<Question, End>(
  fly: (said: string[]) => { readonly next: Question | null; readonly end: End | null },
  player: Player<Question>,
  random: Random,
  said: string[] = [],
): End {
  for (;;) {
    const { next, end } = fly(said);
    if (end) return end;
    if (next) said.push(player(next, random));
  }
}
const line = (...parts: readonly string[]) =>
  console.log(parts.map((part, i) => (i < parts.length - 1 ? part.padEnd(15) : part)).join(' '));

const careful: Player<MarsQuestion> = ({ ask: what, sign, spot, options, crew }) => {
  switch (what) {
    case 'open':
      return (
        ['book', 'early', 'late'].find((key) =>
          options.some(
            (one) => one.key === key && (one.drifts ?? 0) < 0.9 * BACK && (one.left ?? 0) > 14,
          ),
        ) ?? crew
      );
    case 'lines':
      return sign === 'turning' ? 'wait' : 'spin';
    case 'shield':
      return sign === 'one' ? 'again' : 'shake';
    case 'radar':
      return sign === 'dust' ? 'radar' : 'camera';
    case 'swing':
      return sign === 'much' ? 'calm' : 'down';
    case 'spot': {
      const bad = spot && (spot.stone > HIGHEST || spot.slope > STEEPEST);
      const move = options.find(({ key }) => key === 'move');
      return bad && move && (move.left ?? 0) > 4 ? 'move' : 'take';
    }
    case 'site':
      return crew;
  }
};

function landings(): void {
  const cases: readonly (readonly [string, MarsKnown | undefined])[] = [
    ['trial', undefined],
    ['no scout', { orbiter: false, air: false }],
    ['orbiter', { orbiter: true, air: false }],
    ['lander', { orbiter: false, air: true }],
    ['both', { orbiter: true, air: true }],
  ];
  const players: Record<string, Player<MarsQuestion>> = {
    careful,
    silent: ({ crew }) => crew,
    gambler: ({ options }, random) => any(options, random),
  };
  for (const site of SITES)
    for (const [name, known] of cases)
      for (const [who, player] of Object.entries(players)) {
        if (who !== 'careful' && known) continue;
        const [ends, stories] = count(
          (seed, random) => {
            const plan: MarsPlan = planMars(createRandom(seed * 7919), known);
            return ask((said) => flyMars(plan, said), player, random, [site]);
          },
          (end) => end.story,
        );
        const left = ends.reduce((all, end) => all + end.left / ends.length, 0);
        line(site, name, who, `${left.toFixed(0)} s left`, stories);
      }
  const plan = planMars(createRandom(3));
  const began = performance.now();
  for (let i = 0; i < 10; i++) endMars(plan, ['plain']);
  console.log(`${((performance.now() - began) / 10).toFixed(1)} ms for a whole landing\n`);
}

const bouncer: Player<BounceQuestion> = ({ ask: what, sign, crew }) =>
  what === 'bags'
    ? sign === 'gusts'
      ? 'high'
      : 'low'
    : what === 'roll'
      ? sign === 'hollow-here'
        ? 'roll'
        : 'stop'
      : crew;
function bounces(): void {
  const players = {
    careful: bouncer,
    gambler: (({ options }, random) => any(options, random)) as Player<BounceQuestion>,
  };
  for (const rover of [false, true])
    for (const site of SITES)
      for (const known of [
        { orbiter: false, air: false },
        { orbiter: true, air: true },
      ])
        for (const [who, player] of Object.entries(players)) {
          const [ends, stories] = count(
            (seed, random) => {
              const plan = planBounce(createRandom(seed * 7919), rover, known);
              return ask((said) => flyBounce(plan, said), player, random, [site]);
            },
            (end) => end.story,
          );
          const falls = ends.map(({ fall }) => fall);
          line(
            rover ? 'small rover' : 'small lander',
            site,
            known.air ? 'both scouts' : 'no scout',
            who,
            `${Math.min(...falls).toFixed(0)} to ${Math.max(...falls).toFixed(0)} m/s`,
            stories,
          );
        }
  const plan = planBounce(createRandom(3), true);
  const began = performance.now();
  endBounce(plan, ['plain']);
  console.log(`${(performance.now() - began).toFixed(1)} ms for a whole one\n`);
}

const toucher: Player<TouchQuestion> = ({ sign }) =>
  ({
    'pond-loose': 'ridge',
    'pond-firm': 'pond',
    crust: 'firm',
    dust: 'slow',
    sinking: 'short',
    holding: 'short',
  })[sign];
function touches(): void {
  for (const skill of [0, 0.5, 1])
    for (const [who, player] of Object.entries({
      careful: toucher,
      silent: (({ crew }) => crew) as Player<TouchQuestion>,
      gambler: (({ options }, random) => any(options, random)) as Player<TouchQuestion>,
    })) {
      const [ends, stories] = count(
        (seed, random) => {
          const plan = planTouch(createRandom(seed * 7919), skill);
          return ask((said) => flyTouch(plan, said), player, random);
        },
        (end) => end.story,
        2000,
      );
      const grams = ends.reduce((all, end) => all + end.grams / ends.length, 0);
      line('asteroid', `skill ${skill}`, who, `${grams.toFixed(0)} g`, stories);
    }
  console.log();
}

/** Weighs days against finds, with the numbers on the screen. */
const thinks: Player<DriveQuestion> = ({ ask: what, sign, ways, winter }) => {
  // The stone is what they came for.
  if (what === 'drill') return ways[sign === 'soft' ? 0 : 1]?.key ?? '';
  const price = (way: DriveQuestion['ways'][number]) => {
    const goesWrong = (1 - way.chance) * ((way.worst ?? way.days + 3) - way.days);
    const finds = winter > 5 ? (way.looks?.chance ?? 0) * 3.5 : 0;
    return way.days + goesWrong + way.wear * 6 - finds;
  };
  return ways.toSorted((a, b) => price(a) - price(b))[0]?.key ?? '';
};
const design = (short: string, tools: RoverDesign['tools']): RoverDesign => {
  const [size, wheels, power] = short.split(' ') as [
    RoverDesign['size'],
    RoverDesign['wheels'],
    RoverDesign['power'],
  ];
  return { name: 'Test', size, wheels, power, tools };
};
function drives(): void {
  const players: Record<string, Player<DriveQuestion>> = {
    thinks,
    hurries: ({ ways }) => ways[0]?.key ?? '',
    looks: ({ ways }) => ways.at(-1)?.key ?? '',
    gambler: ({ ways }, random) => any(ways, random),
  };
  const rovers = [
    design('large soft sun', ['drill', 'camera']),
    design('large soft nuclear', ['drill', 'camera']),
    design('large hard sun', ['drill', 'camera']),
    design('large hard nuclear', ['drill', 'camera']),
    design('large soft sun', ['radar', 'lamp']),
    design('large soft sun', ['air', 'lamp']),
    design('small soft sun', ['drill']),
    design('small soft sun', ['lamp']),
    design('small hard nuclear', ['camera']),
  ];
  const times = 1500;
  for (const rover of rovers)
    for (const [who, player] of Object.entries(players)) {
      if (who !== 'thinks' && rover !== rovers[0]) continue;
      for (const [where, site, orbiter] of [
        ['river, orbiter', 'river', true],
        ['plain, alone', 'plain', false],
      ] as const) {
        let orders = 0;
        const [ends, stories] = count(
          (seed, random) => {
            const about = { site, design: rover, skill: 0.6, health: 0.9, orbiter };
            const plan = planDrive(createRandom(seed * 7919), about);
            const said: string[] = [];
            const end = ask((list) => driveOn(plan, list), player, random, said);
            orders += said.length / times;
            return end;
          },
          (end) => `learned ${end.learned}`,
          times,
        );
        const mean = (value: (end: (typeof ends)[number]) => number) =>
          ends.reduce((all, end) => all + value(end) / times, 0);
        const { size, wheels, power, tools } = rover;
        console.log(
          `${size} ${wheels} ${power} ${tools.join('+')}`.padEnd(32),
          where.padEnd(15),
          who.padEnd(8),
          `${mean(({ days }) => days).toFixed(1)} days, ${orders.toFixed(1)} orders,`,
          `${mean(({ finds }) => finds.length).toFixed(1)} finds,`,
          `late ${(100 * mean(({ story }) => (story === 'river-late' ? 1 : 0))).toFixed(0)}%,`,
          stories,
        );
      }
    }
}

const parts = { landing: landings, bounce: bounces, touch: touches, drive: drives };
for (const [name, run] of Object.entries(parts)) if (!only || only === name) run();
