/**
 * npm run chapter-five [games] [player] [difficulty]: automatic players go on from one stored agency
 * at the end of chapter 4. They draw the ship, bring both halves up, talk to it on its way and dive
 * past Europa until the last dive. A careful player reads every sign and thinks before each quiet
 * week, a curious one always sends and likes what is different, a reckless one presses what looks
 * fast and only flies lower. It shows whether anybody gets stuck, how long each part takes, whether
 * the money lasts, and how clear the proof is. STORY=1 tells one game, SAVES=folder keeps moments.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CREW_JOBS } from '../src/data/company/capsules.ts';
import { halfOfJob } from '../src/data/company/europa.ts';
import { ROCKET_JOBS } from '../src/data/company/rockets.ts';
import { chaptersOf } from '../src/game/company/chapters.ts';
import { play } from '../src/game/company/company.ts';
import { act, type Change } from '../src/game/company/engine.ts';
import {
  answerMina,
  answerShip,
  beginEuropa,
  drawShip,
  europaAsks,
  letterOpen,
  moveShip,
  readShip,
  sendShip,
  startDay,
  tourOf,
  wayOf,
} from '../src/game/company/europa/agency.ts';
import type { ShipDesign } from '../src/game/company/europa/ship.ts';
import type { Grade, TourQuestion, TourState } from '../src/game/company/europa/tour.ts';
import { nextStep } from '../src/game/company/guide.ts';
import { upgrade } from '../src/game/company/land.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { takeRescue } from '../src/game/company/money.ts';
import { canStart, isRunning, startResearch } from '../src/game/company/research.ts';
import { PLACES } from '../src/game/company/europa/tour.ts';
import {
  answerPhase,
  billOf,
  buildRocket,
  fireEngines,
  launchRocket,
  openPhase,
  readFiring,
  readReport,
  rocketJobs,
  rollOut,
  seatsToFill,
  taskOf,
} from '../src/game/company/rocket/agency.ts';
import { hangarOf } from '../src/game/company/rocket/hangar.ts';
import { readSave, writeSave } from '../src/game/company/save.ts';
import type { Company, Difficulty } from '../src/game/company/state.ts';
import { chosenJobs, earners, neededFor, nextIdea, worksStep } from '../src/game/company/way.ts';
import { decide } from './chapter-one.ts';
import { answerOf, PLAYERS, range, rocketFor, wantsFiring } from './chapter-two.ts';

/** Two good days missed after the first one, the way, and half a year at Jupiter. */
const LONGEST = 4200;
const START = new URL('../tests/saves/chapter-5-start.json', import.meta.url);

/** Moments that the test menu of the game starts from. */
const WALK: Readonly<Record<string, (company: Company) => boolean>> = {
  'at-the-wing': (now) => now.europa?.call === 'wing',
  'ready-to-leave': (now) => now.europa?.call === 'go',
  'past-home': (now) => now.europa?.call === 'earth',
  'at-jupiter': (now) => now.europa?.stage === 'tour' && !now.europa.told,
  'last-dive': (now) => tourOf(now)?.next?.ask === 'thin' && europaAsks(now),
  'europa-ending': (now) => tourOf(now)?.next?.ask === 'button',
};
const saves = process.env['SAVES'];
const kept = new Set<string>();
function keepSave(company: Company): void {
  if (!saves) return;
  mkdirSync(saves, { recursive: true });
  for (const [name, is] of Object.entries(WALK)) {
    if (kept.has(name) || !is(company)) continue;
    kept.add(name);
    const notices = company.notices.slice(-20);
    writeFileSync(
      `${saves}/${name}.json`,
      writeSave({ company: { ...company, notices }, seen: company.nextId - 1 }),
    );
  }
}

const DRAWN: Readonly<Record<string, ShipDesign>> = {
  careful: { name: 'Long Way', armour: 1, tools: ['camera', 'heat'] },
  curious: { name: 'Teaspoon', armour: 2, tools: ['compass', 'dust'] },
  reckless: { name: 'Fast Two', armour: 0, tools: ['camera', 'dust'] },
};

/** What a player says at Jupiter. */
function answerTour(q: TourQuestion, now: TourState, name: string): string {
  const careful = name === 'careful';
  switch (q.ask) {
    case 'where': {
      const goal = { careful: 84, curious: 70, reckless: 90 }[name] ?? 80;
      if (q.enough && now.home >= goal) return 'last';
      const best = q.offers.toSorted((a, b) => b.finds[1] - a.finds[1]);
      // A curious player wants to see what is new, and a reckless one the cracks.
      if (name === 'curious') return (q.offers.find(({ seen }) => !seen) ?? best[0])?.place ?? '';
      if (name === 'reckless')
        return q.offers.find(({ place }) => PLACES[place].kind === 'crack')?.place ?? '';
      return best[0]?.place ?? '';
    }
    case 'trouble':
      return name === 'reckless' ? 'brave' : q.crew;
    case 'week': {
      const has = (way: 'send' | 'rest' | 'aim') => (q.ways.includes(way) ? way : q.ways[0]);
      if (name === 'curious') return has('send') ?? '';
      if (name === 'reckless') return has(now.aboard + now.home > 84 ? 'send' : 'aim') ?? '';
      const sends = now.aboard + now.home >= 84 || now.rounds < 2 || now.aboard > now.health * 48;
      return has(sends ? 'send' : q.risk > 0.2 ? 'rest' : 'aim') ?? '';
    }
    case 'thin':
      return (q.places.find(({ looks }) => looks === 'thin') ?? q.places[0])?.place ?? '';
    case 'power':
      return careful && q.risk > 0.4 ? 'some' : 'all';
    case 'words':
      return careful ? 'thanks' : 'hello';
    case 'button':
      return name === 'reckless' ? 'me' : 'mina';
  }
}

const STEPS = ['drawn', 'ideas', 'tank up', 'ship up', 'leaves', 'home', 'Jupiter', 'end'];
interface Slice {
  readonly done: Readonly<Record<string, number>>;
  readonly lowest: number;
  readonly highest: number;
  readonly end: number;
  readonly lost: number;
  readonly late: number;
  readonly rounds: number;
  readonly health: number;
  readonly dives: number;
  readonly proof: number;
  readonly gone: number;
  readonly grade: Grade | null;
  readonly rescues: number;
  readonly longest: number;
  readonly stuckAt: string | null;
  readonly curve: readonly number[];
}

/** People do not fly in this script. It is about the ship. */
const needsCrew = (job: string): boolean =>
  Object.hasOwn(CREW_JOBS, job) || (ROCKET_JOBS[job]?.payload ?? 0) === 0;

export function playEuropa(name: string, difficulty: Difficulty, seed: number): Slice {
  const player = PLAYERS[name];
  if (!player) throw new Error(name);
  const loaded = readSave(readFileSync(START, 'utf8'));
  if (!loaded) throw new Error('The stored agency cannot be read.');
  let now: Company = { ...loaded.company, difficulty, dice: seed };
  const start = now.day;
  let [acted, longest] = [now.day, 0];
  let line = '';
  const told = () => {
    const { europa } = now;
    const step = nextStep(now);
    const next = [
      hangarOf(now).rocket ? `${hangarOf(now).rocket?.job ?? 'test'} ${hangarOf(now).rocket?.stage ?? ''}` : 'no rocket',
      `${step.kind} ${'why' in step ? String(step.why) : ''} ${'job' in step ? String(step.job) : ''}`,
      now.research.map(({ technology }) => technology).join('+'),
      `${europa?.stage ?? ''} ${europa?.call ?? ''} ${europa?.choices.join(',') ?? ''}`,
      europa?.tour?.moves.join(',') ?? '',
    ].join(' | '); // prettier-ignore
    if (next !== line)
      console.log(`${String(now.day - start)}: ${now.money.toFixed(1)} M, ${next}`);
    line = next;
  };
  const attempt = (change: Change): boolean => {
    const result = act(now, change);
    if (!result.ok) return false;
    now = result.company;
    keepSave(now);
    longest = Math.max(longest, now.day - acted);
    acted = now.day;
    if (process.env['STORY']) told();
    return true;
  };
  const done: Record<string, number> = {};
  const mark = (key: string, is: boolean) => {
    if (is) done[key] ??= now.day - start;
  };
  let [lowest, highest, lost, rescues] = [now.money, now.money, 0, 0];
  const curve: number[] = [];
  const keep = { careful: 2.5, curious: 1.5, reckless: 0.5 }[name] ?? 2;

  const shipWork = (): void => {
    for (let i = 0; i < 60; i++) {
      const letter = letterOpen(now);
      if (letter) attempt(answerMina(letter, name === 'careful' ? 0 : 1));
      if (now.europa && !now.europa.design) attempt(drawShip(DRAWN[name] as ShipDesign));
      const { europa } = now;
      if (!europa || !europaAsks(now)) return;
      const ask = wayOf(now)?.next;
      const tour = tourOf(now);
      if (europa.told) attempt(readShip());
      else if (europa.call === 'go') attempt(sendShip());
      else if (europa.call && ask) {
        const other = ask.options.find(({ key }) => key !== ask.crew)?.key;
        attempt(answerShip((name === 'reckless' ? other : undefined) ?? ask.crew));
      } else if (tour?.next) attempt(moveShip(answerTour(tour.next, tour, name)));
      else break;
    }
    throw new Error('The ship asks for ever.');
  };

  const buildNext = (): void => {
    if (hangarOf(now).rocket) return;
    let jobs = [...chosenJobs(now)];
    // Whoever does not like to wait flies something beside it.
    if (!jobs.some(halfOfJob) && (name !== 'careful' || now.money < 30)) jobs = earners(now);
    if (name === 'curious') jobs.reverse();
    for (const job of new Set(jobs)) {
      if (!rocketJobs(now).includes(job) || needsCrew(job)) continue;
      const plan = rocketFor(now, job, name === 'reckless');
      if (!plan) continue;
      const { total, advance } = billOf(now, plan, job, 'new');
      if (!halfOfJob(job) && taskOf(now, job).pay < total + 0.8) continue;
      const needed = Math.max(total + keep, name === 'careful' ? neededFor(now, job) : 0);
      if (now.money + advance < needed) continue;
      if (attempt(buildRocket('Red Lark', plan, job, 'new'))) return;
    }
  };

  attempt(beginEuropa());
  while (!now.europa?.end && now.day < start + LONGEST) {
    if (now.rescue) {
      rescues += 1;
      const [option] = rankedRescues(now).best;
      if (!option || !attempt(takeRescue(option))) throw new Error('No rescue is possible.');
      continue;
    }
    shipWork();
    if (now.europa?.end) break;
    decide(
      () => now,
      {
        ...player.style,
        reserve: Math.max(player.style.reserve, name === 'careful' ? 8 : 2),
        teams: { ...player.style.teams, research: now.europa?.up.ship === undefined ? 22 : 4 },
      },
      attempt,
    );
    const idea = nextIdea(now);
    const busy = now.research.some(({ technology }) => isRunning(now, technology));
    if (idea && (!busy || name !== 'careful') && now.money > 1 && canStart(now, idea) === null)
      attempt(startResearch(idea));
    const works = worksStep(now);
    if (works) attempt(upgrade(works.id));
    buildNext();
    attempt(readFiring());
    if (wantsFiring(now, player.fires)) attempt(fireEngines('normal'));
    attempt(rollOut());
    const { rocket } = hangarOf(now);
    if (rocket?.stage === 'pad' && seatsToFill(now) === 0 && attempt(launchRocket())) {
      for (let i = 0; openPhase(now) && i < 40; i++) attempt(answerPhase(answerOf(now, name)));
      if (!hangarOf(now).reports.at(-1)?.success) lost += 1;
      attempt(readReport());
    }
    const { europa } = now;
    mark('drawn', !!europa?.design);
    mark('ideas', now.technologies.includes('ice-radar') && now.technologies.includes('radiation-vault')); // prettier-ignore
    mark('tank up', europa?.up.tank !== undefined);
    mark('ship up', europa?.up.ship !== undefined);
    mark('leaves', europa?.left != null);
    mark('home', (europa?.choices.length ?? 0) > 2);
    mark('Jupiter', !!europa?.tour);
    lowest = Math.min(lowest, now.money);
    highest = Math.max(highest, now.money);
    if ((now.day - start) / 300 >= curve.length) curve.push(now.money);
    now = play(now, now.day + 5);
    keepSave(now);
  }
  const { europa } = now;
  mark('end', !!europa?.end);
  const ship = wayOf(now);
  return {
    done, lowest, highest, end: now.money, lost, rescues, longest, curve,
    late: europa?.left == null ? LONGEST : Math.round((europa.left - europa.first) / 780),
    rounds: ship?.rounds ?? 0,
    health: ship?.health ?? 0,
    dives: europa?.end?.dives ?? 0,
    proof: europa?.end?.proof ?? 0,
    gone: europa?.end?.lost ?? 0,
    grade: europa?.end?.grade ?? null,
    stuckAt: europa?.end
      ? null
      : (chaptersOf(now)[4]?.steps.find((goal) => !goal.done)?.key ?? `day ${String(startDay(now))}`),
  }; // prettier-ignore
}

const show = (cells: readonly string[]) =>
  console.log(cells.map((cell, i) => cell.slice(0, 15).padEnd(i < 2 ? 9 : 16)).join(''));

function report(games: number, only?: string, at?: string): void {
  console.log(
    `${String(games)} games each. Middle game, with 10 and 90 percent. Days since chapter 4.`,
  );
  for (const name of Object.keys(PLAYERS))
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      if ((only && only !== name) || (at && at !== difficulty)) continue;
      const all = Array.from({ length: games }, (_, i) =>
        playEuropa(name, difficulty, (i + 1) * 7919),
      );
      const of = (value: (slice: Slice) => number, digits = 0) => range(all.map(value), digits);
      const share = (grade: Grade) =>
        `${String(Math.round((all.filter((one) => one.grade === grade).length / games) * 100))} %`;
      show([name, difficulty, ...STEPS]);
      show(['', '', ...STEPS.map((key) => of((s) => s.done[key] ?? LONGEST))]);
      show(['', '', 'lowest M', 'highest M', 'M at end', 'rockets lost', 'windows missed', 'rounds', 'health', 'dives', 'proof', 'finds lost', 'longest', 'rescues', 'trace', 'strong', 'certain', 'stuck']); // prettier-ignore
      show([
        '',
        '',
        of((s) => s.lowest, 1),
        of((s) => s.highest, 1),
        of((s) => s.end, 1),
        of((s) => s.lost),
        of((s) => s.late),
        of((s) => s.rounds, 1),
        of((s) => s.health, 2),
        of((s) => s.dives),
        of((s) => s.proof),
        of((s) => s.gone),
        of((s) => s.longest),
        String(all.reduce((sum, one) => sum + one.rescues, 0)),
        share('trace'),
        share('strong'),
        share('certain'),
        all.flatMap(({ stuckAt }) => stuckAt ?? []).join(' ') || '0',
      ]);
      const most = Math.max(...all.map(({ curve }) => curve.length));
      const money = Array.from({ length: most }, (_, i) =>
        range(all.flatMap(({ curve }) => curve[i] ?? [])),
      );
      console.log(`  M every 300 days: ${money.join(' | ')}`);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  report(Number(process.argv[2] ?? 20), process.argv[3], process.argv[4]);
