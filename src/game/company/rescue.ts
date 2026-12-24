import { levelOf } from './land.ts';
import { rescueOptions } from './money.ts';
import type { RescueOption } from './money.ts';
import type { Building, BuildingKind, Company } from './state.ts';
import { workload } from './workshop.ts';

/** Buildings that the way to better jobs leads through. They go last, and the pad after them. */
const DEAR: readonly BuildingKind[] = ['lab', 'office', 'pad'];
const SHOWN = 3;

/** Whether satellites could no longer be built without this hall. */
export const isOnlyHall = (company: Company, { id, kind }: Building): boolean =>
  kind === 'hall' &&
  !company.buildings.some((b) => b.kind === 'hall' && b.id !== id && b.level > 0);

/**
 * The ways out of an empty bank with the best one first. Few are worth a look at first; the others
 * are possible, but they hurt more than they help.
 */
export function rankedRescues(company: Company): {
  readonly best: readonly RescueOption[];
  readonly others: readonly RescueOption[];
  /** Whether the first one really is a good idea. */
  readonly advised: boolean;
} {
  const options = rescueOptions(company)
    .map((option) => ({ option, worth: worthOf(company, option) }))
    .toSorted((a, b) => b.worth - a.worth);
  // If only bad ways are left, the least bad one is still shown.
  const good = Math.max(1, options.filter(({ worth }) => worth > 0).length);
  const all = options.map(({ option }) => option);
  const cut = Math.min(SHOWN, good);
  const advised = (options[0]?.worth ?? 0) > 0;
  return { best: all.slice(0, cut), others: all.slice(cut), advised };
}

/** Above 0 it can be recommended. A rough order is enough: the player decides. */
function worthOf(company: Company, option: RescueOption): number {
  switch (option.kind) {
    // One badly paid job brings enough for a new start and takes nothing away.
    case 'contract':
      return 100;
    case 'aunt':
      return 90;
    case 'bet':
      return 80;
    case 'early':
      return 70;
    case 'sell': {
      const building = company.buildings.find(({ id }) => id === option.building);
      if (!building || isOnlyHall(company, building)) return -100;
      const enough = company.money + option.gain >= 0 ? 20 : 0;
      return Math.min(option.gain, 4) * 5 + enough - (DEAR.includes(building.kind) ? 45 : 0);
    }
    case 'let-go': {
      // Without a hall there is nothing to assemble, and idle people cost the same as busy ones.
      const idle = workload(company, option.team) === 0;
      const alone = company.teams[option.team].size === 0;
      const needed = option.team === 'assembly' && levelOf(company, 'hall') > 0;
      return option.saves * 100 + (idle ? 5 : -5) - (alone || needed ? 15 : 0);
    }
  }
}
