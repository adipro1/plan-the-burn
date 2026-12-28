import { playGame, STYLES } from '../scripts/chapter-one.ts';
import { CASES } from '../src/data/company/troubles.ts';
import { openJobs } from '../src/game/company/guide.ts';
import { writeSave } from '../src/game/company/save.ts';
import type { Company, FlightPlan, FlightReport } from '../src/game/company/state.ts';
import { flyNext, nextFlight, play, startCompany } from '../src/game/company/company.ts';
import { act } from '../src/game/company/engine.ts';
import { answerTrouble, prepareFlight } from '../src/game/company/flightPlan.ts';
import { HEADLAND } from '../src/data/company/buildings.ts';
import { ROCKET_JOBS } from '../src/data/company/rockets.ts';
import { TECHNOLOGIES } from '../src/data/company/technologies.ts';
import { answerPhase, launchRocket } from '../src/game/company/rocket/agency.ts';
import type { HomeChoice } from '../src/game/company/rocket/home.ts';
import { SAMPLES } from '../src/game/company/rocket/samples.ts';

/** Agencies at moments that show every screen, taken out of games that were played by the rules. */
const WANTED = {
  /** After the first flight. */
  young: (one: Company) => one.reports.length === 1,
  /** Every building, scientists at work, a job to build for. */
  busy: (one: Company) =>
    one.technologies.length >= 3 &&
    one.research.length > 0 &&
    openJobs(one).length > 0 &&
    one.money > 3,
  /** A finished satellite waits for its tests. */
  ready: (one: Company) =>
    one.reports.length > 3 && one.crafts.some(({ stage }) => stage === 'ready') && one.money > 2,
  /** Two people of the crew disagree. */
  scene: (one: Company) => one.reports.length > 2 && one.crew?.moment != null,
  late: (one: Company) =>
    one.contracts.some(
      ({ stage, deadline, mission }) =>
        stage === 'signed' && deadline === one.day && mission.startsWith('small'),
    ),
} as const satisfies Record<string, (company: Company) => boolean>;
export type Moment = keyof typeof WANTED;

const quiet = (company: Company): Company => ({
  ...company,
  ...(company.crew && { crew: { ...company.crew, moment: null, told: null } }),
});

const text = (company: Company) => writeSave({ company, seen: company.nextId });

/** Saves for the moments that can be found, as text for the browser's storage. */
export function saves(): Partial<Record<Moment | 'new' | 'poor', string>> {
  const found: Partial<Record<Moment, Company>> = {};
  for (const style of Object.values(STYLES))
    for (let seed = 1; seed < 9; seed++) {
      if (Object.keys(found).length === Object.keys(WANTED).length) break;
      playGame(style, 'normal', seed, (company) => {
        for (const [name, fits] of Object.entries(WANTED))
          if (!(name in found) && fits(company)) found[name as Moment] = structuredClone(company);
      });
    }
  return {
    new: text(startCompany('Test', 'normal', 7)),
    ...(found.busy && { poor: text(quiet({ ...found.busy, money: -0.6, rescue: true })) }),
    ...Object.fromEntries(
      Object.entries(found).map(([name, company]) => [
        name,
        text(name === 'scene' ? company : quiet(company)),
      ]),
    ),
  };
}

/** The evening before a launch, with everything that is going to happen on the next day. */
export interface Eve {
  readonly save: string;
  readonly plan: FlightPlan;
  /** What comes of each answer, and of none at all from the player. */
  readonly after: (answer?: string) => FlightReport;
}

/** Looks through many games for an evening like that. */
export function eveOf(fits: (eve: Eve) => boolean): Eve {
  for (let seed = 1; seed < 40; seed++)
    for (const style of Object.values(STYLES)) {
      let found: Eve | undefined;
      playGame(style, 'normal', seed, (company) => {
        const flight = nextFlight(company);
        if (found || !flight || company.reports.length === 0) return;
        const eve = play(company, flight.day - 1);
        if (eve.day !== flight.day - 1 || eve.rescue || eve.crew?.moment || eve.crew?.told) return;
        const ready = act(eve, prepareFlight(flight.craft));
        const plan = ready.ok && ready.company.crafts.find(({ id }) => id === flight.craft)?.flight;
        if (!ready.ok || !plan) return;
        const after = (answer?: string) => {
          const told =
            answer === undefined ? ready : act(ready.company, answerTrouble(flight.craft, answer));
          const report = told.ok ? flyNext(told.company)?.reports.at(-1) : undefined;
          if (!report) throw new Error('Nothing has flown.');
          return report;
        };
        const all = { save: text(eve), plan, after };
        if (flyNext(ready.company) && fits(all)) found = all;
      });
      if (found) return found;
    }
  throw new Error('There was no such evening.');
}

/** One where something goes wrong on the way, and an answer that saves it. */
export const troubledEve = () =>
  eveOf(
    ({ plan, after }) =>
      plan.trouble !== null && plan.options.some(({ key }) => after(key).outcome === 'success'),
  );

/** One where the crew alone loses the satellite, and the cause can be found out. */
export const badEve = () =>
  eveOf(({ after }) => {
    const { outcome, cause } = after();
    return outcome === 'lost' && cause !== undefined && cause in CASES;
  });

/**
 * Chapter 2: an own rocket stands on the pad with the capsule that has to come home again. With
 * these two answers, and the dice of this game, it does.
 */
export function capsuleEve(): { readonly save: string; readonly answers: readonly HomeChoice[] } {
  const JOB = 'there-and-back';
  const job = ROCKET_JOBS[JOB];
  const plan = SAMPLES.find(({ key }) => key === 'nine-small')?.plan;
  if (!job || !plan) throw new Error('The job or its rocket is gone.');
  const building = { level: 1, works: null } as const;
  for (let seed = 1; seed < 60; seed++) {
    const company: Company = {
      ...startCompany('Test', 'normal', seed),
      money: 30,
      nextId: 50,
      chapter: 2,
      reports: [{ craft: -1, day: 0, outcome: 'success', fault: null, test: null, pay: 0 }],
      achieved: ['university-radio', 'earth-photos'],
      technologies: Object.entries(TECHNOLOGIES).flatMap(([key, { chapter }]) =>
        chapter <= 2 ? [key] : [],
      ),
      buildings: [
        { ...building, id: 40, kind: 'hall', plot: 0, level: 3 },
        { ...building, id: 41, kind: 'office', plot: 1, level: 2 },
        { ...building, id: 42, kind: 'pad', plot: HEADLAND },
      ],
      hangar: {
        draft: null,
        reports: [],
        engines: {},
        flown: {},
        highest: 400,
        orbits: 1,
        jobs: { 'weather-balloon': 1 },
        rocket: {
          id: 43,
          name: 'Gull',
          plan,
          goal: job.goal,
          payload: job.payload,
          job: JOB,
          stage: 'pad',
          until: null,
          risks: [],
          faults: [],
          cost: 3,
        },
      },
    };
    const up = act(company, launchRocket());
    if (!up.ok) throw new Error(up.why);
    for (const way of ['steep', 'middle', 'flat'] as const)
      for (const line of ['cut', 'wait'] as const) {
        const answers: HomeChoice[] = [{ way }, { way, line }];
        let now = up.company;
        for (const answer of answers) {
          const next = act(now, answerPhase(answer));
          if (next.ok) now = next.company;
        }
        const phase = now.hangar?.reports.at(-1)?.phase;
        if (phase?.kind === 'home' && phase.end?.story === 'soft')
          return { save: text(company), answers };
      }
  }
  throw new Error('He never came home.');
}
