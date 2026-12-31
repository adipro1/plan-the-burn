/**
 * npm run chapter-three: automatic players go on from the end of chapter 2. They choose three people
 * out of the letters, build the training centre, teach a rocket to land, and send a robot to the
 * Moon. Somebody of theirs flies, too: a careful player listens to every warning, a reckless one to
 * none. It shows whether anybody gets stuck, how long each part takes, and whether money stays a question.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { STATIONS } from '../src/data/company/astronauts.ts';
import { play } from '../src/game/company/company.ts';
import { act } from '../src/game/company/engine.ts';
import type { Change } from '../src/game/company/engine.ts';
import {
  answerLetters,
  beginChoice,
  ask,
  invite,
  letThemIn,
  stopTalking,
  take,
} from '../src/game/company/astronauts/choose.ts';
import {
  buildCentre,
  centreOf,
  findCause,
  flightsStopped,
} from '../src/game/company/astronauts/crew.ts';
import {
  answerExam,
  answerSecret,
  beginExam,
  closeExam,
  sendTo,
  testIn,
} from '../src/game/company/astronauts/train.ts';
import { chaptersOf } from '../src/game/company/chapters.ts';
import { upgrade } from '../src/game/company/land.ts';
import { takeRescue } from '../src/game/company/money.ts';
import {
  hasStation,
  stationHint,
  COMEBACK_JOB,
  FIRST_HUMAN,
  WEEK_ABOVE,
  answerInvestors,
  beginMoon,
  crewIsFit,
  moonStep,
  wantsComeback,
} from '../src/game/company/moonway.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { nextStep } from '../src/game/company/guide.ts';
import { canStart, isRunning, startResearch } from '../src/game/company/research.ts';
import {
  buyPlace,
  canComeBack,
  fitted,
  placesIn,
  stagesFor,
} from '../src/game/company/rocket/again.ts';
import type { StageUse } from '../src/game/company/rocket/again.ts';
import {
  answerPhase,
  billOf,
  boardCrew,
  buildRocket,
  fireEngines,
  jobDone,
  launchRocket,
  openPhase,
  readFiring,
  readReport,
  rocketJobs,
  rollOut,
  seatsToFill,
  taskOf,
} from '../src/game/company/rocket/agency.ts';
import {
  FIRST_CAPSULE,
  capsuleOf,
  readEscape,
  saveCapsule,
  tryEscape,
} from '../src/game/company/rocket/capsule.ts';
import {
  GUEST_JOB,
  LIVE_JOB,
  MODULES,
  STATION_JOBS,
  SUPPLY_JOB,
  moduleJob,
} from '../src/data/company/orbital.ts';
import { flyWalk } from '../src/game/company/orbital/spacewalk.ts';
import {
  answerEvent,
  answerWalk,
  beginWalk,
  chooseModule,
  closeEvent,
  closeWalk,
  comeHome,
  daysLeft,
  isFree,
  lettersOf,
  moduleClosed,
  onGround,
  seeModule,
  walkers,
} from '../src/game/company/orbital/station.ts';
import {
  answerGuest,
  answerWish,
  closeReview,
  signGuest,
} from '../src/game/company/orbital/tourists.ts';
import { CREW_JOBS } from '../src/data/company/capsules.ts';
import { moonwalkChoices } from '../src/game/company/rocket/moonwalk.ts';
import { comebackChoices } from '../src/game/company/rocket/comeback.ts';
import type { RocketPlan } from '../src/game/company/rocket/design.ts';
import { hangarOf } from '../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../src/game/company/rocket/samples.ts';
import { writeSave } from '../src/game/company/save.ts';
import type { Company, Difficulty } from '../src/game/company/state.ts';
import { chosenJobs, neededFor, nextIdea, worksStep } from '../src/game/company/way.ts';
import { decide } from './chapter-one.ts';
import { PLAYERS, answerOf, playSlice, range, rocketFor, wantsFiring } from './chapter-two.ts';

/** Whoever has nobody on the Moon after six years is stuck. The robot alone had four. */
const LONGEST = 2160;
const large = SAMPLES.find(({ key }) => key === 'large')?.plan as RocketPlan;

const onPad = (now: Company, job: string) =>
  hangarOf(now).rocket?.stage === 'pad' && hangarOf(now).rocket?.job === job;

/** What the player is asked on the way to the Moon. */
const asks = (now: Company) => {
  const phase = openPhase(now)?.phase;
  return phase?.kind === 'moonwalk' ? moonwalkChoices(phase.plan, phase.choices)?.ask : null;
};
/** Moments that are worth a look in the real game. With SAVES=folder in front, each is written down. */
const WALK: Readonly<Record<string, (company: Company) => boolean>> = {
  '20-letters': (now) => now.astronauts?.choice?.step === 'letters',
  '21-talks': (now) => now.astronauts?.choice?.step === 'talks',
  '22-crew': (now) => (now.astronauts?.crew.length ?? 0) > 0 && !now.astronauts?.choice,
  '23-centre-in-work': (now) => (centreOf(now)?.step ?? 0) === 2,
  '24-centre': (now) => centreOf(now)?.step === 0,
  '25-exam': (now) => !!now.astronauts?.exam,
  '26-secret': (now) => (now.astronauts?.tells ?? null) !== null,
  '27-legs': (now) => canComeBack(now) && !hangarOf(now).rocket,
  '28-place': (now) => wantsComeback(now) && !hangarOf(now).rocket,
  '29-back-on-pad': (now) =>
    hangarOf(now).rocket?.stage === 'pad' && !!hangarOf(now).rocket?.plan.back,
  '30-back-falls': (now) => openPhase(now)?.back?.end === null,
  '31-black-stage': (now) => (hangarOf(now).stages?.length ?? 0) > 0 && !hangarOf(now).rocket,
  '32-moon-on-pad': (now) =>
    hangarOf(now).rocket?.stage === 'pad' && hangarOf(now).rocket?.job === 'moon-robot',
  '33-moon': (now) => openPhase(now)?.phase?.kind === 'moon',
  '40-dummy-on-pad': (now) => onPad(now, 'dummy-first'),
  '41-dummy-above': (now) => openPhase(now)?.job === 'dummy-first',
  '42-escape-test': (now) => moonStep(now, 0)?.kind === 'escape',
  '43-human-to-build': (now) =>
    !hangarOf(now).rocket && nextStep(now).kind === 'rocket' && chosenJobs(now)[0] === FIRST_HUMAN,
  '44-human-on-pad': (now) => onPad(now, FIRST_HUMAN),
  '45-human-above': (now) => openPhase(now)?.job === FIRST_HUMAN,
  '46-human-home': (now) => jobDone(now, FIRST_HUMAN) && !openPhase(now),
  '47-week-on-pad': (now) => onPad(now, WEEK_ABOVE),
  '60-pad-three': (now) => jobDone(now, 'moon-robot') && nextStep(now).kind === 'enlarge',
  '61-pad-in-work': (now) => now.buildings.some(({ works }) => works?.level === 3),
  '62-lander-to-build': (now) => !hangarOf(now).rocket && chosenJobs(now)[0] === 'moon-lander-up',
  '63-lander-on-pad': (now) => onPad(now, 'moon-lander-up'),
  '64-lander-up': (now) => jobDone(now, 'moon-lander-up') && !hangarOf(now).rocket,
  '65-people-on-pad': (now) => onPad(now, 'moon-crew'),
  '66-people-above': (now) => openPhase(now)?.phase?.kind === 'moonwalk',
  '67-site': (now) => asks(now) === 'site',
  '68-first': (now) => asks(now) === 'first',
  '69-lift': (now) => asks(now) === 'lift',
  '70-down': (now) => asks(now) === 'down',
  '71-card': (now) => now.moonwalk !== undefined && hangarOf(now).unread !== undefined,
  '72-moon-end': (now) => now.moonwalk !== undefined && hangarOf(now).unread === undefined,
  '73-station-opens': (now) => hasStation(now) && !now.orbital && !hangarOf(now).rocket,
  '74-module-on-pad': (now) => onPad(now, moduleJob('living')),
  '75-module-docked': (now) => now.orbital?.fresh === 'living' && !hangarOf(now).unread,
  '76-crew-on-pad': (now) => onPad(now, LIVE_JOB),
  '77-crew-above': (now) => (now.orbital?.residents.length ?? 0) > 0 && !hangarOf(now).unread,
  '78-event': (now) => (now.orbital?.event ?? null) !== null,
  '79-letters': (now) => lettersOf(now).length > 0,
  '80-guest-on-pad': (now) => onPad(now, GUEST_JOB),
  '81-guest-trouble': (now) => now.orbital?.visit?.stage === 'trouble',
  '82-review': (now) => now.orbital?.visit?.stage === 'home',
  '90-chapter-end': (now) => chaptersOf(now)[2]?.state === 'done' && !hangarOf(now).unread,
  '34-moon-done': (now) => jobDone(now, 'moon-robot') && !openPhase(now),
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

interface Slice {
  readonly begin: number;
  readonly done: Readonly<Record<string, number>>;
  readonly lowest: number;
  readonly end: number;
  readonly rescues: number;
  readonly rockets: number;
  readonly lost: number;
  readonly backs: number;
  readonly stood: number;
  readonly again: number;
  readonly satellites: number;
  readonly longest: number;
  /** People who flew, who were hurt, and who did not come back, with what had been said before. */
  readonly flew: number;
  readonly hurt: number;
  readonly dead: readonly string[];
  readonly stuckAt: string | null;
}
const STEPS = [
  'crew',
  'centre',
  'test',
  'dummy',
  'human',
  'week',
  'legs',
  'place',
  'try',
  'lands',
  'again',
  'ideas',
  'moon',
  'pad3',
  'lander',
  'walk',
];

/** What a rocket keeps for the way back is a long search, and the same question comes every day. */
const fits = new Map<string, RocketPlan>();
function returning(company: Company, plan: RocketPlan, job: string): RocketPlan | null {
  const task = taskOf(company, job);
  const key = JSON.stringify([plan, task.payload, task.goal, placesIn(company)]);
  let found = fits.get(key);
  if (!found)
    fits.set(key, (found = fitted(company, { ...plan, back: { kept: 0, places: [] } }, task)));
  return (found.back?.places.length ?? 0) > 0 ? found : null;
}

export function playMoon(name: string, difficulty: Difficulty, seed: number): Slice | null {
  const player = PLAYERS[name];
  if (!player) throw new Error(name);
  let company: Company | null = null;
  playSlice(name, difficulty, seed, (now) => (company = now));
  if (!company || !jobDone(company, 'docking')) return null;
  let now: Company = company;
  const start = now.day;
  const flights = now.reports.length;
  let acted = now.day;
  let longest = 0;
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
    const { rocket, reports, lessons, stages = [] } = hangarOf(now);
    const last = reports.at(-1);
    const next = [
      rocket ? `${rocket.job ?? 'test'} ${rocket.stage}` : 'no rocket',
      last
        ? `last ${last.job ?? 'test'} ${String(last.success)} ${last.back?.end?.story ?? ''}`
        : '',
      `tries ${String(lessons?.tries ?? 0)} hall ${String(stages.length)}`,
      now.research.map(({ technology }) => technology).join('+'),
    ].join(' | ');
    if (next !== line)
      console.log(String(now.day - start).padStart(5), now.money.toFixed(1).padStart(6), next);
    line = next;
  };
  if (!attempt(beginMoon())) throw new Error('Chapter 3 does not begin.');
  const begin = now.money;
  const done: Record<string, number> = {};
  const mark = (key: string, is: boolean) => {
    if (is) done[key] ??= now.day - start;
  };
  let lowest = now.money;
  let [flew, hurt] = [0, 0];
  const dead: string[] = [];
  let [rescues, rockets, lost, backs, stood, again] = [0, 0, 0, 0, 0, 0];
  const keep = { careful: 2.5, curious: 1.5, reckless: 0.5 }[name] ?? 2;

  /** Everything about the astronauts that is asked today. */
  const crewWork = (): void => {
    const corps = now.astronauts;
    if (!corps) return;
    if (corps.tells) attempt(answerSecret(name === 'reckless' ? 'leave' : 'stay'));
    if (corps.open !== null) attempt(findCause());
    // Somebody has left or is gone, and the postman has more letters.
    const step = moonStep(now, keep);
    if (step?.kind === 'astronauts' && step.why === 'more') attempt(beginChoice());
    const { choice } = now.astronauts ?? {};
    if (choice) {
      const shift = name === 'careful' ? 0 : name === 'curious' ? 2 : 4;
      const chosen = [...choice.letters.slice(shift), ...choice.letters].slice(0, 5);
      for (const one of new Set(chosen)) attempt(invite(one));
      attempt(letThemIn);
      if (name !== 'reckless')
        for (const one of chosen) {
          attempt(ask(one, 'why'));
          attempt(ask(one, 'wrong'));
        }
      attempt(stopTalking);
      attempt(take([...new Set(chosen)].slice(0, choice.places)));
      attempt(answerLetters(name === 'reckless' ? 'print' : 'hand'));
    }
    if (moonStep(now, keep)?.kind === 'astronauts') attempt(buildCentre());
    if (centreOf(now)?.step !== 0) return;
    const rooms = STATIONS.filter((one) => one !== 'rest');
    for (const [i, one] of (now.astronauts?.crew ?? []).entries()) {
      if (!isFree(now, one)) continue;
      const tired = one.tired > (name === 'reckless' ? 0.8 : 0.45);
      const room = tired ? 'rest' : rooms[(i + (now.astronauts?.weeks ?? 0)) % rooms.length];
      if (room && room !== one.station) attempt(sendTo(one.person, room));
    }
    if (testIn(now) === 0 && (now.astronauts?.weeks ?? 0) > 3 && attempt(beginExam)) {
      for (let i = 0; i < 30 && now.astronauts?.exam?.end === null; i++) {
        const { offers } = now.astronauts.exam;
        const best = offers.toSorted((a, b) => b.exact - a.exact)[0];
        attempt(answerExam(name === 'reckless' ? null : (best?.person ?? null)));
      }
      attempt(closeExam);
    }
  };

  let guests = 0;
  /** Only the curious one builds a home up there, and answers whoever calls. */
  const stationWork = (): void => {
    if (name !== 'curious' || !hasStation(now)) return;
    const {
      modules = [],
      next = null,
      event,
      told: answered,
      walk,
      broken = [],
      visit,
    } = now.orbital ?? {};
    const wanted = MODULES.find((key) => !modules.includes(key) && moduleClosed(now, key) === null);
    if (next === null && wanted) attempt(chooseModule(wanted));
    if (now.orbital?.fresh) attempt(seeModule());
    if (event) attempt(answerEvent(0));
    if (answered) attempt(closeEvent());
    const [damage] = broken;
    const [who] = walkers(now);
    if (!walk && damage && who) attempt(beginWalk(damage, who.person));
    for (let i = 0; i < 20 && now.orbital?.walk && !now.orbital.walk.end; i++) {
      const { plan, choices } = now.orbital.walk;
      attempt(answerWalk(flyWalk(plan, choices).next?.options[0]?.key ?? ''));
    }
    if (now.orbital?.walk?.end) attempt(closeWalk());
    const [guest] = lettersOf(now);
    const [a, b] = onGround(now);
    if (guest && a && b && !visit) attempt(signGuest(guest, [a.person, b.person]));
    if (now.orbital?.visit?.stage === 'signed' && now.orbital.visit.wish === null)
      attempt(answerWish(true));
    if (now.orbital?.visit?.stage === 'trouble') attempt(answerGuest(0));
    if (now.orbital?.visit?.stage === 'home') {
      guests += 1;
      attempt(closeReview());
    }
    // Three are missing for the Moon.
    if (stationHint(now) === 'home')
      attempt(comeHome((now.orbital?.residents ?? []).map(({ person }) => person)));
  };
  /** What the station needs now, after everything that leads to the Moon. */
  const forStation = (): string[] => {
    if (name !== 'curious' || !now.orbital) return [];
    const walked = jobDone(now, 'moon-crew');
    const flies = jobDone(now, 'moon-lander-up') && !walked;
    // One room, two people and one guest. The rest of it waits until somebody was on the Moon.
    if (!walked && guests > 0) return [];
    const low = now.orbital.residents.length > 0 && daysLeft(now.orbital) < 120;
    return [
      ...(low ? [SUPPLY_JOB] : []),
      GUEST_JOB,
      ...(now.orbital.residents.length === 0 && !flies ? [LIVE_JOB] : []),
      ...(walked ? MODULES : MODULES.slice(0, 1)).map(moduleJob),
    ].filter((job) => rocketJobs(now).includes(job));
  };

  const buildNext = (): void => {
    const { rocket, reports } = hangarOf(now);
    if (rocket) return;
    const failed = reports.at(-1);
    const jobs =
      name === 'careful'
        ? [...chosenJobs(now)]
        : [
            ...(jobDone(now, FIRST_HUMAN) && name === 'reckless' ? [WEEK_ABOVE] : []),
            FIRST_HUMAN,
            'dummy-first',
            'moon-robot',
            'moon-lander-up',
            'moon-crew',
            'dummy-three',
            WEEK_ABOVE,
            COMEBACK_JOB,
            'far-watcher',
            'the-eye',
            'polar-weather',
            'there-and-back',
            'sweeping',
          ].filter(
            (job) =>
              rocketJobs(now).includes(job) &&
              !((job.startsWith('moon-') || job in CREW_JOBS) && jobDone(now, job)),
          );
    // What leads to the Moon comes first, then the home up there, then everything else.
    const last = jobs.findLastIndex((job) => job.startsWith('moon-') || job === FIRST_HUMAN);
    jobs.splice(last + 1, 0, ...forStation());
    if (failed && !failed.success && failed.job !== null && rocketJobs(now).includes(failed.job))
      jobs.unshift(failed.job);
    // Whoever has a black stage in the hall flies it where it fits.
    if ((hangarOf(now).stages?.length ?? 0) > 0) jobs.push(COMEBACK_JOB);
    for (const job of jobs) {
      if (!rocketJobs(now).includes(job) || !crewIsFit(now, job)) continue;
      const wants = canComeBack(now) && placesIn(now).length > 0 && job === COMEBACK_JOB;
      const back = wants ? returning(now, large, job) : null;
      const plan = back ?? rocketFor(now, job, name === 'reckless');
      if (!plan) continue;
      const [used] = stagesFor(now, plan);
      const use: StageUse = !used
        ? 'new'
        : used.since > 3 && name !== 'reckless'
          ? 'overhaul'
          : 'check';
      const { total, advance } = billOf(now, plan, job, use);
      // The workshop says what it costs, so nobody flies the same thing again to lose money.
      const practice = job === COMEBACK_JOB && (hangarOf(now).lessons?.landed ?? 0) === 0;
      const home = Object.hasOwn(STATION_JOBS, job);
      // Between the robot and the people on the Moon even the reckless one saves for the large pad.
      const waits = jobDone(now, 'moon-robot') && !job.startsWith('moon-');
      const known = jobDone(now, job) || (waits && !(job in CREW_JOBS));
      if (!(practice && !waits) && !home && known && taskOf(now, job).pay < total + 0.8) continue;
      if (
        now.money + advance <
        Math.max(total + keep, name === 'careful' && !used ? neededFor(now, job) : 0)
      )
        continue;
      if (attempt(buildRocket('Skylark', plan, job, use))) {
        if (used) again += 1;
        return;
      }
    }
  };

  /** Who sits in it, or false if nobody can today. */
  const board = (): boolean => {
    const seats = seatsToFill(now);
    if (seats === 0) return true;
    if (flightsStopped(now)) return false;
    const fit = (now.astronauts?.crew ?? []).filter(
      (one) => isFree(now, one) && (name === 'reckless' || one.tired <= 0.6),
    );
    const people = fit.toSorted((a, b) => b.skills.nerve - a.skills.nerve).slice(0, seats);
    return attempt(boardCrew(people.map(({ person }) => person)));
  };
  // Whoever thinks that nothing will happen leaves out what is heavy.
  if (name === 'reckless')
    attempt(saveCapsule({ ...FIRST_CAPSULE, escape: false, spare: false, shield: 20 }));

  const over = () => jobDone(now, 'moon-crew') && jobDone(now, FIRST_HUMAN) && stood > 0;
  /** The week of three is no part of the way. Whoever wants it gets another year. */
  let ends = Infinity;
  const seen = () => jobDone(now, WEEK_ABOVE) && (name !== 'curious' || guests > 0);
  while (!(over() && seen()) && now.day < Math.min(ends, start + LONGEST)) {
    if (over()) ends = Math.min(ends, now.day + 360);
    if (now.rescue) {
      rescues += 1;
      const [option] = rankedRescues(now).best;
      if (!option || !attempt(takeRescue(option))) throw new Error('No rescue is possible.');
      continue;
    }
    crewWork();
    stationWork();
    const step = moonStep(now, keep);
    if (step?.kind === 'escape' && name !== 'reckless') attempt(tryEscape(step.job));
    // The dummy has shown what was wrong with the one for three.
    if (name !== 'reckless' && jobDone(now, 'dummy-three') && !capsuleOf(now).escape.includes(3))
      attempt(tryEscape(WEEK_ABOVE));
    if (step?.kind === 'investors') attempt(answerInvestors(true));
    if (step?.kind === 'place')
      attempt(buyPlace(name === 'curious' && now.money > 9 ? 'ship' : 'field'));
    // Somebody who earns enough buys the other place, too.
    if (name === 'curious' && now.money > 25) attempt(buyPlace('field'));
    const saves3 = now.astronauts?.centre == null && name !== 'reckless';
    decide(
      () => now,
      {
        ...player.style,
        reserve: saves3 ? 14 : Math.max(player.style.reserve, name === 'careful' ? 8 : 2),
        teams: { ...player.style.teams, research: 7 },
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
    attempt(readEscape());
    if (wantsFiring(now, player.fires)) attempt(fireEngines('normal'));
    attempt(rollOut());
    const rocket = hangarOf(now).rocket;
    if (rocket?.stage === 'pad' && board() && attempt(launchRocket())) {
      rockets += 1;
      for (let i = 0; openPhase(now) && i < 40; i++) {
        const open = openPhase(now);
        if (!open?.back || open.back.end) {
          attempt(answerPhase(answerOf(now, name)));
          continue;
        }
        const question = comebackChoices(open.back.plan, open.back.choice);
        if (question?.ask === 'place')
          attempt(
            answerPhase({ place: question.options[name === 'curious' ? 1 : 0]?.key ?? 'ship' }),
          );
        // A careful one gives it up when something looks wrong and a good deal is at stake.
        else if (question)
          attempt(
            answerPhase({
              end: name === 'careful' && question.wind > question.stands ? 'aside' : 'land',
            }),
          );
        else attempt(answerPhase({}));
      }
      const flown = hangarOf(now).reports.at(-1);
      if (!flown?.success) lost += 1;
      if (flown?.phase?.kind === 'crew' || flown?.phase?.kind === 'moonwalk')
        for (const { fate } of flown.phase.end?.people ?? []) {
          flew += 1;
          if (fate === 'hurt' || fate === 'retired') hurt += 1;
          if (fate === 'lost')
            dead.push(`${flown.phase.end?.story ?? ''}:${flown.phase.plan.warned.join('+')}`);
        }
      if (flown?.back) {
        backs += 1;
        if (flown.back.end?.outcome !== 'lost') stood += 1;
      }
      attempt(readReport());
    }
    mark('crew', (now.astronauts?.crew.length ?? 0) > 0);
    mark('centre', centreOf(now)?.step === 0);
    mark('test', (now.astronauts?.tests ?? 0) > 0);
    mark('legs', canComeBack(now));
    mark('place', placesIn(now, 0).length > 0);
    mark('try', backs > 0);
    mark('lands', (hangarOf(now).lessons?.landed ?? 0) > 0);
    mark('again', again > 0);
    mark('ideas', rocketJobs(now).includes('moon-robot'));
    mark('moon', jobDone(now, 'moon-robot'));
    mark(
      'pad3',
      now.buildings.some(({ kind, level }) => kind === 'pad' && level === 3),
    );
    mark('lander', jobDone(now, 'moon-lander-up'));
    mark('walk', jobDone(now, 'moon-crew'));
    mark('dummy', jobDone(now, 'dummy-first'));
    mark('human', jobDone(now, FIRST_HUMAN));
    mark('week', jobDone(now, WEEK_ABOVE));
    lowest = Math.min(lowest, now.money);
    now = play(now, now.day + 5);
    keepSave(now);
  }
  const goals = chaptersOf(now)[2]?.steps ?? [];
  return {
    begin,
    done,
    lowest,
    end: now.money,
    rescues,
    rockets,
    lost,
    backs,
    stood,
    again,
    satellites: now.reports.length - flights,
    longest,
    flew,
    hurt,
    dead,
    stuckAt: goals.find((goal) => !goal.done && !goal.later)?.key ?? null,
  };
}

const show = (cells: readonly string[]) =>
  console.log(cells.map((cell, i) => cell.slice(0, 14).padEnd(i < 2 ? 9 : 15)).join(''));

function report(games: number, only?: string, at?: string): void {
  console.log(
    `${String(games)} games each. Middle game, with 10 and 90 percent. Days since chapter 2.`,
  );
  for (const name of Object.keys(PLAYERS))
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      if ((only && only !== name) || (at && at !== difficulty)) continue;
      const all = Array.from({ length: games }, (_, i) =>
        playMoon(name, difficulty, (i + 1) * 7919),
      ).filter((slice) => slice !== null);
      const of = (value: (slice: Slice) => number, digits = 0) => range(all.map(value), digits);
      show([name, difficulty, 'M at start', ...STEPS]);
      show([
        '',
        '',
        of((s) => s.begin, 1),
        ...STEPS.map((key) => of((s) => s.done[key] ?? LONGEST)),
      ]);
      show([
        '',
        '',
        'lowest M',
        'M at end',
        'rockets',
        'lost',
        'came back',
        'stood',
        'flew again',
        'satellites',
        'longest',
        'rescues',
        'stuck',
        'flew',
        'hurt',
        'dead',
      ]);
      show([
        '',
        '',
        of((s) => s.lowest, 1),
        of((s) => s.end, 1),
        of((s) => s.rockets),
        of((s) => s.lost),
        of((s) => s.backs),
        of((s) => s.stood),
        of((s) => s.again),
        of((s) => s.satellites),
        of((s) => s.longest),
        String(all.reduce((sum, { rescues }) => sum + rescues, 0)),
        all.flatMap(({ stuckAt }) => stuckAt ?? []).join(' ') || '0',
        ...[
          all.reduce((sum, { flew }) => sum + flew, 0),
          all.reduce((sum, { hurt }) => sum + hurt, 0),
          all.reduce((sum, { dead }) => sum + dead.length, 0),
        ].map(String),
      ]);
      const warned = new Set(all.flatMap(({ dead }) => dead));
      if (warned.size > 0) console.log('  lost after:', [...warned].join(', '));
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  report(Number(process.argv[2] ?? 20), process.argv[3], process.argv[4]);
