import type { Notice } from '../game/company/state.ts';

/**
 * Words that belong to a later chapter and are loaded with it. Everything that asks for a word of
 * theirs asks here, so that nobody has to load a chapter that has not begun.
 */
interface Later {
  notice:
    ((notice: Pick<Notice, 'kind' | 'values'>) => { title: string; text: string } | null) | null;
  refusals: Readonly<Record<string, string>>;
}
export const later: Later = { notice: null, refusals: {} };
