import { findMission } from '../../data/company/missions.ts';
import { ADVANCE, openOffers, progress, sign } from '../../game/company/contracts.ts';
import { MILESTONE, openJobs } from '../../game/company/guide.ts';
import { knows } from '../../game/company/research.ts';
import type { Contract } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, clientName, missionText, technologyText } from '../../text/agency.ts';
import { million, pay } from '../format.ts';
import { jobName } from './names.ts';
import { Heading, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.jobs;

export function JobsSheet() {
  const company = useCompany();
  const offers = openOffers(company);
  const signed = company.contracts.filter((contract) => contract.stage === 'signed');
  const missing = (contract: Contract) =>
    findMission(contract.mission).technologies.filter((one) => !knows(company, one));
  const possible = offers.filter((contract) => missing(contract).length === 0);
  const later = offers.filter((contract) => missing(contract).length > 0);
  const waiting = openJobs(company);
  return (
    <Sheet title={agencyText.screens.jobs}>
      {signed.length > 0 && (
        <>
          <Heading>{text.signed}</Heading>
          <ul>
            {signed.map((contract) => {
              const { done, needed } = progress(company, findMission(contract.mission));
              const left = (contract.deadline ?? company.day) - company.day;
              return (
                <Row key={contract.id}>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-lg font-medium">{jobName(contract)}</p>
                      <p className={left < 0 ? 'text-danger' : 'text-muted'}>
                        {needed > 1 && `${text.progress(done, needed)}, `}
                        {text.left(left)}
                      </p>
                    </div>
                    {waiting.includes(contract) ? (
                      <Small onClick={() => open('craft', { designing: contract.id })}>
                        {text.design}
                      </Small>
                    ) : (
                      <p className="text-muted">{text.working}</p>
                    )}
                  </div>
                </Row>
              );
            })}
          </ul>
        </>
      )}
      <Heading>{text.offers}</Heading>
      {possible.length === 0 && <p>{text.none}</p>}
      <ul>
        {possible.map((contract) => (
          <Offer key={contract.id} contract={contract} />
        ))}
      </ul>
      {later.length > 0 && (
        <>
          <Heading>{text.later}</Heading>
          <ul>
            {later.map((contract) => (
              <Row key={contract.id}>
                <p className="flex justify-between gap-4 font-medium">
                  <span>{missionText(contract.mission).name}</span>
                  <span>{million(contract.pay)}</span>
                </p>
                {contract.mission === MILESTONE && <p>{text.goalText}</p>}
                <p className="text-muted">
                  {text.missing(
                    missing(contract)
                      .map((one) => technologyText(one).name.toLowerCase())
                      .join(', '),
                  )}
                </p>
              </Row>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}

function Offer({ contract }: { contract: Contract }) {
  const mission = findMission(contract.mission);
  const { name, text: about } = missionText(contract.mission);
  return (
    <Row>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-lg font-medium">{name}</p>
          <p className="text-muted">{clientName(contract.client)}</p>
        </div>
        <Small onClick={() => doIt(sign(contract.id))}>{text.sign}</Small>
      </div>
      <p className="mt-2">{about}</p>
      <p className="mt-2 flex justify-between gap-4 font-medium">
        <span>
          {(mission.flights > 1 ? text.each : text.pay)(
            million(contract.pay * ADVANCE),
            million((contract.pay * (1 - ADVANCE)) / mission.flights),
          )}
        </span>
        <span className="shrink-0 font-normal text-muted">{text.days(contract.days)}</span>
      </p>
      {mission.ownIncome !== null && <p>{text.keeps(pay(mission.ownIncome))}</p>}
    </Row>
  );
}
