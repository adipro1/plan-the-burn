import { missionText } from '../../text/agency.ts';
import { sameDesign, saveDesign } from '../../game/company/design.ts';
import type { Plan } from '../../game/company/design.ts';
import type { Change } from '../../game/company/engine.ts';
import { itemInfo, priceOf } from '../../game/company/shop.ts';
import type { Company, Contract, Supplier } from '../../game/company/state.ts';
import { startCraft } from '../../game/company/workshop.ts';

/** Orders a satellite. A design that is already known is used again, so that it counts as proven. */
export const buildDesign =
  (plan: Plan, name: string, contract: number, supplier: Supplier): Change =>
  (company) => {
    let id = company.designs.find((design) => sameDesign(design, plan))?.id;
    if (id === undefined) {
      const why = saveDesign(name, plan.body, plan.parts)(company);
      if (why) return why;
      id = company.designs.at(-1)?.id ?? 0;
    }
    return startCraft(id, contract, supplier)(company);
  };

export function freshName(company: Company, contract: Contract): string {
  const mission = missionText(contract.mission).name;
  const taken = new Set(company.designs.map((design) => design.name));
  let n = 1;
  while (taken.has(`${mission} ${String(n)}`)) n += 1;
  return `${mission} ${String(n)}`;
}

/** What still has to be bought from a supplier, less what is already in the store. */
export function priceOfPlan(company: Company, plan: Plan, supplier: Supplier) {
  const loose = company.stock.filter((item) => item.craft === null).map((item) => item.part);
  let [total, stored] = [0, 0];
  for (const key of [plan.body, ...Object.values(plan.parts)]) {
    const at = loose.indexOf(key);
    if (at >= 0) {
      loose.splice(at, 1);
      stored += 1;
    } else if (itemInfo(key)) total += priceOf(key, supplier);
  }
  return { total, stored };
}
