import { flyTouch } from '../../../game/company/mars/asteroid.ts';
import { flyBounce } from '../../../game/company/mars/bounce.ts';
import type { Voyage } from '../../../game/company/mars/state.ts';
import { flyMars } from '../../../game/company/rocket/mars.ts';

/**
 * What the crew would still answer, until this landing has an end. Where no film can be shown, the
 * craft must come down all the same.
 */
export function crewAnswers({ landing }: Voyage): readonly string[] {
  if (!landing) return [];
  const said: string[] = [];
  // No landing asks this often. It only makes sure that this comes to an end.
  while (said.length < 20) {
    const next =
      landing.by === 'crane'
        ? flyMars(landing.plan, [...landing.choices, ...said] as typeof landing.choices).next
        : landing.by === 'bounce'
          ? flyBounce(landing.plan, [...landing.choices, ...said]).next
          : flyTouch(landing.plan, [...landing.choices, ...said]).next;
    if (!next) break;
    said.push(next.crew);
  }
  return said;
}

/** For a film that could not be made: the crew decides, and the story goes on. */
export function landUnseen(
  voyage: Voyage,
  answer: (choice: never) => void,
  done: () => void,
): void {
  for (const choice of crewAnswers(voyage)) answer(choice as never);
  done();
}
