import { findMission } from '../../data/company/missions.ts';
import type { Company, Contract, Craft } from '../../game/company/state.ts';
import { nameOf } from '../../game/company/workshop.ts';
import { agencyText, clientName, missionText } from '../../text/agency.ts';

/** Small jobs come again and again, so their client belongs to the name. */
export function jobName({ mission, client }: Contract): string {
  const { name } = missionText(mission);
  return findMission(mission).type === 'small'
    ? agencyText.jobs.for(name, clientName(client))
    : name;
}

/** A satellite is named after its job, whatever the design is called. */
export function craftName(company: Company, craft: Craft): string {
  const contract = company.contracts.find((one) => one.id === craft.contract);
  return contract ? jobName(contract) : nameOf(company, craft);
}
