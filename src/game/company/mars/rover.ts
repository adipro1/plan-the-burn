/** The rover on the drawing board. Every choice changes the landing or the drive. */
export type RoverSize = 'small' | 'large';
export type RoverWheels = 'soft' | 'hard';
export type RoverPower = 'sun' | 'nuclear';
export type RoverTool = 'drill' | 'lamp' | 'radar' | 'camera' | 'air';
export interface RoverDesign {
  name: string;
  readonly size: RoverSize;
  readonly wheels: RoverWheels;
  readonly power: RoverPower;
  /** The small one has room for one, the large one for two. */
  readonly tools: readonly RoverTool[];
}

/** What a choice adds: kg, millions of credits, and days in the workshop. */
export interface RoverPiece {
  readonly mass: number;
  readonly cost: number;
  readonly days: number;
}
interface SizePiece extends RoverPiece {
  readonly tools: number;
  /** Days for one short piece of the way. */
  readonly pace: number;
  /** How easily it sinks into sand, against the large one. */
  readonly sinks: number;
  readonly lands: 'bounce' | 'crane';
}
interface WheelPiece extends RoverPiece {
  /** What stones take from them on a short piece, 0 to 1, and how easily they sink into sand. */
  readonly wear: number;
  readonly sinks: number;
}
interface PowerPiece extends RoverPiece {
  /** Share of the battery that a day gives back, and the same with dust in the air or on it. */
  readonly gives: number;
  readonly dusty: number;
  /** Weight that presses it into the sand, as a further chance. */
  readonly sinks: number;
}
interface ToolPiece extends RoverPiece {
  /** What it is sure to recognise. Without it the same place mostly looks like nothing. */
  readonly finds: 'clay' | 'salt' | 'layers' | 'shield' | 'devil';
  /** How often three days of looking tell enough about the stone at the end. */
  readonly reads: number;
}

/**
 * No choice is the best one. The large rover is quick and carries two tools, but costs twice as
 * much and needs the crane. Soft wheels float on sand and tear on stones, hard ones the other way
 * round. The Sun is cheap and strong until dust comes. A nuclear battery never minds dust, but it
 * is heavy, dear, and gives little on any one day.
 */
export const ROVER = {
  size: {
    small: { mass: 175, cost: 11, days: 90, tools: 1, pace: 2, sinks: 0.75, lands: 'bounce' },
    large: { mass: 780, cost: 24, days: 150, tools: 2, pace: 1, sinks: 1, lands: 'crane' },
  },
  wheels: {
    soft: { mass: 8, cost: 1.5, days: 10, wear: 0.17, sinks: 0.6 },
    hard: { mass: 16, cost: 1, days: 5, wear: 0.07, sinks: 1.3 },
  },
  power: {
    sun: { mass: 12, cost: 1.5, days: 5, gives: 0.2, dusty: 0.09, sinks: 0 },
    nuclear: { mass: 45, cost: 7, days: 40, gives: 0.13, dusty: 0.13, sinks: 0.08 },
  },
  tools: {
    drill: { mass: 16, cost: 4, days: 25, finds: 'clay', reads: 0 },
    lamp: { mass: 6, cost: 3, days: 20, finds: 'salt', reads: 0.85 },
    radar: { mass: 9, cost: 3, days: 15, finds: 'layers', reads: 0.4 },
    camera: { mass: 4, cost: 1.5, days: 10, finds: 'shield', reads: 0.6 },
    air: { mass: 5, cost: 1.5, days: 10, finds: 'devil', reads: 0.2 },
  },
} as const satisfies {
  size: Record<RoverSize, SizePiece>;
  wheels: Record<RoverWheels, WheelPiece>;
  power: Record<RoverPower, PowerPiece>;
  tools: Record<RoverTool, ToolPiece>;
};
export const ROVER_TOOLS = Object.keys(ROVER.tools) as RoverTool[];

/** Everything together. The agency decides what the client pays of it. */
export function weighRover({ size, wheels, power, tools }: RoverDesign): RoverPiece {
  const pieces: RoverPiece[] = [
    ROVER.size[size],
    ROVER.wheels[wheels],
    ROVER.power[power],
    ...tools.map((tool) => ROVER.tools[tool]),
  ];
  const sum = (key: keyof RoverPiece) => pieces.reduce((all, one) => all + one[key], 0);
  return { mass: sum('mass'), cost: sum('cost'), days: sum('days') };
}

export type RoverProblem = 'name' | 'no-tool' | 'too-many' | 'twice';
/** What still has to be changed before it can be built. Empty if nothing. */
export function checkRover({ name, size, tools }: RoverDesign): readonly RoverProblem[] {
  const problems: RoverProblem[] = [];
  if (!name.trim()) problems.push('name');
  if (tools.length === 0) problems.push('no-tool');
  if (tools.length > ROVER.size[size].tools) problems.push('too-many');
  if (new Set(tools).size < tools.length) problems.push('twice');
  return problems;
}
