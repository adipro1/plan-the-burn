import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { ASTRONAUTS, CREW } from '../../data/company/astronauts.ts';
import { fewest, invite, letThemIn } from '../../game/company/astronauts/choose.ts';
import type { Choice } from '../../game/company/astronauts/crew.ts';
import { astronautText, astronauts, firstName } from '../../text/astronauts.ts';
import { visitors } from '../../text/visitors.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import type { SceneProps } from './Astronauts.tsx';
import { Portrait } from './looks.tsx';
import { Chair, Mug, Stamp } from './things.tsx';
import { useCarry } from './useCarry.ts';

const text = astronautText.letters;

/** Where the nine lie, in percent of the table, and how crooked. Somebody has tipped out a bag. */
const SPOTS = [
  [5, 5, -5],
  [23.4, 2, 2.5],
  [41.6, 6, -2],
  [59.4, 1.5, 4],
  [77.4, 5.5, -3.5],
  [13, 50, 3.5],
  [31.6, 53, -3],
  [50.4, 49.5, 1.5],
  [68.8, 53, -4.5],
] as const;
/** Everybody writes on what they have. */
const PAPERS: Readonly<Record<string, string>> = {
  ines: 'sea',
  bogdan: 'lined',
  wanjiru: 'airmail',
  emil: 'office',
  soledad: 'kraft',
  kenji: 'staves',
  priya: 'plain',
  callum: 'neon',
  zofia: 'recipe',
  obinna: 'squares',
  maren: 'kraft',
  tariq: 'office',
  odile: 'plain',
  davi: 'lined',
};

/** Nine letters under the lamp. Pick one up, read it, and give the writer a chair. */
export function LettersTable({ choice, act }: SceneProps & { choice: Choice }) {
  const [open, setOpen] = useState<string | null>(null);
  const { letters, invited } = choice;
  const bring = (person: string) => {
    if (act(invite(person))) play('snap');
    else play('wrong');
    setOpen(null);
  };
  const { ghost, carried, grab, wasCarried } = useCarry((person, place) => {
    if (place === 'chairs') bring(person);
    else play('paper');
  });
  const full = invited.length >= CREW.invited;
  return (
    <section className="astro letters" aria-label={text.title(letters.length)}>
      <div className="table-lamp" />
      <h1 className="table-title">{text.title(letters.length)}</h1>
      <Mug className="table-mug" />
      <ul className="table-letters">
        {letters.map((person, i) => {
          const [x, y, turn] = SPOTS[i] ?? SPOTS[0];
          const gone = invited.includes(person) || carried?.what === person;
          return (
            <li
              key={person}
              style={
                {
                  left: `${String(x)}%`,
                  top: `${String(y)}%`,
                  '--turn': `${String(turn)}deg`,
                  '--late': `${String(i * 60)}ms`,
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="letter"
                data-paper={PAPERS[person]}
                data-gone={gone || undefined}
                disabled={invited.includes(person)}
                data-silent
                aria-label={text.pick(astronauts[person]?.name ?? person)}
                onPointerDown={(event) => grab(person, event)}
                onClick={() => {
                  if (wasCarried()) return;
                  play('paper');
                  setOpen(person);
                }}
              >
                <LetterTop person={person} />
              </button>
            </li>
          );
        })}
      </ul>
      <div
        className="chairs"
        data-place="chairs"
        data-near={carried?.over === 'chairs' || undefined}
      >
        {Array.from({ length: CREW.invited }, (_, i) => {
          const person = invited[i];
          return person ? (
            <button
              key={person}
              type="button"
              className="chair"
              title={text.cancel}
              aria-label={`${firstName(person)}, ${text.cancel.toLowerCase()}`}
              onClick={() => {
                act(invite(person, false));
                play('back');
              }}
            >
              <Chair />
              <span className="chair-face">
                <Portrait person={person} mood="happy" />
              </span>
              <b>{firstName(person)}</b>
            </button>
          ) : (
            <span key={`free ${String(i)}`} className="chair" aria-label={text.chair}>
              <Chair />
            </span>
          );
        })}
        <div className="chairs-end">
          <p>{full ? text.full : text.invited(invited.length, CREW.invited)}</p>
          <MainButton
            disabled={invited.length < fewest(choice)}
            onClick={() => {
              act(letThemIn);
            }}
          >
            {invited.length < fewest(choice) ? text.least(fewest(choice)) : text.meet}
          </MainButton>
        </div>
      </div>
      {open !== null && (
        <OpenLetter
          person={open}
          full={full}
          onInvite={() => bring(open)}
          onBack={() => {
            play('paper');
            setOpen(null);
          }}
        />
      )}
      {carried && (
        <div ref={ghost} className="carried carried-letter">
          <span className="letter" data-paper={PAPERS[carried.what]}>
            <LetterTop person={carried.what} />
          </span>
        </div>
      )}
    </section>
  );
}

function LetterTop({ person }: { person: string }) {
  const words = astronauts[person];
  if (!words) return null;
  return (
    <>
      <span className="letter-photo">
        <Portrait person={person} />
      </span>
      <Stamp person={person} />
      <span className="letter-who">
        <span className="letter-name">{words.name}</span>
        <span className="letter-job">{words.job}</span>
      </span>
      <span className="letter-lines">{visitors[person]?.line}</span>
    </>
  );
}

function OpenLetter({
  person,
  full,
  onInvite,
  onBack,
}: {
  person: string;
  full: boolean;
  onInvite: () => void;
  onBack: () => void;
}) {
  const words = astronauts[person];
  const page = useRef<HTMLDialogElement>(null);
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });
  useEffect(() => {
    page.current?.focus();
    const leave = (event: KeyboardEvent) => event.key === 'Escape' && back.current();
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, []);
  if (!words) return null;
  return (
    <div className="letter-over">
      <button type="button" className="letter-away" aria-label={text.back} onClick={onBack} />
      <dialog open ref={page} tabIndex={-1} className="letter-open" aria-label={words.name}>
        <article className="letter-page" data-paper={PAPERS[person]}>
          <span className="letter-photo">
            <Portrait person={person} mood="calm" />
          </span>
          <Stamp person={person} />
          <h2>{words.name}</h2>
          <p className="letter-job">
            {words.job}, {text.age(ASTRONAUTS[person]?.age ?? 0)}
          </p>
          <div className="letter-body">
            {words.letter.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <p className="letter-sign">{firstName(person)}</p>
        </article>
        <div className="letter-acts">
          <SideButton onClick={onBack}>{text.back}</SideButton>
          <MainButton disabled={full} onClick={onInvite}>
            {text.invite}
          </MainButton>
        </div>
      </dialog>
    </div>
  );
}
