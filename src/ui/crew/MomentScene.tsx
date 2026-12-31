import { useEffect } from 'react';
import { MOMENTS } from '../../data/company/moments.ts';
import type { Choice } from '../../data/company/moments.ts';
import { canChoose, chanceOf, choose, closeMoment } from '../../game/company/crew.ts';
import type { Moment, MomentEnd } from '../../game/company/state.ts';
import { doIt, goOn } from '../../state/agencyStore.ts';
import { moments, momentText as text } from '../../text/crew.ts';
import { play } from '../agency/effects.ts';
import { Face, type Mood } from '../agency/Face.tsx';
import { useCompany } from '../agency/parts.tsx';
import { MainButton } from '../MainButton.tsx';
import { describe, Effects } from './Effects.tsx';
import { Prop } from './Prop.tsx';
import { nameOfPerson, portraitOf } from './person.ts';
import { say } from './speech.ts';

/** Two people of the crew want different things, and the player decides. */
export function MomentScene({ moment }: { moment: Moment }) {
  const words = moments[moment.key];
  const info = MOMENTS[moment.key];
  useEffect(() => play('note'), []);
  if (!words || !info) return null;
  return (
    <div className="scene-dim">
      <dialog open aria-label={words.title} className="scene land-sheet">
        <header className="scene-title">
          <h1>{words.title}</h1>
        </header>
        <div className="scene-stage">
          {([0, 1] as const).map((side) => (
            <Side key={side} moment={moment} side={side} choice={info.choices[side]} />
          ))}
          <span className="scene-prop">
            <Prop moment={moment.key} />
          </span>
        </div>
      </dialog>
    </div>
  );
}

const MOODS: readonly [Mood, Mood] = ['happy', 'worried'];

function Side({ moment, side, choice }: { moment: Moment; side: 0 | 1; choice: Choice }) {
  const company = useCompany();
  const person = moment.people[side];
  const words = moments[moment.key]?.sides[side];
  if (!words) return null;
  const [button, argument, answers] = words;
  const decide = () => {
    if (!doIt(choose(side))) return;
    goOn();
    // A certain end needs no card. Whoever was right just says a word.
    const [answer] = answers;
    if (choice.ends.length === 1 && answer) say({ person, words: answer, mood: 'happy' });
  };
  const can = canChoose(company, choice);
  return (
    <section className="scene-side" data-side={side}>
      <blockquote className="scene-words">
        <p className="text-sm font-semibold text-sky">{nameOfPerson(person)}</p>
        <p>{argument}</p>
      </blockquote>
      <span className="scene-face">
        <Face portrait={portraitOf(person)} mood={MOODS[side]} facing={side === 0 ? 1 : -1} />
      </span>
      <div className="scene-choice">
        <button type="button" className="choice-button" disabled={!can} onClick={decide}>
          {button}
        </button>
        <Outlook choice={choice} />
        {!can && <p className="text-sm text-danger">{text.poor}</p>}
      </div>
    </section>
  );
}

/** What can come of it. The chances are the real ones. */
function Outlook({ choice: { now, ends, after } }: { choice: Choice }) {
  return (
    <div className="outlook">
      {now && (
        <p>
          <Effects effect={now} />
        </p>
      )}
      {ends.map((end, at) => (
        <p key={JSON.stringify(end)}>
          {ends.length > 1 && (
            <span className="odds">{text.odds(Math.round(chanceOf(ends, at) * 10))}</span>
          )}
          <Effects effect={end} />
        </p>
      ))}
      {after ? <p className="text-sm text-muted">{text.later(after)}</p> : null}
    </div>
  );
}

/** How it turned out, told by the one who wanted it. */
export function MomentTold({ told }: { told: MomentEnd }) {
  const words = moments[told.key];
  const end = MOMENTS[told.key]?.choices[told.choice].ends[told.end];
  const person = told.people[told.choice];
  // A bad end is told by the other one, who had said so.
  const list = end ? describe(end) : [];
  const well = !list.some(({ good }) => !good);
  useEffect(() => play(well ? 'coin' : 'wrong'), [well]);
  if (!words || !end) return null;
  return (
    <dialog open aria-label={words.title} className="told land-sheet pops">
      <span className="told-prop">
        <Prop moment={told.key} />
      </span>
      <span className="told-face">
        <Face portrait={portraitOf(person)} mood={well ? 'happy' : 'worried'} />
      </span>
      <div className="min-w-0 flex-1 py-5">
        <p className="text-sm font-semibold text-sky">{nameOfPerson(person)}</p>
        <h1 className="text-xl">{words.sides[told.choice][2][told.end]}</h1>
        <p className="mt-3 flex flex-wrap gap-1.5">
          <Effects effect={end} />
        </p>
        <div className="mt-4">
          <MainButton onClick={() => doIt(closeMoment) && goOn()}>{text.goOn}</MainButton>
        </div>
      </div>
    </dialog>
  );
}
