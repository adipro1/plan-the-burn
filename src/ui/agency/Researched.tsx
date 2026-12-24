import { useEffect } from 'react';
import { MISSIONS, findMission } from '../../data/company/missions.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import { openOffers } from '../../game/company/contracts.ts';
import { MILESTONE } from '../../game/company/guide.ts';
import { goalOfNotice } from '../../game/company/journey.ts';
import { canStart, knows } from '../../game/company/research.ts';
import type { Company, Notice } from '../../game/company/state.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText, missionText, stepText, technologyText } from '../../text/agency.ts';
import { researchText as text } from '../../text/screens.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from './effects.ts';
import { sendOff } from './carry.ts';
import { Icon } from './Icon.tsx';
import { GoalReached } from './JourneyMark.tsx';
import { Patch, patchOf } from './Patch.tsx';
import { useCompany } from './parts.tsx';

/** One job for each patch that has become possible with an idea and everything known before it. */
function newJobs(company: Company, technology: string): string[] {
  const found = new Map<string, string>();
  for (const { key, type, technologies } of MISSIONS)
    if (
      type !== 'bet' &&
      key !== MILESTONE &&
      technologies.includes(technology) &&
      technologies.every((one) => knows(company, one)) &&
      !found.has(patchOf(key))
    )
      found.set(patchOf(key), key);
  return [...found.values()];
}

/** What to do with it now, or null if there is nothing but to go on. */
function nextOf(company: Company, technology: string) {
  const offered = openOffers(company).some(({ mission }) => {
    const { technologies } = findMission(mission);
    return technologies.includes(technology) && technologies.every((one) => knows(company, one));
  });
  if (offered) return { name: stepText({ kind: 'sign' }).button ?? '', go: () => open('jobs') };
  if (Object.keys(TECHNOLOGIES).some((key) => canStart(company, key) === null))
    return {
      name: stepText({ kind: 'research' }).button ?? '',
      go: () => open('research'),
    };
  return null;
}

/** The scientists are done: the new part itself, what it is good for, and the jobs it opens. */
export function Researched({
  notice,
  pictures,
  onClose,
}: {
  notice: Notice;
  /** The parts of the workshop, photographed. */
  pictures: ReadonlyMap<string, string>;
  /** `goOn`: the player has nothing to do with it now. */
  onClose: (goOn: boolean) => void;
}) {
  const company = useCompany();
  const key = String(notice.values['technology']);
  const { name, text: about } = technologyText(key);
  const picture = TECHNOLOGIES[key]?.unlocks
    .map((one) => pictures.get(one))
    .find((one) => one !== undefined);
  const goal = goalOfNotice(company, notice);
  const { technologies: needed } = findMission(MILESTONE);
  const count = needed.filter((one) => knows(company, one)).length;
  const jobs = newJobs(company, key);
  const next = nextOf(company, key);
  const close = (goOn: boolean) => {
    sendOff();
    onClose(goOn);
  };
  useEffect(() => {
    play('stamp');
    const timer = setTimeout(() => play('right'), 700);
    return () => clearTimeout(timer);
  }, []);
  return (
    <dialog open aria-label={text.found(name)} className="guide finished land-sheet pops">
      <div className="found-picture">
        <span className="found-ring" aria-hidden="true" />
        {picture ? (
          <img src={picture} alt="" draggable={false} />
        ) : (
          <Icon name="research" className="size-28 text-foil" />
        )}
      </div>
      <div className="finished-words">
        <p className="finished-level">{text.done}</p>
        <h1 className="text-2xl">{name}</h1>
        <p className="mt-1.5 text-lg leading-snug">{about}</p>
        {jobs.length > 0 && (
          <div className="found-jobs">
            <p className="text-muted">{text.newJobs(jobs.length)}</p>
            <ul>
              {jobs.map((job) => (
                <li key={job}>
                  <Patch mission={job} size={54} />
                  <span>{missionText(job).name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {goal ? (
          <GoalReached company={company} goal={goal} />
        ) : (
          needed.includes(key) &&
          count < needed.length && (
            <div className="found-goal">
              <Patch mission={MILESTONE} size={44} />
              <p>
                <b>{missionText(MILESTONE).name}</b>
                <span className="goal-steps">
                  {needed.map((one, at) => (
                    <i
                      key={one}
                      data-done={at < count || undefined}
                      data-new={at === count - 1 || undefined}
                    />
                  ))}
                  <span>{text.share(count, needed.length)}</span>
                </span>
              </p>
            </div>
          )
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          {next && (
            <MainButton
              onClick={() => {
                close(false);
                next.go();
              }}
            >
              {next.name}
            </MainButton>
          )}
          {next ? (
            <SideButton onClick={() => close(true)}>{agencyText.goOn}</SideButton>
          ) : (
            <MainButton onClick={() => close(true)}>{agencyText.goOn}</MainButton>
          )}
        </div>
      </div>
    </dialog>
  );
}
