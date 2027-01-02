import { chaptersOf } from '../../game/company/chapters.ts';
import type { Company } from '../../game/company/state.ts';

/** Whether the whole story has been told. Then the game goes on without one. */
export const isOver = (company: Company): boolean =>
  chaptersOf(company).every(({ state }) => state === 'done');
