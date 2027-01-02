import { type CSSProperties, type KeyboardEvent, useRef } from 'react';
import type { ChapterState } from '../../game/company/chapters.ts';
import { OPEN_CHAPTERS } from '../../state/open.ts';
import { offerOf } from '../../text/offers.ts';
import { nextGoal, shareOf } from '../../game/company/journey.ts';
import { chapterName, journeyText as text } from '../../text/journey.ts';
import { JourneyCloth, JourneyPatch } from './JourneyPictures.tsx';
import { MAP, Scene, STATIONS, Way } from './JourneyScene.tsx';

/** The thread stops at the edge of the patch it leads to, and a little way beyond the last one. */
const NEARLY = 0.72;
const AHEAD = 0.42;
/** Every chapter is larger than the one before, and so is its patch. */
const GROWS = [1, 1.1, 1.2, 1.32, 1.5] as const;

/** How much of each piece of the thread is sewn. */
function sewnOf(chapters: readonly ChapterState[], now: number): number[] {
  return chapters.map((chapter, i) => {
    if (chapter.state === 'done') return 1;
    if (i === now) return 0.08 + shareOf(chapter) * (NEARLY - 0.08);
    // The chapter that is played is complete, and the next one is not built yet.
    return i === now + 1 && chapters[now]?.state === 'done' ? AHEAD : 0;
  });
}

/** What the map says about a chapter: complete, here, being built, or far away. */
export function stateOf(chapters: readonly ChapterState[], chapter: ChapterState): string {
  if (chapter.state === 'done') return text.states.done;
  if (chapter.steps.length > 0 && chapter.state === 'now') return text.states.now;
  // A chapter that is ready waits for the player, and for the one before.
  if (chapter.steps.length === 0 && chapter.number <= OPEN_CHAPTERS)
    return chapters[chapter.number - 2]?.state === 'done'
      ? offerOf(chapter.number).ready
      : text.states.later;
  const first = chapters.find(({ steps, number }) => steps.length === 0 && number > OPEN_CHAPTERS);
  return chapter === first ? text.states.building : text.states.later;
}

/** One word for the map: done, here, next, or the finale at the end. */
function tagOf(
  chapters: readonly ChapterState[],
  chapter: ChapterState,
  now: number,
): string | null {
  const { number, state } = chapter;
  if (state === 'done') return text.states.done;
  // A chapter whose turn has come, but that nobody has begun yet, is still the next one.
  if (number === now && chapters[now - 1]?.steps.length) return text.states.now;
  if (number === chapters.length) return text.finale;
  return number === now + 1 ? text.states.next : null;
}

/** The whole way in one picture, with a patch for every chapter. */
export function JourneyMap({
  chapters,
  now,
  chosen,
  onChoose,
}: {
  chapters: readonly ChapterState[];
  /** The number of the chapter that is played. */
  now: number;
  chosen: number;
  /** Without it the map is only a picture. */
  onChoose?: (chapter: number) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const at = chapters.findIndex(({ number }) => number === now);
  /** The arrow keys go along the thread. */
  const step = (event: KeyboardEvent) => {
    const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!way || !onChoose) return;
    event.preventDefault();
    const next = Math.min(chapters.length, Math.max(1, chosen + way));
    onChoose(next);
    list.current?.querySelectorAll('button')[next - 1]?.focus();
  };
  return (
    <div className="journey-map">
      <JourneyCloth />
      <Scene />
      <Way sewn={sewnOf(chapters, at)} />
      <ol ref={list}>
        {chapters.map((chapter, i) => {
          const [x, y] = STATIONS[i] ?? [0, 0];
          const { number, key, state, steps } = chapter;
          const played = number === now;
          const lit = played || state === 'done';
          return (
            <li
              key={key}
              style={
                {
                  '--x': `${String((x / MAP.wide) * 100)}%`,
                  '--y': `${String((y / MAP.high) * 100)}%`,
                  '--turn': i,
                  '--grows': GROWS[i],
                } as CSSProperties
              }
              data-lit={lit || undefined}
              data-now={played || undefined}
              data-chosen={chosen === number || undefined}
            >
              <button
                type="button"
                disabled={!onChoose}
                aria-pressed={chosen === number}
                aria-label={`${chapterName(chapter)}. ${stateOf(chapters, chapter)}`}
                onClick={() => onChoose?.(number)}
                onKeyDown={step}
              >
                <JourneyPatch name={key} sewn={steps.length > 0 ? shareOf(chapter) : 0} />
                <span className="journey-tape">
                  <small>{text.tape(number, tagOf(chapters, chapter, now))}</small>
                  <b className="title">{text.names[key]}</b>
                </span>
                {steps.length === 0 && (
                  <span className="journey-treats">
                    {text.promises[key].map(([picture, , word]) => (
                      <span key={picture}>
                        <JourneyPatch name={picture} sewn={0} />
                        <small>{word}</small>
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** How many goals are left until the next chapter, in words, or null when there is none. */
export function leftOf(chapters: readonly ChapterState[], chapter: ChapterState): string | null {
  if (chapter.state !== 'done' && chapter.steps.length > 0 && nextGoal(chapter) === null)
    return text.more;
  const left = chapter.steps.filter(({ done }) => !done).length;
  const next = chapters[chapter.number];
  if (left === 0) return null;
  return next ? text.left(left, next.key) : text.untilEnd(left);
}
