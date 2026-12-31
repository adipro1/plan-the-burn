import {
  kindOfJob,
  MARS_JOB_OF,
  MARS_WINDOWS,
  type MarsKind,
  SCOUTS,
} from '../../data/company/mars.ts';
import {
  callOf,
  driversOf,
  canDrawRover,
  jobOfRover,
  landingOf,
  marsOf,
  marsWants,
  type MarsWindow,
  windowOf,
  yardClosed,
  yardOf,
} from '../../game/company/mars/agency.ts';
import { driveOn, type DriveState } from '../../game/company/mars/drive.ts';
import { type MarsWhy, marsStep, needOf } from '../../game/company/mars/way.ts';
import type { Drive, Mars, Voyage } from '../../game/company/mars/state.ts';
import {
  asteroidAt,
  craftOn,
  homeAfter,
  type VoyageQuestion,
} from '../../game/company/mars/voyage.ts';
import { rocketJobBoard, taskOf, tooEarly } from '../../game/company/rocket/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import { earthOn, marsOn, wayToMars } from '../../sim/mars/voyage.ts';
import type { MapView, Way } from './map/sky.ts';

/** Why something can be sent now, or cannot. The text knows a sentence for each. */
export type JobState =
  'open' | 'way' | 'there' | 'rocket' | 'hall' | 'research' | 'closed' | 'shed' | 'early';
export interface MarsJobView {
  readonly kind: MarsKind;
  readonly state: JobState;
  /** Millions from the clients. */
  readonly pay: number;
  /** For `research`: the key of the idea that is missing, for `technologyText`. */
  readonly lacks?: string;
  /** The day on which it is known, or null if nobody works on it. */
  readonly readyOn?: number | null;
  /** Scientists that are missing before anybody can begin with it. */
  readonly scientists?: number;
}

/** Everything that the Mars room shows, worked out from the saved game. */
export interface MarsView {
  readonly mars: Mars;
  readonly day: number;
  readonly window: MarsWindow;
  readonly call: { readonly voyage: Voyage; readonly question: VoyageQuestion } | null;
  readonly landing: Voyage | null;
  readonly yard: { readonly ready: number; readonly step: 0 | 1 | 2 | 3 } | null;
  readonly drivers: readonly string[];
  /** Whether the hermit sells now, and whether the rover can still be changed. */
  readonly sells: boolean;
  readonly draws: boolean;
  /** What there is to do here, the same as the guide on the land says. */
  readonly step: MarsWhy | null;
  readonly jobs: readonly MarsJobView[];
  readonly drive: { readonly now: Drive; readonly state: DriveState } | null;
}

function jobOf(company: Company, mars: Mars, kind: MarsKind): MarsJobView | null {
  const job = MARS_JOB_OF[kind];
  const flying = mars.voyages.some((one) => one.kind === kind && one.stage !== 'over');
  const there = mars.onMars.some((one) => one.kind === kind);
  const board = rocketJobBoard(company).find(({ key }) => key === job);
  const pay = board ? taskOf(company, job).pay : 0;
  const { rocket } = hangarOf(company);
  const state = ((): JobState | null => {
    if (flying) return 'way';
    if (there) return 'there';
    if (rocket?.job === job) return 'rocket';
    if (mars.kept?.some((one) => one.job === job)) return 'shed';
    if (!marsWants(company, job)) return null;
    if (board?.state === 'locked') return 'research';
    if (!board) return 'closed';
    if (rocket) return 'hall';
    return tooEarly(company, job) ? 'early' : 'open';
  })();
  if (!state) return null;
  const need = state === 'research' ? needOf(company, job) : null;
  return {
    kind,
    state,
    pay,
    ...(need && { lacks: need.idea, readyOn: need.readyOn, scientists: need.scientists }),
  };
}

export function marsView(company: Company): MarsView | null {
  const mars = marsOf(company);
  if (!mars) return null;
  const now = mars.drive;
  const rover = kindOfJob(jobOfRover(company));
  return {
    mars,
    day: company.day,
    window: windowOf(company),
    call: callOf(company),
    landing: landingOf(company),
    yard: yardOf(company),
    drivers: driversOf(company),
    sells: yardClosed(company) === null,
    draws: canDrawRover(company),
    step: marsStep(company, 0)?.why ?? null,
    jobs: [...(rover ? [rover] : []), ...SCOUTS, 'asteroid' as const].flatMap(
      (kind) => jobOf(company, mars, kind) ?? [],
    ),
    drive: now && { now, state: driveOn(now.plan, now.choices) },
  };
}

/** The best way of the window that comes, or of the one that is open. */
function bestWay(first: number, best: number): Way {
  const leaves = best - first;
  const arrives = leaves + MARS_WINDOWS.trip;
  return {
    from: best,
    to: best + MARS_WINDOWS.trip,
    at: (day) => wayToMars(leaves, arrives, day - first),
  };
}

/** The way of one craft, as it is calculated. An asteroid is visited half way round. */
const wayOf = (mars: Mars, voyage: Voyage): Way => ({
  from: voyage.kind === 'asteroid' ? voyage.left : voyage.swings,
  to: voyage.kind === 'asteroid' ? voyage.left + homeAfter : voyage.arrives,
  at: (day) => craftOn(mars, voyage, day),
});

export function mapOf({ mars, day, window }: MarsView): MapView {
  const { first, onMars } = mars;
  const voyages = mars.voyages.filter(({ stage }) => stage !== 'over');
  const goes = voyages.some(({ kind, arrives }) => kind !== 'asteroid' && arrives > day);
  const best = window.closes < day ? window.next : window.best;
  return {
    sky: { earth: (at) => earthOn(at - first), mars: (at) => marsOn(at - first) },
    craft: voyages.map((one) => ({
      id: one.id,
      name: one.name,
      way: wayOf(mars, one),
      calls: one.call !== null || one.stage === 'there',
      loop: one.stage === 'loop',
      goal: one.kind === 'asteroid' ? asteroidAt(mars, one) : null,
    })),
    best: goes ? null : bestWay(first, best),
    atMars: {
      orbiter: onMars.some(({ kind }) => kind === 'orbiter'),
      ground: onMars.some(({ kind }) => kind !== 'orbiter'),
    },
  };
}

/** Minutes that a radio call takes to Mars on this day, from where the planets really stand. */
export function radioMinutes(mars: Mars, day: number): number {
  const [a, b] = [earthOn(day - mars.first), marsOn(day - mars.first)];
  return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * 8.317);
}
