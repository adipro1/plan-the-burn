/**
 * npm run chapter-two: automatic players go on from the end of chapter 1. They turn the page, save
 * for the launch pad, build rockets beside their satellites, fly the first job above 100 km and then
 * go for the bonus: above 400 km, with a larger hall.
 * It shows whether anybody gets stuck, and how long each part takes.
 */
import { HEADLAND } from '../src/data/company/buildings.ts';
import { nextFlight, play } from '../src/game/company/company.ts';
import { act } from '../src/game/company/engine.ts';
import type { Change } from '../src/game/company/engine.ts';
import {
  FIRST_ROCKET_JOB,
  isWaiting,
  nextStep,
  rocketsDone,
  savingsForPad,
} from '../src/game/company/guide.ts';
import { placeBuilding, upgrade } from '../src/game/company/land.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { takeRescue } from '../src/game/company/money.ts';
import {
  beginRockets,
  buildRocket,
  launchRocket,
  rocketJobs,
  rollOut,
} from '../src/game/company/rocket/agency.ts';
import type { RocketPlan } from '../src/game/company/rocket/design.ts';
import { hangarOf } from '../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../src/game/company/rocket/samples.ts';
import type { Company, Difficulty } from '../src/game/company/state.ts';
import { STYLES, decide, guess, playGame } from './chapter-one.ts';
import type { Style } from './chapter-one.ts';

const planOf = (key: string): RocketPlan => {
  const plan = SAMPLES.find((one) => one.key === key)?.plan;
  if (!plan) throw new Error(key);
  return plan;
};
const jump = planOf('first-jump');
const space = planOf('edge-of-space');
/** Four engines and 3 m of tank, for the bonus. */
const high: RocketPlan = {
  ...space,
  stages: [{ engine: 'wren', count: 4, width: 'slim', tank: 3 }],
};
const bare = (plan: RocketPlan): RocketPlan => ({ ...plan, fins: false });

/** What each of them draws, one rocket after the other. The last one is built until it works. */
const PLAYERS: Readonly<Record<string, { readonly style: Style; readonly plans: RocketPlan[] }>> = {
  careful: { style: STYLES.careful, plans: [jump, space] },
  curious: { style: STYLES.curious, plans: [bare(jump), jump, jump, space] },
  // Forgets the fins twice, because it was in a hurry.
  reckless: { style: STYLES.hasty, plans: [bare(space), bare(space), jump, space] },
};

/** Whoever is not in space four years after chapter 1 is stuck. */
const LONGEST = 1440;

interface Slice {
  /** M at the end of chapter 1. */
  readonly begin: number;
  /** Days since the start of the chapter: pad paid, first launch, above 100 km for a client. */
  readonly pad: number;
  readonly first: number;
  readonly space: number;
  /** The same for 400 km. */
  readonly above: number;
  readonly lowest: number;
  readonly end: number;
  readonly rescues: number;
  readonly rockets: number;
  readonly lost: number;
  readonly satellites: number;
}

function playSlice(name: string, difficulty: Difficulty, seed: number): Slice | null {
  const player = PLAYERS[name];
  if (!player) throw new Error(name);
  const { plans } = player;
  let company: Company | null = null;
  const before = playGame(player.style, difficulty, seed, (now) => (company = now));
  if (before.milestone === null || !company) return null;
  let now: Company = company;
  const attempt = (change: Change): boolean => {
    const result = act(now, change);
    if (result.ok) now = result.company;
    return result.ok;
  };
  attempt(beginRockets());
  const start = now.day;
  const flights = now.reports.length;
  const begin = now.money;
  let pad = LONGEST;
  let first = LONGEST;
  let lowest = now.money;
  let rescues = 0;
  let rockets = 0;
  let lost = 0;
  const done = () => (hangarOf(now).jobs[FIRST_ROCKET_JOB] ?? 0) > 0;
  let above = LONGEST;
  let spaced = LONGEST;
  while (!rocketsDone(now) && now.day < start + LONGEST) {
    if (now.rescue) {
      rescues += 1;
      const [option] = rankedRescues(now).best;
      if (!option || !attempt(takeRescue(option))) throw new Error('No rescue is possible.');
      continue;
    }
    // Whoever follows Toni does not buy a telescope while the money is meant for the pad.
    const saving = savingsForPad(now);
    const reserve = saving && name === 'careful' ? saving.needed : player.style.reserve;
    const style: Style = { ...player.style, reserve };
    decide(() => now, style, attempt);
    if (player.style.curious) guess(() => now, attempt);
    // The reckless one spends the last million on it.
    const step = nextStep(now);
    if (step.kind === 'pad' || (name === 'reckless' && saving))
      if (attempt(placeBuilding('pad', HEADLAND))) pad = Math.min(pad, now.day - start);
    if (step.kind === 'enlarge' && step.why) attempt(upgrade(step.id));
    if (step.kind === 'rocket' || (name === 'reckless' && !done() && !hangarOf(now).rocket)) {
      const plan = done() ? high : (plans[Math.min(rockets, plans.length - 1)] ?? space);
      const job = plan === space && rocketJobs(now).includes(FIRST_ROCKET_JOB);
      attempt(buildRocket('Skylark', plan, job ? FIRST_ROCKET_JOB : null));
    }
    attempt(rollOut());
    if (attempt(launchRocket())) {
      first = Math.min(first, now.day - start);
      rockets += 1;
      if (!hangarOf(now).reports.at(-1)?.success) lost += 1;
    }
    if (done()) spaced = Math.min(spaced, now.day - start);
    if (rocketsDone(now)) above = now.day - start;
    lowest = Math.min(lowest, now.money);
    // Nobody may stand there with neither work nor anything to wait for.
    const calendar = now.calendar.length > 0 || nextFlight(now);
    if (isWaiting(now) && nextStep(now).kind === 'wait' && !calendar)
      throw new Error(`${name} waits for nothing on day ${String(now.day)}.`);
    now = play(now, now.day + 5);
    lowest = Math.min(lowest, now.money);
  }
  return {
    begin,
    pad,
    first,
    space: spaced,
    above,
    lowest,
    end: now.money,
    rescues,
    rockets,
    lost,
    satellites: now.reports.length - flights,
  };
}

function range(numbers: number[], digits = 0): string {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = (share: number) =>
    (sorted[Math.round(share * (sorted.length - 1))] ?? 0).toFixed(digits);
  return `${at(0.5)} (${at(0.1)}-${at(0.9)})`;
}

const games = Number(process.argv[2] ?? 40);
/** One player and one level, if they are named. */
const [only, at] = process.argv.slice(3);
console.log(
  `${String(games)} games each. Middle game, with 10 and 90 percent. Days since chapter 1.`,
);
const head = ['player', 'level', 'M at start', 'pad paid', 'first launch', 'above 100 km'];
const more = [
  'above 400 km',
  'lowest M',
  'M at end',
  'rockets',
  'lost',
  'satellites',
  'rescues',
  'stuck',
];
const show = (cells: readonly string[]) =>
  console.log(cells.map((cell, i) => cell.padEnd(i < 2 ? 9 : 17)).join(''));
show([...head, ...more]);
for (const name of Object.keys(PLAYERS))
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    if ((only && only !== name) || (at && at !== difficulty)) continue;
    const all = Array.from({ length: games }, (_, i) =>
      playSlice(name, difficulty, (i + 1) * 7919),
    ).filter((slice) => slice !== null);
    const of = (value: (slice: Slice) => number, digits = 0) => range(all.map(value), digits);
    show([
      name,
      difficulty,
      of((s) => s.begin, 1),
      of((s) => s.pad),
      of((s) => s.first),
      of((s) => s.space),
      of((s) => s.above),
      of((s) => s.lowest, 1),
      of((s) => s.end, 1),
      of((s) => s.rockets),
      of((s) => s.lost),
      of((s) => s.satellites),
      String(all.reduce((sum, { rescues }) => sum + rescues, 0)),
      String(all.filter((slice) => slice.space === LONGEST).length),
    ]);
  }
