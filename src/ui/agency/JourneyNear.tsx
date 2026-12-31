import type { CSSProperties } from 'react';
import type { ChapterGoal } from '../../data/company/chapters.ts';
import { type ChapterState, chaptersOf } from '../../game/company/chapters.ts';
import { chapterNow, nextGoal, shareOf } from '../../game/company/journey.ts';
import type { Company } from '../../game/company/state.ts';
import { journeyText as text } from '../../text/journey.ts';
import { JourneyPatch, type PictureName } from './JourneyPictures.tsx';

/** How the chapters show how near the next one is: one stitch for every goal, and then its patch. */

/** One stitch for every goal. `coming` is on its way to the label, so its stitch still waits. */
export const Stitches = ({
  chapter,
  coming = null,
}: {
  chapter: ChapterState;
  coming?: ChapterGoal | null;
}) => (
  <span className="journey-stitches" aria-hidden="true">
    {chapter.steps.map((goal) => (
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
);

/** The chapter that comes after the one that is played, or nothing after the last. */
export const chapterAhead = (company: Company): ChapterState | undefined =>
  chaptersOf(company)[chapterNow(company).number];

/** After a goal: a short look at how much of the way to the next chapter is sewn. */
export function Near({ company }: { company: Company }) {
  const next = chapterAhead(company);
  const chapter = chapterNow(company);
  if (!next || chapter.state === 'done') return null;
  return (
    <span className="journey-near" title={text.names[next.key]}>
      <Stitches chapter={chapter} />
      <JourneyPatch name={next.key} sewn={shareOf(chapter)} />
    </span>
  );
}

/** The five patches in a row, each a little larger than the one before. The whole game at a glance. */
export const JourneyStrip = ({ names }: { names: readonly PictureName[] }) => (
  <div className="journey-strip" aria-hidden="true">
    {names.map((name, i) => (
      <JourneyPatch key={name} name={name} sewn={i === 0 ? 0.12 : 0} />
    ))}
  </div>
);
