import type { Call, Situation } from '../../../data/company/astronauts.ts';
import {
  CAPSULE,
  CREW_JOBS,
  CREW_ODDS,
  DANGER,
  HULLS,
  ORBIT_TROUBLES,
  TAKES_AIR,
  type Warning,
} from '../../../data/company/capsules.ts';
import { type EscapeFlight, PULL, leave } from '../../../sim/escape.ts';
import type { HomeFlight } from '../../../sim/reentry.ts';
import type { RocketFlight } from '../../../sim/rocketAscent.ts';
import { rocketAt } from '../../../sim/rocketPath.ts';
import {
  type Astronaut,
  type CallEnd,
  type Fate,
  cameBack,
  infoOf,
  isMortal,
} from '../astronauts/crew.ts';
import { type Reaction, fateOf, reactionOf, tryCall, warnerOf } from '../astronauts/react.ts';
import type { Company } from '../state.ts';
import type { Dice } from './faults.ts';
import {
  type CapsuleDesign,
  type CrewRisk,
  LATE,
  type Steered,
  TRAINED,
  capsuleFor,
  capsuleOf,
  crewHome,
  dangerOf,
  fallingCapsule,
  riskOf,
  shieldUse,
  warningsOf,
} from './capsule.ts';

/**
 * A flight with people: what is hidden, who does what about it, what the player says, and what comes
 * of it. All dice are thrown when the plan is made, at the click on the launch button. After that a
 * flight follows from the plan and the calls. One person for a day and three for a week are the same
 * rules with other numbers.
 */

/** What the rocket below has done. */
export type Lift =
  | { readonly how: 'orbit' }
  /** It broke, low enough for the escape rocket, or high up where the capsule only lets go. */
  | {
      readonly how: 'low' | 'high';
      /** m, m/s against the air, and rad above level. */
      readonly height: number;
      readonly speed: number;
      readonly climb: number;
    };
/** m. Above this the air is so thin that the capsule needs no rocket to get away. */
export const TOWER_GONE = 60_000;

/** Somebody on board, with everything they would do. */
export interface Rider {
  readonly person: string;
  /** In orbit, and on the way home. */
  readonly above: Reaction;
  readonly down: Reaction;
  /** For whatever happens to them. */
  readonly luck: number;
  readonly nerve: number;
}

export interface CrewPlan {
  readonly design: CapsuleDesign;
  /** Nobody means that the dummy flies. */
  readonly crew: readonly Rider[];
  /** Days that they stay. */
  readonly days: number;
  readonly lift: Lift;
  /** What was said aloud before the launch, and by whom. The player went on. */
  readonly warned: readonly Warning[];
  readonly mortal: boolean;
  readonly trouble: Situation;
  /** The escape rocket lights late, if it is needed. */
  readonly late: boolean;
  /** Share of the shield that holds. */
  readonly shield: number;
  /** The first parachute stays tied up. */
  readonly tied: boolean;
  /** Days that they wait for the engine. */
  readonly waits: number;
  /** m/s low over the sea. */
  readonly wind: number;
  readonly sea: 'calm' | 'rough';
  /** One for each call. */
  readonly tries: readonly [number, number];
}

/** A call: whose idea and which one, as `ines:hand`. Nothing means that the crew does its own. */
export type CrewChoice = string;
export interface CrewOption {
  readonly key: CrewChoice;
  readonly person: string;
  readonly call: Call;
  /** 0 to 1 */
  readonly exact: number;
  readonly seconds: number;
  /** Tenths that the way home gets harder, because it costs them the night. */
  readonly price: 0 | 1 | 2;
}
export interface CrewQuestion {
  readonly ask: 'above' | 'down';
  readonly situation: Situation;
  /** The best first, three at most. */
  readonly options: readonly CrewOption[];
  /** What happens if nobody says anything. */
  readonly crew: CrewChoice;
  /** Who is most frightened, 0 to 1. */
  readonly stress: number;
}

export type CrewStory =
  /** The rocket broke: pulled away in time, too late, not at all, or high above the air. */
  | 'escaped'
  | 'late'
  | 'alone'
  | 'high'
  /** Home: as planned, under the second parachute, or hard. */
  | 'soft'
  | 'spare'
  | 'steep'
  /** A hole in the shield, nothing left, no parachute, no air. */
  | 'hole'
  | 'burnt'
  | 'fell'
  | 'air';

export interface CrewFate {
  readonly person: string;
  readonly fate: Fate;
}
export interface CrewEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: CrewStory;
  readonly choices: readonly CrewChoice[];
  readonly people: readonly CrewFate[];
  /** How the two calls went. Null if there was none. */
  readonly above: CallEnd | null;
  readonly down: CallEnd | null;
  /** g */
  readonly push: number;
  /** Share of the shield that is gone. */
  readonly worn: number;
  /** m/s at the water. */
  readonly touchdown: number;
  /** What the dummy or the test has shown, and what is mended now. */
  readonly found: readonly ('shield' | 'parachute')[];
}

/** The part of a flight that begins after the climb, as a report keeps it. */
export interface CrewPhase {
  readonly kind: 'crew';
  readonly plan: CrewPlan;
  /** What the player has said so far, one call after the other. */
  readonly choices: readonly CrewChoice[];
  readonly end: CrewEnd | null;
}

/** What the flight of the rocket means for the capsule on top of it. */
export function liftOf(flight: RocketFlight, latitude: number): Lift {
  const { end, events, samples } = flight;
  if (end === 'orbit' || end === 'wrong-orbit') return { how: 'orbit' };
  // The alarm comes when something breaks. A rocket that only got too slow lets go at its highest.
  const breaks =
    end === 'exploded' || end === 'broke-up' || end === 'tipped-over'
      ? flight.time
      : (events.find(({ kind }) => kind === 'highest')?.t ?? flight.time);
  if (samples.length === 0 || end === 'no-liftoff')
    return { how: 'low', height: 20, speed: 0, climb: Math.PI / 2 };
  const { altitude, speed, vx, vy, x, y } = rocketAt(flight, breaks, { latitude });
  const height = Math.max(14, altitude * 1000);
  const up = (vx * x + vy * y) / Math.hypot(x, y) / Math.max(1e-6, Math.hypot(vx, vy));
  return {
    how: height > TOWER_GONE ? 'high' : 'low',
    height,
    speed: height < 100 ? 0 : speed * 1000,
    climb: Math.asin(within(up, -1, 1)),
  };
}

const within = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

export interface CrewLaunch {
  readonly risk: CrewRisk;
  readonly crew: readonly Astronaut[];
  readonly lift: Lift;
  /** The warnings that the player has heard. Whoever flies without a word gets none of the worst. */
  readonly warned: readonly Warning[];
  readonly mortal: boolean;
}

/** Everything that is hidden, in one go. Always the same number of dice for the same crew. */
export function planCrew({ risk, crew, lift, warned, mortal }: CrewLaunch, dice: Dice): CrewPlan {
  const { design, days } = risk;
  const [kind, late, flawed, deep, tied] = [dice(), dice(), dice(), dice(), dice()];
  const [waits, wind, sea, one, two] = [dice(), dice(), dice(), dice(), dice()];
  // What somebody hides comes out more often than chance would have it.
  const weak = crew.flatMap(({ person }) =>
    infoOf(person).secret.hurts.filter((what) => ORBIT_TROUBLES.includes(what)),
  );
  const troubles = [...ORBIT_TROUBLES, ...weak];
  const trouble = troubles[Math.floor(kind * troubles.length)] ?? 'weightless';
  const flaw = CREW_ODDS.flaw[risk.dummy ? 'tried' : 'untried'];
  const has = flawed < flaw.chance;
  const plan: CrewPlan = {
    design,
    days,
    lift,
    warned,
    mortal,
    trouble,
    late: late < CREW_ODDS.late[risk.escape ? 'tried' : 'untried'],
    shield: has ? flaw.least + (flaw.most - flaw.least) * deep : 0.95 + 0.05 * deep,
    tied: tied < CREW_ODDS.tied[risk.dummy ? 'tried' : 'untried'],
    waits: waits < CREW_ODDS.waits ? 1 : 0,
    wind: Math.round((wind * 2 - 1) * 70) / 10 + 0,
    sea: sea < 0.7 ? 'calm' : 'rough',
    tries: [one, two],
    crew: crew.map((who) => ({
      person: who.person,
      above: reactionOf(who, trouble, dice),
      down: reactionOf(who, 'return', dice),
      luck: dice(),
      nerve: who.skills.nerve,
    })),
  };
  return mortal ? plan : gentle(plan);
}

/** With the switch off nobody dies, so nothing happens that nobody could live through. */
function gentle(plan: CrewPlan): CrewPlan {
  const { well, half, badly } = shieldUse(plan.design);
  // A hole is the worst that can happen to the shield.
  const least = Math.max(well, half, badly) / 1.15;
  return { ...plan, shield: Math.max(plan.shield, least) };
}

const optionsOf = (plan: CrewPlan, which: 'above' | 'down', unsure: number): CrewOption[] => {
  const view = CAPSULE.view * (plan.design.windows - 1);
  const all = plan.crew.flatMap((rider) =>
    rider[which].calls.map(({ call, exact, seconds }) => ({
      key: `${rider.person}:${call}`,
      person: rider.person,
      call,
      exact: within(exact + (call === 'hand' ? view : 0) - unsure, 0.05, 0.97),
      seconds,
      price: which === 'above' ? priceOf(seconds) : 0,
    })),
  );
  if (plan.crew.length < 2) return all;
  // With several on board everybody says their best idea, and nobody the same one twice.
  const taken: CrewOption[] = [];
  for (const one of all.toSorted((a, b) => b.exact - a.exact))
    if (!taken.some(({ person, call }) => person === one.person || call === one.call))
      taken.push(one);
  return taken;
};
const ownIdea = (plan: CrewPlan, which: 'above' | 'down', options: readonly CrewOption[]) => {
  // Whoever is quickest acts, if nobody waits for a word.
  const first = plan.crew
    .map((rider) => `${rider.person}:${rider[which].first}`)
    .find((key) => options.some((one) => one.key === key));
  return first ?? options[0]?.key ?? '';
};

/** Whoever works on it for long has slept badly before the way home. */
const priceOf = (seconds: number): 0 | 1 | 2 => (seconds >= 22 ? 2 : seconds >= 14 ? 1 : 0);
const priceOfCall = ({ options, crew }: CrewQuestion, choice: CrewChoice): number =>
  (options.find(({ key }) => key === choice) ?? options.find(({ key }) => key === crew))?.price ??
  0;
/** How much less exact everybody is on the way home, after this call and what came of it. */
const spoiled = (above: CrewQuestion, choice: CrewChoice, how: CallEnd): number =>
  UNSURE[how] + priceOfCall(above, choice) / 10;

/** How far a bad moment up there spoils the hands on the way down. */
const UNSURE: Readonly<Record<CallEnd, number>> = { well: 0, half: 0.06, badly: 0.15 };

const questionOf = (plan: CrewPlan, which: 'above' | 'down', unsure = 0): CrewQuestion => {
  const options = optionsOf(plan, which, unsure);
  return {
    ask: which,
    situation: which === 'above' ? plan.trouble : 'return',
    options,
    crew: ownIdea(plan, which, options),
    stress: Math.max(0, ...plan.crew.map((rider) => rider[which].stress)),
  };
};
const doneAs = (question: CrewQuestion, choice: CrewChoice, luck: number): CallEnd => {
  const { options, crew } = question;
  const picked =
    options.find(({ key }) => key === choice) ?? options.find(({ key }) => key === crew);
  return tryCall(picked?.exact ?? 0.5, () => luck);
};

/** The next call of the player, or null when there is none any more. */
export function crewChoices(
  plan: CrewPlan,
  soFar: readonly CrewChoice[] = [],
): CrewQuestion | null {
  if (plan.crew.length === 0 || plan.lift.how !== 'orbit') return null;
  const above = questionOf(plan, 'above');
  const [first, second] = soFar;
  if (first === undefined) return above;
  const how = doneAs(above, first, plan.tries[0]);
  if (second !== undefined || airLeft(plan, how) < 0) return null;
  return questionOf(plan, 'down', spoiled(above, first, how));
}

/** How the calls went, as far as they have been made. Whoever says nothing gets the crew's own. */
export function callsOf(plan: CrewPlan, choices: readonly CrewChoice[]) {
  if (plan.crew.length === 0 || plan.lift.how !== 'orbit') return { above: null, down: null };
  const [first, second] = choices;
  const question = questionOf(plan, 'above');
  const above = first === undefined ? null : doneAs(question, first, plan.tries[0]);
  const down =
    above === null || first === undefined || second === undefined
      ? null
      : doneAs(questionOf(plan, 'down', spoiled(question, first, above)), second, plan.tries[1]);
  return { above, down };
}

/** Days of air that are left when they come down. Below zero there is none. */
export function airLeft(plan: CrewPlan, above: CallEnd | null): number {
  const lost = above && TAKES_AIR.includes(plan.trouble) ? CREW_ODDS.costs[above] : 0;
  const left = plan.design.air - plan.days - plan.waits - lost;
  // With the switch off somebody always finds one more bottle.
  return plan.mortal ? left : Math.max(0, left);
}

/** The way home as it really is. The dummy sits still, so the capsule flies as it was built to. */
export function flightDown(plan: CrewPlan, down: Steered | null, record = false): HomeFlight {
  const { shield, wind, tied } = plan;
  return crewHome(plan.design, down ?? 'well', { shield, wind, tied, record });
}
/** The way of the capsule after its rocket broke, or null if it did not. */
export function flightAway({ lift, design, late }: CrewPlan): EscapeFlight | null {
  if (lift.how === 'orbit') return null;
  const { mass } = fallingCapsule(design, 0);
  const { width, cloth } = HULLS[design.seats];
  const pull = lift.how === 'low' && design.escape ? { ...PULL, after: late ? LATE : 0 } : null;
  return leave({ mass, width, cloth }, lift, pull);
}

/** m/s that the capsule takes at the water. */
const SOFT = 10;
/** With a hole this much larger than the shield nothing is left. */
const GONE = 1.2;
/** Which words before the launch were about this end. */
const MEANT: Readonly<Record<CrewStory, readonly Warning[]>> = {
  escaped: [],
  late: ['no-escape-test'],
  alone: ['no-escape'],
  high: [],
  soft: [],
  spare: [],
  steep: [],
  hole: ['thin-shield'],
  burnt: ['thin-shield'],
  fell: ['no-spare'],
  air: ['little-air'],
};

/** What comes of it. The same plan and the same calls always give the same end. */
export function endCrew(plan: CrewPlan, choices: readonly CrewChoice[] = []): CrewEnd {
  const { lift, late, design, crew, tied } = plan;
  const { above, down } = callsOf(plan, choices);
  const away = flightAway(plan);
  let story: CrewStory;
  let danger: number;
  let [push, worn, touchdown] = [0, 0, 0];
  if (away) {
    story = lift.how === 'high' ? 'high' : !design.escape ? 'alone' : late ? 'late' : 'escaped';
    danger = DANGER[story];
    [push, touchdown] = [away.strongestPush, away.touchdown];
  } else {
    const flight = flightDown(plan, down);
    [push, worn, touchdown] = [flight.strongestPush, flight.worn, flight.touchdown];
    const badly = above === 'badly' ? DANGER.badly : 0;
    danger = badly;
    if (crew.length > 0 && airLeft(plan, above) < 0) [story, danger] = ['air', 1];
    else if (worn >= GONE) [story, danger] = ['burnt', 1];
    else if (touchdown > SOFT) [story, danger] = ['fell', 1];
    else if (worn >= 1) [story, danger] = ['hole', DANGER.hole];
    else if (push > TRAINED) {
      story = 'steep';
      danger = Math.max(badly, dangerOf(push));
    } else story = tied ? 'spare' : 'soft';
  }
  const warned = MEANT[story].some((one) => plan.warned.includes(one));
  const people = crew.map(({ person, luck, nerve }): CrewFate => {
    // Nobody lives through this one, and nobody was sent into it without a word.
    if (story === 'burnt' && warned && plan.mortal) return { person, fate: 'lost' };
    const guarded = {
      danger,
      warned,
      escape: story === 'late' || story === 'escaped',
      spare: false,
    };
    return { person, fate: fateOf(guarded, { skills: { nerve } }, plan.mortal, () => luck) };
  });
  const gone =
    people.some(({ fate }) => fate === 'lost') || (story === 'burnt' && crew.length === 0);
  const whole = story === 'soft' || story === 'spare' || story === 'steep';
  return {
    outcome: gone ? 'lost' : whole ? 'success' : 'partial',
    story,
    choices: [...choices],
    people,
    above,
    down,
    push,
    worn,
    touchdown,
    found:
      crew.length > 0 || away
        ? []
        : [
            ...(plan.shield < 0.9 ? (['shield'] as const) : []),
            ...(tied ? (['parachute'] as const) : []),
          ],
  };
}

/** Who says the warnings: the person on board who knows most, or Toni where nobody sits in it. */
export const speakerOf = (crew: readonly Astronaut[]): string | null => warnerOf(crew, 'launch');

/** The plan for a launch of this agency, with its capsule, its crew and its switch. */
export function planOfCompany(
  company: Company,
  job: string,
  people: readonly string[],
  lift: Lift,
  dice: Dice,
  /** The one on the rocket. On the drawing board there may be another one by now. */
  design: CapsuleDesign = capsuleFor(company, job) ?? capsuleOf(company).design,
): CrewPlan {
  const { days, dummy } = CREW_JOBS[job] ?? { days: 1 };
  const risk = riskOf({ ...capsuleOf(company), design }, days);
  const crew = dummy
    ? []
    : (company.astronauts?.crew.filter(({ person }) => people.includes(person)) ?? []);
  // Every launch shows them, so whoever launches has heard them.
  const warned = warningsOf(risk, crew);
  return planCrew({ risk, crew, lift, warned, mortal: isMortal(company) }, dice);
}

/** Everybody is home, or is not. The dummy has shown what was wrong, and it is mended. */
export function bookCrew(company: Company, plan: CrewPlan, end: CrewEnd): void {
  for (const { person, fate } of end.people) cameBack(company, person, fate, end.story);
  const { seats } = plan.design;
  const state = capsuleOf(company);
  if (plan.crew.length > 0 || plan.lift.how !== 'orbit' || state.dummy.includes(seats)) return;
  company.capsule = { ...state, dummy: [...state.dummy, seats] };
}
