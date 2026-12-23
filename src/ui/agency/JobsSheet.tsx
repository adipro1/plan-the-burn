import { findMission } from '../../data/company/missions.ts';
import { ADVANCE, openOffers, progress, sign } from '../../game/company/contracts.ts';
import { MILESTONE, openJobs } from '../../game/company/guide.ts';
import { knows } from '../../game/company/research.ts';
import type { Contract } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, clientName, missionText, technologyText } from '../../text/agency.ts';
import { million, pay } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { jobName } from './names.ts';
import { Patch } from './Patch.tsx';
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
    <Sheet icon="jobs" title={agencyText.screens.jobs}>
      {signed.length > 0 && (
        <>
          <Heading>{text.signed}</Heading>
          <ul>
            {signed.map((contract) => {
              const { done, needed } = progress(company, findMission(contract.mission));
              const left = (contract.deadline ?? company.day) - company.day;
              return (
                <Row key={contract.id}>
                  <div className="flex items-center gap-4">
                    <Patch mission={contract.mission} />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-medium">{jobName(contract)}</p>
                      <p className={left < 0 ? 'text-danger' : 'text-muted'}>
                        {needed > 1 && `${text.progress(done, needed)}, `}
                        {text.left(left)}
                      </p>
                    </div>
                    {waiting.includes(contract) ? (
                      <MainButton onClick={() => open('craft', { designing: contract.id })}>
                        {text.design}
                      </MainButton>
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
                <div className="flex gap-4">
                  <Patch mission={contract.mission} />
                  <div className="flex-1">
                    <p className="flex justify-between gap-4 text-lg font-medium">
                      <span>{missionText(contract.mission).name}</span>
                      <span className="text-foil">{million(contract.pay)}</span>
                    </p>
                    {contract.mission === MILESTONE && <p>{text.goalText}</p>}
                    <p className="text-sm text-muted">
                      {text.missing(
                        missing(contract)
                          .map((one) => technologyText(one).name.toLowerCase())
                          .join(', '),
                      )}
                    </p>
                  </div>
                </div>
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
      <div className="flex gap-4">
        <Patch mission={contract.mission} size={72} />
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-3 text-lg font-medium">
            <span>{name}</span>
            <span className="text-xl text-foil">{million(contract.pay)}</span>
          </p>
          <p className="text-sm text-muted">{clientName(contract.client)}</p>
          <p className="mt-1">{about}</p>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4">
        <p className="text-sm text-muted">
          {(mission.flights > 1 ? text.each : text.pay)(
            million(contract.pay * ADVANCE),
            million((contract.pay * (1 - ADVANCE)) / mission.flights),
          )}
          <span className="block">{text.days(contract.days)}</span>
        </p>
        <Small onClick={() => doIt(sign(contract.id))}>{text.sign}</Small>
      </div>
      {mission.ownIncome !== null && <p>{text.keeps(pay(mission.ownIncome))}</p>}
    </Row>
  );
}
