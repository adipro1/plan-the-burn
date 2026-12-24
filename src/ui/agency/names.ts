import { findMission } from '../../data/company/missions.ts';
import { legOf } from '../../game/company/contracts.ts';
import type { Company, Contract, Craft } from '../../game/company/state.ts';
import { nameOf } from '../../game/company/workshop.ts';
import { agencyText, clientName, missionText } from '../../text/agency.ts';
import { legText } from '../../text/jobs.ts';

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
  if (!contract) return nameOf(company, craft);
  return craft.leg === undefined
    ? jobName(contract)
    : `${jobName(contract)}${placeOf(contract, craft.leg)}`;
}

/** The great job has a satellite for each of three places, so the place belongs to the name. */
const placeOf = ({ mission }: Contract, leg: number): string => {
  const key = findMission(mission).legs?.[leg]?.key;
  const name = key === undefined ? undefined : legText[key]?.name;
  return name === undefined ? '' : `, ${name.toLowerCase()}`;
};

/** A satellite that nobody has begun yet: its job, and the next place that has none. */
export const nextName = (company: Company, contract: Contract): string =>
  `${jobName(contract)}${placeOf(contract, legOf(company, contract))}`;
