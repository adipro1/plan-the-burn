/** The ship on the plan on the wall. Armour against fuel, and two tools beside the radar. */
export type ShipTool = 'camera' | 'compass' | 'heat' | 'dust';
/** 0 is thin, 2 is thick. */
export type Armour = 0 | 1 | 2;
export interface ShipDesign {
  readonly name: string;
  readonly armour: Armour;
  readonly tools: readonly ShipTool[];
}

interface ArmourPiece {
  /** km/s that the tank can give after the start. Whatever the armour weighs is missing there. */
  readonly tank: number;
  /** What the radiation does to the electronics, against the middle one. */
  readonly lets: number;
  readonly mass: number;
  readonly cost: number;
  readonly days: number;
}
export const ARMOUR: Readonly<Record<Armour, ArmourPiece>> = {
  0: { tank: 2.48, lets: 1.22, mass: 90, cost: 2, days: 0 },
  1: { tank: 2.28, lets: 1, mass: 150, cost: 3, days: 10 },
  2: { tank: 2.08, lets: 0.8, mass: 220, cost: 4.5, days: 20 },
};
interface ToolPiece {
  readonly mass: number;
  readonly cost: number;
  readonly days: number;
}
export const SHIP_TOOLS: Readonly<Record<ShipTool, ToolPiece>> = {
  camera: { mass: 32, cost: 4, days: 15 },
  compass: { mass: 18, cost: 3, days: 10 },
  heat: { mass: 24, cost: 4, days: 15 },
  dust: { mass: 28, cost: 3.5, days: 15 },
};
export const TOOL_KEYS = Object.keys(SHIP_TOOLS) as ShipTool[];
/** Besides the radar, which is always on board. */
export const ROOM_FOR_TOOLS = 2;
export const LONGEST_SHIP_NAME = 18;

export type ShipProblem = 'name' | 'tools' | 'twice';
export function checkShip({ name, tools, armour }: ShipDesign): readonly ShipProblem[] {
  const problems: ShipProblem[] = [];
  if (!name.trim() || name.trim().length > LONGEST_SHIP_NAME) problems.push('name');
  if (tools.length !== ROOM_FOR_TOOLS || !(armour in ARMOUR)) problems.push('tools');
  if (new Set(tools).size < tools.length) problems.push('twice');
  return problems;
}
/** kg, M and days besides the plainest ship. */
export function weighShip({ armour, tools }: ShipDesign): {
  readonly mass: number;
  readonly cost: number;
  readonly days: number;
} {
  const all = [ARMOUR[armour], ...tools.map((tool) => SHIP_TOOLS[tool])];
  const sum = (key: 'mass' | 'cost' | 'days') => all.reduce((one, piece) => one + piece[key], 0);
  return { mass: sum('mass'), cost: sum('cost'), days: sum('days') };
}
