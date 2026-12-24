import { type CSSProperties, useEffect, useState } from 'react';
import type { ChapterGoal } from '../../data/company/chapters.ts';
import { chaptersOf } from '../../game/company/chapters.ts';
import {
  chapterNow,
  freshMarks,
  type Marks,
  marksOf,
  nextGoal,
  type Unlock,
} from '../../game/company/journey.ts';
import { lessonOf } from '../../game/company/guide.ts';
import type { Company } from '../../game/company/state.ts';
import { alertOf, open, useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { journeyText as text } from '../../text/journey.ts';
import { play } from './effects.ts';
import { JourneyCloth, JourneyPatch } from './JourneyPictures.tsx';
import { goalAhead } from './JourneyMap.tsx';

/** The label at the top edge: which chapter is played, and one stitch for every goal of it. */
export function JourneyMark({ company }: { company: Company }) {
  // The first satellite has everybody's attention. What it was good for shows afterwards.
  if (lessonOf(company) !== null) return null;
  const chapter = chapterNow(company);
  const { number, key, steps, state } = chapter;
  const reached = steps.filter(({ done }) => done).length;
  const after = chaptersOf(company)[number];
  const ahead = goalAhead(chapter) ?? (after && text.names[after.key]);
  return (
    <button
      type="button"
      className="journey-mark"
      onClick={() => open('journey')}
      aria-label={`${text.open}. ${text.chapter(number)}: ${text.names[key]}. ${text.share(reached, steps.length)}`}
      title={ahead ? text.next(ahead) : text.open}
    >
      <span className="journey-mark-words">
        {state === 'done' ? (
          <b className="title">{text.complete(number)}</b>
        ) : (
          <>
            <span>{text.chapter(number)}</span>
            <b className="title">{text.names[key]}</b>
          </>
        )}
      </span>
      <span className="journey-stitches" aria-hidden="true">
        {steps.map((goal) => (
          <span
            key={goal.key}
            data-next={goal === nextGoal(chapter) || undefined}
            style={{ '--sewn': goal.have / goal.needed } as CSSProperties}
          />
        ))}
      </span>
    </button>
  );
}

type Moment =
  | { readonly goal: ChapterGoal; readonly next: string | null }
  | { readonly unlocks: readonly Unlock[] };

/** How long each is on the screen, ms. The patch flies into the label at the end. */
const LASTS = { goal: 3000, unlocks: 3400 } as const;
/** The land has a moment for itself before anything comes. */
const REST = 900;

/** Whether nothing else wants to be looked at. */
function isFree(): boolean {
  const state = useAgency.getState();
  const { company, screen, placing, result, after, launchDay, advert, title } = state;
  return (
    company !== null &&
    title === null &&
    screen === null &&
    placing === null &&
    result === null &&
    after === null &&
    launchDay === null &&
    !advert &&
    !company.rescue &&
    !company.crew?.moment &&
    !company.crew?.told &&
    alertOf(state) === null &&
    useLand.getState().mode === 'land' &&
    !document.hidden
  );
}

/**
 * A goal is reached: its patch lands, the seam closes, and it flies into the label at the top. It
 * never waits for the player and nothing has to be closed. What to celebrate follows from the
 * game before and after, so nothing about it is saved.
 */
export function JourneyMoments() {
  const [moment, setMoment] = useState<Moment | null>(null);
  useEffect(() => {
    const { company, game } = useAgency.getState();
    let known: { readonly game: number; readonly marks: Marks } | null = company && {
      game,
      marks: marksOf(company),
    };
    let queue: Moment[] = [];
    let free = 0;
    let until = 0;
    const stop = useAgency.subscribe((now, before) => {
      if (now.company === before.company && now.game === before.game) return;
      if (!now.company) return;
      const marks = marksOf(now.company);
      if (known && known.game === now.game) {
        const { goals, unlocks } = freshMarks(known.marks, marks);
        const next = goalAhead(chapterNow(now.company));
        queue.push(...goals.map((goal) => ({ goal, next })));
        if (unlocks.length > 0) queue.push({ unlocks });
      } else queue = [];
      known = { game: now.game, marks };
    });
    const timer = setInterval(() => {
      if (queue.length === 0 && until === 0) return;
      const now = performance.now();
      if (!isFree()) {
        // Whoever goes on playing has seen enough of it.
        free = 0;
        if (until > 0) {
          until = 0;
          setMoment(null);
        }
        return;
      }
      if (until > 0 && now < until) return;
      if (until > 0) {
        until = 0;
        free = now;
        setMoment(null);
        return;
      }
      if (free === 0) free = now;
      if (now - free < REST) return;
      const next = queue.shift();
      if (!next) return;
      until = now + ('goal' in next ? LASTS.goal : LASTS.unlocks);
      setMoment(next);
      play('stamp');
      setTimeout(() => play('right'), 420);
    }, 200);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);
  if (!moment) return null;
  return (
    <div className="journey-moment" aria-live="polite">
      <JourneyCloth />
      {'goal' in moment ? (
        <>
          <JourneyPatch name={moment.goal} className="journey-moment-patch" />
          <p>
            <b className="title">{text.goals[moment.goal]}</b>
            {moment.next && <span>{text.next(moment.next)}</span>}
          </p>
        </>
      ) : (
        <>
          <ul>
            {moment.unlocks.map((unlock) => (
              <li key={unlock}>
                <JourneyPatch name={unlock} />
                <b>{text.unlocks[unlock]}</b>
              </li>
            ))}
          </ul>
          <p>
            <span>{text.unlocked}</span>
          </p>
        </>
      )}
    </div>
  );
}
