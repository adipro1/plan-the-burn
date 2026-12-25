import { ROCKET_JOBS } from '../../data/company/rockets.ts';
import type { Step } from '../../game/company/guide.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { JobPicture } from '../rocket/JobPicture.tsx';
import { useCompany } from './parts.tsx';

/** After the end of the chapter: the next great thing as a picture, with the pieces that are up. */
export function GreatGoal({ step }: { step: Step }) {
  const { jobs } = hangarOf(useCompany());
  if (step.kind !== 'rocket' || step.why !== 'great' || step.job === null) return null;
  const all = ROCKET_JOBS[step.job]?.flights ?? 1;
  const done = jobs[step.job] ?? 0;
  return (
    <figure className="mt-3 overflow-hidden rounded-[10px] bg-raised">
      <JobPicture job={step.job} />
      {all > 1 && done > 0 && (
        <figcaption className="px-3 py-2 text-sm font-semibold">
          {chapterTwoText.rocket.pieces(done, all)}
        </figcaption>
      )}
    </figure>
  );
}
