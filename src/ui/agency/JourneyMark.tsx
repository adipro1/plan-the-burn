import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { canTurnPage } from '../../state/chapter.ts';
import { offerOf } from '../../text/offers.ts';
import { drop, useCarry } from './carry.ts';
import { JourneyCloth, JourneyPatch, type PictureName } from './JourneyPictures.tsx';
import { leftOf } from './JourneyMap.tsx';

/** The label at the top edge: which chapter is played, and one stitch for every goal of it. */
export function JourneyMark({ company }: { company: Company }) {
  // A stitch is sewn when its patch arrives.
  const coming = useCarry((s) => s.goal);
  // The first satellite has everybody's attention. What it was good for shows afterwards.
  if (lessonOf(company) !== null) return null;
  const chapter = chapterNow(company);
  const { number, key, steps, state } = chapter;
  const reached = steps.filter(({ done }) => done).length;
  const left = leftOf(chaptersOf(company), chapter);
  return (
    <button
      type="button"
      className="journey-mark"
      onClick={() => open('journey')}
      aria-label={`${text.open}. ${text.chapter(number)}: ${text.names[key]}. ${text.share(reached, steps.length)}`}
      title={left ?? text.open}
    >
      <span className="journey-mark-words">
        {canTurnPage(company) ? (
          <>
            <span>{text.chapter(number + 1)}</span>
            <b className="title">{offerOf(number + 1).ready}</b>
          </>
        ) : state === 'done' ? (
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
            style={
              {
                '--sewn': (goal.key === coming ? goal.have - 1 : goal.have) / goal.needed,
              } as CSSProperties
            }
          />
        ))}
      </span>
    </button>
  );
}

/**
 * On the card that tells of a success: it was a goal, too. Its patch flies into the label when the
 * card is closed with `sendOff`. While a screen only covers the card, the stitch goes on waiting.
 */
export function GoalReached({ company, goal }: { company: Company; goal: ChapterGoal }) {
  useLayoutEffect(() => {
    const { told } = useCarry.getState();
    useCarry.setState({ goal, from: null, told: told.includes(goal) ? told : [...told, goal] });
  }, [goal]);
  return (
    <div className="goal-reached">
      <JourneyCloth />
      <span className="goal-patch">
        <JourneyPatch name={goal} />
      </span>
      <p>
        <b>{text.goal}</b>
        <span>{leftOf(chaptersOf(company), chapterNow(company))}</span>
      </p>
    </div>
  );
}

const FLIGHT = 950;

/** The patch on its way from the card to the label. It waits until the land can be seen again. */
function Flying() {
  const { goal, from } = useCarry();
  const ready = useLand((s) => s.mode === 'land' && !s.dark);
  const box = useRef<HTMLDivElement>(null);
  // While another page after the flight is open, nothing flies.
  const paged = useAgency((s) => s.result !== null);
  const away = !goal || !from || paged;
  useEffect(() => {
    const element = box.current;
    if (away || !ready || !element) return undefined;
    const mark = document.querySelector('.journey-mark')?.getBoundingClientRect();
    if (!mark || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drop();
      return undefined;
    }
    const x = mark.left + mark.width / 2 - (from.left + from.size / 2);
    // It may still be sliding in, but it always hangs from the top edge.
    const y = mark.height / 2 - (from.top + from.size / 2);
    const flight = element.animate(
      [
        { transform: 'none', easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        {
          transform: `translate(${String(x * 0.12)}px, ${String(y * 0.04 + 22)}px) scale(1.35)`,
          offset: 0.36,
          easing: 'cubic-bezier(0.6, 0, 0.8, 0.6)',
        },
        { transform: `translate(${String(x)}px, ${String(y)}px) scale(0.3)` },
      ],
      { duration: FLIGHT, delay: 250, fill: 'both' },
    );
    flight.onfinish = () => {
      play('right');
      drop();
    };
    return () => flight.cancel();
  }, [away, ready, from]);
  if (away) return null;
  const { left, top, size } = from;
  return createPortal(
    <div ref={box} className="journey-flying" style={{ left, top, width: size, height: size }}>
      <JourneyPatch name={goal} />
    </div>,
    document.body,
  );
}

/** Something that no card has told of. */
interface Moment {
  readonly picture: PictureName;
  readonly title: string;
  readonly line: string | null;
}

/** How long it is on the screen, ms. The patch flies into the label at the end. */
const LASTS = 3000;
/** The land has a moment for itself before anything comes. Its own news begins earlier. */
const REST = 1300;

/** Whether nothing else wants to be looked at. */
function isFree(): boolean {
  const state = useAgency.getState();
  const { company, screen, placing, result, after, launchDay, advert, title } = state;
  const { mode, news, dark } = useLand.getState();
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
    mode === 'land' &&
    !dark &&
    news === null &&
    useCarry.getState().goal === null &&
    !document.hidden
  );
}

/**
 * Small news about the journey: something has become possible, or a goal is reached that no card
 * tells of. One comes after the other, and each only when nothing else wants to be looked at. It
 * never waits for the player and nothing has to be closed. What to show follows from the game
 * before and after, so nothing about it is saved.
 */
export function JourneyMoments() {
  const [moment, setMoment] = useState<Moment | null>(null);
  useEffect(() => {
    const { company, game } = useAgency.getState();
    let known: { readonly game: number; readonly marks: Marks } | null = company && {
      game,
      marks: marksOf(company),
    };
    let goals: ChapterGoal[] = [];
    let unlocks: Unlock[] = [];
    let free = 0;
    let until = 0;
    const stop = useAgency.subscribe((now, before) => {
      if (now.company === before.company && now.game === before.game) return;
      if (!now.company) return;
      const marks = marksOf(now.company);
      if (known && known.game === now.game) {
        const fresh = freshMarks(known.marks, marks);
        goals.push(...fresh.goals);
        unlocks.push(...fresh.unlocks.filter((unlock) => !unlocks.includes(unlock)));
      } else {
        goals = [];
        unlocks = [];
        useCarry.setState(useCarry.getInitialState());
      }
      known = { game: now.game, marks };
    });
    /** The next thing that nobody has told the player yet. */
    const nextMoment = (): Moment | null => {
      const { told } = useCarry.getState();
      const { company: now } = useAgency.getState();
      goals = goals.filter((goal) => !told.includes(goal));
      const goal = goals.shift();
      if (goal && now)
        return {
          picture: goal,
          title: text.goals[goal],
          line: leftOf(chaptersOf(now), chapterNow(now)),
        };
      const unlock = unlocks.shift();
      return unlock ? { picture: unlock, title: text.unlocks[unlock], line: text.unlocked } : null;
    };
    const timer = setInterval(() => {
      const badge = goals.length + unlocks.length > 0 || until > 0;
      if (useCarry.getState().badge !== badge) useCarry.setState({ badge });
      if (!badge) return;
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
      const next = nextMoment();
      if (!next) return;
      until = now + LASTS;
      setMoment(next);
      play('stamp');
      setTimeout(() => play('right'), 420);
    }, 200);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, []);
  return (
    <>
      <Flying />
      {moment && (
        <div className="journey-moment" aria-live="polite">
          <JourneyCloth />
          <JourneyPatch name={moment.picture} className="journey-moment-patch" />
          <p>
            <b className="title">{moment.title}</b>
            {moment.line && <span>{moment.line}</span>}
          </p>
        </div>
      )}
    </>
  );
}
