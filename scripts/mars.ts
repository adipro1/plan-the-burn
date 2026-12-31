/**
 * Lands on Mars many times and prints how it ends: `node scripts/mars.ts [flights]`. Once with
 * somebody who follows the signs, once with whoever never answers, and once with a gambler.
 */
import {
  type MarsPlan,
  type MarsQuestion,
  type MarsSite,
  BACK,
  HIGHEST,
  STEEPEST,
  endMars,
  flyMars,
  planMars,
} from '../src/game/company/rocket/mars.ts';
import { createRandom } from '../src/sim/rng.ts';

const flights = Number(process.argv[2] ?? 150);
type Player = (question: MarsQuestion, random: () => number) => string;
const careful: Player = ({ ask, sign, spot, options, crew }) => {
  switch (ask) {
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
const silent: Player = ({ crew }) => crew;
const gambler: Player = ({ options }, random) =>
  options[Math.floor(random() * options.length)]?.key ?? '';

function play(plan: MarsPlan, site: MarsSite, player: Player, random: () => number) {
  const said: string[] = [site];
  for (;;) {
    const { next, end } = flyMars(plan, said);
    if (end) return end;
    if (next) said.push(player(next, random));
  }
}
for (const site of ['plain', 'dunes', 'river'] as const)
  for (const [name, player] of Object.entries({ careful, silent, gambler })) {
    const count: Record<string, number> = {};
    let left = 0;
    for (let seed = 1; seed <= flights; seed++) {
      const random = createRandom(seed + 5000);
      const end = play(planMars(createRandom(seed * 7919)), site, player, random);
      count[end.story] = (count[end.story] ?? 0) + 100 / flights;
      left += end.left / flights;
    }
    const list = Object.entries(count).toSorted(([, a], [, b]) => b - a);
    console.log(
      site.padEnd(6),
      name.padEnd(8),
      `${left.toFixed(0)} s left`,
      ...list.map(([story, share]) => `${story} ${share.toFixed(0)}%`),
    );
  }
const plan = planMars(createRandom(3));
const began = performance.now();
for (let i = 0; i < 10; i++) endMars(plan, ['plain']);
console.log(`${((performance.now() - began) / 10).toFixed(1)} ms for a whole landing`);
