import { useEffect, useRef, useState } from 'react';
import { CHAPTERS } from '../../data/company/chapters.ts';
import { type ChapterState, chaptersOf, type GoalState } from '../../game/company/chapters.ts';
import { isOver } from './over.ts';
import { nextStep, rocketStep } from '../../game/company/guide.ts';
import { chapterNow, nextGoal, placeOfGoal } from '../../game/company/journey.ts';
import { chapterOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { canTurnPage } from '../../state/chapter.ts';
import { open, runTime } from '../../state/agencyStore.ts';
import { journeyText as text } from '../../text/journey.ts';
import { agencyText } from '../../text/agency.ts';
import { offerOf } from '../../text/offers.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Sign } from '../workshop/pieces.tsx';
import { useRest } from './carry.ts';
import { ChapterCard } from './JourneyCards.tsx';
import { JourneyMap, leftOf, stateOf } from './JourneyMap.tsx';
import { JourneyPatch } from './JourneyPictures.tsx';
import { actionOf, SCREENS, useCompany, wordsOf } from './parts.tsx';

/** From chapter 2 on, the page speaks of what the chapter is about before any usual work. */
const stepOfChapter = (company: Company) =>
  (chapterOf(company) > 1 ? rocketStep(company) : null) ?? nextStep(company);

/** The way from the field to Europa, with a ticket for the chapter that is chosen on it. */
export function JourneyScreen({ stage }: { stage: LandStage }) {
  useRest(stage, 400);
  const company = useCompany();
  const chapters = chaptersOf(company);
  const now = chapterNow(company).number;
  const [chosen, setChosen] = useState<number>(canTurnPage(company) ? now + 1 : now);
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
  const to = SCREENS[stepOfChapter(company).kind];
  const ended = isOver(company);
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
        <section
          key={chapter.key}
          className="journey-ticket"
          data-ahead={chapter.steps.length === 0 || undefined}
          aria-live="polite"
        >
          {chapter.steps.length === 0 && <ChapterCard chapter={chapter.key} />}
          <div className="journey-words">
            <p>
              <span className="text-sky">{text.chapterOf(chapter.number)}</span>
              <span>{stateOf(chapters, chapter)}</span>
            </p>
            <h2 className="title">{text.names[chapter.key]}</h2>
            <p>{ended && chapter.number === now ? text.free.text : text.lines[chapter.key]}</p>
            {left && <p className="journey-left">{left}</p>}
            {chapter.steps.length > 0 ? (
              <Go chapter={chapter} onAhead={() => setChosen(chapter.number + 1)} />
            ) : chapter.number === now + 1 && canTurnPage(company) ? (
              <div className="mt-4">
                <MainButton onClick={() => open('chapter')}>
                  {offerOf(chapter.number).begin}
                </MainButton>
              </div>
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
  const step = stepOfChapter(company);
  const action = actionOf(step, company);
  // A satellite is not what this chapter is about, so the page says what the button means.
  const usual = chapterOf(company) > 1 && rocketStep(company) === null;
  return (
    <div className="mt-4">
      {chapter.state === 'now' && action && usual && (
        <p className="mb-2 text-sm text-muted">
          {chapterTwoText.meanwhile(wordsOf(step, company).text)}
        </p>
      )}
      {chapter.state === 'now' ? (
        action ? (
          <MainButton onClick={action.go}>{action.name}</MainButton>
        ) : (
          <MainButton onClick={() => runTime(true, { screen: null })}>{agencyText.run}</MainButton>
        )
      ) : (
        <Onwards chapter={chapter} onAhead={onAhead} />
      )}
    </div>
  );
}

/** After a chapter comes the next one, and after the last one the free game. */
const Onwards = ({ chapter, onAhead }: { chapter: ChapterState; onAhead: () => void }) =>
  chapter.number < CHAPTERS.length ? (
    <SideButton onClick={onAhead}>{text.ahead}</SideButton>
  ) : (
    <MainButton onClick={() => open(null)}>{text.tease.button}</MainButton>
  );

function Goal({ goal, next }: { goal: GoalState; next: boolean }) {
  const company = useCompany();
  const { key, have, needed, done, later } = goal;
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
        ) : later ? (
          text.soon
        ) : (
          text.progress[key](have, needed)
        )}
      </span>
    </>
  );
  return (
    <li>
      {done || later ? (
        <div className="journey-goal" data-done={done || undefined} data-later={later || undefined}>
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
