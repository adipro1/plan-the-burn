import type { ReactNode } from 'react';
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
import { EUROPA_IDEAS } from '../../game/company/europa/way.ts';
import { MARS_IDEAS } from '../../game/company/mars/way.ts';
import { MARS_JOB_OF, MARS_JOBS, SCOUTS } from '../../data/company/mars.ts';
import { WAY_IDEAS, chapterFlown } from '../../game/company/way.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, missionText, technologyText } from '../../text/agency.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { journeyText } from '../../text/journey.ts';
import { levelText } from '../../text/levels.ts';
import { researchText as words } from '../../text/screens.ts';
import { missionOfReport } from '../../game/company/records.ts';
import { MOON_IDEAS } from '../../game/company/moonway.ts';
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

/** What the two scouts need. Everything else in chapter 4 is for the rover. */
const FOR_SCOUTS: ReadonlySet<string> = new Set(
  SCOUTS.flatMap((kind) => MARS_JOBS[MARS_JOB_OF[kind]]?.needs ?? []),
);

/** What an earlier thread has shown does not come again. */
const fresh = (key: string) => !(WAY_IDEAS as readonly string[]).includes(key);

/** The ideas on the thread, and the goal at its end. */
function threadOf(company: Company): {
  readonly ideas: readonly string[];
  readonly goal:
    | 'own-orbit'
    | 'station'
    | 'rocket-lands'
    | 'moon-robot'
    | 'to-mars'
    | 'rover-lands'
    | 'ship-built'
    | null;
} {
  if (chapterOf(company) < 2) return { ideas: PHOTOS, goal: null };
  if (chapterOf(company) > 4)
    return {
      ideas: EUROPA_IDEAS.filter(
        (key) => fresh(key) && ![...MOON_IDEAS, ...MARS_IDEAS].includes(key),
      ),
      goal: 'ship-built',
    };
  if (chapterOf(company) > 3) {
    const beyond = MARS_IDEAS.filter((key) => fresh(key) && !MOON_IDEAS.includes(key));
    const forScouts = beyond.filter((key) => FOR_SCOUTS.has(key));
    return forScouts.every((key) => knows(company, key))
      ? { ideas: beyond.filter((key) => !FOR_SCOUTS.has(key)), goal: 'rover-lands' }
      : { ideas: forScouts, goal: 'to-mars' };
  }
  if (chapterOf(company) > 2) {
    const legs = MOON_IDEAS.slice(0, MOON_IDEAS.indexOf('landing-legs') + 1).filter(fresh);
    const known = legs.every((key) => knows(company, key));
    return known
      ? { ideas: MOON_IDEAS.filter((key) => fresh(key) && !legs.includes(key)), goal: 'moon-robot' }
      : { ideas: legs, goal: 'rocket-lands' };
  }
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
                  ? goal === 'station' && chapterFlown(company)
                    ? chapterTwoText.labOver
                    : chapterTwoText.labDone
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

/** Ideas that are no part of a satellite, so the workshop has no picture of them. */
const DRAWINGS: Readonly<Record<string, ReactNode>> = {
  'rocket-engine': (
    <>
      <path d="M42 16h16v14H42z" fill="#c3d0de" />
      <path d="M36 30h28l4 13-6 6H38l-6-6z" fill="#8d9db2" />
      <path d="M68 24h12v18H68z" fill="#d8432f" />
      <path d="M62 33h8" stroke="#c3d0de" strokeWidth="4" />
      <path d="M42 49h16c1 13 8 20 12 31H30c4-11 11-18 12-31z" fill="#d18e00" />
      <path d="M50 49h8c1 13 8 20 12 31H50z" fill="#a86f00" />
    </>
  ),
  'rocket-stages': (
    <>
      <path d="M50 8c7 7 10 14 10 23v13H40V31c0-9 3-16 10-23z" fill="#f4f7fb" />
      <path d="M50 8c7 7 10 14 10 23v13H50z" fill="#c3d0de" />
      <path d="M42 44h16l3 7H39z" fill="#5a6475" />
      <g transform="rotate(16 50 76)">
        <path d="M38 62h24v24H38z" fill="#f4f7fb" />
        <path d="M50 62h12v24H50z" fill="#c3d0de" />
        <path d="M38 62h24v5H38z" fill="#d8432f" />
        <path d="M43 86h14l4 7H39z" fill="#5a6475" />
      </g>
    </>
  ),
  'precise-burns': (
    <>
      <path
        d="M10 70a48 48 0 0180-22"
        fill="none"
        stroke="#ffb71b"
        strokeWidth="3.500"
        strokeDasharray="7 6"
      />
      <path d="M58 24h18v15H58z" fill="#c3d0de" />
      <path d="M46 26h10v11H46zM78 26h10v11H78z" fill="#4a86cc" />
      <path d="M24 56h18v14H24z" fill="#ffb71b" />
      <path d="M42 59l6-2v12l-6-2z" fill="#c3d0de" />
      <path d="M24 59l-14 4 14 4z" fill="#ff8a3d" />
    </>
  ),
  radiators: (
    <>
      <path d="M20 26h60v48H20z" fill="#c3d0de" />
      <path d="M50 26h30v48H50z" fill="#a9b7c6" />
      <path
        d="M28 36h40c8 0 8 9 0 9H32c-8 0-8 10 0 10h36c8 0 8 9 0 9H28"
        fill="none"
        stroke="#d8432f"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M32 18c-4-5 4-7 0-12M50 18c-4-5 4-7 0-12M68 18c-4-5 4-7 0-12"
        fill="none"
        stroke="#ff8a3d"
        strokeWidth="3.500"
        strokeLinecap="round"
      />
    </>
  ),
  // A lander that stands on its flame, over grey ground.
  'landing-engine': (
    <>
      <path d="M8 84c24-7 60-7 84 0v8H8z" fill="#9da5b7" />
      <path d="M42 52h16c0 12 5 18 9 28-10 6-24 6-34 0 4-10 9-16 9-28z" fill="#ff8a3d" />
      <path d="M46 52h8c0 10 3 15 5 24-6 4-12 4-18 0 2-9 5-14 5-24z" fill="#ffe27a" />
      <path d="M40 40h20l5 13H35z" fill="#5a6475" />
      <path d="M30 14h40v27H30z" fill="#d8a13a" />
      <path d="M50 14h20v27H50z" fill="#b07d1f" />
      <path
        d="M30 38L18 60M70 38l12 22M12 60h12M76 60h12"
        stroke="#c3d0de"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  // Three beams feel for the ground.
  'landing-radar': (
    <>
      <path d="M50 34L12 86h20zM50 34l-9 52h18zM50 34l38 52H68z" fill="#8ff0c0" opacity=".55" />
      <path d="M6 86c26-6 62-6 88 0v6H6z" fill="#9da5b7" />
      <path d="M30 10h40v17H30z" fill="#c3d0de" />
      <path d="M50 10h20v17H50z" fill="#a9b7c6" />
      <path d="M36 27h28l-6 11H42z" fill="#5a6475" />
      <circle cx="50" cy="18.500" r="4.500" fill="#2c9a63" />
    </>
  ),
  // One dish for the Earth and one for whoever is far away.
  'relay-satellites': (
    <>
      <path d="M38 38h24v24H38z" fill="#ffb71b" />
      <path d="M50 38h12v24H50z" fill="#d18e00" />
      <path d="M46 20h8v18h-8z" fill="#8d9db2" />
      <path d="M46 62h8v18h-8z" fill="#8d9db2" />
      <path d="M6 41h26v18H6zM68 41h26v18H68z" fill="#4a86cc" />
      <path d="M32 50h6M62 50h6M19 41v18M81 41v18" stroke="#c3d0de" strokeWidth="3" />
      <path d="M30 16c4 14 36 14 40 0z" fill="#f4f7fb" />
      <path d="M50 26.500c10 0 18-3.500 20-10.500H50z" fill="#c3d0de" />
      <path d="M50 16V6" stroke="#d8432f" strokeWidth="4" strokeLinecap="round" />
      <path d="M34 82c3-11 29-11 32 0z" fill="#f4f7fb" />
      <path d="M50 82v9" stroke="#d8432f" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  // The large ear in the field.
  'large-dish': (
    <>
      <path d="M8 86c26-8 58-8 84 0v6H8z" fill="#4fae6a" />
      <path d="M46 56h10l10 31H36z" fill="#8d9db2" />
      <path d="M52 56h4l10 31H54z" fill="#6f8098" />
      <g transform="rotate(-32 50 46)">
        <path d="M12 34c4 34 72 34 76 0z" fill="#c3d0de" />
        <ellipse cx="50" cy="34" rx="38" ry="9" fill="#f4f7fb" />
        <path d="M30 34L50 12l20 22" stroke="#5a6475" strokeWidth="3" fill="none" />
        <circle cx="50" cy="11" r="5" fill="#d8432f" />
      </g>
    </>
  ),
  // The first stage stands again, on four legs.
  'landing-legs': (
    <>
      <path d="M8 84h84v7H8z" fill="#5a6475" />
      <path d="M40 10h20v58H40z" fill="#f4f7fb" />
      <path d="M50 10h10v58H50z" fill="#c3d0de" />
      <path d="M40 10h20v7H40z" fill="#5a6475" />
      <path d="M40 44h20v6H40z" fill="#d8432f" />
      <path d="M43 68h14l3 7H40z" fill="#5a6475" />
      <path
        d="M41 56L20 82M59 56l21 26M13 83h14M73 83h14"
        stroke="#ffb71b"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  // Up once, and up again.
  'reusable-boosters': (
    <>
      <path d="M43 22h14v44H43z" fill="#f4f7fb" />
      <path d="M50 22h7v44h-7z" fill="#c3d0de" />
      <path d="M43 22h14v6H43z" fill="#5a6475" />
      <path d="M43 46h14v20H43z" fill="#3a4150" opacity=".55" />
      <path d="M44 62l-9 11M56 62l9 11" stroke="#ffb71b" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M22 66A34 34 0 0142 15M78 34a34 34 0 01-20 51"
        stroke="#2c9a63"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M36 7l15 6-11 12zM64 93l-15-6 11-12z" fill="#2c9a63" />
    </>
  ),
  any: (
    <>
      <path
        d="M50 16a24 24 0 0113 44c-3 2-3 5-3 8H40c0-3 0-6-3-8a24 24 0 0113-44z"
        fill="#ffd66e"
      />
      <path d="M40 72h20v5H40zM43 80h14v5H43z" fill="#8d9db2" />
    </>
  ),
};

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
        {picture ? (
          <img src={picture} alt="" draggable={false} />
        ) : (
          <svg viewBox="0 0 100 100" aria-hidden="true" className="idea-drawing">
            {DRAWINGS[key] ?? DRAWINGS['any']}
          </svg>
        )}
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
