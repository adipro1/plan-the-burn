import { useState } from 'react';
import { ASTRONAUTS } from '../../data/company/astronauts.ts';
import {
  WAYS,
  type Way,
  answerLetters,
  fewest,
  knownFrom,
  take,
} from '../../game/company/astronauts/choose.ts';
import type { Choice } from '../../game/company/astronauts/crew.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { price } from '../format.ts';
import type { SceneProps } from './Astronauts.tsx';
import { Note } from './Interview.tsx';
import { Portrait } from './looks.tsx';

/** Everybody who came, on the wall. Three of them stay there. */
export function CrewChoice({ choice, act }: SceneProps & { choice: Choice }) {
  const text = astronautText.choice;
  const [taken, setTaken] = useState<readonly string[]>([]);
  const places = fewest(choice);
  return (
    <section className="astro pinboard" aria-label={text.title}>
      <h1 className="wall-title">{text.title}</h1>
      <ul className="wall-files">
        {choice.invited.map((person, i) => {
          const on = taken.includes(person);
          const words = astronauts[person];
          const known = knownFrom(choice, person);
          return (
            <li
              key={person}
              style={{ rotate: `${String([-1.6, 1.2, -0.6, 1.8, -1.2][i] ?? 0)}deg` }}
            >
              <button
                type="button"
                className="file"
                aria-pressed={on}
                aria-label={on ? text.drop(firstName(person)) : text.pick(firstName(person))}
                disabled={!on && taken.length >= places}
                data-silent
                onClick={() => {
                  play(on ? 'back' : 'stamp');
                  setTaken(on ? taken.filter((one) => one !== person) : [...taken, person]);
                }}
              >
                <span className="file-pin" />
                <span className="file-photo">
                  <Portrait person={person} mood={on ? 'happy' : 'calm'} suited={on} />
                </span>
                <span className="file-name">{words?.name}</span>
                <span className="file-job">
                  {words?.job}, {ASTRONAUTS[person]?.age}
                </span>
                <ul className="file-notes">
                  {known.map((what) => (
                    <Note key={what} person={person} what={what} />
                  ))}
                  {known.length === 0 && <li className="note">{text.unknown}</li>}
                </ul>
              </button>
            </li>
          );
        })}
      </ul>
      <footer className="wall-foot">
        <p>{text.left(places - taken.length)}</p>
        <MainButton
          disabled={taken.length !== places}
          onClick={() => {
            if (act(take(taken))) play('cheer');
          }}
        >
          {text.take}
        </MainButton>
      </footer>
    </section>
  );
}

const ORDER: readonly Way[] = ['hand', 'launch', 'print'];

/** The crew in its new suits, and six people who still wait for the post. */
export function OtherLetters({ company, act }: SceneProps) {
  const text = astronautText.others;
  const [way, setWay] = useState<Way>('hand');
  const crew = company.astronauts?.crew.slice(-3) ?? [];
  return (
    <section className="astro welcome" aria-label={text.welcome}>
      <h1 className="wall-title">{text.welcome}</h1>
      <ul className="welcome-crew">
        {crew.map(({ person }, i) => (
          <li key={person} style={{ animationDelay: `${String(i * 260)}ms` }}>
            <blockquote>{astronauts[person]?.yes}</blockquote>
            <Portrait person={person} mood="happy" suited />
            <b>{firstName(person)}</b>
          </li>
        ))}
      </ul>
      <fieldset className="land-sheet others">
        <legend className="sr-only">{text.title}</legend>
        <div className="others-title">
          <h2>{text.title}</h2>
          <p>{text.about}</p>
        </div>
        {ORDER.map((key) => (
          <label key={key} className="option">
            <input
              type="radio"
              name="way"
              checked={way === key}
              disabled={company.money < WAYS[key].cost}
              onChange={() => {
                play('tick');
                setWay(key);
              }}
            />
            <b>{text.ways[key].name}</b>
            <span>{text.ways[key].about}</span>
            <span className="others-effect" data-good={WAYS[key].fame > 0}>
              {WAYS[key].fame > 0 ? text.better : text.worse}
              {WAYS[key].cost > 0 && `, ${price(WAYS[key].cost)}`}
              {WAYS[key].tired > 0 && `, ${text.tiring}`}
            </span>
          </label>
        ))}
        <MainButton onClick={() => act(answerLetters(way))}>{text.start}</MainButton>
      </fieldset>
    </section>
  );
}
