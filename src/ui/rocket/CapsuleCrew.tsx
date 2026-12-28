import { useState } from 'react';
import { CREW_JOBS, type Warning } from '../../data/company/capsules.ts';
import { ROCKET_JOBS } from '../../data/company/rockets.ts';
import { SKILLS, type Situation, type Skill } from '../../data/company/astronauts.ts';
import { type Astronaut, flightsStopped, quietUntil } from '../../game/company/astronauts/crew.ts';
import {
  type CapsuleDesign,
  capsuleOf,
  riskOf,
  warningsOf,
} from '../../game/company/rocket/capsule.ts';
import { GUEST_JOB } from '../../data/company/orbital.ts';
import { isFree, isUp } from '../../game/company/orbital/station.ts';
import { moonLaunchOf, moonWarnings } from '../../game/company/rocket/moonwalk.ts';
import { speakerOf } from '../../game/company/rocket/crewFlight.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { date } from '../format.ts';
import { refusalText } from '../../text/agency.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { moonwalkText } from '../../text/moonwalk.ts';
import { crewText, flyers } from '../../text/crewFlight.ts';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { Portrait } from '../astronauts/looks.tsx';
import { MainButton, SideButton } from '../MainButton.tsx';
import './capsule.css';

const text = crewText.choosing;

/** 0 to 3: how steady somebody is on such a morning. */
const calmOf = ({ skills, tired, tests }: Astronaut): 0 | 1 | 2 | 3 => {
  const steady = skills.nerve + (tests > 0 ? 1 : 0) - tired * 3;
  return steady < 3 ? 0 : steady < 5 ? 1 : steady < 7.5 ? 2 : 3;
};
/**
 * What each of them is better and worse at than the others, as far as this flight can ask for it.
 * Nobody gets the same word as somebody else as long as there are other ones.
 */
function traitsOf(crew: readonly Astronaut[]): Map<string, { good: Skill; bad: Skill }> {
  const mean = (skill: Skill) =>
    crew.reduce((sum, { skills }) => sum + skills[skill], 0) / Math.max(1, crew.length);
  const all = crew.flatMap(({ person, skills }) =>
    SKILLS.map((skill) => {
      const own = SKILLS.reduce((sum, one) => sum + skills[one], 0) / SKILLS.length;
      return { person, skill, over: skills[skill] - mean(skill) + 0.3 * (skills[skill] - own) };
    }),
  );
  const pick = (sign: 1 | -1) => {
    const found = new Map<string, Skill>();
    const used = new Set<Skill>();
    for (const { person, skill } of all.toSorted((a, b) => sign * (b.over - a.over)))
      if (!found.has(person) && !(used.has(skill) && used.size < SKILLS.length)) {
        found.set(person, skill);
        used.add(skill);
      }
    return found;
  };
  const [good, bad] = [pick(1), pick(-1)];
  return new Map(
    crew.map(({ person }) => [
      person,
      { good: good.get(person) ?? 'nerve', bad: bad.get(person) ?? 'science' },
    ]),
  );
}
const MOODS = ['worried', 'worried', 'calm', 'happy'] as const;
/** What somebody has handled in the simulator, the most often first. */
const drilledOf = ({ drilled }: Astronaut): string[] =>
  Object.entries(drilled)
    .filter(([, times]) => times > 0)
    .toSorted(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([what]) => astronautText.short[what as Situation]);

/** What can only go wrong on the way up, or in a capsule that has never been anywhere. */
const isOfClimb = (key: Warning) =>
  key === 'no-escape' || key === 'no-escape-test' || key === 'no-dummy';

export interface CapsuleCrewProps {
  /** Key of the job, which says how many go and for how long. */
  readonly job: string;
  /** The capsule on the rocket. Without one it is the one on the drawing board. */
  readonly design?: CapsuleDesign;
  /** All seats have somebody, or not any more. */
  readonly onChosen?: (people: readonly string[] | null) => void;
  /** These go, and the player has heard every warning. */
  readonly onGo: (people: readonly string[]) => void;
  readonly onBack: () => void;
  /** What can still be done about a warning, if anything can. */
  readonly fixes?: (warning: Warning) => { readonly name: string; readonly go: () => void } | null;
}

/** Who flies: their faces, why each of them wants to go, and how they really are. */
export default function CapsuleCrew({
  job,
  design,
  onChosen,
  onGo,
  onBack,
  fixes,
}: CapsuleCrewProps) {
  const company = useCompany();
  const { days, ...needs } = CREW_JOBS[job] ?? { days: 1, seats: 1 as const };
  const seats = needs.people ?? needs.seats;
  const crew = company.astronauts?.crew ?? [];
  const free = (one: Astronaut) => isFree(company, one);
  // The guest has met the two of the contract already.
  const [chosen, choose] = useState<readonly string[]>(() =>
    job === GUEST_JOB
      ? (company.orbital?.visit?.crew ?? []).filter((person) =>
          crew.some((one) => one.person === person && free(one)),
        )
      : [],
  );
  const setChosen = (people: readonly string[]) => {
    choose(people);
    onChosen?.(people.length === seats ? people : null);
  };
  const stopped = flightsStopped(company);
  const until = quietUntil(company);
  const [seen, setSeen] = useState(crew.find(free)?.person ?? crew[0]?.person ?? '');
  const [asks, setAsks] = useState(false);
  const flying = crew.filter(({ person }) => chosen.includes(person));
  const state = capsuleOf(company);
  const climb = warningsOf(riskOf(design ? { ...state, design } : state, days), flying);
  // To the Moon it is farther, and the way home is faster. Only the way up is the same.
  const warnings: readonly { readonly key: Warning | null; readonly line: string }[] =
    ROCKET_JOBS[job]?.phase === 'moonwalk'
      ? [
          ...moonWarnings(moonLaunchOf(company, chosen, design)).map((key) => ({
            key: key === 'no-robot' ? null : key,
            line: moonwalkText.warnings[key],
          })),
          ...climb.filter(isOfClimb).map((key) => ({ key, line: crewText.warnings[key] })),
        ]
      : climb.map((key) => ({ key, line: crewText.warnings[key] }));
  const one = crew.find(({ person }) => person === seen);
  const words = flyers[seen];
  const pick = (person: string) => {
    setSeen(person);
    const who = crew.find((other) => other.person === person);
    if (!who || !free(who)) return play('back');
    const on = chosen.includes(person);
    play(on ? 'back' : 'stamp');
    if (on) setChosen(chosen.filter((other) => other !== person));
    // With one seat the next one simply takes it.
    else if (seats === 1) setChosen([person]);
    else if (chosen.length < seats) setChosen([...chosen, person]);
  };
  const speaker = speakerOf(flying);

  if (asks)
    return (
      <section className="crew-warns land-sheet pops" role="alertdialog" aria-label={text.ask}>
        <header>
          <span className="heard-face">
            {speaker ? (
              <Portrait person={speaker} mood="worried" suited />
            ) : (
              <Face portrait="toni" mood="worried" />
            )}
          </span>
          <div>
            <p className="text-sm font-semibold text-sky">
              {speaker ? firstName(speaker) : crewText.warner}
            </p>
            <h1 className="text-2xl">{text.ask}</h1>
          </div>
        </header>
        <ul>
          {warnings.map(({ key, line }, i) => {
            const fix = key && fixes?.(key);
            return (
              <li key={line} style={{ animationDelay: `${String(0.15 + i * 0.35)}s` }}>
                {line}
                {fix && (
                  <button type="button" className="rk-quiet" onClick={fix.go}>
                    {fix.name}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <footer>
          <SideButton onClick={() => onGo(chosen)}>{text.still}</SideButton>
          <MainButton onClick={onBack}>{text.back}</MainButton>
        </footer>
      </section>
    );
  const drilled = one ? drilledOf(one) : [];
  const unsafe = job === GUEST_JOB && !(design ?? state.design).escape;
  const fix = unsafe ? fixes?.('no-escape') : null;
  const traits = traitsOf(crew);
  return (
    <section className="crew-choose" aria-label={text.title[seats]}>
      <h1>{text.title[seats]}</h1>
      <ul className="crew-faces" data-many={crew.length > 5}>
        {crew.map((who) => {
          const { person } = who;
          const on = chosen.includes(person);
          const ready = free(who);
          const trait = traits.get(person) ?? { good: 'nerve', bad: 'science' };
          return (
            <li key={person}>
              <button
                type="button"
                className="land-sheet crew-face"
                aria-pressed={on}
                data-seen={seen === person}
                data-away={!ready}
                data-silent
                onClick={() => pick(person)}
              >
                <Portrait
                  person={person}
                  mood={ready || isUp(company, person) ? MOODS[calmOf(who)] : 'worried'}
                  suited={on}
                />
                <b>{firstName(person)}</b>
                <small>
                  {ready
                    ? text.good[trait.good]
                    : isUp(company, person)
                      ? text.above
                      : text.grounded}
                </small>
                {ready && <small className="crew-bad">{text.bad[trait.bad]}</small>}
              </button>
            </li>
          );
        })}
      </ul>
      {one && words && (
        <article key={seen} className="land-sheet crew-about">
          <p className="crew-wish">{words.wish}</p>
          <dl>
            <div>
              <dt>{text.takes}</dt>
              <dd>{words.takes}</dd>
            </div>
            <div>
              <dt>{astronauts[seen]?.job}</dt>
              <dd>
                {`${text.calm[calmOf(one)]}. `}
                {drilled.length > 0
                  ? text.practised(drilled.join(', '))
                  : one.tests > 0
                    ? text.ready
                    : text.never}
                {one.tired > 0.6 && `. ${astronauts[seen]?.tired ?? ''}`}
              </dd>
            </div>
          </dl>
        </article>
      )}
      {stopped && (
        <p className="land-sheet crew-stopped">
          {until === null ? refusalText(stopped) : chapterThreeText.quiet.until(date(until))}
        </p>
      )}
      {unsafe && (
        <p className="land-sheet crew-stopped">
          {refusalText('guest-needs-escape')}{' '}
          {fix && (
            <button type="button" className="rk-quiet" onClick={fix.go}>
              {fix.name}
            </button>
          )}
        </p>
      )}
      <footer className="crew-foot">
        <SideButton onClick={onBack}>{text.back}</SideButton>
        <MainButton
          disabled={chosen.length !== seats || stopped !== null || unsafe}
          onClick={() => {
            if (warnings.length === 0) return onGo(chosen);
            play('alarm');
            setAsks(true);
          }}
        >
          {text.go}
        </MainButton>
      </footer>
    </section>
  );
}
