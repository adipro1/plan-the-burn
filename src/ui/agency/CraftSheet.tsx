import { builtBefore } from '../../game/company/draft.ts';
import { openJobs } from '../../game/company/guide.ts';
import { levelOf } from '../../game/company/land.ts';
import { TIRED } from '../../game/company/people.ts';
import type { Craft } from '../../game/company/state.ts';
import { assignCraft, successRange } from '../../game/company/workshop.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, missionText } from '../../text/agency.ts';
import { workshopText } from '../../text/workshop.ts';
import { percent } from '../format.ts';
import { craftName, nextName } from './names.ts';
import { Patch } from './Patch.tsx';
import { LevelTag } from './Standing.tsx';
import { Heading, Row, Sheet, Small, useCompany, WorkBar } from './parts.tsx';

const text = agencyText.craft;
const words = workshopText.list;
const whole = (share: number) => percent(Math.round(share * 100) / 100);

/** What is in the making. Building and testing happen in the workshop itself. */
export function CraftSheet() {
  const company = useCompany();
  const jobs = levelOf(company, 'hall') > 0 ? openJobs(company) : [];
  const crafts = company.crafts
    .filter((craft) => craft.stage !== 'gone')
    .toSorted((x, y) => Number(y.stage === 'ready') - Number(x.stage === 'ready'));
  return (
    <Sheet icon="craft" beside={<LevelTag kind="hall" />} title={agencyText.screens.craft}>
      {jobs.length === 0 && crafts.length === 0 && <p>{text.none}</p>}
      <ul>
        {crafts.map((craft) => (
          <Row key={craft.id}>
            <OneCraft craft={craft} />
          </Row>
        ))}
      </ul>
      {jobs.length > 0 && (
        <>
          <Heading>{words.open}</Heading>
          <ul>
            {jobs.map((job) => (
              <Row key={job.id}>
                <div className="flex items-center gap-3">
                  <Patch mission={job.mission} size={44} />
                  <span className="min-w-0 flex-1 font-medium">{nextName(company, job)}</span>
                  <Small onClick={() => open('craft', { designing: job.id })}>
                    {builtBefore(company, job) ? words.again : words.build}
                  </Small>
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
  const left = craft.until === null ? null : craft.until - company.day;
  const contract = company.contracts.find((one) => one.id === craft.contract);
  const [low, high] = successRange(company, craft);
  return (
    <>
      <div className="flex items-center gap-3">
        {contract && <Patch mission={contract.mission} size={44} />}
        <div className="min-w-0 flex-1">
          <p className="font-medium">{craftName(company, craft)}</p>
          <p className="text-muted">
            {craft.stage === 'ready'
              ? `${text.chance}: ${whole((low + high) / 2)}`
              : craft.stage === 'parts' && left === null
                ? text.unknown
                : text.stages[craft.stage]}
            {craft.stage !== 'ready' && left !== null && `, ${text.left(left)}`}
          </p>
        </div>
        {craft.stage === 'ready' && (
          <Small onClick={() => open('craft', { bench: craft.id })}>{words.ready}</Small>
        )}
      </div>
      {craft.stage !== 'ready' && craft.until !== null && (
        <WorkBar name={`${String(craft.id)} ${craft.stage}`} until={craft.until} />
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
    </>
  );
}
