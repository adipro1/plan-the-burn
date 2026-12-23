import { BETS } from '../../data/company/bets.ts';
import { offer, pick } from './contracts.ts';
import { roll } from './engine.ts';
import { crewOf } from './fame.ts';
import { knows } from './research.ts';
import type { Company } from './state.ts';

/** Between two crazy contracts, and how long one waits for an answer. */
const REST = 140;
const PATIENCE = 35;
/** Nobody trusts a beginner with a piano. */
const FLIGHTS_BEFORE = 2;

/** Looks once a week whether somebody with too much money has an idea. */
export function maybeBet(company: Company): void {
  if (company.reports.length < FLIGHTS_BEFORE) return;
  const crew = crewOf(company);
  const has = company.contracts.some(
    (c) => (c.stage === 'offered' || c.stage === 'signed') && c.mission.startsWith('bet-'),
  );
  if (has || company.day < crew.lastBet + REST || roll(company) > 0.3) return;
  const taken = new Set(company.contracts.filter((c) => c.stage !== 'gone').map((c) => c.mission));
  const free = BETS.filter(
    ({ key, technologies }) =>
      !taken.has(key) &&
      crew.met[key] === undefined &&
      technologies.every((one) => knows(company, one)),
  );
  const bet = pick(company, free);
  if (!bet) return;
  crew.met[bet.key] = company.day;
  crew.lastBet = company.day;
  offer(company, bet, bet.client, bet.pay, bet.days, company.day + PATIENCE);
}
