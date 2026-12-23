import { act } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import type { Company, Contract } from '../../src/game/company/state.ts';

const team = () => ({ leader: null, size: 4, tired: 0 });

/** An agency on its first day with the first assembly hall and four people in each team. */
export const start = (more: Partial<Company> = {}): Company => ({
  version: 1,
  name: 'Test',
  difficulty: 'normal',
  day: 0,
  dice: 1,
  nextId: 1,
  money: 12,
  bookings: [],
  plots: 4,
  buildings: [{ id: 901, kind: 'hall', plot: 0, level: 1, works: null }],
  teams: { engineering: team(), assembly: team(), research: team(), operations: team() },
  applicants: [],
  stock: [],
  designs: [],
  crafts: [],
  contracts: [],
  technologies: [],
  research: [],
  satellites: [],
  reports: [],
  achieved: [],
  rescue: false,
  calendar: [],
  notices: [],
  ...more,
});

export const signed = (id: number, mission: string): Contract => ({
  id,
  mission,
  client: 'university',
  pay: 5,
  days: 180,
  deadline: 180,
  offeredUntil: 0,
  stage: 'signed',
  paid: 1.5,
});

export function must(company: Company, change: Change): Company {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}

export function refusal(company: Company, change: Change): string | null {
  const result = act(company, change);
  return result.ok ? null : result.why;
}

/** The parts of the first satellite. */
export const basics = { antenna: 'rod-antenna', battery: 'small-battery', panels: 'fixed-panels' };
