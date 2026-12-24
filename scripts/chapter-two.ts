/**
 * npm run chapter-two: automatic players go on from the end of chapter 1. They turn the page, save
 * for the launch pad, build rockets beside their satellites, fly the first job above 100 km and then
 * go for the bonus: above 400 km, with a larger hall.
 * It shows whether anybody gets stuck, how long each part takes, and what the test stand is worth.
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
  fireEngines,
  launchRocket,
  rocketJobs,
  rollOut,
} from '../src/game/company/rocket/agency.ts';
import type { RocketPlan } from '../src/game/company/rocket/design.ts';
import { firingChoice } from '../src/game/company/rocket/firing.ts';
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

/** Who uses the test stand: nobody, whoever listens to Toni, or everybody before every flight. */
type Habit = 'never' | 'advised' | 'always';
const wantsFiring = (company: Company, habit: Habit): boolean => {
  const choice = habit === 'never' ? null : firingChoice(company);
  return choice?.how === 'normal' && (habit === 'always' || choice.advised);
};

/** What each of them draws, one rocket after the other. The last one is built until it works. */
const PLAYERS: Readonly<
  Record<string, { readonly style: Style; readonly plans: RocketPlan[]; readonly fires: Habit }>
> = {
  careful: { style: STYLES.careful, plans: [jump, space], fires: 'advised' },
  curious: { style: STYLES.curious, plans: [bare(jump), jump, jump, space], fires: 'always' },
  // Forgets the fins twice, because it was in a hurry.
  reckless: { style: STYLES.hasty, plans: [bare(space), bare(space), jump, space], fires: 'never' },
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
  readonly fired: number;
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
  let fired = 0;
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
    if (wantsFiring(now, player.fires) && attempt(fireEngines('normal'))) fired += 1;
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
    fired,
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
/** One player and one level, if they are named, or `stand` for the test stand alone. */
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
  'fired',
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
      of((s) => s.fired),
      of((s) => s.satellites),
      String(all.reduce((sum, { rescues }) => sum + rescues, 0)),
      String(all.filter((slice) => slice.space === LONGEST).length),
    ]);
  }

/**
 * The same rockets with three habits, without anything else going on: how many flights fail, and
 * what one success costs with all that was lost on the way to it.
 */
interface Rockets {
  readonly flights: number;
  readonly failed: number;
  readonly fired: number;
  readonly blown: number;
  readonly money: number;
  readonly days: number;
}
function rocketsOnly(
  from: Company,
  plan: RocketPlan,
  job: string | null,
  habit: Habit,
  seed: number,
) {
  let now: Company = { ...from, dice: seed, money: 50 };
  const attempt = (change: Change): boolean => {
    const result = act(now, change);
    if (result.ok) now = result.company;
    return result.ok;
  };
  const sum = { flights: 0, failed: 0, fired: 0, blown: 0, money: 0, days: 0 };
  for (let success = false; !success;) {
    const begin = now.day;
    if (!attempt(buildRocket('Skylark', plan, job))) throw new Error('It cannot be built.');
    while (hangarOf(now).rocket) {
      if (wantsFiring(now, habit) && attempt(fireEngines('normal'))) {
        sum.fired += 1;
        if (hangarOf(now).rocket?.firings?.at(-1)?.end === 'exploded') sum.blown += 1;
      }
      attempt(rollOut());
      if (!attempt(launchRocket())) now = play(now, now.day + 1);
    }
    const report = hangarOf(now).reports.at(-1);
    success = report?.success ?? false;
    sum.flights += 1;
    if (!success) sum.failed += 1;
    sum.money += report?.cost ?? 0;
    sum.days += now.day - begin;
  }
  return sum;
}

/** An agency with one flight behind it, and with a large hall. */
function afterFirstFlight(): Company {
  let found: Company | null = null;
  playGame(STYLES.careful, 'normal', 7919, (now) => (found = now));
  if (!found) throw new Error('Chapter 1 has no end.');
  let now: Company = { ...(found as Company), contracts: [], crafts: [], money: 90 };
  const attempt = (change: Change) => {
    const result = act(now, change);
    if (!result.ok) throw new Error(result.why);
    now = result.company;
  };
  attempt(beginRockets());
  attempt(placeBuilding('pad', HEADLAND));
  while (now.buildings.some(({ works }) => works)) now = play(now, now.day + 1);
  now = {
    ...now,
    buildings: now.buildings.map((one) =>
      one.kind === 'hall' ? { ...one, level: 2, works: null } : one,
    ),
  };
  attempt(buildRocket('Skylark', jump, null));
  while (hangarOf(now).rocket?.stage !== 'ready') now = play(now, now.day + 1);
  attempt(rollOut());
  while (hangarOf(now).rocket?.stage !== 'pad') now = play(now, now.day + 1);
  attempt(launchRocket());
  return now;
}

const line = (cells: readonly string[]) =>
  console.log(cells.map((cell, i) => cell.padEnd(i === 0 ? 26 : 12)).join(''));
const share = (part: number, of: number) =>

if (!only || only === 'stand') {
  const from = afterFirstFlight();
  const tries = games * 10;
  console.log(`\nThe test stand: ${String(tries)} rockets each, flown again until one works.`);
  line(['rocket', 'fires', 'failed', 'fired', 'blew up', 'M each', 'days each']);
  const rockets = [
    ['test, 26 km', jump, null],
    ['weather job, 255 km', space, FIRST_ROCKET_JOB],
    ['above 400 km', high, null],
  ] as const;
  for (const [what, plan, job] of rockets)
    for (const habit of ['never', 'advised', 'always'] as const) {
      const all: Rockets[] = Array.from({ length: tries }, (_, i) =>
        rocketsOnly(from, plan, job, habit, (i + 1) * 7919),
      );
      const total = (key: keyof Rockets) => all.reduce((sum, one) => sum + one[key], 0);
        `${((100 * part) / Math.max(1, of)).toFixed(0)} %`;
      line([
        what,
        habit,
        share(total('failed'), total('flights')),
        share(total('fired'), total('flights')),
        share(total('blown'), total('fired')),
        (total('money') / tries).toFixed(2),
        (total('days') / tries).toFixed(1),
      ]);
    }
}
