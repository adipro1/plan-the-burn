import type { RoverDesign } from '../../../game/company/mars/rover.ts';

/**
 * Where the yard of red sand lies: on the field behind the hedge of the hermit's land. Lengths in m,
 * x to the east, z to the south, as in `src/data/land.ts`.
 */
export const YARD_AT = [-114, -146] as const;
/** The sand from side to side and from the back to the front, and the fence around it. */
export const SAND = { wide: 40, deep: 30 } as const;
export const FENCE = { wide: 47, deep: 38 } as const;
/** The lane from the hermit's land, through the hedge. */
export const LANE = { z: 9, wide: 4.6, to: 36 } as const;

/** What stands in the yard. `step` is 1 to 3 while it is built, and 0 when it is done. */
export interface YardView {
  readonly step: number;
  /** The look of the twin, or null as long as nobody has drawn a rover. */
  readonly twin: Pick<RoverDesign, 'size' | 'wheels' | 'power'> | null;
  /** Whether somebody practises with it. Without a driver it stands. */
  readonly drives: boolean;
}

/** The wood in front would hide it from the land, so a lane is cut through it towards the camera. */
const CUT = { long: 74, west: -17, east: 25, leans: 0.41 } as const;

/** Whether a plant stands in the way of the yard, or in front of it. */
export function yardNeeds(x: number, z: number, wide: number): boolean {
  const [a, b] = [x - YARD_AT[0], z - YARD_AT[1]];
  if (Math.abs(a) < FENCE.wide / 2 + 1 + wide && Math.abs(b) < FENCE.deep / 2 + 1 + wide)
    return true;
  if (a > 0 && a < LANE.to + 2 && Math.abs(b - LANE.z) < LANE.wide / 2 + 0.3 + wide) return true;
  // Grass and flowers stay there. Only what is tall has to go.
  const ahead = b - FENCE.deep / 2;
  const aside = a - ahead * CUT.leans;
  return (
    wide > 1 && ahead > 0 && ahead < CUT.long && aside > CUT.west - wide && aside < CUT.east + wide
  );
}
