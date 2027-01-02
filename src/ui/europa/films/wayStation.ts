import type { ModuleKey } from '../../../data/company/orbital.ts';
import type { Company } from '../../../game/company/state.ts';
import { firstName } from '../../../text/astronauts.ts';
import { wingWords } from '../../../text/europa-way.ts';

/** The own station as it is by now. Without one the first rooms stand in for it. */
export const modulesOf = ({ orbital }: Company): readonly ModuleKey[] =>
  orbital && orbital.modules.length > 0 ? orbital.modules : ['living', 'power'];

/** Who is outside, by first name. */
export const nameOfWalker = (key: string | null): string =>
  key === null ? wingWords.somebody : firstName(key);

/** The engines have shaken the wing too hard. From then on one of its panels stays bent. */
export const bentWing = ({ europa }: Company): boolean =>
  europa?.choices[0] === 'shake' && europa.plan?.loose === false;
