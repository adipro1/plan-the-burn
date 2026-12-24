import type { Chapter } from './technologies.ts';

/** What has to be reached in a chapter, in this order. The rules know when it is. */
export type ChapterGoal =
  | 'first-signal'
  | 'lab'
  | 'eyes'
  | 'whole-earth'
  | 'launch-pad'
  | 'edge-of-space'
  | 'own-orbit'
  | 'station';

/** Goals whose way is not built yet. Everybody sees them, and nobody is sent there. */
export const STILL_TO_COME: readonly ChapterGoal[] = ['own-orbit', 'station'];

export interface ChapterInfo {
  readonly number: Chapter;
  /** Key of its name, its picture and its texts. */
  readonly key: 'orbit' | 'rocket' | 'moon' | 'mars' | 'europa';
  /** Empty as long as the chapter is not built. Nobody sees them before the chapter has begun. */
  readonly goals: readonly ChapterGoal[];
}

/** The whole way, from an empty field to Europa. */
export const CHAPTERS: readonly ChapterInfo[] = [
  { number: 1, key: 'orbit', goals: ['first-signal', 'lab', 'eyes', 'whole-earth'] },
  { number: 2, key: 'rocket', goals: ['launch-pad', 'edge-of-space', 'own-orbit', 'station'] },
  { number: 3, key: 'moon', goals: [] },
  { number: 4, key: 'mars', goals: [] },
  { number: 5, key: 'europa', goals: [] },
];
