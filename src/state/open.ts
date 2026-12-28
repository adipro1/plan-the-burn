import { LAST_CHAPTER } from '../data/company/technologies.ts';

/**
 * The last chapter that can be begun on this page. A chapter that is still being built opens only
 * where somebody asks for it: `VITE_CHAPTERS=2 npm run dev`, or the same in front of a build.
 */
export const OPEN_CHAPTERS = Number(import.meta.env['VITE_CHAPTERS'] ?? LAST_CHAPTER);
