import { date } from '../format.ts';
import { useEffect, useState } from 'react';
import { answerSecret } from '../../game/company/astronauts/train.ts';
import type { Lost } from '../../game/company/astronauts/crew.ts';
import { astronautText, astronauts, firstName, nameOfAstronaut } from '../../text/astronauts.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import type { SceneProps } from './Astronauts.tsx';
import { Portrait } from './looks.tsx';
import './astronauts.css';

const text = astronautText.secret;

/** Somebody comes in, closes the door and says it. */
export function SecretCard({ person, act }: Pick<SceneProps, 'act'> & { person: string }) {
  useEffect(() => play('note'), []);
  const name = firstName(person);
  return (
    <div className="scene-dim astro-over">
      <dialog open aria-label={text.title(name)} className="secret land-sheet pops">
        <span className="secret-face">
          <Portrait person={person} mood="worried" suited />
        </span>
        <div className="secret-words">
          <p className="text-sm font-semibold text-sky">{text.title(name)}</p>
          <p className="title text-xl">{astronauts[person]?.secret}</p>
          <div className="secret-acts">
            <div>
              <MainButton onClick={() => act(answerSecret('stay'))}>{text.stay}</MainButton>
              <p>{text.stayAbout}</p>
            </div>
            <div>
              <SideButton onClick={() => act(answerSecret('leave'))}>{text.leave}</SideButton>
              <p>{text.leaveAbout}</p>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}

/** Somebody did not come back. No music, no sum, no picture of it. Only a stone by the sea. */
export function LostCard({
  lost: { person, day, cause },
  from,
  until,
  onClose,
}: {
  lost: Lost;
  /** Who of the others says something. */
  from: string | null;
  /** The day on which people may fly again. */
  until: number;
  onClose: () => void;
}) {
  const words = astronautText.lost;
  const [known, setKnown] = useState(false);
  if (known) {
    const [what, helps] = words.causes[cause] ?? words.other;
    return (
      <div key="why" className="astro quiet">
        <h1>{words.why}</h1>
        <p className="quiet-cause">{what}</p>
        <p className="quiet-helps">
          <small>{words.helps}</small>
          {helps}
        </p>
        <p>{words.until(date(until))}</p>
        <SideButton onClick={onClose}>{words.leave}</SideButton>
      </div>
    );
  }
  return (
    <div className="astro quiet">
      <figure>
        <svg viewBox="0 0 240 190" aria-hidden="true">
          <path d="M0 150c60-14 170-16 240-4v44H0Z" fill="#22344f" />
          <path d="M66 152C62 60 78 22 120 22s58 38 54 130Z" fill="#8a97a8" />
          <path d="M120 22c42 0 58 38 54 130h-20C158 66 146 32 112 22.500Z" fill="#6d7a8c" />
          <path
            d="M120 58l4.500 9.500 10.500 1.300-7.700 7.200 2 10.300-9.300-5-9.300 5 2-10.300-7.700-7.200 10.500-1.300Z"
            fill="#ffb71b"
          />
          <path
            d="M58 156c4-14 8-18 10-26M70 158c0-12 4-16 8-22M50 158c-2-8 0-14-4-20"
            stroke="#4b6b2a"
            strokeWidth="2.600"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="69" cy="128" r="5" fill="#f4f7fb" />
          <circle cx="79" cy="134" r="4.500" fill="#ff8a6e" />
          <circle cx="45" cy="136" r="4.500" fill="#ffcf5a" />
        </svg>
        <figcaption>
          <h1>{nameOfAstronaut(person)}</h1>
          <p>{date(day)}</p>
        </figcaption>
      </figure>
      <p>{words.stone}</p>
      {from !== null && (
        <blockquote>
          <span>
            <Portrait person={from} suited />
          </span>
          {astronauts[from]?.loss(firstName(person))}
        </blockquote>
      )}
      <SideButton onClick={() => setKnown(true)}>{words.close}</SideButton>
    </div>
  );
}
