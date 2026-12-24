import { useEffect, useRef, useState } from 'react';
import { type ChapterState, chaptersOf, type GoalState } from '../../game/company/chapters.ts';
import { nextStep } from '../../game/company/guide.ts';
import { chapterNow, nextGoal, placeOfGoal } from '../../game/company/journey.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { open, runTime } from '../../state/agencyStore.ts';
import { journeyText as text } from '../../text/journey.ts';
import { agencyText, stepText } from '../../text/agency.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Sign } from '../workshop/pieces.tsx';
import { useRest } from './carry.ts';
import { JourneyMap, leftOf, stateOf } from './JourneyMap.tsx';
import { JourneyPatch } from './JourneyPictures.tsx';
import { SCREENS, screenOf, useCompany } from './parts.tsx';

/** The way from the field to Europa, with a ticket for the chapter that is chosen on it. */
export function JourneyScreen({ stage }: { stage: LandStage }) {
  useRest(stage, 400);
  const company = useCompany();
  const chapters = chaptersOf(company);
  const now = chapterNow(company).number;
  const [chosen, setChosen] = useState<number>(now);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current;
    const before = document.activeElement;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    return () => {
      dialog?.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);
  const chapter = chapters.find(({ number }) => number === chosen);
  // The next goal stands out only if the golden button leads to it.
  const to = SCREENS[nextStep(company).kind];
  const left = chapter?.number === now ? leftOf(chapters, chapter) : null;
  return (
    <dialog
      ref={box}
      className="journey"
      aria-label={text.title}
      onCancel={(event) => {
        event.preventDefault();
        open(null);
      }}
    >
      <JourneyMap chapters={chapters} now={now} chosen={chosen} onChoose={setChosen} />
      <h1 className="journey-title">{text.title}</h1>
      <button
        type="button"
        aria-label={text.close}
        title={text.close}
        onClick={() => open(null)}
        className="round-button land-panel journey-close"
      >
        <Sign name="close" />
      </button>
      {chapter && (
        <section key={chapter.key} className="journey-ticket" aria-live="polite">
          <div className="journey-words">
            <p>
              <span className="text-sky">{text.chapter(chapter.number)}</span>
              <span>{stateOf(chapters, chapter)}</span>
            </p>
            <h2 className="title">{text.names[chapter.key]}</h2>
            <p>{text.lines[chapter.key]}</p>
            {left && <p className="journey-left">{left}</p>}
            {chapter.steps.length > 0 ? (
              <Go chapter={chapter} onAhead={() => setChosen(chapter.number + 1)} />
            ) : null}
          </div>
          {chapter.steps.length > 0 ? (
            <ul>
              {chapter.steps.map((goal) => (
                <Goal
                  key={goal.key}
                  goal={goal}
                  next={goal === nextGoal(chapter) && placeOfGoal(company, goal.key) === to}
                />
              ))}
            </ul>
          ) : (
            <Treats chapter={chapter} />
          )}
        </section>
      )}
    </dialog>
  );
}

/** What a chapter that is still to come will bring. */
export const Treats = ({ chapter }: { chapter: ChapterState }) => (
  <ul data-treats>
    {text.promises[chapter.key].map(([picture, name]) => (
      <li key={picture} className="journey-goal">
        <JourneyPatch name={picture} sewn={0} />
        <b>{name}</b>
      </li>
    ))}
  </ul>
);

/** Leads to the same next step that Toni speaks of on the land, or to what comes after the chapter. */
function Go({ chapter, onAhead }: { chapter: ChapterState; onAhead: () => void }) {
  const company = useCompany();
  const step = nextStep(company);
  const to = SCREENS[step.kind];
  return (
    <div className="mt-4">
      {nextGoal(chapter) ? (
        to ? (
          <MainButton onClick={() => open(to, screenOf(step, company))}>
            {stepText(step).button ?? text.go[to]}
          </MainButton>
        ) : (
          <MainButton onClick={() => runTime(true, { screen: null })}>{agencyText.run}</MainButton>
        )
      ) : (
        <SideButton onClick={onAhead}>{text.ahead}</SideButton>
      )}
    </div>
  );
}

function Goal({ goal, next }: { goal: GoalState; next: boolean }) {
  const company = useCompany();
  const { key, have, needed, done } = goal;
  const inside = (
    <>
      <JourneyPatch name={key} sewn={have / needed} />
      <b>{text.goals[key]}</b>
      <span>
        {done ? (
          <>
            <Sign name="tick" className="size-4" />
            {text.reached}
          </>
        ) : (
          text.progress[key](have, needed)
        )}
      </span>
    </>
  );
  return (
    <li>
      {done ? (
        <div className="journey-goal" data-done="">
          {inside}
        </div>
      ) : (
        <button
          type="button"
          className="journey-goal"
          data-next={next || undefined}
          title={text.go[placeOfGoal(company, key)]}
          onClick={() => open(placeOfGoal(company, key))}
        >
          {inside}
        </button>
      )}
    </li>
  );
}
