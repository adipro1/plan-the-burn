import { useEffect } from 'react';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import { finishedRocket, openJobs } from '../../game/company/guide.ts';
import { flightStep } from '../../game/company/way.ts';
import { goalOfNotice } from '../../game/company/journey.ts';
import { people } from '../../game/company/people.ts';
import { canStart, runningProjects } from '../../game/company/research.ts';
import { chapterOf } from '../../game/company/rocket/hangar.ts';
import type { BuildingKind, Company, Level, Notice } from '../../game/company/state.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText, buildingText, stepText } from '../../text/agency.ts';
import { levelText as text } from '../../text/levels.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Sign } from '../workshop/pieces.tsx';
import { sendOff } from './carry.ts';
import { play } from './effects.ts';
import { noDesk, winsOfLevel } from './growth.ts';
import { GoalReached } from './JourneyMark.tsx';
import { BuildingPicture } from './Standing.tsx';
import { actionOf, useCompany } from './parts.tsx';

/** The new pip fills when the picture has changed, ms. It is the same time as in the styles. */
const FILLS = 900;

/** The builders are done: the building as it was and as it is now, and what it is good for. */
export function Finished({
  notice,
  onClose: closeCard,
}: {
  notice: Notice;
  /** `goOn`: the player has nothing to do with it now. */
  onClose: (goOn: boolean) => void;
}) {
  const onClose = (goOn: boolean) => {
    sendOff();
    closeCard(goOn);
  };
  const company = useCompany();
  const kind = String(notice.values['building']) as BuildingKind;
  const level = Math.min(3, Math.max(1, Number(notice.values['level'] ?? 1))) as Level;
  const { name: full, text: about } = buildingText(kind);
  const name = text.short[kind] ?? full;
  const title = level > 1 ? text.larger(name) : text.opened(name);
  const use = useOf(company, kind);
  const goal = goalOfNotice(company, notice);
  useEffect(() => {
    play('stamp');
    if (level === 1) return undefined;
    const timer = setTimeout(() => play('right'), FILLS);
    return () => clearTimeout(timer);
  }, [level]);
  return (
    <dialog open aria-label={title} className="guide finished land-sheet pops">
      <div className="finished-picture">
        {level > 1 && <BuildingPicture kind={kind} level={level - 1} />}
        <BuildingPicture kind={kind} level={level} />
      </div>
      <div className="finished-words">
        <p className="finished-level">
          <span className="pips" aria-hidden="true">
            {[1, 2, 3].map((one) => (
              <i
                key={one}
                data-on={one < level || undefined}
                data-new={one === level || undefined}
              />
            ))}
          </span>
          {text.tag(level)}
        </p>
        <h1 className="text-2xl">{title}</h1>
        {level === 1 ? (
          <p className="mt-2">{about}</p>
        ) : (
          <ul className="finished-wins">
            {winsOfLevel(kind, level, chapterOf(company)).map((win) => (
              <li key={win}>
                <Sign name="tick" />
                {win}
              </li>
            ))}
          </ul>
        )}
        {goal && <GoalReached company={company} goal={goal} />}
        <div className="mt-5 flex flex-wrap gap-3">
          {use && (
            <MainButton
              onClick={() => {
                onClose(false);
                use.go();
              }}
            >
              {use.name}
            </MainButton>
          )}
          {use ? (
            <SideButton onClick={() => onClose(true)}>{agencyText.goOn}</SideButton>
          ) : (
            <MainButton onClick={() => onClose(true)}>{agencyText.goOn}</MainButton>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** What the player can do with the building at once, or null if it helps by itself. */
export function useOf(
  company: Company,
  kind: BuildingKind,
): { readonly name: string; readonly go: () => void } | null {
  switch (kind) {
    case 'lab': {
      const why = Object.keys(TECHNOLOGIES).map((key) => canStart(company, key));
      const running = runningProjects(company).length;
      if (why.includes(null))
        return {
          name: running > 0 ? text.use.lab : (stepText({ kind: 'research' }).button ?? ''),
          go: () => open('research'),
        };
      if (people(company, 'research') === 0 || why.includes('too-few-scientists'))
        return {
          name: noDesk(company) ? text.use.desks : text.use.scientists,
          go: () => open('people'),
        };
      return null;
    }
    case 'office':
      return { name: text.use.office, go: () => open('people') };
    case 'hall': {
      // It was enlarged for a rocket, so the rocket comes next.
      const rocket = flightStep(company);
      if (rocket) {
        const action = actionOf(rocket, company);
        if (action?.name) return { name: action.name, go: action.go };
      }
      const [job] = openJobs(company);
      return job
        ? { name: text.use.hall, go: () => open('craft', { designing: job.id }) }
        : { name: stepText({ kind: 'sign' }).button ?? '', go: () => open('jobs') };
    }
    case 'tests': {
      const craft = company.crafts.find(({ stage }) => stage === 'ready');
      return craft ? { name: text.use.tests, go: () => open('craft', { bench: craft.id }) } : null;
    }
    case 'warehouse':
    case 'control':
    case 'station':
      return null;
    case 'pad': {
      const step = finishedRocket(company) ?? flightStep(company);
      const action = step && actionOf(step, company);
      return action?.name ? { name: action.name, go: action.go } : null;
    }
  }
}
