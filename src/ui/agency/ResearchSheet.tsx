import { MISSIONS, findMission } from '../../data/company/missions.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import { MILESTONE } from '../../game/company/guide.ts';
import { people, strength } from '../../game/company/people.ts';
import {
  canStart,
  daysLeft,
  isRunning,
  knows,
  startResearch,
  stopResearch,
  technologiesOf,
} from '../../game/company/research.ts';
import { chapterOf } from '../../game/company/rocket/hangar.ts';
import { WAY_IDEAS } from '../../game/company/way.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, missionText, technologyText } from '../../text/agency.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { journeyText } from '../../text/journey.ts';
import { levelText } from '../../text/levels.ts';
import { researchText as words } from '../../text/screens.ts';
import { missionOfReport } from '../../game/company/records.ts';
import { pay, percent } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import { Sign } from '../workshop/pieces.tsx';
import { JourneyPatch } from './JourneyPictures.tsx';
import { Patch, patchOf } from './Patch.tsx';
import { noDesk } from './growth.ts';
import { LevelTag } from './Standing.tsx';
import { Heading, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.research;
const PHOTOS = findMission(MILESTONE).technologies;
/** What has to be known before a rocket can reach orbit, and what the station needs besides. */
const FOR_ORBIT = WAY_IDEAS.slice(0, WAY_IDEAS.indexOf('rocket-engine') + 1);
const FOR_STATION = WAY_IDEAS.slice(FOR_ORBIT.length);

/** The ideas on the thread, and the goal at its end. */
function threadOf(company: Company): {
  readonly ideas: readonly string[];
  readonly goal: 'own-orbit' | 'station' | null;
} {
  if (chapterOf(company) < 2) return { ideas: PHOTOS, goal: null };
  return FOR_ORBIT.every((key) => knows(company, key))
    ? { ideas: FOR_STATION, goal: 'station' }
    : { ideas: FOR_ORBIT, goal: 'own-orbit' };
}

/** The ideas hang on one thread, and the thread leads to the patch of the great job. */
export function ResearchSheet({ pictures }: { pictures: ReadonlyMap<string, string> }) {
  const company = useCompany();
  const all = technologiesOf(company);
  // What is known comes first, so that the golden part of the thread is in one piece.
  const rank = (key: string) => (knows(company, key) ? 0 : isRunning(company, key) ? 1 : 2);
  const { ideas, goal } = threadOf(company);
  const needed = ideas.toSorted((x, y) => rank(x) - rank(y));
  const others = all.filter((key) => !ideas.includes(key)).toSorted((x, y) => rank(x) - rank(y));
  const count = ideas.filter((key) => knows(company, key)).length;
  const best = [...needed, ...others].find((key) => canStart(company, key) === null);
  // One golden button for the first idea that could begin, and only while the lab is free.
  const idle = all.every((key) => !isRunning(company, key));
  const lonely = idle && best === undefined && all.some((key) => tooFew(company, key));
  const list = (keys: readonly string[]) =>
    keys.map((key) => (
      <Idea key={key} technology={key} pictures={pictures} gold={idle && key === best} />
    ));
  return (
    <Sheet icon="research" beside={<LevelTag kind="lab" />} title={agencyText.screens.research}>
      <ol className="thread">
        {list(needed)}
        <li className="thread-end" data-state={count === ideas.length ? 'known' : 'open'}>
          {goal ? <JourneyPatch name={goal} size={92} /> : <Patch mission={MILESTONE} size={92} />}
          <div>
            <h2 className="title text-lg">
              {goal ? journeyText.goals[goal] : missionText(MILESTONE).name}
            </h2>
            <p className="text-muted">
              {count < ideas.length
                ? words.goal(count, ideas.length)
                : goal
                  ? chapterTwoText.labDone
                  : words.goalDone}
            </p>
            {lonely && (
              <div className="mt-2">
                <MainButton onClick={() => open('people')}>
                  {noDesk(company) ? levelText.use.desks : words.hire}
                </MainButton>
              </div>
            )}
          </div>
        </li>
      </ol>
      <Heading>{words.others}</Heading>
      <ul className="thread thread-loose">{list(others)}</ul>
      {chapterOf(company) > 1 && all.every((key) => knows(company, key)) && (
        <p className="mt-3 text-muted">{chapterTwoText.lab}</p>
      )}
    </Sheet>
  );
}

/** What has to be known before the lab can begin with an idea. */
const needsOf = (company: Company, technology: string): string =>
  chapterTwoText.locked(
    (TECHNOLOGIES[technology]?.needs ?? [])
      .filter((key) => !knows(company, key))
      .map((key) => technologyText(key).name.toLowerCase()),
  );

const tooFew = (company: Company, key: string) =>
  !knows(company, key) && people(company, 'research') < (TECHNOLOGIES[key]?.scientists ?? Infinity);

/** One job for each patch that an idea makes possible. The great job has its own place. */
function jobsWith(technology: string): string[] {
  const found = new Map<string, string>();
  for (const { key, type, technologies } of MISSIONS)
    if (type !== 'bet' && key !== MILESTONE && technologies.includes(technology))
      if (!found.has(patchOf(key))) found.set(patchOf(key), key);
  return [...found.values()];
}

function Idea({
  technology: key,
  pictures,
  gold,
}: {
  technology: string;
  pictures: ReadonlyMap<string, string>;
  gold: boolean;
}) {
  const company = useCompany();
  const info = TECHNOLOGIES[key];
  if (!info) return null;
  const { name, text: about } = technologyText(key);
  const known = knows(company, key);
  const running = isRunning(company, key);
  const project = company.research.find((one) => one.technology === key);
  const done = known ? 1 : (project?.done ?? 0) / (project?.needed ?? info.work);
  const few = tooFew(company, key);
  // Another idea has to come first.
  const locked = !known && !running && info.needs.some((one) => !knows(company, one));
  const days = Math.ceil((info.work * (1 - done)) / (4 * strength(company, 'research')));
  const picture = info.unlocks.map((one) => pictures.get(one)).find((one) => one !== undefined);
  const jobs = jobsWith(key);
  const fromFlight = company.reports.some((report) =>
    info.helpedBy.includes(missionOfReport(company, report)),
  );
  const start = () => doIt(startResearch(key)) && open(null);
  return (
    <li className="idea" data-state={known ? 'known' : running ? 'running' : 'open'}>
      <span className="idea-window">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" />
          <circle cx="50" cy="50" r="46" pathLength={1} strokeDasharray={`${String(done)} 1`} />
        </svg>
        {picture && <img src={picture} alt="" draggable={false} />}
        {known && (
          <span className="idea-known">
            <Sign name="tick" className="size-4" />
          </span>
        )}
      </span>
      <div className="min-w-0">
        <h3 className="text-base leading-tight">{name}</h3>
        <p className="text-sm leading-snug">{about}</p>
        <p className="text-sm text-muted">
          {known
            ? words.known
            : running
              ? text.left(daysLeft(company, key))
              : locked
                ? needsOf(company, key)
                : few
                  ? words.few(info.scientists)
                  : words.asks(info.scientists, days, pay(info.monthly))}
        </p>
        {!known && done > 0 && fromFlight && (
          <p className="idea-start">{words.begun(percent(Math.round(done * 100) / 100))}</p>
        )}
        {jobs.length > 0 && (
          <p className="idea-jobs">
            <span>{words.opens}</span>
            {jobs.map((job) => (
              <span key={job} title={missionText(job).name}>
                <Patch mission={job} size={28} />
                <span className="sr-only">{missionText(job).name}</span>
              </span>
            ))}
          </p>
        )}
      </div>
      <div className="idea-side">
        {running ? (
          <Small onClick={() => doIt(stopResearch(key))}>{text.stop}</Small>
        ) : known || few || locked ? null : gold ? (
          <MainButton onClick={start}>{text.start}</MainButton>
        ) : (
          <Small onClick={start}>{text.start}</Small>
        )}
      </div>
    </li>
  );
}
