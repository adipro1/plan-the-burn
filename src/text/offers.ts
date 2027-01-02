import { chapterThreeText } from './chapter-three.ts';
import { chapterTwoText } from './chapter-two.ts';
import { europaLandText } from './europa-land.ts';
import { marsWayText } from './mars-way.ts';

/** How the next chapter is offered, by its number. */
export const offerOf = (chapter: number) =>
  chapter > 4
    ? europaLandText.offer
    : chapter > 3
      ? marsWayText.offer
      : chapter > 2
        ? chapterThreeText.offer
        : chapterTwoText.offer;
/** What a client wants, for the jobs of all chapters. */
export const rocketJobText = (
  job: string,
): { readonly name: string; readonly client: string; readonly text: string } | undefined =>
  chapterThreeText.jobs[job] ??
  chapterTwoText.jobs[job] ??
  marsWayText.jobs[job] ??
  europaLandText.jobs[job];
