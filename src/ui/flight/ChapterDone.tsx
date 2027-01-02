import { CHAPTERS } from '../../data/company/chapters.ts';
import { journeyText } from '../../text/journey.ts';

/** Over the title of every last page: which chapter of how many it was, and how many are left. */
export const ChapterDone = ({ number }: { number: number }) => (
  <p className="chapter-done">
    <span aria-hidden="true">
      {CHAPTERS.map((chapter) => (
        <i key={chapter.key} data-done={chapter.number <= number || undefined} />
      ))}
    </span>
    {journeyText.complete(number)}
  </p>
);
