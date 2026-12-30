import { stepAmong } from '../../game/company/options.ts';
import { useState } from 'react';
import {
  daysToApplicants,
  dismissLeader,
  headcount,
  hireLeader,
  MEMBER_SALARY,
  othersFor,
  people,
  replaceLeader,
  SEARCH_PRICE,
  searchAgain,
  setTeamSize,
  TEAMS,
  TIRED,
} from '../../game/company/people.ts';
import { applicantsFor, GOOD_SIZE } from '../../game/company/guide.ts';
import { workload } from '../../game/company/workshop.ts';
import { levelOf, officeRoom, upgrade, winsOf } from '../../game/company/land.ts';
import type { Company, TeamName } from '../../game/company/state.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { agencyText, leaderName, teamName } from '../../text/agency.ts';
import { hireText, natures } from '../../text/crew.ts';
import { levelText } from '../../text/levels.ts';
import { MainButton } from '../MainButton.tsx';
import { million, pay } from '../format.ts';
import { LEADERS } from '../../data/company/leaders.ts';
import { Badge } from './Badge.tsx';
import { Face } from './Face.tsx';
import { bestOf, growthOf, winsOfLevel } from './growth.ts';
import { BuildingPicture, LevelTag } from './Standing.tsx';
import { More, Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.people;

export function PeopleSheet() {
  const company = useCompany();
  const [used, room] = [headcount(company), officeRoom(company)];
  const teams = TEAMS.filter((team) => {
    if (team === 'research') return levelOf(company, 'lab') > 0;
    if (team === 'operations') return company.reports.length > 2 || people(company, team) > 0;
    return true;
  });
  // The team that needs people now comes first, then the ones without a leader.
  const asked = askedTeam(company);
  const order = (team: TeamName) => (team === asked ? 0 : company.teams[team].leader ? 2 : 1);
  return (
    <Sheet icon="people" beside={<LevelTag kind="office" />} title={agencyText.screens.people}>
      {used >= room && <Crowded />}
      <ul>
        {teams
          .toSorted((x, y) => order(x) - order(y))
          .map((team) => (
            <Row key={team}>
              <Team team={team} full={used >= room} asked={team === asked} />
            </Row>
          ))}
      </ul>
      {used < room && <p className="text-muted">{text.desks(used, room)}</p>}
      <Change />
    </Sheet>
  );
}

/** Every desk is taken, so the one thing to do here is a larger office, or whatever leads to it. */
function Crowded() {
  const company = useCompany();
  const [used, room] = [headcount(company), officeRoom(company)];
  const office = bestOf(company, 'office');
  const growth = office ? growthOf(company, office) : null;
  const works = company.buildings.find(({ kind, works: now }) => kind === 'office' && now)?.works;
  const { locked = null, short = 0, needs } = growth ?? {};
  const [win] = growth && growth.level > 1 ? winsOfLevel('office', growth.level as 2 | 3) : [];
  return (
    <section className="card crowded">
      <BuildingPicture kind="office" level={growth?.level ?? office?.level ?? 1} />
      <div>
        <h2 className="text-lg leading-tight font-bold">{text.full}</h2>
        <p className="text-muted">{win && !locked ? text.bigger(win) : text.desks(used, room)}</p>
        <div className="mt-3">
          {works ? (
            <p className="font-semibold">{levelText.opens(works.ready - company.day)}</p>
          ) : !office ? (
            <MainButton onClick={() => open('build')}>{text.office}</MainButton>
          ) : !growth ? (
            <p>{levelText.highest}</p>
          ) : locked === 'chapter-not-open' ? (
            <p>{levelText.chapterText(needs?.chapter ?? 2)}</p>
          ) : locked ? (
            <p>
              {levelText.wins(needs?.wins ?? 0)}. {levelText.haveWins(winsOf(company))}.
            </p>
          ) : (
            <>
              <MainButton disabled={short > 0} onClick={() => doIt(upgrade(office.id))}>
                {text.enlarge(million(growth.cost))}
              </MainButton>
              {short > 0 && <p className="mt-2 text-danger">{levelText.tooDear(million(short))}</p>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** The team that the next step is about. */
function askedTeam(company: Company): TeamName | null {
  const { kind } = stepAmong(company, 'hire-builders', 'hire-scientists');
  if (kind === 'hire-scientists') return 'research';
  if (kind !== 'hire-builders') return null;
  return people(company, 'engineering') === 0 ? 'engineering' : 'assembly';
}

function Team({ team, full, asked }: { team: TeamName; full: boolean; asked: boolean }) {
  const company = useCompany();
  const { leader, size, tired } = company.teams[team];
  const applicants = applicantsFor(company, team).slice(0, 2);
  const have = people(company, team);
  const missing = GOOD_SIZE[team] - have;
  const [looking, setLooking] = useState(false);
  const hire = () => doIt(setTeamSize(team, size + 1));
  // Who leaves needs no desk any more, so there is always one for the next.
  const choose = (person: string) =>
    leader
      ? doIt(replaceLeader(team, person)) && setLooking(false)
      : doIt(hireLeader(team, person));
  const offers = (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {applicants.map((person) => (
          <Badge
            key={person}
            person={person}
            {...((leader || !full) && { onChoose: () => choose(person) })}
          />
        ))}
      </div>
      <Search team={team} />
    </>
  );
  if (!leader)
    return (
      <>
        <h2 className="text-lg font-medium">{hireText.title(teamName(team))}</h2>
        <p className="mb-3 text-muted">{applicants.length > 0 ? text.does[team] : text.nobody}</p>
        {offers}
      </>
    );
  const name = leaderName(leader.person).split(' ')[0] ?? '';
  return (
    <>
      <div className="flex items-center gap-4">
        <span className="size-20 shrink-0 overflow-hidden rounded-xl bg-line">
          <Face
            portrait={LEADERS[leader.person]?.portrait ?? ''}
            mood={tired >= TIRED ? 'worried' : 'calm'}
          />
        </span>
        <div>
          <h2 className="text-lg font-medium">{leaderName(leader.person)}</h2>
          <p className="text-sm text-muted">{`${natures[LEADERS[leader.person]?.nature ?? 'optimist']}. ${teamName(team)}`}</p>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-4">
        <Figures label={text.count(teamName(team), have)} have={have} wanted={GOOD_SIZE[team]} />
        {!full &&
          missing > 0 &&
          (asked ? (
            <MainButton onClick={hire}>{text.hire(pay(MEMBER_SALARY))}</MainButton>
          ) : (
            <Small onClick={hire}>{text.hire(pay(MEMBER_SALARY))}</Small>
          ))}
      </div>
      <p
        className={`mt-2 ${tired >= TIRED && workload(company, team) > have ? 'text-danger' : 'text-muted'}`}
      >
        {tired >= TIRED
          ? workload(company, team) > have
            ? text.busy
            : text.tired
          : missing > 0
            ? text.need(missing)
            : text.enough}
      </p>
      {looking ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-3 text-muted">
            {hireText.instead(name, pay(LEADERS[leader.person]?.salary ?? 0))}
          </p>
          {offers}
          <div className="mt-3">
            <Small onClick={() => setLooking(false)}>{hireText.keep(name)}</Small>
          </div>
        </div>
      ) : (
        <button type="button" className="mt-2 text-sky underline" onClick={() => setLooking(true)}>
          {hireText.other}
        </button>
      )}
    </>
  );
}

/** When the next people write by themselves, and a way to meet others at once. */
function Search({ team }: { team: TeamName }) {
  const company = useCompany();
  return (
    <div className="mt-3 flex items-center justify-between gap-4">
      <p className="text-sm text-muted">{hireText.next(daysToApplicants(company))}</p>
      {othersFor(company, team).length > 0 && (
        <Small onClick={() => doIt(searchAgain(team))}>
          {hireText.search(million(SEARCH_PRICE))}
        </Small>
      )}
    </div>
  );
}

/** Everybody in the team as a figure, and an outline for each person who would still help. */
function Figures({ have, wanted, label }: { have: number; wanted: number; label: string }) {
  const count = Math.max(have, wanted);
  return (
    <svg
      viewBox={`0 0 ${String(count * 22)} 40`}
      style={{ width: count * 22 }}
      className="h-10 shrink"
      role="img"
      aria-label={label}
    >
      {Array.from({ length: count }, (_, i) => (
        <g
          key={i}
          transform={`translate(${String(i * 22 + 10)} 0)`}
          fill={i < have ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray={i < have ? undefined : '2.5 2.5'}
        >
          <circle cx="0" cy="8" r="5" />
          <path d="M-7.5 38 V23 a7.5 7.5 0 0 1 15 0 V38 Z" />
          {/* The leader wears a helmet. */}
          {i === 0 && <path d="M-7 7 a7 7 0 0 1 14 0 Z" fill="var(--color-plan)" />}
        </g>
      ))}
    </svg>
  );
}

/** Hiring more than usual and letting people go, for whoever wants to. */
function Change() {
  const company = useCompany();
  const [leaving, setLeaving] = useState<TeamName | null>(null);
  const full = headcount(company) >= officeRoom(company);
  return (
    <More label={text.team}>
      <ul>
        {TEAMS.map((team) => {
          const { leader, size } = company.teams[team];
          if (!leader) return null;
          const name = leaderName(leader.person).split(' ')[0] ?? '';
          const dismiss = () => {
            if (leaving !== team) setLeaving(team);
            else if (doIt(dismissLeader(team))) setLeaving(null);
          };
          return (
            <Row key={team}>
              <p className="mb-2">{text.count(teamName(team), people(company, team))}</p>
              <div className="flex flex-wrap gap-2">
                {!full && (
                  <Small onClick={() => doIt(setTeamSize(team, size + 1))}>{text.more}</Small>
                )}
                {size > 0 && (
                  <Small onClick={() => doIt(setTeamSize(team, size - 1))}>{text.less}</Small>
                )}
                <Small onClick={dismiss}>
                  {leaving === team ? text.sure(name) : text.letGo(name)}
                </Small>
              </div>
            </Row>
          );
        })}
      </ul>
      <p className="mt-2 text-muted">{text.pay}</p>
    </More>
  );
}
