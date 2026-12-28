import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ASTRONAUTS, CREW } from '../../data/company/astronauts.ts';
import {
  ask,
  beginChoice,
  invite,
  letThemIn,
  stopTalking,
  take,
} from '../../game/company/astronauts/choose.ts';
import {
  type Corps,
  buildCentre,
  corpsOf,
  griefOf,
  newAstronaut,
} from '../../game/company/astronauts/crew.ts';
import { astronautHandlers, beginExam } from '../../game/company/astronauts/train.ts';
import { handlers, startCompany } from '../../game/company/company.ts';
import { type Change, act, advance, clone, schedule } from '../../game/company/engine.ts';
import type { Company } from '../../game/company/state.ts';
import type { Mood } from '../agency/Face.tsx';
import { Astronauts } from './Astronauts.tsx';
import { Portrait } from './looks.tsx';
import { LostCard } from './SecretCard.tsx';
import '../styles.css';

/**
 * The astronauts without the game around them. The address says where it begins:
 *   ?at=letters | talks | choice | others | plan | training | exam | secret | lost | faces
 *   &seed=  &crew=ines,davi,odile  &mood= (faces)  &tests= (exam)
 * `window.lab.pass(7)` lets a week pass.
 */
const asked = new URLSearchParams(location.search);
const at = asked.get('at') ?? 'letters';
const seed = Number(asked.get('seed') ?? 1);
const all = { ...handlers, ...astronautHandlers };

function begin(): Company {
  let company = startCompany('Mission Horizon', 'normal', seed);
  company.money = 40;
  const go = (change: Change) => {
    const result = act(company, change);
    if (!result.ok) throw new Error(result.why);
    ({ company } = result);
  };
  if (['letters', 'talks', 'choice', 'others'].includes(at)) {
    go(beginChoice());
    if (at === 'letters') return company;
    const five = (corpsOf(company).choice?.letters ?? []).slice(0, CREW.invited);
    for (const person of five) go(invite(person));
    go(letThemIn);
    if (at === 'talks') return company;
    for (const [i, person] of five.entries())
      for (const question of (
        [
          ['why', 'home'],
          ['red', 'wrong'],
          ['wrong', 'home'],
        ] as const
      )[i % 3] ?? [])
        go(ask(person, question));
    go(stopTalking);
    if (at === 'choice') return company;
    go(take(five.slice(0, 3)));
    return company;
  }
  const people = (asked.get('crew') ?? 'ines,callum,priya').split(',');
  const corps: Corps = corpsOf(company);
  corps.crew = people.map((one) => newAstronaut(one, ['first', 'riddle']));
  corps.written = [...people];
  schedule(company, company.day + 7, 'astronaut-week');
  if (at === 'plan') return company;
  corps.centre = 0;
  // Every test has its own trouble: &tests=0 to 3.
  corps.tests = Number(asked.get('tests') ?? 0);
  if (at === 'exam') go(beginExam);
  if (at === 'secret') corps.tells = people[0] ?? null;
  if (at === 'training') {
    const stations = ['centrifuge', 'pool', 'simulator'] as const;
    corps.crew.forEach((one, i) => (one.station = stations[i % 3] ?? 'rest'));
  }
  if (at === 'lost')
    corps.lost.push({ person: 'soledad', day: company.day, cause: 'shield', flights: 3 });
  return company;
}

function Lab() {
  const [company, setCompany] = useState(begin);
  const doIt = (change: Change) => {
    const result = act(company, change);
    if (result.ok) setCompany(result.company);
    else console.info('refused', result.why);
    return result.ok;
  };
  const pass = (days: number) => setCompany(advance(company, company.day + days, all));
  const change = (how: (copy: Company) => void) => {
    const copy = clone(company);
    how(copy);
    setCompany(copy);
  };
  Object.assign(window, { lab: { company, doIt, pass, change, buildCentre } });
  const lost = company.astronauts?.lost.at(-1);
  if (at === 'lost' && lost)
    return (
      <LostCard
        lost={lost}
        from={griefOf(company)?.person ?? null}
        until={90}
        onClose={() => undefined}
      />
    );
  return <Astronauts company={company} act={doIt} onClose={() => undefined} />;
}

function Faces() {
  const mood = (asked.get('mood') ?? 'calm') as Mood;
  return (
    <ul className="grid grid-cols-7 gap-2 bg-[#a9cbe6] p-4 text-panel">
      {Object.keys(ASTRONAUTS).map((person) => (
        <li key={person} className="text-center">
          <Portrait person={person} mood={mood} suited={asked.has('suit')} />
          {person}
        </li>
      ))}
    </ul>
  );
}

const root = document.querySelector('#root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <main className="agency relative overflow-hidden select-none">
        {at === 'faces' ? <Faces /> : <Lab />}
      </main>
    </StrictMode>,
  );
