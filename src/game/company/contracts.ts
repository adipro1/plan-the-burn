import {
  DEADLINES,
  FIRST_MISSION,
  HURRY,
  MISSIONS,
  RESCUE_MISSION,
  SMALL_CLIENTS,
  findMission,
} from '../../data/company/missions.ts';
import type { Mission } from '../../data/company/missions.ts';
import { EFFECTS } from '../../data/company/extras.ts';
import { TWISTS } from '../../data/company/twists.ts';
import { extraTwist, freshTwists, madeEasy } from './answers.ts';
import { book, cancel, newId, roll, schedule, tell, tenth } from './engine.ts';
import type { Change, Handlers, Refusal } from './engine.ts';
import { owns } from './extras.ts';
import { addFame, fame } from './fame.ts';
import { perk } from './land.ts';
import { checkMoney, relieve } from './money.ts';
import { run } from './records.ts';
import { knows } from './research.ts';
import { cents } from './shop.ts';
import type { Company, Contract, Outcome } from './state.ts';

/** Share of the pay that comes with the signature. */
export const ADVANCE = 0.3;
/** Ordinary contracts at the same time. Without a limit, signing alone would be an income. */
export const MOST_CONTRACTS = 3;
const FEWEST_OFFERS = 2;
const MOST_OFFERS = 4;
const OFFERS_EVERY = 15;
/** Small contracts wait this long for an answer, at least and at most. */
const PATIENCE = [40, 70] as const;
/** Handmade missions wait longer, so that there is time for the research they need. */
const LONG_PATIENCE = 120;
/** For offers that stay until they are signed. Infinity could not be saved. */
const NEVER = 1_000_000;
/** What a client pays less for each month of delay that has begun, and the most that is lost. */
const LATE_STEP = 0.1;
const MOST_LOST = 0.4;
const LATE_DAYS = 30;
/** With a strict deadline the steps follow faster. */
const STRICT_LATE_DAYS = 10;
/** What a small job loses in worth with each delivery of the same kind, and how long that lasts. */
const REPEATED = 0.8;
const LEAST_DEMAND = 0.5;
const DEMAND_DAYS = 360;
/** What new jobs still pay after each lost satellite, and at the least. */
const LOST_TRUST = 0.82;
/** A loss for which the cause was found hardly counts. It takes more than one to lose clients. */
const FORGIVEN = 0.35;
const LEAST_TRUST = 0.6;
/** What a job that was given back does to the good name. */
const HANDED_BACK = 0.05;
/** What a rescue job pays on top of its advance, M. */
const RESCUE_REST = 1.1;

/** Puts the first job on the table and starts the calendar of offers. Called once at the start. */
export function startContracts(company: Company): void {
  offerHandmade(company, findMission(FIRST_MISSION), NEVER);
  schedule(company, company.day + OFFERS_EVERY, 'offers');
}

export const openOffers = (company: Company): Contract[] =>
  company.contracts.filter((contract) => contract.stage === 'offered');
const typeOf = (contract: Contract) => findMission(contract.mission).type;

export function sign(id: number): Change {
  return (company) => {
    const contract = company.contracts.find((c) => c.id === id);
    if (contract?.stage !== 'offered') return 'offer-gone';
    const mission = findMission(contract.mission);
    if (!canDo(company, mission)) return 'technology-missing';
    if (mission.type !== 'milestone' && ordinaryContracts(company) >= MOST_CONTRACTS)
      return 'too-many-contracts';
    cancel(company, 'offer-ends', id);
    begin(company, contract, payOf(contract).now);
    if (hasFlown(company)) fillOffers(company);
    return null;
  };
}

const canDo = (company: Company, mission: Mission) =>
  mission.technologies.every((technology) => knows(company, technology));

/** The milestone and a rescue job never keep the player from ordinary work. */
export const ordinaryContracts = (company: Company) =>
  company.contracts.filter((c) => c.stage === 'signed' && isOrdinary(findMission(c.mission)))
    .length;
const isOrdinary = (mission: Mission) => mission.type !== 'milestone' && mission.type !== 'rescue';
/** Share of the pay that comes with the signature. Rich clients pay only when it has worked. */
export const advanceOf = (mission: Mission) => mission.advance ?? ADVANCE;

/** What a job pays with the signature, and for each satellite that works. Every screen asks here. */
export function payOf({ mission, pay }: Pick<Contract, 'mission' | 'pay'>) {
  const info = findMission(mission);
  const now = tenth(pay * advanceOf(info));
  return { now, later: tenth((pay - now) / info.flights) };
}

function begin(company: Company, contract: Contract, advance: number): void {
  contract.stage = 'signed';
  contract.deadline = company.day + contract.days;
  contract.paid = advance;
  book(company, 'contract', advance);
  schedule(company, contract.deadline, 'deadline', contract.id);
  relieve(company);
}

export const rescueContractOpen = (company: Company): boolean =>
  company.contracts.some((c) => c.stage === 'signed' && c.mission === RESCUE_MISSION);

/** A badly paid job that brings its money almost entirely at the start. */
export function takeRescueContract(company: Company, advance: number): void {
  const { client, days } = findMission(RESCUE_MISSION);
  const contract: Contract = {
    id: newId(company),
    mission: RESCUE_MISSION,
    client,
    pay: advance + RESCUE_REST,
    days: Math.round(days * DEADLINES[company.difficulty]),
    deadline: null,
    offeredUntil: company.day,
    stage: 'offered',
    paid: 0,
  };
  company.contracts.push(contract);
  begin(company, contract, advance);
}

/** Somebody with too much money pays a part at once, if the agency dares. */
export function takeBet(company: Company, mission: string, advance: number): void {
  const { client, pay, days } = findMission(mission);
  const contract: Contract = {
    id: newId(company),
    mission,
    client,
    pay,
    // Nobody who is in trouble has a crew that is ready to go.
    days: Math.round(days * DEADLINES[company.difficulty] * 1.5),
    deadline: null,
    offeredUntil: company.day,
    stage: 'offered',
    paid: 0,
  };
  company.contracts.push(contract);
  begin(company, contract, advance);
}

/** Share of the pay that is left. It falls in steps after the deadline, but never to nothing. */
export function lateFactor(company: Company, contract: Contract): number {
  const late = contract.deadline === null ? 0 : company.day - contract.deadline;
  if (late <= 0) return 1;
  const step =
    contract.mission === RESCUE_MISSION || findMission(contract.mission).strict
      ? STRICT_LATE_DAYS
      : LATE_DAYS;
  return 1 - Math.min(MOST_LOST, Math.ceil(late / step) * LATE_STEP);
}

/** Flights that have worked and that are needed, for a contract over several satellites. */
export function progress(company: Company, mission: Mission): { done: number; needed: number } {
  const needed = mission.flights;
  // The same small job can come again. What was done for an earlier client does not count.
  const signed = company.contracts.some((c) => c.stage === 'signed' && c.mission === mission.key);
  if (needed === 1 && signed) return { done: 0, needed };
  if (company.achieved.includes(mission.key)) return { done: needed, needed };
  const done = company.achieved.filter((key) => key.startsWith(`${mission.key}-`)).length;
  return { done, needed };
}

/** The first of several places that has no satellite yet and none on its way. */
export function legOf(company: Company, { id, mission }: Contract): number {
  const { legs, key } = findMission(mission);
  if (!legs) return 0;
  const working = company.crafts.filter((c) => c.contract === id && c.stage !== 'gone');
  const taken = (leg: number) =>
    company.achieved.includes(`${key}-${leg + 1}`) || working.some((c) => c.leg === leg);
  return Math.max(
    0,
    legs.findIndex((_, leg) => !taken(leg)),
  );
}

/** Share of the pay for one satellite that a client lends for its parts. The launch may take it all. */
const FOR_PARTS = 0.6;

/** M that a client still owes for the next satellite. */
export function restOf(company: Company, contract: Contract): number {
  const { done, needed } = progress(company, findMission(contract.mission));
  return Math.max(0, contract.pay - contract.paid) / Math.max(1, needed - done);
}

/**
 * M that the client pays earlier, because the money in the bank is not enough for a satellite
 * that is wanted: 0 if nothing is missing, and null if it is too much to ask. Without this, the
 * poorest would wait in front of a finished satellite until the wages have eaten everything.
 */
export function clientLends(
  company: Company,
  id: number | null,
  price: number,
  what: 'parts' | 'launch',
): number | null {
  const missing = Math.ceil((price - Math.max(0, company.money)) * 10 - 1e-6) / 10;
  if (missing <= 0) return 0;
  const contract = company.contracts.find((c) => c.id === id && c.stage === 'signed');
  if (!contract) return null;
  const most = restOf(company, contract) * (what === 'parts' ? FOR_PARTS : 1);
  return missing <= most + 1e-6 ? missing : null;
}

/** Takes money from the client that would have come after the flight. */
export function borrow(company: Company, id: number | null, amount: number): void {
  const contract = company.contracts.find((c) => c.id === id);
  if (!contract || amount <= 0) return;
  contract.paid = cents(contract.paid + amount);
  book(company, 'contract', amount);
}

/** What a later date costs, as a share of the pay, and how many days it brings. */
export const LATER = { less: 0.15, days: 60 } as const;

/** Whether the deadline is over and the client has not been asked yet for a later one. */
export const canExtend = (company: Company, { stage, deadline, extended }: Contract): boolean =>
  stage === 'signed' && deadline !== null && deadline <= company.day && !extended;

/** The client agrees to a later date for less money, but only once. */
export function extend(id: number): Change {
  return (company) => {
    const at = company.contracts.findIndex((c) => c.id === id);
    const contract = company.contracts[at];
    if (!contract || !canExtend(company, contract)) return 'no-later-date';
    const deadline = company.day + LATER.days;
    // What has been paid already stays paid.
    const pay = contract.paid + (contract.pay - contract.paid) * (1 - LATER.less);
    company.contracts[at] = {
      ...contract,
      pay: tenth(pay),
      deadline,
      extended: true,
    };
    schedule(company, deadline, 'deadline', id);
    return null;
  };
}

/** What has to be paid back when a job is handed back: the advance, as far as there is money. */
export const payBack = (company: Company, contract: Contract): number =>
  Math.min(contract.paid, Math.max(0, company.money));

/** Why a job cannot be handed back, or null. */
export function cannotHandBack(company: Company, contract: Contract): Refusal | null {
  if (contract.stage !== 'signed') return 'contract-not-signed';
  if (!isOrdinary(findMission(contract.mission))) return 'cannot-hand-back';
  return company.crafts.some(
    (c) => c.contract === contract.id && ['waiting', 'flying'].includes(c.stage),
  )
    ? 'already-on-rocket'
    : null;
}

/** Somebody else gets the job. A satellite that is being made for it can take another one. */
export function handBack(id: number): Change {
  return (company) => {
    const contract = company.contracts.find((c) => c.id === id);
    const why = contract ? cannotHandBack(company, contract) : 'offer-gone';
    if (!contract || why) return why;
    book(company, 'contract', -payBack(company, contract));
    addFame(company, -HANDED_BACK);
    contract.stage = 'gone';
    cancel(company, 'deadline', id);
    company.crafts = company.crafts.map((c) => (c.contract === id ? { ...c, contract: null } : c));
    if (!company.achieved.includes(FIRST_MISSION)) offerFirstAgain(company);
    return null;
  };
}

/** Pays what is due after a flight and returns the amount, M. */
export function settle(company: Company, id: number, outcome: Outcome, leg?: number): number {
  const contract = company.contracts.find((c) => c.id === id);
  if (contract?.stage !== 'signed') return 0;
  const mission = findMission(contract.mission);
  const due = tenth(
    mission.flights > 1
      ? settleFlight(company, contract, mission, outcome, leg)
      : settleWhole(company, contract, mission, outcome),
  );
  contract.paid = cents(contract.paid + due);
  book(company, 'contract', due);
  payAunt(company, due);
  relieve(company);
  if (contract.stage !== 'signed') cancel(company, 'deadline', id);
  // A job that has to be done again comes back at once, and new clients have heard of the flight.
  if (!company.achieved.includes(FIRST_MISSION)) offerFirstAgain(company);
  offerMilestones(company);
  fillOffers(company);
  return due;
}

function settleWhole(
  company: Company,
  contract: Contract,
  mission: Mission,
  outcome: Outcome,
): number {
  contract.stage = outcome === 'lost' ? 'failed' : 'done';
  if (outcome === 'lost') return punish(company, mission, contract.penalty);
  if (outcome === 'success') achieve(company, mission.key);
  const share = outcome === 'success' ? 1 : partialShare(company);
  // The advance is never taken back. Only what is left gets less if it is late or half.
  return Math.max(0, contract.pay - contract.paid) * lateFactor(company, contract) * share;
}

/** Share of every pay that Toni's aunt gets until she has her money back. */
const FOR_AUNT = 0.25;
function payAunt(company: Company, income: number): void {
  const back = Math.min(company.aunt ?? 0, Math.round(income * FOR_AUNT * 100) / 100);
  if (back <= 0) return;
  company.aunt = Math.round(((company.aunt ?? 0) - back) * 100) / 100;
  book(company, 'rescue', -back);
}

/** What a lost job costs, after a good lawyer has had a look at it, M. */
export const damages = (company: Company, money: number): number =>
  Math.round(money * (owns(company, 'lawyer') ? EFFECTS.lawyer.penalty : 1) * 100) / 100;

/** A rich client who has lost something dear wants money for it, and talks about it. */
function punish(company: Company, { penalty }: Mission, stake = 0): 0 {
  if (!penalty && stake === 0) return 0;
  book(company, 'contract', -damages(company, (penalty?.money ?? 0) + stake));
  if (penalty && penalty.fame > 0) addFame(company, -penalty.fame);
  checkMoney(company);
  return 0;
}

/**
 * One of several satellites. Each working one brings an equal share of the money that is left.
 * After a failure the contract goes on, because a milestone can never be lost.
 */
function settleFlight(
  company: Company,
  contract: Contract,
  mission: Mission,
  outcome: Outcome,
  leg: number | undefined,
): number {
  if (outcome === 'lost') return 0;
  const { done, needed } = progress(company, mission);
  const stage = ((contract.pay - contract.paid) / (needed - done)) * lateFactor(company, contract);
  if (outcome === 'partial') return stage * partialShare(company);
  if (done + 1 < needed) {
    // Satellites from older saves have no place of their own and take the first free one.
    const open = Array.from({ length: needed }, (_, i) => `${mission.key}-${i + 1}`).filter(
      (key) => !company.achieved.includes(key),
    );
    const own = `${mission.key}-${(leg ?? -1) + 1}`;
    achieve(company, open.includes(own) ? own : (open[0] ?? own));
  } else {
    achieve(company, mission.key);
    contract.stage = 'done';
    tell(company, 'milestone-reached', { mission: mission.key }, true);
  }
  return stage;
}

/** A partly successful mission brings a third to two thirds of what is left to pay. */
function partialShare(company: Company): number {
  const share = 0.35 + 0.3 * roll(company);
  return owns(company, 'lawyer') ? Math.max(EFFECTS.lawyer.partial, share) : share;
}

function achieve(company: Company, key: string): void {
  if (!company.achieved.includes(key)) company.achieved.push(key);
}

/** Before the first flight there is one job only, so that everything new comes one by one. */
const hasFlown = (company: Company) =>
  company.contracts.some((c) => c.stage === 'done' || c.stage === 'failed');

export const contractHandlers: Handlers = {
  offers(company) {
    schedule(company, company.day + OFFERS_EVERY, 'offers');
    // Old offers are forgotten, so that a save does not grow for ever.
    company.contracts = company.contracts.filter((c) => c.stage !== 'gone');
    if (!hasFlown(company)) return;
    offerMilestones(company);
    fillOffers(company);
    if (countedOffers(company).length < MOST_OFFERS && roll(company) < 0.5) addOffer(company);
  },
  'offer-ends'(company, id) {
    const contract = company.contracts.find((c) => c.id === id);
    if (contract?.stage !== 'offered') return;
    contract.stage = 'gone';
    if (hasFlown(company)) fillOffers(company);
  },
  deadline(company, id) {
    const contract = company.contracts.find((c) => c.id === id);
    if (contract?.stage !== 'signed') return;
    // The client asks once what should happen now. After that the pay just goes on falling.
    const values = { mission: contract.mission, client: contract.client, contract: id };
    tell(company, 'deadline-missed', values, !contract.extended);
  },
};

/** Milestones and crazy contracts wait next to the ordinary offers and do not take the place of one. */
const countedOffers = (company: Company) =>
  openOffers(company).filter((contract) => !['milestone', 'bet'].includes(typeOf(contract)));

/** Keeps at least two offers open that can be done with today's technology. */
function fillOffers(company: Company): void {
  const possible = () =>
    countedOffers(company).filter((c) => canDo(company, findMission(c.mission))).length;
  while (possible() < FEWEST_OFFERS && countedOffers(company).length < MOST_OFFERS)
    if (countedOffers(company).length < MOST_OFFERS - FEWEST_OFFERS) addOffer(company);
    else offerSmall(company);
}

/** A handmade mission if one is free and the dice agree, otherwise a small contract. */
function addOffer(company: Company): void {
  const free = MISSIONS.filter((m) => m.type === 'handmade' && isFree(company, m));
  // Only two of the four places may wait for research, so that there is always something to do.
  const waiting = countedOffers(company).filter((c) => !canDo(company, findMission(c.mission)));
  const fitting = free.filter(
    (m) => canDo(company, m) || waiting.length < MOST_OFFERS - FEWEST_OFFERS,
  );
  const mission = pick(company, fitting);
  if (mission && roll(company) < 0.6) offerHandmade(company, mission, company.day + LONG_PATIENCE);
  else offerSmall(company);
}

const winsOf = (company: Company) =>
  company.reports.filter(({ outcome }) => outcome === 'success').length;

/** Not done yet, not on the table, and everything before it has worked. */
function isFree(company: Company, mission: Mission): boolean {
  return (
    !company.achieved.includes(mission.key) &&
    mission.after.every((key) => company.achieved.includes(key)) &&
    winsOf(company) >= (mission.wins ?? 0) &&
    !company.contracts.some(
      (c) => c.mission === mission.key && (c.stage === 'offered' || c.stage === 'signed'),
    )
  );
}

/** The first job opens the way to all others. If the table is full, it takes the newest place. */
function offerFirstAgain(company: Company): void {
  const first = findMission(FIRST_MISSION);
  if (!isFree(company, first)) return;
  const offers = countedOffers(company);
  const last = offers.at(-1);
  if (last && offers.length >= MOST_OFFERS) {
    last.stage = 'gone';
    cancel(company, 'offer-ends', last.id);
  }
  offerHandmade(company, first, NEVER);
}

function offerMilestones(company: Company): void {
  for (const mission of MISSIONS)
    if (mission.type === 'milestone' && isFree(company, mission))
      offerHandmade(company, mission, NEVER);
}

function offerHandmade(company: Company, mission: Mission, until: number): void {
  // Whoever writes a job by hand has also read the newspaper. Only the milestone is above that.
  const trusted = mission.type === 'handmade' && until < NEVER ? Math.min(1, trust(company)) : 1;
  offer(company, mission, mission.client, mission.pay * trusted, mission.days, until);
}

/**
 * What a kind of small job is still worth, as a factor. Every delivery of the last year makes it
 * less special. Without this, one cheap proven satellite sold again and again would be the best
 * way to get rich, and nobody would need research.
 */
export function demand(company: Company, mission: Mission): number {
  const job = jobOf(mission.key);
  const delivered = company.contracts.filter(
    (c) =>
      c.stage === 'done' &&
      jobOf(c.mission) === job &&
      company.crafts.some((craft) => craft.contract === c.id && flownLately(company, craft.id)),
  ).length;
  return Math.max(LEAST_DEMAND, REPEATED ** delivered);
}
/** How much a loss still counts once the player has found out why it happened. */
const EXPLAINED = { right: 0.5, wrong: 0.75, skipped: 1 } as const;
/** A satellite that half works is talked about half as much as a loss. */
const HALF = 0.5;
/** Clients pay less to an agency that loses one satellite after the other, as a factor. */
export const trust = (company: Company): number =>
  Math.max(
    LEAST_TRUST,
    fame(company) *
      LOST_TRUST **
        Math.max(
          0,
          company.reports
            .filter((r) => r.outcome !== 'success' && r.day > company.day - DEMAND_DAYS)
            .reduce(
              (sum, r) => sum + (r.outcome === 'lost' ? EXPLAINED[r.solved ?? 'skipped'] : HALF),
              0,
            ) - FORGIVEN,
        ),
  );
/** The same job in another orbit is still the same job. */
const jobOf = (key: string) => key.split('-').slice(0, 2).join('-');
const flownLately = (company: Company, craft: number) =>
  company.reports.some((r) => r.craft === craft && r.day > company.day - DEMAND_DAYS);

const MILESTONE = 'earth-photos';
/** After the milestone every success in a row makes the next job better paid and dearer to lose. */
const STAKES = { pay: 0.12, penalty: 0.25, most: 8 } as const;
/** How high the stakes are: successes in a row, once the milestone has been reached. One is no row. */
export function stakeOf(company: Company): number {
  const row = company.achieved.includes(MILESTONE) ? run(company) : 0;
  return row < 2 ? 0 : Math.min(STAKES.most, row);
}

/** Puts a small contract together from its building blocks. All of them can be done today. */
function offerSmall(company: Company): void {
  const possible = MISSIONS.filter((m) => m.type === 'small' && canDo(company, m));
  // The same job twice on the table would be no choice.
  const open = new Set(openOffers(company).map((contract) => jobOf(contract.mission)));
  const fresh = possible.filter((m) => !open.has(jobOf(m.key)));
  const mission = pick(company, fresh.length > 0 ? fresh : possible);
  const client = pick(company, SMALL_CLIENTS);
  const hurry = pick(company, HURRY);
  if (!mission || !client || !hurry) return;
  const [shortest, longest] = PATIENCE;
  const until = company.day + shortest + Math.floor(roll(company) * (longest - shortest + 1));
  const stake = stakeOf(company);
  const pay =
    mission.pay *
    client.pay *
    hurry.pay *
    demand(company, mission) *
    trust(company) *
    (1 + STAKES.pay * stake);
  const twists: string[] = [];
  const job = mission.key.split('-')[1] ?? '';
  const names = Object.keys(TWISTS[job] ?? {}).map((name) => `${job}-${name}`);
  // After the milestone the clients know what the agency can do, and want two things at once.
  for (let i = 0; i < (company.achieved.includes(MILESTONE) ? 2 : 1); i++) {
    const twist = pick(company, freshTwists(company, mission.key, names, twists));
    if (twist !== undefined) twists.push(twist);
  }
  offer(company, mission, client.key, pay, mission.days * hurry.days, until, {
    ...(twists.length > 0 && { twists }),
    ...(stake > 0 && { penalty: Math.round(STAKES.penalty * stake * 10) / 10 }),
  });
}

/** Clients like a good address. The jobs that everybody gets once are worth the same everywhere. */
const goodAddress = (company: Company): number => perk(company, 'office')?.pay ?? 1;

export function offer(
  company: Company,
  mission: Mission,
  client: string,
  pay: number,
  days: number,
  until: number,
  more: Pick<Contract, 'twists' | 'penalty'> = {},
): void {
  // A job whose own rules are no question any more after the last satellite gets one more.
  const own = more.twists || mission.key === FIRST_MISSION ? [] : extraTwist(company, mission.key);
  const contract: Contract = {
    id: newId(company),
    mission: mission.key,
    client,
    pay: tenth(until < NEVER ? pay * goodAddress(company) : pay),
    days: Math.round(days * DEADLINES[company.difficulty]),
    deadline: null,
    offeredUntil: until,
    stage: 'offered',
    paid: 0,
    ...(own.length > 0 && { twists: own }),
    ...more,
  };
  company.contracts.push(contract);
  if (until < NEVER) schedule(company, until, 'offer-ends', contract.id);
  tell(company, 'new-offer', { mission: mission.key, client });
}

/**
 * A new satellite may do what an open offer asks for without any change. Then the client thinks of
 * something else, so that no job is ever done by building the last satellite again.
 */
export function rethinkOffers(company: Company): void {
  for (const [at, contract] of company.contracts.entries()) {
    if (contract.stage !== 'offered' || contract.mission === FIRST_MISSION) continue;
    if (!madeEasy(company, contract.mission, contract.twists)) continue;
    const keep = (contract.twists ?? []).slice(1);
    const twists = extraTwist(company, contract.mission, keep);
    if (twists.length > keep.length) company.contracts[at] = { ...contract, twists };
  }
}

export const pick = <T>(company: Company, list: readonly T[]): T | undefined =>
  list.length === 0 ? undefined : list[Math.floor(roll(company) * list.length)];
