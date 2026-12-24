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
  return contract ? withPlace(contract, craft.leg) : nameOf(company, craft);
}

/** The great job has a satellite for each of three places. */
export function placeName({ mission }: Contract, leg: number | undefined): string | undefined {
  const key = leg === undefined ? undefined : findMission(mission).legs?.[leg]?.key;
  return key === undefined ? undefined : legText[key]?.name.toLowerCase();
}

/** The place belongs to the name, because the client is the same for all three. */
function withPlace(contract: Contract, leg: number | undefined): string {
  const place = placeName(contract, leg);
  return place === undefined ? jobName(contract) : `${jobName(contract)}, ${place}`;
}

/** A satellite that nobody has begun yet: its job, and the next place that has none. */
export const nextName = (company: Company, contract: Contract): string =>
  withPlace(contract, legOf(company, contract));
