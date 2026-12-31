import { optionsOf } from '../../game/company/options.ts';
import {
  type Area,
  besideStep,
  DUE_SOON,
  nextStep,
  savingsForPad,
  type Step,
} from '../../game/company/guide.ts';
import { quietUntil } from '../../game/company/astronauts/crew.ts';
import { savingsForCentre, stationHint } from '../../game/company/moonway.ts';
import { landForSale } from '../../game/company/land.ts';
import { moneyLasts } from '../../game/company/money.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { knocking } from '../../game/company/rocket/seats.ts';
import { tooManyLetters } from '../../game/company/skips.ts';
import type { Company, Contract, Notice } from '../../game/company/state.ts';
import { chapterFlown, LEFT, savingsForWorks } from '../../game/company/way.ts';
import { stepText } from '../../text/agency.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { SCREENS } from './parts.tsx';

/** What Toni could mention besides the one thing to do, the most important one first. */
export type Side =
  | 'skip'
  | 'short'
  | 'late'
  | 'quiet'
  | 'idle'
  | 'knocking'
  | 'pad'
  | 'works'
  | 'centre'
  | 'home'
  | 'beside'
  | 'station'
  | 'wait'
  | 'done'
  | 'news'
  | 'sale';

/** The last thing worth knowing that did not stop the clock. */
const NEWS: readonly string[] = [
  'new-offer',
  'delivery-late',
  'team-tired',
  'satellite-retired',
  'tax-none',
  'astronaut-back',
  'astronaut-letter',
  'astronaut-friends',
  'astronaut-quarrel',
];

/** A job that is not yet on its way to the rocket and has little time left. */
export const lateJobOf = (company: Company): Contract | undefined =>
  company.contracts.find(
    ({ id, stage, deadline }) =>
      stage === 'signed' &&
      deadline !== null &&
      deadline >= company.day &&
      deadline - company.day <= DUE_SOON &&
      !company.crafts.some((one) => one.contract === id && one.stage === 'waiting'),
  );
export const newsOf = (company: Company): Notice | undefined => {
  const letters = tooManyLetters(company);
  const news = company.notices.findLast(({ kind, id }) => NEWS.includes(kind) || letters.has(id));
  return news && news.day > company.day - 10 ? news : undefined;
};

/** Knocking strangers cost a few calculated flights, so the answer for an agency is kept. */
const known = new WeakMap<Company, boolean>();
function knocks(company: Company): boolean {
  let answer = known.get(company);
  if (answer === undefined) known.set(company, (answer = knocking(company).length > 0));
  return answer;
}

const saves = (savings: { have: number; needed: number } | null) =>
  savings !== null && savings.have < savings.needed;

/**
 * Everything that is worth a word beside the next step, in the order of its weight. The card has
 * room for the first of them. The others are red dots on the menu.
 */
export function sidesOf(
  company: Company,
  step: Step,
  now: {
    readonly idle?: boolean;
    readonly skips?: boolean;
    readonly waits?: boolean;
    readonly chooses?: boolean;
  } = {},
): Side[] {
  // In the first days after a loss there is nothing beside it.
  if (step.kind === 'wait' && step.why === 'quiet') return [];
  const works = savingsForWorks(company);
  const [offer] = landForSale(company);
  const lastRocket = hangarOf(company).reports.at(-1)?.day ?? -Infinity;
  const sides: readonly (readonly [Side, boolean])[] = [
    // While a skip runs, the card goes on naming what it is for.
    ['skip', now.skips ?? false],
    ['short', moneyLasts(company) !== null],
    ['late', lateJobOf(company) !== undefined],
    ['quiet', quietUntil(company) !== null],
    ['home', stationHint(company) === 'home'],
    ['idle', now.idle ?? false],
    ['knocking', knocks(company)],
    ['pad', saves(savingsForPad(company))],
    ['works', saves(works) && !!works && !!chapterTwoText.works[works.why][works.building.kind]],
    ['centre', saves(savingsForCentre(company, LEFT))],
    // It is one of the options already.
    ['beside', !now.chooses && besideStep(company, step) !== null],
    ['station', stationHint(company) !== null],
    ['wait', now.waits ?? false],
    ['done', chapterFlown(company) && lastRocket > company.day - 40],
    ['news', newsOf(company) !== undefined && step.kind !== 'sign'],
    [
      'sale',
      offer?.ready === true && company.money >= offer.price && stepText(step).button === null,
    ],
  ];
  return sides.flatMap(([side, there]) => (there ? [side] : []));
}

/** The parts of the agency in which something waits for the player. */
export function callsOf(company: Company): ReadonlySet<Area> {
  const step = nextStep(company);
  const chooses = optionsOf(company).length > 0;
  const besides = besideStep(company, step);
  const areas: Partial<Record<Side, Area | undefined>> = {
    knocking: 'rocket',
    late: 'craft',
    sale: 'build',
    home: 'station',
    beside: besides ? SCREENS[besides.kind] : undefined,
  };
  return new Set(
    // Where the player chooses, no mark tells what Toni would do.
    [
      chooses ? undefined : SCREENS[step.kind],
      ...sidesOf(company, step, { chooses }).map((side) => areas[side]),
    ].filter((area) => area !== undefined),
  );
}
