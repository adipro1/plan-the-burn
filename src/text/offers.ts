import { chapterThreeText } from './chapter-three.ts';
import { chapterTwoText } from './chapter-two.ts';

/** How the next chapter is offered, by its number. */
export const offerOf = (chapter: number) =>
  chapter > 2 ? chapterThreeText.offer : chapterTwoText.offer;
/** What a client wants, for the jobs of all chapters. */
export const rocketJobText = (
  job: string,
): { readonly name: string; readonly client: string; readonly text: string } | undefined =>
  chapterThreeText.jobs[job] ?? chapterTwoText.jobs[job];
