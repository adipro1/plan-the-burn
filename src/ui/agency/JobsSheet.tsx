import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { ADVANCE, openOffers, progress, sign } from '../../game/company/contracts.ts';
import { MILESTONE, openJobs } from '../../game/company/guide.ts';
import { knows } from '../../game/company/research.ts';
import type { Contract } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, clientName, missionText, technologyText } from '../../text/agency.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { Facts, Heading, Row, Sheet, useCompany } from './parts.tsx';

const text = agencyText.jobs;

export function JobsSheet() {
  const company = useCompany();
  const offers = openOffers(company);
  const signed = company.contracts.filter((contract) => contract.stage === 'signed');
  const ready = (contract: Contract) =>
    findMission(contract.mission).technologies.every((one) => knows(company, one));
  const best = signed.length === 0 ? offers.find(ready) : undefined;
  const waiting = openJobs(company);
  return (
    <Sheet title={agencyText.screens.jobs}>
      {company.reports.length > 0 && <Goal />}
      {signed.length > 0 && (
        <>
          <Heading>{text.signed}</Heading>
          <ul>
            {signed.map((contract) => {
              const mission = findMission(contract.mission);
              const { done, needed } = progress(company, mission);
              const { name } = missionText(contract.mission);
              const left = (contract.deadline ?? company.day) - company.day;
              return (
                <Row key={contract.id}>
                  <p className="flex justify-between gap-4">
                    <span className="font-medium">{name}</span>
                    <span className={left < 0 ? 'text-danger' : 'text-muted'}>
                      {text.left(left)}
                    </span>
                  </p>
                  <p className="text-muted">
                    {clientName(contract.client)}
                    {needed > 1 && `. ${text.progress(done, needed)}`}
                  </p>
                  <div className="mt-3">
                    {waiting.includes(contract) ? (
                      <SideButton onClick={() => open('craft', { designing: contract.id })}>
                        {text.design}
                      </SideButton>
                    ) : (
                      <p>{text.working}</p>
                    )}
                  </div>
                </Row>
              );
            })}
          </ul>
        </>
      )}
      <Heading>{text.offers}</Heading>
      {offers.length === 0 && <p className="text-muted">{text.none}</p>}
      <ul>
        {offers.map((contract) => (
          <Offer
            key={contract.id}
            contract={contract}
            possible={ready(contract)}
            best={contract === best}
          />
        ))}
      </ul>
    </Sheet>
  );
}

function Offer({
  contract,
  possible,
  best,
}: {
  contract: Contract;
  possible: boolean;
  best: boolean;
}) {
  const company = useCompany();
  const mission = findMission(contract.mission);
  const { name, text: about } = missionText(contract.mission);
  const missing = mission.technologies.filter((one) => !knows(company, one));
  const accept = () => doIt(sign(contract.id));
  return (
    <Row>
      <p className="text-lg font-medium">{name}</p>
      <p className="text-muted">{clientName(contract.client)}</p>
      <p className="mt-2">{about}</p>
      <Facts
        list={[
          [text.pay, `${million(contract.pay)}, ${text.now(million(contract.pay * ADVANCE))}`],
          [text.time, text.days(contract.days)],
          [text.needs, mission.equipment.map((one) => text.equipment[one] ?? one).join(', ')],
        ]}
      />
      {mission.flights > 1 && <p className="mt-2">{text.three}</p>}
      {mission.ownIncome !== null && (
        <p className="mt-2">{text.keeps(million(mission.ownIncome))}</p>
      )}
      {possible ? (
        <div className="mt-3">
          {best ? (
            <MainButton onClick={accept}>{text.sign}</MainButton>
          ) : (
            <SideButton onClick={accept}>{text.sign}</SideButton>
          )}
        </div>
      ) : (
        <p className="mt-2 text-muted">
          {text.missing(missing.map((one) => technologyText(one).name).join(', '))}
        </p>
      )}
    </Row>
  );
}

/** What is still missing for the milestone of the chapter. */
function Goal() {
  const company = useCompany();
  const mission = findMission(MILESTONE);
  const known = mission.technologies.filter((one) => knows(company, one)).length;
  const { done, needed } = progress(company, mission);
  const steps = [
    [text.goalSteps.first, company.achieved.includes(FIRST_MISSION) ? 1 : 0, 1],
    [text.goalSteps.technologies, known, mission.technologies.length],
    [text.goalSteps.flights, done, needed],
  ] as const;
  return (
    <>
      <Heading>{text.goal}</Heading>
      <p>{text.goalText}</p>
      <Facts
        list={steps.map(([name, have, wanted]) => [name, `${String(have)} / ${String(wanted)}`])}
      />
    </>
  );
}
