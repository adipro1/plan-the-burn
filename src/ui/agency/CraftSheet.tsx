import { useState } from 'react';
import { openJobs } from '../../game/company/guide.ts';
import { launch, launchOffer } from '../../game/company/flight.ts';
import { levelOf } from '../../game/company/land.ts';
import { TIRED } from '../../game/company/people.ts';
import type { Craft, TestKind } from '../../game/company/state.ts';
import {
  assignCraft,
  nameOf,
  runTest,
  successRange,
  testOffer,
  TESTS,
} from '../../game/company/workshop.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { agencyText, missionText, refusalText, testText } from '../../text/agency.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { million, percent } from '../format.ts';
import { Designer } from './Designer.tsx';
import { Heading, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.craft;

const whole = (share: number) => percent(Math.round(share * 100) / 100);

export function CraftSheet() {
  const company = useCompany();
  const designing = useAgency((s) => s.designing);
  const jobs = openJobs(company);
  const contract = jobs.find((one) => one.id === designing);
  if (contract && levelOf(company, 'hall') > 0)
    return <Designer key={contract.id} contract={contract} />;
  const crafts = company.crafts.filter((craft) => craft.stage !== 'gone');
  const hall = company.buildings.some((one) => one.kind === 'hall');
  const signed = company.contracts.some((one) => one.stage === 'signed');
  return (
    <Sheet title={agencyText.screens.craft}>
      {levelOf(company, 'hall') === 0 && <p>{hall ? text.waitHall : text.noHall}</p>}
      {!signed && crafts.length === 0 && <p className="mt-2">{text.noJob}</p>}
      {crafts.length > 0 && (
        <>
          <Heading>{text.now}</Heading>
          <ul>
            {crafts.map((craft) => (
              <Row key={craft.id}>
                <OneCraft craft={craft} />
              </Row>
            ))}
          </ul>
        </>
      )}
      {jobs.length > 0 && levelOf(company, 'hall') > 0 && (
        <>
          <Heading>{text.open}</Heading>
          <ul>
            {jobs.map((job, i) => (
              <Row key={job.id}>
                <div className="flex items-center justify-between gap-4">
                  <span>{missionText(job.mission).name}</span>
                  {i === 0 && crafts.length === 0 ? (
                    <MainButton onClick={() => open('craft', { designing: job.id })}>
                      {text.design}
                    </MainButton>
                  ) : (
                    <SideButton onClick={() => open('craft', { designing: job.id })}>
                      {text.design}
                    </SideButton>
                  )}
                </div>
              </Row>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}

function OneCraft({ craft }: { craft: Craft }) {
  const company = useCompany();
  const [insured, setInsured] = useState(false);
  const contract = company.contracts.find((one) => one.id === craft.contract);
  const design = company.designs.find((one) => one.id === craft.design);
  const [low, high] = successRange(company, craft);
  const offer = launchOffer(company, craft);
  const tests = (Object.keys(TESTS) as TestKind[]).filter(
    (test) => testOffer(company, craft, test) !== 'nothing-to-fire',
  );
  return (
    <>
      <p className="flex justify-between gap-4">
        <span className="text-lg font-medium">{nameOf(company, craft)}</span>
        <span>{text.stages[craft.stage]}</span>
      </p>
      <p className="text-muted">{contract ? missionText(contract.mission).name : ''}</p>
      {craft.stage !== 'ready' && (
        <p className="mt-1">
          {craft.until === null ? text.unknown : text.until(craft.until - company.day)}
        </p>
      )}
      <p className="mt-2 flex justify-between gap-4">
        <span>{text.chance}</span>
        <span>{text.range(whole(low), whole(high))}</span>
      </p>
      {craft.stage === 'assembly' && company.teams.assembly.tired >= TIRED && (
        <p className="text-danger">{agencyText.people.tired}</p>
      )}
      <p className="text-sm text-muted">{text.flown(design?.flown ?? 0)}</p>
      {craft.contract === null &&
        openJobs(company).map((job) => (
          <div key={job.id} className="mt-2">
            <Small onClick={() => doIt(assignCraft(craft.id, job.id))}>
              {missionText(job.mission).name}
            </Small>
          </div>
        ))}
      {craft.stage === 'ready' && (
        <>
          <h3 className="mt-5 font-medium">{text.testWhy}</h3>
          <ul>
            {tests.map((test) => {
              const possible = testOffer(company, craft, test);
              const { name, text: about } = testText(test);
              return (
                <li key={test} className="mt-2 flex items-start justify-between gap-4">
                  <div>
                    <p>{name}</p>
                    <p className="text-sm text-muted">
                      {about}{' '}
                      {typeof possible === 'string' &&
                        !craft.tests.includes(test) &&
                        refusalText(possible)}
                      {typeof possible !== 'string' &&
                        !craft.tests.includes(test) &&
                        `${text.test(million(possible.price), possible.days)}${possible.rented ? `, ${text.rented}` : ''}`}
                    </p>
                  </div>
                  {craft.tests.includes(test) ? (
                    <span className="text-muted">{text.tested}</span>
                  ) : typeof possible === 'string' ? null : (
                    <Small onClick={() => doIt(runTest(craft.id, test))}>{text.run}</Small>
                  )}
                </li>
              );
            })}
          </ul>
          <label className="mt-5 flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="tick mt-1"
              checked={insured}
              onChange={(event) => setInsured(event.target.checked)}
            />
            <span>{text.insure(million(offer.insurance), million(offer.payout))}</span>
          </label>
          <div className="mt-4">
            <MainButton onClick={() => doIt(launch(craft.id, { insured }))}>
              {text.launch(million(offer.launch + offer.control + (insured ? offer.insurance : 0)))}
            </MainButton>
            <p className="mt-2 text-sm text-muted">{text.rocket(offer.day - company.day)}</p>
          </div>
        </>
      )}
    </>
  );
}
