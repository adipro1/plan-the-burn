import type { Dice } from './faults.ts';

/** Stand-in with the agreed names, replaced on joining. */
export type HomeChoice = string;
export interface HomePlan {
  readonly angle: number;
  readonly dice: number;
}
export interface HomeEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
}
export const planHome = (dice: Dice): HomePlan => ({ angle: dice(), dice: dice() });
export const homeChoices = (_plan: HomePlan): readonly HomeChoice[] => ['steep', 'right', 'flat'];
export const endHome = ({ dice }: HomePlan, choice: HomeChoice): HomeEnd => ({
  outcome: dice < (choice === 'right' ? 0.8 : 0.35) ? 'success' : dice < 0.9 ? 'partial' : 'lost',
});
