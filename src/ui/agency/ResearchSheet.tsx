import { findMission } from '../../data/company/missions.ts';
import { LAST_CHAPTER, TECHNOLOGIES } from '../../data/company/technologies.ts';
import { MILESTONE } from '../../game/company/guide.ts';
import { people, strength } from '../../game/company/people.ts';
import {
  daysLeft,
  isRunning,
  knows,
  startResearch,
  stopResearch,
} from '../../game/company/research.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText, technologyText } from '../../text/agency.ts';
import { pay } from '../format.ts';
import { Bar, Heading, More, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.research;

function Ideas({ keys }: { keys: string[] }) {
  return (
    <ul>
      {keys.map((key) => (
        <Idea key={key} technology={key} />
      ))}
    </ul>
  );
}

export function ResearchSheet() {
  const company = useCompany();
  const needed = findMission(MILESTONE).technologies;
  const all = Object.keys(TECHNOLOGIES).filter(
    (key) => (TECHNOLOGIES[key]?.chapter ?? 9) <= LAST_CHAPTER,
  );
  const running = all.filter((key) => isRunning(company, key));
  const open = all.filter((key) => !running.includes(key) && !knows(company, key));
  const next = open.filter((key) => needed.includes(key));
  const others = open.filter((key) => !needed.includes(key));
  const known = all.filter((key) => knows(company, key));
  return (
    <Sheet title={agencyText.screens.research}>
      {running.length > 0 && (
        <>
          <Heading>{text.now}</Heading>
          <Ideas keys={running} />
        </>
      )}
      {next.length > 0 && (
        <>
          <Heading>{text.needed}</Heading>
          <Ideas keys={next} />
        </>
      )}
      {others.length > 0 &&
        (next.length > 0 ? (
          <More label={text.others}>
            <Ideas keys={others} />
          </More>
        ) : (
          <>
            <Heading>{text.others}</Heading>
            <Ideas keys={others} />
          </>
        ))}
      {known.length > 0 && (
        <>
          <Heading>{text.known}</Heading>
          <p>{known.map((key) => technologyText(key).name).join(', ')}</p>
        </>
      )}
    </Sheet>
  );
}

function Idea({ technology: key }: { technology: string }) {
  const company = useCompany();
  const info = TECHNOLOGIES[key];
  if (!info) return null;
  const { name, text: about } = technologyText(key);
  const project = company.research.find((one) => one.technology === key);
  const running = isRunning(company, key);
  const few = people(company, 'research') < info.scientists;
  const days = Math.ceil(
    ((project?.needed ?? info.work) - (project?.done ?? 0)) / (4 * strength(company, 'research')),
  );
  return (
    <Row>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-lg font-medium">{name}</p>
          <p>{about}</p>
          <p className="text-muted">
            {running
              ? text.left(daysLeft(company, key))
              : few
                ? text.few(info.scientists)
                : text.price(days, pay(info.monthly))}
          </p>
        </div>
        {running ? (
          <Small onClick={() => doIt(stopResearch(key))}>{text.stop}</Small>
        ) : (
          <Small disabled={few} onClick={() => doIt(startResearch(key))}>
            {text.start}
          </Small>
        )}
      </div>
      {running && project && (
        <Bar
          label={name}
          value={project.done}
          mark={project.needed}
          most={project.needed}
          bad={false}
        />
      )}
    </Row>
  );
}
