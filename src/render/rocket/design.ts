import { ENGINES, type EngineKey } from './engines.ts';
import type { Livery } from './looks.ts';

/** The three widths of tank that the workshop can roll, m. */
export const WIDTHS = [1.2, 1.8, 3] as const;

export interface StageDesign {
  /** m, one of WIDTHS. */
  readonly diameter: number;
  /** From its thrust plate to its upper rim, m. The engines hang below that. */
  readonly length: number;
  readonly engine: EngineKey;
  /** 1 to 9. */
  readonly count: number;
  /** m across the mouth of one nozzle, and m that the engine hangs below the tank. Without them
   * the model keeps its own size. */
  readonly nozzle?: number;
  readonly hangs?: number;
}

export interface RocketDesign {
  /** The first one stands on the pad. */
  readonly stages: readonly StageDesign[];
  /** Their length counts from the end of the nozzle to the tip, m. */
  readonly boosters?: {
    readonly count: number;
    readonly length?: number;
    readonly across?: number;
  } | null;
  readonly nose: {
    readonly kind: 'cone' | 'round' | 'fairing' | 'capsule';
    /** Only a fairing can be wider than the stage below, m. */
    readonly diameter?: number;
    readonly length?: number;
    /** Shows a stand-in satellite inside. The game leaves it out and puts in the real one. */
    readonly load?: boolean;
    /** The frame for strangers below the load, with whoever sits on its three places. */
    readonly riders?: readonly (string | null)[];
  };
  readonly fins: 'none' | 'fixed' | 'steering' | 'both';
  readonly livery: Livery;
  /** Ice on the oxygen tanks, 0 to 1. Only a fuelled rocket on the pad has it. */
  readonly frost?: number;
  /** m from the axis to a foot, for a first stage that comes back. */
  readonly legs?: number;
  /** Soot of earlier flights, 0 to 1. */
  readonly soot?: number;
}

/** How many of these engines fit below a stage at their full size. */
export function mostEngines(diameter: number, engine: EngineKey): number {
  const room = diameter / 2;
  const { exit } = ENGINES[engine];
  if (exit > room) return 0;
  for (let count = 9; count > 1; count--) {
    const middle = count >= 7 ? 1 : 0;
    const gap = Math.sin(Math.PI / (count - middle));
    if (exit <= Math.min((room * gap) / (1 + gap), middle ? room / 3 : Infinity)) return count;
  }
  return 1;
}
