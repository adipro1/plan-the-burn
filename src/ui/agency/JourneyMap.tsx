import { type CSSProperties, useRef } from 'react';
import type { ChapterState } from '../../game/company/chapters.ts';
import { nextGoal, shareOf } from '../../game/company/journey.ts';
import { chapterName, journeyText as text } from '../../text/journey.ts';
import { JourneyCloth, JourneyPatch } from './JourneyPictures.tsx';
import { MAP, Scene, STATIONS, Way } from './JourneyScene.tsx';

/** The thread stops at the edge of the patch it leads to, and a little way beyond the last one. */
const NEARLY = 0.72;
const AHEAD = 0.42;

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
  const first = chapters.find(({ steps }) => steps.length === 0);
  return chapter === first ? text.states.building : text.states.later;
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
  return (
    <div className="journey-map">
      <JourneyCloth />
      <Scene />
      <Way sewn={sewnOf(chapters, at)} />
      <ol
        ref={list}
        onKeyDown={(event) => {
          const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
          if (!way || !onChoose) return;
          event.preventDefault();
          const next = Math.min(chapters.length, Math.max(1, chosen + way));
          onChoose(next);
          list.current?.querySelectorAll('button')[next - 1]?.focus();
        }}
      >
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
                autoFocus={onChoose !== undefined && chosen === number}
                onClick={() => onChoose?.(number)}
              >
                <JourneyPatch name={key} sewn={steps.length > 0 ? shareOf(chapter) : 0} />
                <span className="journey-tape">
                  <small>{text.chapter(number)}</small>
                  <b className="title">{text.names[key]}</b>
                </span>
                {steps.length === 0 && (
                  <span className="journey-treats">
                    {text.promises[key].map(([picture]) => (
                      <JourneyPatch key={picture} name={picture} sewn={0} />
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

/** One goal of the chapter in words: the next one. */
export const goalAhead = (chapter: ChapterState): string | null => {
  const goal = nextGoal(chapter);
  return goal && text.goals[goal.key].name;
};
