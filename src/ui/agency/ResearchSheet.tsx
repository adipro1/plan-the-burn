import { findMission } from '../../data/company/missions.ts';
import { LAST_CHAPTER, TECHNOLOGIES } from '../../data/company/technologies.ts';
import { MILESTONE } from '../../game/company/guide.ts';
import { levelOf } from '../../game/company/land.ts';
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
import { million } from '../format.ts';
import { Bar, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.research;

export function ResearchSheet() {
  const company = useCompany();
  const needed = findMission(MILESTONE).technologies;
  const open = Object.entries(TECHNOLOGIES).filter(([, info]) => info.chapter <= LAST_CHAPTER);
  const order = (key: string) =>
    isRunning(company, key) ? 0 : knows(company, key) ? 3 : needed.includes(key) ? 1 : 2;
  const list = open.toSorted(([one], [other]) => order(one) - order(other));
  const have = people(company, 'research');
  const daily = 4 * strength(company, 'research');
  return (
    <Sheet title={agencyText.screens.research}>
      {levelOf(company, 'lab') === 0 && <p className="mb-4">{text.noLab}</p>}
      <ul>
        {list.map(([key, info]) => {
          const { name, text: about } = technologyText(key);
          const project = company.research.find((one) => one.technology === key);
          const running = isRunning(company, key);
          const known = knows(company, key);
          const rest = info.work - (project?.done ?? 0);
          return (
            <Row key={key}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className={known ? 'text-muted' : 'font-medium'}>{name}</p>
                  <p className="text-muted">{about}</p>
                  {needed.includes(key) && !known && <p className="mt-1">{text.needed}</p>}
                  {!known && (
                    <p className="mt-1 text-sm text-muted">
                      {`${text.scientists(info.scientists, have)}, ${text.month(million(info.monthly))}`}
                      {!running && daily > 0 && `, ${text.about(Math.ceil(rest / daily))}`}
                    </p>
                  )}
                </div>
                {known ? (
                  <span className="text-muted">{text.known}</span>
                ) : running ? (
                  <Small onClick={() => doIt(stopResearch(key))}>{text.stop}</Small>
                ) : (
                  <Small onClick={() => doIt(startResearch(key))}>{text.start}</Small>
                )}
              </div>
              {project && !known && (
                <Bar
                  label={name}
                  value={project.done}
                  mark={project.needed}
                  most={project.needed}
                  bad={false}
                />
              )}
              {running && <p className="mt-2">{text.left(daysLeft(company, key))}</p>}
            </Row>
          );
        })}
      </ul>
    </Sheet>
  );
}
