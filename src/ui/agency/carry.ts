import { useEffect } from 'react';
import { create } from 'zustand';
import type { ChapterGoal } from '../../data/company/chapters.ts';
import type { LandStage } from '../../render/land/LandStage.ts';

/** A patch lies this far from the edges of the window, px. */
export interface Spot {
  readonly left: number;
  readonly top: number;
  readonly size: number;
}

interface Carry {
  /** The goal that a card tells of, until its patch has arrived in the label at the top. */
  readonly goal: ChapterGoal | null;
  /** Where the patch lay when the card was closed, or null while the card is open. */
  readonly from: Spot | null;
  /** Goals that a card has told of already. They need no moment of their own. */
  readonly told: readonly ChapterGoal[];
  /** A badge is on the screen, or is about to come. */
  readonly badge: boolean;
  /** Everybody celebrates a flight that nobody will forget, and nobody speaks of work. */
  readonly great: boolean;
  /** It was the flight that brought people to the Moon, or around it. */
  readonly moon: boolean;
}

export const useCarry = create<Carry>()(() => ({
  goal: null,
  from: null,
  told: [],
  badge: false,
  great: false,
  moon: false,
}));

/** A card is being closed: its patch sets off from where it lies. */
export function sendOff(): void {
  const patch = document.querySelector('.goal-reached .goal-patch')?.getBoundingClientRect();
  if (useCarry.getState().goal === null) return;
  if (!patch || patch.width === 0) return drop();
  useCarry.setState({ from: { left: patch.left, top: patch.top, size: patch.width } });
}

/** The patch is where it belongs, or nobody waits for it any more. */
export const drop = (): void => useCarry.setState({ goal: null, from: null });

/** Lets the land rest as soon as something has covered all of it, and wakes it afterwards. */
export function useRest(stage: LandStage, covered: number): void {
  useEffect(() => {
    const timer = setTimeout(() => (stage.resting = true), covered);
    return () => {
      clearTimeout(timer);
      stage.resting = false;
    };
  }, [stage, covered]);
}
