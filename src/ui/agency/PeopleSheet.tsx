import { LEADERS } from '../../data/company/leaders.ts';
import { officeRoom } from '../../game/company/land.ts';
import {
  dismissLeader,
  headcount,
  hireLeader,
  MEMBER_SALARY,
  salaries,
  setTeamSize,
  TEAMS,
  TIRED,
} from '../../game/company/people.ts';
import type { TeamName } from '../../game/company/state.ts';
import { doIt } from '../../state/agencyStore.ts';
import { agencyText, leaderName, teamName, traitText } from '../../text/agency.ts';
import { million, percent } from '../format.ts';
import { Row, Sheet, Small, useCompany } from './parts.tsx';

const text = agencyText.people;

export function PeopleSheet() {
  const company = useCompany();
  return (
    <Sheet title={agencyText.screens.people}>
      <p>{text.desks(headcount(company), officeRoom(company))}</p>
      <p className="mb-5 text-muted">{text.costs(million(salaries(company)))}</p>
      <ul>
        {TEAMS.map((team) => (
          <Row key={team}>
            <Team team={team} />
          </Row>
        ))}
      </ul>
    </Sheet>
  );
}

function Team({ team }: { team: TeamName }) {
  const company = useCompany();
  const { leader, size, tired } = company.teams[team];
  const applicants = company.applicants.filter((person) => LEADERS[person]?.team === team);
  const early = company.reports.length === 0 && (team === 'research' || team === 'operations');
  return (
    <>
      <h2 className="text-lg font-medium">{teamName(team)}</h2>
      <p className="text-muted">{early ? text.without : text.does[team]}</p>
      {tired >= TIRED && <p className="mt-1 text-danger">{text.tired}</p>}
      {leader ? (
        <Person person={leader.person} experience={leader.experience}>
          <Small onClick={() => doIt(dismissLeader(team))}>{text.letGo}</Small>
        </Person>
      ) : (
        applicants.map((person) => (
          <Person
            key={person}
            person={person}
            experience={LEADERS[person]?.experience ?? 0}
            salary={LEADERS[person]?.salary ?? 0}
          >
            <Small onClick={() => doIt(hireLeader(team, person))}>{text.hire}</Small>
          </Person>
        ))
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <span>
          {text.team}
          <span className="block text-sm text-muted">{text.leaving(million(MEMBER_SALARY))}</span>
        </span>
        <span className="flex items-center gap-2">
          <Small
            label={text.less}
            disabled={size === 0}
            onClick={() => doIt(setTeamSize(team, size - 1))}
          >
            −
          </Small>
          <span className="w-6 text-center font-mono text-lg">{size}</span>
          <Small label={text.more} onClick={() => doIt(setTeamSize(team, size + 1))}>
            +
          </Small>
        </span>
      </div>
    </>
  );
}

function Person({
  person,
  experience,
  salary,
  children,
}: {
  person: string;
  experience: number;
  salary?: number;
  children: React.ReactNode;
}) {
  const info = LEADERS[person];
  if (!info) return null;
  const [good, bad] = [traitText(info.strength), traitText(info.weakness)];
  return (
    <div className="mt-3 flex items-start justify-between gap-4">
      <div>
        <p className="font-medium">{leaderName(person)}</p>
        <p className="text-sm">
          {good.name}. <span className="text-muted">{good.text}</span>
        </p>
        <p className="text-sm">
          {bad.name}. <span className="text-muted">{bad.text}</span>
        </p>
        <p className="text-sm text-muted">
          {`${text.experience} ${percent(Math.round(experience * 100) / 100)}`}
          {salary !== undefined && `, ${text.month(million(salary))}`}
        </p>
      </div>
      {children}
    </div>
  );
}
