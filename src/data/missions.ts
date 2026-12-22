import type { Design } from './parts.ts';

/** Heights above the surface of Earth, km. */
export interface Mission {
  readonly id: 'first-orbit';
  /** An arc that has just been left by the booster. */
  readonly start: {
    readonly highest: number;
    readonly lowest: number;
    readonly secondsBeforeTop: number;
  };
  readonly payload: number;
  readonly design: Design;
  /** The finished orbit must stay between these two heights. */
  readonly goal: {
    readonly lowestAtLeast: number;
    readonly highestAtMost: number;
    readonly best: number;
  };
  /** The burn that is already placed: when, and how far its control goes. */
  readonly burn: { readonly time: number; readonly maxDeltaV: number };
}

export const FIRST_ORBIT: Mission = {
  id: 'first-orbit',
  start: { highest: 250, lowest: -400, secondsBeforeTop: 300 },
  payload: 500,
  design: { frame: 'light', engine: 'a', tank: 's', guidance: 'basic', power: 'battery' },
  goal: { lowestAtLeast: 180, highestAtMost: 400, best: 250 },
  burn: { time: 300, maxDeltaV: 400 },
};
