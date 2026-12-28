import type { Company } from '../../game/company/state.ts';
import type { Livery } from './looks.ts';

/** Colours that stand out on a white hull and in front of a blue sky. */
const ACCENTS = [0xffb71b, 0xe2502f, 0x2f7fd0, 0x2a9d6a] as const;

/**
 * How the rockets of an agency look: its name down the side, and one colour that is always the same
 * for the same name.
 */
export function liveryOf({ name }: Pick<Company, 'name'>): Livery {
  const sum = [...name.trim()].reduce((all, letter) => all + (letter.codePointAt(0) ?? 0), 0);
  return {
    hull: 'white',
    accent: ACCENTS[sum % ACCENTS.length] ?? ACCENTS[0],
    stripes: 'bands',
    name: name.trim(),
  };
}
