import type { MeetKind } from '../../../data/company/rockets.ts';
import type { Dice } from './faults.ts';

/** Stand-in with the agreed names, replaced on joining. */
export type MeetChoice = string;
export interface MeetPlan {
  readonly kind: MeetKind;
  readonly dice: number;
}
export interface MeetEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
}
export const planMeet = (kind: MeetKind, dice: Dice, _experience: number): MeetPlan => ({
  kind,
  dice: dice(),
});
/** What can be chosen next, or nothing when it is over. */
export const meetChoices = (
  _plan: MeetPlan,
  soFar: readonly MeetChoice[],
): readonly MeetChoice[] => (soFar.length < 2 ? ['slow', 'quick'] : []);
export const endMeet = ({ dice }: MeetPlan, choices: readonly MeetChoice[]): MeetEnd => {
  const good = choices.filter((one) => one === 'slow').length;
  return {
    outcome: dice < 0.4 + 0.22 * good ? 'success' : dice < 0.93 ? 'partial' : 'lost',
  };
};
