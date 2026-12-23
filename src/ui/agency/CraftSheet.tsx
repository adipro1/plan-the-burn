import { useState } from 'react';
import { openJobs } from '../../game/company/guide.ts';
import { launch, launchOffer } from '../../game/company/flight.ts';
import { levelOf } from '../../game/company/land.ts';
import { TIRED } from '../../game/company/people.ts';
import type { Craft, TestKind } from '../../game/company/state.ts';
import {
  assignCraft,
  runTest,
  successRange,
  testOffer,
  TESTS,
} from '../../game/company/workshop.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { agencyText, missionText, testText } from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';
import { million, percent } from '../format.ts';
import { Designer } from './Designer.tsx';
import { craftName, jobName } from './names.ts';
import { Heading, Row, Sheet, Small, useCompany, WorkBar } from './parts.tsx';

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
  return (
    <Sheet icon="craft" title={agencyText.screens.craft}>
      {jobs.length === 0 && crafts.length === 0 && <p>{text.none}</p>}
      <ul>
        {crafts
          .toSorted((x, y) => Number(y.stage === 'ready') - Number(x.stage === 'ready'))
          .map((craft) => (
            <Row key={craft.id}>
              <OneCraft craft={craft} />
            </Row>
          ))}
      </ul>
      {jobs.length > 0 && levelOf(company, 'hall') > 0 && (
        <>
          <Heading>{text.open}</Heading>
          <ul>
            {jobs.map((job) => (
              <Row key={job.id}>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-lg font-medium">{jobName(job)}</span>
                  <Small onClick={() => open('craft', { designing: job.id })}>{text.design}</Small>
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
  const [low, high] = successRange(company, craft);
  const offer = launchOffer(company, craft);
  // Tests that only a test centre can do are shown once there is one.
  const tests = (Object.keys(TESTS) as TestKind[])
    .map((test) => ({ test, possible: testOffer(company, craft, test) }))
    .filter(({ possible }) => typeof possible !== 'string');
  const left = craft.until === null ? null : craft.until - company.day;
  return (
    <>
      <p className="text-lg font-medium">{craftName(company, craft)}</p>
      <p className="flex justify-between gap-4 text-muted">
        <span>
          {craft.stage === 'parts' && left === null ? text.unknown : text.stages[craft.stage]}
        </span>
        {craft.stage !== 'ready' && left !== null && <span>{text.left(left)}</span>}
      </p>
      {craft.stage !== 'ready' && left !== null && (
        <WorkBar name={`${String(craft.id)} ${craft.stage}`} left={left} />
      )}
      {craft.stage === 'assembly' && company.teams.assembly.tired >= TIRED && (
        <p className="mt-2 text-danger">{agencyText.people.busy}</p>
      )}
      {craft.contract === null &&
        openJobs(company).map((job) => (
          <div key={job.id} className="mt-3 flex items-center justify-between">
            {text.use}
            <Small onClick={() => doIt(assignCraft(craft.id, job.id))}>
              {missionText(job.mission).name}
            </Small>
          </div>
        ))}
      {craft.stage === 'ready' && (
        <>
          <p className="mt-3 flex items-baseline justify-between gap-4">
            <span>{text.chance}</span>
            <span className="text-xl font-medium">{text.about(whole((low + high) / 2))}</span>
          </p>
          <h3 className="mt-5 font-medium">{text.testWhy}</h3>
          <ul>
            {tests.map(({ test, possible }) => (
              <li key={test} className="mt-2 flex items-center justify-between gap-4">
                <div>
                  <p>{testText(test).name}</p>
                  <p>{text.testFinds[test]}</p>
                  <p className="text-muted">
                    {typeof possible !== 'string' &&
                      text.test(million(possible.price), possible.days)}
                  </p>
                </div>
                {craft.tests.includes(test) ? (
                  <span className="text-muted">{text.tested}</span>
                ) : (
                  <Small onClick={() => doIt(runTest(craft.id, test)) && open(null)}>
                    {text.run}
                  </Small>
                )}
              </li>
            ))}
          </ul>
          <label className="mt-5 flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="tick mt-0.5"
              checked={insured}
              onChange={(event) => setInsured(event.target.checked)}
            />
            <span>{text.insure(million(offer.insurance), million(offer.payout))}</span>
          </label>
          <div className="mt-5">
            <MainButton onClick={() => doIt(launch(craft.id, { insured })) && open(null)}>
              {text.launch(million(offer.launch + offer.control + (insured ? offer.insurance : 0)))}
            </MainButton>
          </div>
        </>
      )}
    </>
  );
}
