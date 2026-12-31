import { BUILDINGS } from '../../data/company/buildings.ts';
import { findMission } from '../../data/company/missions.ts';
import { MOST_CONTRACTS, openOffers, ordinaryContracts } from './contracts.ts';
import {
  GOOD_SIZE,
  isUrgent,
  isWaiting,
  labStep,
  lessonOf,
  nextStep,
  satelliteStep,
  savingsForPad,
  type Step,
} from './guide.ts';
import { freePlots, landForSale, officeRoom } from './land.ts';
import { marsNeeds } from './mars/way.ts';
import { POOR } from './money.ts';
import { headcount, people } from './people.ts';
import { canStart, knows } from './research.ts';
import type { BuildingKind, Company } from './state.ts';
import { flightStep, LEFT, savingsForWorks } from './way.ts';

/** More than three would be a list and not a choice. */
const MOST = 3;

/** In this order they stand on the card, so their place does not tell which one Toni would take. */
const ORDER: readonly Step['kind'][] = [
  'sign',
  'design',
  'rocket',
  'choose',
  'hire-builders',
  'hire-scientists',
  'research',
  'build',
  'land',
];
/** Flights that are a moment of the story are not one of many things to do. */
const ORDINARY_FLIGHTS: readonly string[] = ['job', 'great', 'earn', 'more'];

/** Whether it is right to do something else first. */
function canWait(company: Company, step: Step): boolean {
  if (!ORDER.includes(step.kind)) return false;
  if (step.kind === 'rocket' || step.kind === 'choose') return ORDINARY_FLIGHTS.includes(step.why);
  if (step.kind === 'design') return !isUrgent(company, step);
  // Nothing goes on without anybody in these teams.
  return people(company, 'engineering') > 0 && people(company, 'assembly') > 0;
}

/** A job that could be signed today. */
const newJob = (company: Company): Step | null =>
  ordinaryContracts(company) < MOST_CONTRACTS &&
  openOffers(company).some(({ mission }) =>
    findMission(mission).technologies.every((technology) => knows(company, technology)),
  )
    ? { kind: 'sign' }
    : null;

const moreHands = (company: Company): Step | null =>
  people(company, 'assembly') < GOOD_SIZE.assembly && headcount(company) < officeRoom(company)
    ? { kind: 'hire-builders' }
    : null;

/** The buildings that chapter 1 is about, the most useful one first. */
const USEFUL: readonly BuildingKind[] = ['office', 'lab', 'tests'];

/** A building that is missing, or the land for it. Money for the next satellite is left. */
function newBuilding(company: Company): Step | null {
  const building = USEFUL.find((kind) => !company.buildings.some((one) => one.kind === kind));
  if (!building) return null;
  const left = company.money - BUILDINGS[building][1].cost - LEFT;
  if (freePlots(company) > 0) return left >= 0 ? { kind: 'build', building } : null;
  const [offer] = landForSale(company);
  return offer?.ready && left >= offer.price ? { kind: 'land', building } : null;
}

/**
 * The idea without which nothing flies to Mars, if the lab could begin with it today or only lacks
 * the people. It stands first and in gold until the first scout can be built.
 */
export function marsLead(company: Company): Step | null {
  const need = marsNeeds(company);
  if (!need || need.readyOn !== null) return null;
  const { idea, scientists } = need;
  if (scientists > 0)
    return labStep(company)?.kind === 'hire-scientists' ? { kind: 'hire-scientists', idea } : null;
  return canStart(company, idea) === null ? { kind: 'research', idea } : null;
}

/**
 * Two or three good things to do now, or none if only one makes sense: in the first lesson, when
 * something is finished or in a hurry, and when the money is short. What `nextStep` suggests is
 * always among them. What Mars needs from the lab comes before all of them.
 */
export function optionsOf(company: Company): readonly Step[] {
  if (lessonOf(company) || company.money < POOR) return [];
  const best = nextStep(company);
  if (!canWait(company, best)) return [];
  // Whoever saves for something large hears of nothing else to spend it on.
  const saves = savingsForPad(company) !== null || savingsForWorks(company) !== null;
  const others = [
    newJob(company),
    satelliteStep(company),
    flightStep(company),
    saves ? null : newBuilding(company),
    labStep(company),
    saves ? null : moreHands(company),
  ].filter((step) => step !== null && step.kind !== best.kind && canWait(company, step));
  const lead = marsLead(company);
  const all = ([best, ...others] as readonly Step[])
    .filter(({ kind }) => kind !== lead?.kind)
    .slice(0, lead ? MOST - 1 : MOST)
    .toSorted((x, y) => ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind));
  if (lead) return [lead, ...all];
  return all.length < 2 ? [] : all;
}

/**
 * Whether nothing goes on without the player. A letter that waits in the Mars room can be answered
 * on any day.
 */
export function needsPlayer(company: Company): boolean {
  if (isWaiting(company) || optionsOf(company).length > 0) return false;
  const step = nextStep(company);
  return step.kind !== 'mars' || (step.why !== 'letter' && step.why !== 'names');
}

/** What a screen is asked for: the best step if it happens there, or else the option that does. */
export function stepAmong(company: Company, ...kinds: readonly Step['kind'][]): Step {
  const best = nextStep(company);
  if (kinds.includes(best.kind)) return best;
  return optionsOf(company).find(({ kind }) => kinds.includes(kind)) ?? best;
}
