/**
 * npm run chapter-four [games] [player] [difficulty]: automatic players go on from one stored agency
 * at the end of chapter 3. They send scouts in the first window and a rover in the next one, talk to
 * their craft, bring them down, practise in the yard and drive along the old river. A careful player
 * reads every sign, a curious one draws the small rover and tries what is different, a reckless one
 * sends no scouts and presses what looks fast. It shows whether anybody gets stuck, how long
 * each part takes, and whether money stays a question. STORY=1 tells one game day by day.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CREW_JOBS } from '../src/data/company/capsules.ts';
import { MARS_JOB_OF } from '../src/data/company/mars.ts';
import { ROCKET_JOBS } from '../src/data/company/rockets.ts';
import { chaptersOf } from '../src/game/company/chapters.ts';
import { play } from '../src/game/company/company.ts';
import { act, type Change } from '../src/game/company/engine.ts';
import { nextStep } from '../src/game/company/guide.ts';
import { upgrade } from '../src/game/company/land.ts';
import {
  answerLanding,
  answerLetter,
  answerVoyage,
  beginMars,
  callOf,
  chooseDriver,
  driveNow,
  driveOrder,
  driversOf,
  drawRover,
  jobOfRover,
  landingOf,
  marsAsks,
  orderYard,
  readNews,
  readPicture,
  roverOf,
  signNames,
  startDrive,
  windowOf,
} from '../src/game/company/mars/agency.ts';
import { flyTouch } from '../src/game/company/mars/asteroid.ts';
import { flyBounce } from '../src/game/company/mars/bounce.ts';
import { driveOn } from '../src/game/company/mars/drive.ts';
import type { RoverDesign } from '../src/game/company/mars/rover.ts';
import type { Voyage } from '../src/game/company/mars/state.ts';
import { marsAims, marsStep } from '../src/game/company/mars/way.ts';
import { takeRescue } from '../src/game/company/money.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { canStart, isRunning, startResearch } from '../src/game/company/research.ts';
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
import { flyMars, type MarsChoice } from '../src/game/company/rocket/mars.ts';
import { readSave, writeSave } from '../src/game/company/save.ts';
import type { Company, Difficulty } from '../src/game/company/state.ts';
import { chosenJobs, earners, neededFor, nextIdea, worksStep } from '../src/game/company/way.ts';
import { decide } from './chapter-one.ts';
import { PLAYERS, answerOf, range, rocketFor, wantsFiring } from './chapter-two.ts';

/** Whoever has not found the old river after three windows is stuck. */
const LONGEST = 2700;
const START = new URL('../tests/saves/chapter-4-start.json', import.meta.url);

/** Moments that are worth a look in the real game. With SAVES=folder in front, each is written down. */
const isRover = ({ kind }: Voyage) => kind === 'rover' || kind === 'small-rover';
const WALK: Readonly<Record<string, (company: Company) => boolean>> = {
  '01-begun': (now) => !!now.mars,
  '02-scouts-to-build': (now) => {
    const step = nextStep(now);
    return step.kind === 'choose' && step.why === 'scouts';
  },
  '03-scout-on-pad': (now) => {
    const { rocket } = hangarOf(now);
    return rocket?.stage === 'pad' && !!rocket.job?.startsWith('mars-');
  },
  '04-scout-on-loop': (now) => !!now.mars?.voyages.some(({ stage }) => stage === 'loop'),
  '05-swing': (now) => callOf(now)?.question.ask === 'swing',
  '06-storm': (now) => callOf(now)?.question.ask === 'storm',
  '07-orbiter-brakes': (now) => landingOf(now)?.kind === 'orbiter',
  '07-lander-lands': (now) => landingOf(now)?.kind === 'lander',
  '08-letter': (now) => now.mars?.letter?.answer === null,
  '09-yard-in-work': (now) => !!now.mars?.yard && now.mars.yard > now.day,
  '10-rover-to-draw': (now) => marsStep(now, 0)?.why === 'draw',
  '11-asteroid': (now) => landingOf(now)?.kind === 'asteroid',
  'before-the-mars-landing': (now) => landingOf(now)?.kind === 'rover',
  '12-small-rover-lands': (now) => landingOf(now)?.kind === 'small-rover',
  '13-names': (now) => now.mars?.names?.first === null,
  'on-the-mars-drive': (now) => {
    const drive = driveNow(now);
    return (
      !!drive && !drive.end && drive.choices.length === 2 && drive.until === null && !drive.unseen
    );
  },
  '14-the-end': (now) => !!now.mars?.question,
};
const saves = process.env['SAVES'];
const kept = new Set<string>();
function keepSave(company: Company): void {
  if (!saves) return;
  mkdirSync(saves, { recursive: true });
  for (const [name, is] of Object.entries(WALK)) {
    if (kept.has(name) || !is(company)) continue;
    kept.add(name);
    writeFileSync(`${saves}/${name}.json`, writeSave({ company, seen: company.nextId }));
  }
}

const DRAWN: Readonly<Record<string, RoverDesign>> = {
  careful: { name: 'Biscuit', size: 'large', wheels: 'soft', power: 'nuclear', tools: ['drill', 'radar'] },
  curious: { name: 'Crumb', size: 'small', wheels: 'soft', power: 'sun', tools: ['camera'] },
  reckless: { name: 'Fast One', size: 'large', wheels: 'hard', power: 'sun', tools: ['drill', 'lamp'] },
}; // prettier-ignore

const STEPS = [
  'idea',
  'scout',
  'swing',
  'at Mars',
  'yard',
  'rover up',
  'rover down',
  'drive',
  'end',
];
interface Slice {
  readonly done: Readonly<Record<string, number>>;
  readonly lowest: number;
  readonly highest: number;
  readonly end: number;
  readonly rockets: number;
  readonly lost: number;
  /** Craft that were lost between the planets or on the ground. */
  readonly gone: number;
  readonly rovers: number;
  readonly scouts: number;
  readonly stones: number;
  readonly finds: number;
  readonly longest: number;
  readonly rescues: number;
  readonly stuckAt: string | null;
  /** Days on which the guide had nothing at all to suggest but waiting, as a share. */
  readonly waited: number;
  readonly curve: readonly number[];
}

/** What a player says to a craft on its way. */
function answerCall(company: Company, name: string): string {
  const { question } = callOf(company) ?? {};
  if (!question) return '';
  if (name !== 'reckless') return question.crew;
  return { swing: 'low', storm: 'awake', course: 'now' }[question.ask];
}
/** What a player says while something comes down. */
function answerGround(voyage: Voyage, name: string): string {
  const { landing } = voyage;
  if (!landing) return 'go';
  const { next } =
    landing.by === 'crane'
      ? flyMars(landing.plan, landing.choices)
      : landing.by === 'bounce'
        ? flyBounce(landing.plan, landing.choices)
        : flyTouch(landing.plan, landing.choices);
  const options: readonly { readonly key: MarsChoice }[] = next?.options ?? [];
  if (next?.ask === 'site') return name === 'careful' ? 'plain' : 'river';
  const other = options.find(({ key }) => key !== next?.crew)?.key;
  const wild = name === 'reckless' && (landing.choices.length + voyage.id) % 3 === 0;
  return (wild ? other : undefined) ?? next?.crew ?? options[0]?.key ?? '';
}

/** People do not fly in this script. It is about Mars. */
const needsCrew = (job: string): boolean =>
  Object.hasOwn(CREW_JOBS, job) || (ROCKET_JOBS[job]?.payload ?? 0) === 0;

export function playMars(name: string, difficulty: Difficulty, seed: number): Slice {
  const player = PLAYERS[name];
  if (!player) throw new Error(name);
  const loaded = readSave(readFileSync(START, 'utf8'));
  if (!loaded) throw new Error('The stored agency cannot be read.');
  // The same agency with other dice.
  let now: Company = { ...loaded.company, difficulty, dice: seed };
  const start = now.day;
  let [acted, longest] = [now.day, 0];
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
  let line = '';
  const told = () => {
    const { rocket, reports } = hangarOf(now);
    const last = reports.at(-1);
    const step = nextStep(now);
    const next = [
      rocket ? `${rocket.job ?? 'test'} ${rocket.stage}` : 'no rocket',
      last ? `last ${last.job ?? 'test'} ${String(last.success)}` : '',
      `${step.kind} ${'why' in step ? step.why : ''} ${'job' in step ? String(step.job) : ''}`,
      now.research.map(({ technology }) => technology).join('+'),
      now.mars?.voyages.map((one) => `${one.kind} ${one.stage}`).join('+') ?? '',
      now.mars?.told?.kind ?? '',
    ].join(' | ');
    if (next !== line)
      console.log(String(now.day - start).padStart(5), now.money.toFixed(1).padStart(6), next);
    line = next;
  };
  if (!attempt(beginMars())) throw new Error('Chapter 4 does not begin.');
  const done: Record<string, number> = {};
  const mark = (key: string, is: boolean) => {
    if (is) done[key] ??= now.day - start;
  };
  let [lowest, highest, rescues, rockets, lost, waited, rounds] = [
    now.money,
    now.money,
    0,
    0,
    0,
    0,
    0,
  ];
  const curve: number[] = [];
  const keep = { careful: 2.5, curious: 1.5, reckless: 0.5 }[name] ?? 2;

  /** Everything that Mars asks, until a day can pass again. */
  const marsWork = (): void => {
    for (let i = 0; i < 60 && marsAsks(now); i++) {
      const call = callOf(now);
      const landing = landingOf(now);
      if (call) attempt(answerVoyage(call.voyage.id, answerCall(now, name)));
      else if (landing) attempt(answerLanding(landing.id, answerGround(landing, name)));
      else attempt(now.mars?.told ? readNews() : readPicture());
    }
    if (marsAsks(now)) throw new Error('Mars asks for ever.');
    for (let i = 0; i < 8; i++) {
      const why = marsStep(now, keep)?.why;
      const drive = driveNow(now);
      if (why === 'draw') {
        if (!attempt(drawRover(DRAWN[name] as RoverDesign))) throw new Error('No rover.');
      } else if (why === 'yard' && name !== 'reckless') attempt(orderYard());
      else if (why === 'driver') attempt(chooseDriver(driversOf(now)[0] ?? ''));
      else if (why === 'letter') attempt(answerLetter(name === 'careful' ? 0 : 1));
      else if (why === 'names') attempt(signNames('Pip'));
      else if (why === 'drive') attempt(startDrive());
      else if (why === 'order' && drive) {
        const { next } = driveOn(drive.plan, drive.choices);
        const wild = next?.ways[0]?.key ?? '';
        attempt(driveOrder(name === 'reckless' ? wild : (next?.crew ?? wild)));
      } else break;
    }
  };

  const buildNext = (): void => {
    if (hangarOf(now).rocket) return;
    let jobs = [...chosenJobs(now)];
    const rover = jobOfRover(now);
    if (name === 'reckless')
      // Scouts are for people who doubt.
      jobs = [...(rover ? [rover] : []), ...jobs].filter(
        (job) => job !== MARS_JOB_OF.orbiter && job !== MARS_JOB_OF.lander,
      );
    // Whoever does not like to wait flies something beside it.
    if (jobs.length === 0 && (name !== 'careful' || now.money < 30))
      jobs = marsAims(now, 60).length > 0 ? [] : earners(now);
    if (name === 'curious') jobs.reverse();
    for (const job of new Set(jobs)) {
      if (!rocketJobs(now).includes(job) || needsCrew(job)) continue;
      const plan = rocketFor(now, job, name === 'reckless');
      if (!plan) continue;
      const { total, advance } = billOf(now, plan, job, 'new');
      const mars = Object.values(MARS_JOB_OF).includes(job);
      if (!mars && taskOf(now, job).pay < total + 0.8) continue;
      if (
        now.money + advance <
        Math.max(total + keep, name === 'careful' ? neededFor(now, job) : 0)
      )
        continue;
      if (attempt(buildRocket('Red Lark', plan, job, 'new'))) return;
    }
  };

  while (!now.mars?.question && now.day < start + LONGEST) {
    if (now.rescue) {
      rescues += 1;
      const [option] = rankedRescues(now).best;
      if (!option || !attempt(takeRescue(option))) throw new Error('No rescue is possible.');
      continue;
    }
    marsWork();
    decide(
      () => now,
      {
        ...player.style,
        reserve: Math.max(player.style.reserve, name === 'careful' ? 8 : 2),
        teams: { ...player.style.teams, research: 10 },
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
    if (
      hangarOf(now).rocket?.stage === 'pad' &&
      seatsToFill(now) === 0 &&
      attempt(launchRocket())
    ) {
      rockets += 1;
      for (let i = 0; openPhase(now) && i < 40; i++) attempt(answerPhase(answerOf(now, name)));
      if (!hangarOf(now).reports.at(-1)?.success) lost += 1;
      attempt(readReport());
    }
    const mars = now.mars;
    const { reports } = hangarOf(now);
    const up = (job: string) => reports.some((one) => one.job === job && one.success);
    mark('idea', now.technologies.includes('planet-flybys'));
    mark('scout', up('mars-orbiter') || up('mars-lander'));
    mark('swing', mars?.swung !== undefined);
    mark('at Mars', (mars?.onMars.length ?? 0) > 0);
    mark('yard', mars?.yard !== null);
    mark('rover up', !!mars?.voyages.some(isRover));
    mark('rover down', roverOf(now) !== null);
    mark('drive', !!mars?.drive);
    lowest = Math.min(lowest, now.money);
    highest = Math.max(highest, now.money);
    rounds += 1;
    if (nextStep(now).kind === 'wait') waited += 1;
    if ((now.day - start) / 200 >= curve.length) curve.push(now.money);
    now = play(now, now.day + 5);
    keepSave(now);
  }
  mark('end', !!now.mars?.question);
  const past = now.mars?.past ?? [];
  return {
    done, lowest, highest, end: now.money, rockets, lost, rescues, longest, curve,
    gone: past.filter((one) => one.kind === 'lost-way' || ('end' in one && one.end.outcome === 'lost')).length,
    rovers: hangarOf(now).reports.filter(({ job, success }) => success && !!job?.endsWith('rover')).length,
    scouts: now.mars?.onMars.filter(({ kind }) => kind === 'orbiter' || kind === 'lander').length ?? 0,
    stones: past.filter(({ kind }) => kind === 'touch').length,
    finds: now.mars?.drive?.end?.finds.length ?? 0,
    waited: waited / Math.max(1, rounds),
    stuckAt: now.mars?.question
      ? null
      : (chaptersOf(now)[3]?.steps.find((goal) => !goal.done && !goal.later)?.key ??
        `day ${String(windowOf(now).best)}`),
  }; // prettier-ignore
}

const show = (cells: readonly string[]) =>
  console.log(cells.map((cell, i) => cell.slice(0, 14).padEnd(i < 2 ? 9 : 15)).join(''));

function report(games: number, only?: string, at?: string): void {
  console.log(
    `${String(games)} games each. Middle game, with 10 and 90 percent. Days since chapter 3.`,
  );
  for (const name of Object.keys(PLAYERS))
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      if ((only && only !== name) || (at && at !== difficulty)) continue;
      const all = Array.from({ length: games }, (_, i) =>
        playMars(name, difficulty, (i + 1) * 7919),
      );
      const of = (value: (slice: Slice) => number, digits = 0) => range(all.map(value), digits);
      show([name, difficulty, ...STEPS]);
      show(['', '', ...STEPS.map((key) => of((s) => s.done[key] ?? LONGEST))]);
      show(['', '', 'lowest M', 'highest M', 'M at end', 'rockets', 'lost', 'craft lost', 'rovers sent', 'scouts', 'asteroids', 'finds', 'longest', 'waiting %', 'rescues', 'stuck']); // prettier-ignore
      show([
        '',
        '',
        of((s) => s.lowest, 1),
        of((s) => s.highest, 1),
        of((s) => s.end, 1),
        of((s) => s.rockets),
        of((s) => s.lost),
        of((s) => s.gone),
        of((s) => s.rovers),
        of((s) => s.scouts),
        of((s) => s.stones),
        of((s) => s.finds),
        of((s) => s.longest),
        of((s) => s.waited * 100),
        String(all.reduce((sum, one) => sum + one.rescues, 0)),
        all.flatMap(({ stuckAt }) => stuckAt ?? []).join(' ') || '0',
      ]);
      const most = Math.max(...all.map(({ curve }) => curve.length));
      const money = Array.from({ length: most }, (_, i) =>
        range(all.flatMap(({ curve }) => curve[i] ?? [])),
      );
      console.log(`  M every 200 days: ${money.join(' | ')}`);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  report(Number(process.argv[2] ?? 20), process.argv[3], process.argv[4]);
