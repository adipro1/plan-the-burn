/**
 * npm run balance: tries every craft on every contract, with the real flight calculation, and
 * checks the promises the game makes about them.
 */
import { MISSIONS, type Mission, type Terms } from '../src/data/missions.ts';
import { type Design, SLOTS } from '../src/data/parts.ts';
import { RESEARCH, type ResearchId } from '../src/data/research.ts';
import { canFly, costOf, designs, missingResearch, performance } from '../src/game/craft.ts';
import { pointsFor } from '../src/game/score.ts';
import { solve } from '../src/game/solve.ts';

const ALL = Object.keys(RESEARCH) as ResearchId[];
const failures: string[] = [];
const check = (ok: boolean, what: string) => {
  if (!ok) failures.push(what);
};
const name = (design: Design) => SLOTS.map((slot) => design[slot]).join('/');

/** Guidance and power do not change whether a craft can do it, only its mass, so they are tried last. */
function workable(mission: Mission, terms: Terms, research: readonly ResearchId[] = ALL) {
  const found: { design: Design; cost: number; deltaV: number }[] = [];
  for (const design of designs(research)) {
    const craft = performance(mission, design, terms.cap);
    if (!canFly(craft) || craft.deltaV < mission.need * 0.9) continue;
    const solution = solve(mission, design, terms.goal);
    if (solution) found.push({ design, cost: costOf(design), deltaV: solution.deltaV });
  }
  return found.toSorted((a, b) => a.cost - b.cost);
}

console.log(
  'Mission         terms      craft  from the start  cheapest              cost   used  need',
);
for (const mission of MISSIONS) {
  for (const [label, terms] of [
    ['standard', mission.standard],
    ['ambitious', mission.ambitious],
  ] as const) {
    if (!terms) continue;
    const found = workable(mission, terms);
    const start = found.filter(({ design }) => !missingResearch(design, []));
    const best = found[0];
    console.log(
      mission.id.padEnd(15),
      label.padEnd(10),
      String(found.length).padStart(5),
      String(start.length).padStart(15),
      '',
      (best ? name(best.design) : 'none').padEnd(21),
      String(best?.cost ?? '').padStart(4),
      String(Math.round(best?.deltaV ?? 0)).padStart(6),
      String(mission.need).padStart(5),
    );
    // The first flight has its craft already built.
    if (mission.placedBurn !== undefined) check(found.length >= 1, `${mission.id}: no craft`);
    else if (label === 'standard')
      check(found.length >= 2, `${mission.id}: fewer than two craft on standard terms`);
    else check(found.length >= 1, `${mission.id}: no craft on ambitious terms`);
  }
}

const second = MISSIONS.find(({ id }) => id === 'higher-ground');
const first = MISSIONS.find(({ id }) => id === 'first-orbit');
if (second && first)
  check(!solve(second, first.design, second.standard.goal), 'Mission 2 works with the first craft');

const lowest = MISSIONS.filter(({ id }) => id !== 'fixed-star').reduce(
  (sum, mission) => sum + pointsFor(mission, false, 0),
  0,
);
const highest = MISSIONS.filter(({ id }) => id !== 'fixed-star').reduce(
  (sum, mission) => sum + pointsFor(mission, mission.ambitious !== undefined, 100),
  0,
);
const everything = Object.values(RESEARCH).reduce((sum, { cost }) => sum + cost, 0);
console.log(
  `\nResearch points before Fixed Star: ${lowest} to ${highest}. Everything costs ${everything}.`,
);
check(highest < everything, 'a player can buy everything');
check(lowest >= RESEARCH.s1.cost + RESEARCH.w1.cost, 'the Moon is out of reach');

const star = MISSIONS.find(({ id }) => id === 'fixed-star');
if (star) {
  const ways = new Set<string>();
  for (const { design } of workable(star, star.standard)) {
    const needed = new Set<ResearchId>();
    for (let missing = missingResearch(design, []); missing;) {
      let next: ResearchId | undefined = missing;
      while (next) {
        needed.add(next);
        next = RESEARCH[next].requires;
      }
      missing = missingResearch(design, [...needed]);
    }
    const cost = [...needed].reduce((sum, id) => sum + RESEARCH[id].cost, 0);
    if (cost <= lowest) ways.add([...needed].toSorted().join('+'));
  }
  console.log(`Ways to Fixed Star that the lowest passing scores pay for: ${[...ways].join(', ')}`);
  check(ways.size >= 1, 'Fixed Star is out of reach');
}

if (failures.length > 0) {
  console.error(`\nNot balanced:\n- ${failures.join('\n- ')}`);
  process.exitCode = 1;
} else console.log('\nEverything is balanced.');
