/**
 * npm run chapter-two: automatic players go on from the end of chapter 1. They turn the page, save
 * for the launch pad, build rockets beside their satellites, reach orbit, and go on to the station
 * and the craft that docks with it.
 * It shows whether anybody gets stuck, how long each part takes, and what the test stand is worth.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { BUILDINGS, HEADLAND } from '../src/data/company/buildings.ts';
import { FIRST_ORBIT, SHARED_RIDE } from '../src/data/company/rockets.ts';
import { play } from '../src/game/company/company.ts';
import { act } from '../src/game/company/engine.ts';
import type { Change } from '../src/game/company/engine.ts';
import { FIRST_ROCKET_JOB, savingsForPad } from '../src/game/company/guide.ts';
import {
  aimOf,
  chosenJobs,
  neededFor,
  nextIdea,
  savingsForWorks,
  worksStep,
} from '../src/game/company/way.ts';
import { levelOf, placeBuilding, upgrade } from '../src/game/company/land.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { takeRescue } from '../src/game/company/money.ts';
import {
  answerPhase,
  beginRockets,
  billOf,
  buildRocket,
  chanceOfRocket,
  chanceWithSeat,
  craftJob,
  craftsToCarry,
  designChance,
  experienceOf,
  fireEngines,
  jobDone,
  launchRocket,
  openPhase,
  problemsOf,
  readReport,
  rocketJobBoard,
  rocketJobs,
  rollOut,
  taskOf,
} from '../src/game/company/rocket/agency.ts';
import { priceOfRocket } from '../src/game/company/rocket/design.ts';
import { homeChoices } from '../src/game/company/rocket/home.ts';
import type { HomeChoice } from '../src/game/company/rocket/home.ts';
import type { MeetChoice } from '../src/game/company/rocket/meet.ts';
import { flyMeet, meetChoices } from '../src/game/company/rocket/meet.ts';
import { type CrewChoice, crewChoices } from '../src/game/company/rocket/crewFlight.ts';
import { moonwalkChoices } from '../src/game/company/rocket/moonwalk.ts';
import { flyMoon } from '../src/game/company/rocket/moon.ts';
import { takeSeat } from '../src/game/company/rocket/seats.ts';
import { canStart, isRunning, startResearch } from '../src/game/company/research.ts';
import type { RocketPlan } from '../src/game/company/rocket/design.ts';
import { firingChoice } from '../src/game/company/rocket/firing.ts';
import { hangarOf, savesForPad } from '../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../src/game/company/rocket/samples.ts';
import { writeSave } from '../src/game/company/save.ts';
import type { BuildingKind, Company, Difficulty, Level } from '../src/game/company/state.ts';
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
export const wantsFiring = (company: Company, habit: Habit): boolean => {
  const choice = habit === 'never' ? null : firingChoice(company);
  return choice?.how === 'normal' && (habit === 'always' || choice.advised);
};

/** What each of them draws, one rocket after the other. The last one is built until it works. */
export const PLAYERS: Readonly<
  Record<string, { readonly style: Style; readonly plans: RocketPlan[]; readonly fires: Habit }>
> = {
  careful: { style: STYLES.careful, plans: [jump, space], fires: 'advised' },
  curious: { style: STYLES.curious, plans: [bare(jump), jump, jump, space], fires: 'always' },
  // Forgets the fins twice, because it was in a hurry.
  reckless: { style: STYLES.hasty, plans: [bare(space), bare(space), jump, space], fires: 'never' },
};

/** Whoever is not at the end six years after chapter 1 is stuck. */
const LONGEST = 2160;

/** What the lab works on, the way to the station first. */
const IDEAS = [
  'light-frame',
  'small-thrusters',
  'rocket-stages',
  'rocket-engine',
  'star-tracker',
  'precise-burns',
  'insulating-foil',
  'radiators',
  'weather-radar',
  'folding-solar-panels',
  'relay-satellites',
  'long-life-parts',
  'sun-tracking-panels',
];
/** The jobs that lead to the end, and the ones beside the way. */
const WAY = [
  'weather-balloon',
  FIRST_ORBIT,
  'there-and-back',
  'lost-satellite',
  'the-eye',
  'station',
  'docking',
];
const BESIDE = ['polar-weather', 'sweeping', 'far-watcher'];

/**
 * Moments of the chapter that are worth a look in the real game. With SAVES=folder in front, the first
 * game writes a save for each of them.
 */
const WALK: Readonly<Record<string, (company: Company) => boolean>> = {
  '01-begun': (now) => savesForPad(now),
  '02-pad-in-work': (now) => !savesForPad(now) && levelOf(now, 'pad') === 0,
  '03-first-on-pad': (now) => stands(now, null),
  '04-weather-on-pad': (now) => stands(now, FIRST_ROCKET_JOB),
  '05-saves-for-hall': (now) => jobDone(now, FIRST_ROCKET_JOB) && levelOf(now, 'hall') < 2,
  '06-orbit-on-pad': (now) => stands(now, FIRST_ORBIT),
  '07-first-orbit': (now) => jobDone(now, FIRST_ORBIT),
  '08-capsule-on-pad': (now) => stands(now, 'there-and-back'),
  '09-two-calls': (now) => jobDone(now, 'there-and-back'),
  '10-meeting-on-pad': (now) => stands(now, 'lost-satellite') || stands(now, 'sweeping'),
  '11-saves-for-works': (now) => savingsForWorks(now)?.why === 'station',
  '12-station-on-pad': (now) => stands(now, 'station'),
  '13-station-alone': (now) => jobDone(now, 'station'),
  '14-docking-on-pad': (now) => stands(now, 'docking'),
  '15-the-end': (now) => jobDone(now, 'docking'),
};
const stands = (company: Company, job: string | null): boolean => {
  const { rocket } = hangarOf(company);
  return rocket?.stage === 'pad' && rocket.job === job;
};
const saves = process.env['SAVES'];
const kept = new Set<string>();
function keepSave(company: Company): void {
  if (!saves) return;
  mkdirSync(saves, { recursive: true });
  for (const [name, is] of Object.entries(WALK)) {
    if (kept.has(name) || !is(company)) continue;
    kept.add(name);
    // Everything has been read but the end of the chapter.
    const end = company.notices.findLast(({ kind }) => kind === 'milestone-reached');
    const seen = name === '15-the-end' && end ? end.id - 1 : company.nextId;
    writeFileSync(`${saves}/${name}.json`, writeSave({ company, seen }));
  }
}

interface Slice {
  /** M at the end of chapter 1. */
  readonly begin: number;
  /** Days since the start of the chapter until each step was done. */
  readonly done: Readonly<Record<string, number>>;
  readonly lowest: number;
  readonly end: number;
  readonly rescues: number;
  readonly rockets: number;
  readonly lost: number;
  readonly fired: number;
  readonly satellites: number;
  readonly seats: number;
  readonly riders: number;
  /** Times of more than 25 days in which nobody could do anything, and the longest one. */
  readonly waits: number;
  readonly longest: number;
  readonly stuckAt: string | null;
}

/** The best rocket of the drawings for a job, as each kind of player sees it. */
const thought = new Map<string, number>();
export function rocketFor(company: Company, job: string, reckless: boolean): RocketPlan | null {
  let best: RocketPlan | null = null;
  let most = 0;
  const { goal, payload } = taskOf(company, job);
  for (const { plan, key } of SAMPLES) {
    if (problemsOf(company, plan, job).length > 0) continue;
    const { flown, engines } = experienceOf(company, plan);
    const question = JSON.stringify([
      key,
      job,
      goal,
      payload,
      flown,
      plan.stages.map((one) => engines[one.engine]),
    ]);
    let chance = thought.get(question);
    if (chance === undefined) {
      const [least, atBest] = designChance(company, plan, job);
      thought.set(question, (chance = (least + atBest) / 2));
    }
    if (chance <= 0) continue;
    // Whoever is in a hurry only looks at the price.
    const worth = (reckless ? 1 : chance) - priceOfRocket(plan).total * 0.05 + 1;
    if (worth > most) [best, most] = [plan, worth];
  }
  return best;
}

/** `watch` gets the agency as it is at the end of the chapter. */
export function playSlice(
  name: string,
  difficulty: Difficulty,
  seed: number,
  watch?: (company: Company) => void,
): Slice | null {
  const player = PLAYERS[name];
  if (!player) throw new Error(name);
  const { plans } = player;
  const reckless = name === 'reckless';
  let company: Company | null = null;
  const before = playGame(player.style, difficulty, seed, (now) => (company = now));
  if (before.milestone === null || !company) return null;
  let now: Company = company;
  const start = now.day;
  let acted = now.day;
  let [waits, longest] = [0, 0];
  /** With STORY=1 in front: what happens in one game, for looking at a slow one. */
  let line = '';
  const told = () => {
    const { rocket, reports } = hangarOf(now);
    const last = reports.at(-1);
    const next = [
      rocket
        ? `${rocket.job ?? 'test'} ${rocket.stage} until ${String(rocket.until)}`
        : 'no rocket',
      last ? `last ${last.job ?? 'test'} ${last.end} ${String(last.success)}` : '',
      now.research.map(({ technology }) => technology).join('+'),
      now.buildings
        .flatMap(({ kind, works }) => (works ? [kind + String(works.level)] : []))
        .join('+'),
    ].join(' | ');
    if (next !== line)
      console.log(String(now.day - start).padStart(5), now.money.toFixed(1).padStart(6), next);
    line = next;
  };
  const attempt = (change: Change): boolean => {
    keepSave(now);
    const result = act(now, change);
    if (!result.ok) return false;
    now = result.company;
    keepSave(now);
    if (now.day - acted > 25) waits += 1;
    longest = Math.max(longest, now.day - acted);
    acted = now.day;
    if (process.env['STORY']) told();
    return true;
  };
  attempt(beginRockets());
  const flights = now.reports.length;
  const begin = now.money;
  const done: Record<string, number> = {};
  const mark = (key: string, is: boolean) => {
    if (is) done[key] ??= now.day - start;
  };
  let lowest = now.money;
  let [rescues, rockets, lost, fired, seats, riders] = [0, 0, 0, 0, 0, 0];
  /** M that stay for the wages and the next satellite. */
  const keep = reckless ? 0.5 : name === 'careful' ? 2.5 : 1.5;
  const team = (size: number) => ({ ...player.style.teams, research: size });

  const larger = (kind: BuildingKind, level: Level, left = keep): void => {
    const building = now.buildings.find((one) => one.kind === kind && !one.works);
    if (!building || building.level !== level - 1) return;
    if (now.money >= BUILDINGS[kind][level].cost + left) attempt(upgrade(building.id));
  };
  /** What the next rocket could be for, the best first: the way, then whatever brings money for it. */
  const nextJobs = (): string[] => {
    const board = rocketJobBoard(now);
    const open = (key: string) => board.some((one) => one.key === key && one.state === 'open');
    const fresh = (keys: readonly string[]) =>
      keys.filter((key) => open(key) && !jobDone(now, key));
    // Again and again the same is the last choice.
    const again = [...BESIDE, 'there-and-back', 'lost-satellite']
      .filter((key) => open(key) && jobDone(now, key))
      .toSorted((a, b) => taskOf(now, b).pay - taskOf(now, a).pay);
    const crafts = hangarOf(now).orbits > 0 ? craftsToCarry(now) : [];
    const rides = crafts.filter(({ stage }) => stage !== 'parts').map(({ id }) => craftJob(id));
    return [
      ...(name === 'curious'
        ? [...fresh(BESIDE), ...fresh(WAY)]
        : [...fresh(WAY), ...fresh(BESIDE)]),
      // Between the jobs an own satellite flies on the own rocket, with strangers beside it.
      ...(rockets % 2 === 0 ? [...rides, ...again] : [...again, ...rides]),
      ...(open(SHARED_RIDE) ? [SHARED_RIDE] : []),
    ];
  };
  /** Whoever listens to Toni flies what he suggests, and takes the best paid job if there is a choice. */
  const wanted = (): string[] =>
    name === 'careful'
      ? [...chosenJobs(now)].toSorted((a, b) => taskOf(now, b).pay - taskOf(now, a).pay)
      : nextJobs();
  const buildNext = (): void => {
    if (hangarOf(now).rocket || savesForPad(now)) return;
    if (hangarOf(now).reports.length === 0 || !jobDone(now, FIRST_ROCKET_JOB)) {
      const plan = plans[Math.min(rockets, plans.length - 1)] ?? space;
      const job = plan === space && rocketJobs(now).includes(FIRST_ROCKET_JOB);
      if (now.money >= (reckless ? 0.6 : neededFor(now, job ? FIRST_ROCKET_JOB : null)))
        attempt(buildRocket('Skylark', plan, job ? FIRST_ROCKET_JOB : null));
      return;
    }
    for (const job of wanted()) {
      const plan = rocketFor(now, job, reckless);
      if (!plan) continue;
      const { total, advance } = billOf(now, plan, job);
      if (now.money + advance < total + keep) continue;
      if (attempt(buildRocket('Skylark', plan, job))) return;
    }
  };

  while (!jobDone(now, 'docking') && now.day < start + LONGEST) {
    if (now.rescue) {
      rescues += 1;
      const [option] = rankedRescues(now).best;
      if (!option || !attempt(takeRescue(option))) throw new Error('No rescue is possible.');
      continue;
    }
    // Whoever follows Toni does not buy a telescope while the money is meant for the pad.
    const saving = savingsForPad(now);
    const works = savingsForWorks(now);
    const reserve =
      saving && name === 'careful'
        ? saving.needed
        : saving && !reckless
          ? 4
          : works && !reckless
            ? works.needed
            : // The next rocket comes before a larger test centre.
              name === 'careful' && !hangarOf(now).rocket
              ? Math.max(player.style.reserve, neededFor(now, aimOf(now)[0] ?? null))
              : player.style.reserve;
    const desks = levelOf(now, 'office') > 1;
    const style: Style = { ...player.style, reserve, teams: team(desks ? 7 : 4) };
    if (saving && now.money >= saving.needed - (reckless ? 2 : 0))
      attempt(placeBuilding('pad', HEADLAND));
    decide(() => now, style, attempt);
    if (player.style.curious) guess(() => now, attempt);
    // The lab can begin while everybody still saves for the pad.
    // Whoever listens to Toni takes one idea after the other, and the others only at the end.
    const toni = nextIdea(now);
    const busy = now.research.some(({ technology }) => isRunning(now, technology));
    const ideas = name !== 'careful' ? IDEAS : toni ? (busy ? [] : [toni]) : works ? [] : IDEAS;
    for (const idea of ideas)
      if (now.money > (saving ? 3 : 1) && canStart(now, idea) === null)
        attempt(startResearch(idea));
    if (!savesForPad(now)) {
      const step = worksStep(now);
      if (step) attempt(upgrade(step.id));
      if (now.buildings.every(({ works: site }) => site === null) && !works) {
        larger('office', 2);
        larger('lab', 2);
      } else larger('office', 2, 3);
      buildNext();
    }
    const { rocket } = hangarOf(now);
    // The day before it leaves the hall, everybody looks at the list once. Every kg costs chance.
    if (rocket?.stage === 'ready')
      for (const { key } of rocket.offers ?? []) {
        const loses = { careful: 0.02, curious: 0.06, reckless: 1 }[name] ?? 0;
        const { rocket: open } = hangarOf(now);
        const chance = open && !reckless && chanceWithSeat(now, key);
        if (!open || chance === null) continue;
        if (chance && chanceOfRocket(open)[0] - chance[0] > loses) continue;
        if (attempt(takeSeat(key, 'Grandma'))) seats += 1;
      }
    if (wantsFiring(now, player.fires) && attempt(fireEngines('normal'))) fired += 1;
    attempt(rollOut());
    if (attempt(launchRocket())) {
      rockets += 1;
      const report = hangarOf(now).reports.at(-1);
      if (report?.craft !== undefined) riders += 1;
      for (let i = 0; openPhase(now) && i < 20; i++) attempt(answerPhase(answerOf(now, name)));
      if (!hangarOf(now).reports.at(-1)?.success) lost += 1;
      attempt(readReport());
    }
    mark('pad', !savesForPad(now));
    mark('fly', rockets > 0);
    for (const key of WAY) mark(key, jobDone(now, key));
    mark('big', levelOf(now, 'pad') > 1 && levelOf(now, 'hall') > 2);
    lowest = Math.min(lowest, now.money);
    now = play(now, now.day + 5);
    lowest = Math.min(lowest, now.money);
  }
  watch?.(now);
  return {
    begin,
    done,
    lowest,
    end: now.money,
    rescues,
    rockets,
    lost,
    fired,
    satellites: now.reports.length - flights,
    seats,
    riders,
    waits,
    longest,
    stuckAt: jobDone(now, 'docking')
      ? null
      : (WAY.find((key) => key !== 'the-eye' && !jobDone(now, key)) ?? null),
  };
}

/**
 * What a player does on the way home and beside another craft. A careful one listens to the signs and
 * to the crew, a curious one tries things, and a reckless one takes the quick way.
 */
export function answerOf(company: Company, name: string): HomeChoice | MeetChoice | CrewChoice {
  const phase = openPhase(company)?.phase;
  if (!phase) throw new Error('Nothing to answer.');
  const any = <T>(list: readonly T[], about: number): T => {
    const one = list[(company.day * 7 + about * 3) % list.length];
    if (one === undefined) throw new Error('No choice.');
    return one;
  };
  if (phase.kind === 'home') {
    const question = homeChoices(phase.plan, phase.choice);
    if (!question) throw new Error('Nothing to answer.');
    if (question.ask === 'way') {
      const { sign } = phase.plan;
      const wise = { green: 'middle', pressure: 'steep', tile: 'middle' } as const;
      if (name === 'careful') return { way: wise[sign] };
      return { way: name === 'reckless' ? 'steep' : any(['steep', 'middle', 'flat'] as const, 1) };
    }
    if (name === 'careful') return { line: phase.plan.looks === 'across' ? 'cut' : 'wait' };
    return { line: name === 'reckless' ? 'wait' : any(['cut', 'wait'] as const, 2) };
  }
  if (phase.kind === 'crew') {
    const question = crewChoices(phase.plan, phase.choices);
    if (!question || name === 'reckless') return question?.options.at(-1)?.key ?? '';
    if (name === 'careful') return question.crew;
    return any(question.options, phase.choices.length).key;
  }
  if (phase.kind === 'moonwalk') return moonwalkChoices(phase.plan, phase.choices)?.crew ?? '';
  if (phase.kind === 'moon') return flyMoon(phase.plan, phase.choices).next?.crew ?? '';
  const list = meetChoices(phase.plan, phase.choices);
  const call = flyMeet(phase.plan, phase.choices).next;
  if (name === 'reckless') return list[0] ?? any(list, 0);
  if (name === 'careful' && call) {
    const [best] = call.options
      .filter(({ possible }) => possible)
      .toSorted((a, b) => (b.chance ?? 0) - (a.chance ?? 0));
    return best?.chance ? best.key : call.crew;
  }
  return any(list, phase.choices.length);
}

export function range(numbers: number[], digits = 0): string {
  const sorted = numbers.toSorted((a, b) => a - b);
  const at = (share: number) =>
    (sorted[Math.round(share * (sorted.length - 1))] ?? 0).toFixed(digits);
  return `${at(0.5)} (${at(0.1)}-${at(0.9)})`;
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
const share = (part: number, of: number) => `${((100 * part) / Math.max(1, of)).toFixed(0)} %`;

const show = (cells: readonly string[]) =>
  console.log(cells.map((cell, i) => cell.slice(0, 15).padEnd(i < 2 ? 9 : 16)).join(''));

function summary(): void {
  const games = Number(process.argv[2] ?? 40);
  /** One player and one level, if they are named, or `stand` for the test stand alone. */
  const [only, at] = process.argv.slice(3);
  console.log(
    `${String(games)} games each. Middle game, with 10 and 90 percent. Days since chapter 1.`,
  );
  const steps = ['pad', 'fly', ...WAY.slice(0, 5), 'big', 'station', 'docking'];
  const more = [
    'lowest M',
    'M at end',
    'rockets',
    'lost',
    'fired',
    'satellites',
    'own rides',
    'seats',
    'waits',
    'longest',
  ];
  for (const name of Object.keys(PLAYERS))
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      if (only === 'stand' || (only && only !== name) || (at && at !== difficulty)) continue;
      const all = Array.from({ length: games }, (_, i) =>
        playSlice(name, difficulty, (i + 1) * 7919),
      ).filter((slice) => slice !== null);
      const of = (value: (slice: Slice) => number, digits = 0) => range(all.map(value), digits);
      show([name, difficulty, 'M at start', ...steps]);
      show([
        '',
        '',
        of((s) => s.begin, 1),
        ...steps.map((key) => of((s) => s.done[key] ?? LONGEST)),
      ]);
      show(['', '', ...more, 'rescues', 'stuck']);
      show([
        '',
        '',
        of((s) => s.lowest, 1),
        of((s) => s.end, 1),
        of((s) => s.rockets),
        of((s) => s.lost),
        of((s) => s.fired),
        of((s) => s.satellites),
        of((s) => s.riders),
        of((s) => s.seats),
        of((s) => s.waits),
        of((s) => s.longest),
        String(all.reduce((sum, { rescues }) => sum + rescues, 0)),
        all.flatMap(({ stuckAt }) => stuckAt ?? []).join(' ') || '0',
      ]);
    }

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
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) summary();
