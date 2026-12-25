import { useEffect, useState } from 'react';
import { ASTRONAUTS, CREW, QUESTIONS, type Question } from '../../data/company/astronauts.ts';
import { TELLS, ask, stopTalking } from '../../game/company/astronauts/choose.ts';
import type { Choice, Known } from '../../game/company/astronauts/crew.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { visitors } from '../../text/visitors.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import type { Mood } from '../agency/Face.tsx';
import type { SceneProps } from './Astronauts.tsx';
import { Portrait } from './looks.tsx';
import { Cup } from './things.tsx';

const text = astronautText.interview;
/** How somebody looks when they come in, and with each answer. Nobody smiles at everything. */
const MOODS: Readonly<Record<string, readonly [open: Mood, ...answers: [Mood, Mood, Mood, Mood]]>> =
  {
    ines: ['calm', 'calm', 'calm', 'worried', 'happy'],
    bogdan: ['happy', 'calm', 'calm', 'worried', 'worried'],
    wanjiru: ['calm', 'happy', 'calm', 'worried', 'calm'],
    emil: ['happy', 'worried', 'calm', 'worried', 'happy'],
    soledad: ['calm', 'calm', 'calm', 'worried', 'worried'],
    kenji: ['worried', 'worried', 'calm', 'angry', 'calm'],
    priya: ['happy', 'calm', 'happy', 'worried', 'calm'],
    callum: ['happy', 'calm', 'happy', 'happy', 'worried'],
    zofia: ['angry', 'calm', 'calm', 'happy', 'worried'],
    obinna: ['happy', 'happy', 'calm', 'worried', 'happy'],
    maren: ['angry', 'calm', 'angry', 'worried', 'calm'],
    tariq: ['worried', 'calm', 'calm', 'worried', 'worried'],
    odile: ['calm', 'worried', 'happy', 'calm', 'worried'],
    davi: ['worried', 'happy', 'calm', 'worried', 'worried'],
  };
const moodOf = (person: string, question: Question | undefined): Mood =>
  MOODS[person]?.[question ? QUESTIONS.indexOf(question) + 1 : 0] ?? 'calm';

/** One visitor after the other, and one cup of coffee each. Two of four questions fit into it. */
export function Interview({ choice, act }: SceneProps & { choice: Choice }) {
  const { invited, asked } = choice;
  // After a reload it goes on with the first one who has not been asked everything.
  const [at, setAt] = useState(() => {
    const next = invited.findIndex((one) => (asked[one]?.length ?? 0) < CREW.questions);
    return next < 0 ? invited.length - 1 : next;
  });
  const person = invited[at] ?? '';
  const words = astronauts[person];
  const mine = asked[person] ?? [];
  useEffect(() => play('note'), []);
  if (!words) return null;
  const last = mine.at(-1);
  const left = CREW.questions - mine.length;
  const said = last ? words.answers[last] : words.open;
  const more = at < invited.length - 1;
  return (
    <section className="astro talk" aria-label={text.title(at + 1, invited.length)}>
      <Window />
      <p className="talk-count">{text.title(at + 1, invited.length)}</p>
      <div key={person} className="talk-visitor">
        <Portrait person={person} mood={moodOf(person, last)} />
      </div>
      <blockquote key={said} className="talk-words" aria-live="polite">
        {last && <p className="talk-asked">{text.questions[last]}</p>}
        <p>{said}</p>
      </blockquote>
      <div className="talk-desk" />
      <div className="talk-cup" title={left > 0 ? text.left(left) : text.over}>
        <Cup full={left / CREW.questions} />
      </div>
      <aside key={`${person} notes`} className="notes" aria-label={text.notes}>
        <h2>{words.name}</h2>
        <p className="notes-job">
          {words.job}, {ASTRONAUTS[person]?.age}
        </p>
        <ul>
          <Note person={person} what="doubt" />
          {mine.map((question) => (
            <Note key={question} person={person} what={TELLS[question]} />
          ))}
        </ul>
        {mine.length < CREW.questions && <span className="notes-pen" />}
      </aside>
      <div className="talk-foot">
        {left > 0 ? (
          <>
            <p className="talk-left">{text.left(left)}</p>
            <ul className="talk-cards">
              {QUESTIONS.map((question) => (
                <li key={question}>
                  <button
                    type="button"
                    className="talk-card"
                    disabled={mine.includes(question)}
                    onClick={() => {
                      act(ask(person, question));
                      play('paper');
                    }}
                  >
                    {text.questions[question]}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="talk-left">{text.over}</p>
            <MainButton
              onClick={() => {
                if (!more) act(stopTalking);
                else {
                  play('note');
                  setAt(at + 1);
                }
              }}
            >
              {more ? text.next : text.decide}
            </MainButton>
          </>
        )}
      </div>
      <ol className="talk-queue" aria-hidden="true">
        {invited.slice(at + 1).map((one) => (
          <li key={one}>
            <Portrait person={one} />
            <span>{firstName(one)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One line of what the player knows: a gift, a doubt, a flaw, or something that was left open. */
export function Note({ person, what }: { person: string; what: Known | 'doubt' }) {
  const info = ASTRONAUTS[person];
  const words = astronauts[person];
  if (!info || !words) return null;
  const say = {
    first: () => visitors[person]?.gifts[0],
    second: () => visitors[person]?.gifts[1],
    doubt: () => visitors[person]?.doubt,
    flaw: () => astronautText.flaws[info.flaw],
    riddle: () => words.riddle,
    secret: () => words.known,
  }[what];
  const sign =
    what === 'first' || what === 'second'
      ? 'good'
      : what === 'flaw' || what === 'doubt'
        ? 'bad'
        : 'open';
  return (
    <li className="note" data-sign={sign}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {sign === 'good' && <path d="M12 4v16M4 12h16" />}
        {sign === 'bad' && <path d="M4 12h16" />}
        {sign === 'open' && <path d="M8 8c0-6 9-6 9 0 0 4-5 4-5 8M12 20.500v.2" />}
      </svg>
      {say()}
    </li>
  );
}

/** The window behind the desk: the field, the hall, and the wind sock. */
function Window() {
  return (
    <svg viewBox="0 0 520 300" className="talk-window" aria-hidden="true">
      <path d="M0 0h520v300H0Z" fill="#dfe7ef" />
      <path d="M12 12h496v276H12Z" fill="#8fc9ee" />
      <path
        d="M60 70c16-22 44-18 52-4 20-8 34 6 30 18H54c-12-2-6-14 6-14ZM350 50c12-16 34-14 40-2 18-6 28 6 24 14h-70c-10 0-6-12 6-12Z"
        fill="#fff"
      />
      <path d="M12 196c60-20 130-18 200-10s200-14 296 2v100H12Z" fill="#79a651" />
      <path d="M12 226c120-16 320-10 496-2v64H12Z" fill="#5f8b3e" />
      <path d="M300 214v-52l58-20 58 20v52Z" fill="#e9eef4" />
      <path d="M318 214v-38h80v38Z" fill="#3a6ea5" />
      <path d="M296 164l62-22 62 22-3 6-59-20-59 20Z" fill="#294263" />
      <path d="M120 236v-70" stroke="#f4f7fb" strokeWidth="4" />
      <path className="talk-sock" d="M120 168l44 6-2 10-42 4Z" fill="#ff6251" />
      <path d="M256 12h8v276h-8ZM12 150h496v7H12Z" fill="#dfe7ef" />
      <path d="M0 288h520v12H0Z" fill="#c3cfdd" />
    </svg>
  );
}
