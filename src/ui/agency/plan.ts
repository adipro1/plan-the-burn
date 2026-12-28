import { missionText } from '../../text/agency.ts';
import { sameDesign, saveDesign } from '../../game/company/design.ts';
import type { Plan } from '../../game/company/design.ts';
import type { Change } from '../../game/company/engine.ts';
import { priceOf, supplierOf, daysOf } from '../../game/company/shop.ts';
import type { Suppliers } from '../../game/company/shop.ts';
import type { Company, Contract } from '../../game/company/state.ts';
import { startCraft } from '../../game/company/workshop.ts';

/** Orders a satellite. A design that is already known is used again, so that it counts as proven. */
export const buildDesign =
  (plan: Plan, name: string, contract: number, suppliers: Suppliers): Change =>
  (company) => {
    let id = company.designs.find((design) => sameDesign(design, plan))?.id;
    if (id === undefined) {
      const why = saveDesign(name, plan.body, plan.parts)(company);
      if (why) return why;
      id = company.designs.at(-1)?.id ?? 0;
    }
    return startCraft(id, contract, suppliers)(company);
  };

export function freshName(company: Company, contract: Contract): string {
  const mission = missionText(contract.mission).name;
  const taken = new Set(company.designs.map((design) => design.name));
  let n = 1;
  while (taken.has(`${mission} ${String(n)}`)) n += 1;
  return `${mission} ${String(n)}`;
}

/** What still has to be bought, less what is already in the store, and when the last part comes. */
export function priceOfPlan(company: Company, plan: Plan, suppliers: Suppliers) {
  const loose = company.stock.filter((item) => item.craft === null).map((item) => item.part);
  let [total, stored, days] = [0, 0, 0];
  for (const [spot, key] of [['body', plan.body], ...Object.entries(plan.parts)] as const) {
    const at = loose.indexOf(key);
    if (at >= 0) {
      loose.splice(at, 1);
      stored += 1;
      continue;
    }
    const supplier = supplierOf(suppliers, spot);
    total += priceOf(key, supplier, company);
    days = Math.max(days, daysOf(supplier, company));
  }
  return { total, stored, days };
}
