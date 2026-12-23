import { MISSIONS, type MissionId } from '../data/missions.ts';
import { CATALOGUE, type Design, SLOTS } from '../data/parts.ts';
import { RESEARCH, type ResearchId } from '../data/research.ts';
import type { PlannedBurn } from './plan.ts';

/** The best flight of a mission. */
export interface SavedResult {
  readonly score: number;
  /** Research points it paid. */
  readonly points: number;
  readonly ambitious: boolean;
  readonly design: Design;
  /** Where the craft was at the end, km and km/s, or null when it burned up as planned. */
  readonly orbit: readonly [x: number, y: number, vx: number, vy: number] | null;
}

/** A flight that is under way. The same numbers always give the same flight again. */
export interface SavedFlight {
  readonly mission: MissionId;
  readonly ambitious: boolean;
  readonly design: Design;
  readonly seed: number;
  readonly burns: readonly PlannedBurn[];
  /** Simulation time, s. */
  readonly t: number;
}

/** What the browser remembers between visits. Raise the version when its shape changes. */
export interface Save {
  readonly version: 2;
  /** The player's name for their agency, or null before it has one. */
  readonly agency: string | null;
  readonly results: Partial<Readonly<Record<MissionId, SavedResult>>>;
  readonly research: readonly ResearchId[];
  /** Tries since the last success. */
  readonly tries: Partial<Readonly<Record<MissionId, number>>>;
  /** The craft last built for each mission. */
  readonly designs: Partial<Readonly<Record<MissionId, Design>>>;
  readonly flight: SavedFlight | null;
}

export const EMPTY_SAVE: Save = {
  version: 2,
  agency: null,
  results: {},
  research: [],
  tries: {},
  designs: {},
  flight: null,
};
export const LONGEST_NAME = 28;
/** No plan has more burns than this. */
const MOST_BURNS = 5;

/** Tidies a name the player typed. Null when nothing readable is left. */
export function cleanName(typed: string): string | null {
  const tidy = typed.replace(/[\p{C}\s]+/gu, ' ').trim();
  // Cut between characters, never through the middle of one.
  const short = [...tidy].slice(0, LONGEST_NAME).join('').trim();
  return short === '' ? null : short;
}

/** Reads a stored save. Anything missing, broken or unknown is left out, piece by piece. */
export function readSave(stored: string | null): Save {
  if (!stored) return EMPTY_SAVE;
  try {
    const data = asRecord(JSON.parse(stored));
    if (data?.['version'] === 1) return fromVersion1(data);
    if (data?.['version'] !== 2) return EMPTY_SAVE;
    const results = byMission(data['results'], readResult);
    return {
      version: 2,
      agency: readName(data['agency']),
      results,
      research: readResearch(data['research'], results),
      tries: byMission(data['tries'], (value) => (isNumber(value, 0, 9999) ? value : null)),
      designs: byMission(data['designs'], readDesign),
      flight: readFlight(data['flight']),
    };
  } catch {
    return EMPTY_SAVE;
  }
}

/**
 * The first version only knew the name. It was given after reaching orbit, so that counts as
 * done, with the points of the plainest success.
 */
function fromVersion1(data: Record<string, unknown>): Save {
  const agency = readName(data['agency']);
  const first = MISSIONS[0];
  if (!agency || !first) return EMPTY_SAVE;
  const height = 6378.137 + 250;
  return {
    ...EMPTY_SAVE,
    agency,
    results: {
      [first.id]: {
        score: 0,
        points: Math.round(first.points * 0.6),
        ambitious: false,
        design: first.design,
        orbit: [0, height, -Math.sqrt(398600.4418 / height), 0],
      },
    },
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isNumber(value: unknown, from: number, to: number): value is number {
  return typeof value === 'number' && value >= from && value <= to;
}

function readName(value: unknown): string | null {
  return typeof value === 'string' ? cleanName(value) : null;
}

function byMission<T>(
  value: unknown,
  read: (entry: unknown) => T | null,
): Partial<Record<MissionId, T>> {
  const all: Partial<Record<MissionId, T>> = {};
  const entries = asRecord(value);
  for (const { id } of MISSIONS) {
    const entry = entries && read(entries[id]);
    if (entry !== null && entry !== undefined) all[id] = entry;
  }
  return all;
}

export function readDesign(value: unknown): Design | null {
  const data = asRecord(value);
  if (!data) return null;
  for (const slot of SLOTS) {
    const part = data[slot];
    if (typeof part !== 'string' || !Object.hasOwn(CATALOGUE[slot], part)) return null;
  }
  const { frame, engine, tank, guidance, power } = data as unknown as Design;
  return { frame, engine, tank, guidance, power };
}

function readResult(value: unknown): SavedResult | null {
  const data = asRecord(value);
  const design = readDesign(data?.['design']);
  if (!data || !design) return null;
  const { score, points, ambitious, orbit } = data;
  if (!isNumber(score, 0, 100) || !isNumber(points, 0, 1000)) return null;
  const place =
    Array.isArray(orbit) && orbit.length === 4 && orbit.every((n) => isNumber(n, -1e6, 1e6))
      ? ([orbit[0], orbit[1], orbit[2], orbit[3]] as [number, number, number, number])
      : null;
  return { score, points, ambitious: ambitious === true, design, orbit: place };
}

/** Research is only kept in an order in which it could have been bought, and as far as it is paid. */
function readResearch(value: unknown, results: Save['results']): ResearchId[] {
  let left = Object.values(results).reduce((sum, result) => sum + result.points, 0);
  const known: ResearchId[] = [];
  for (const id of Array.isArray(value) ? value : []) {
    if (typeof id !== 'string' || !Object.hasOwn(RESEARCH, id)) continue;
    const node = RESEARCH[id as ResearchId];
    if (known.includes(id as ResearchId) || node.cost > left) continue;
    if (node.requires && !known.includes(node.requires)) continue;
    known.push(id as ResearchId);
    left -= node.cost;
  }
  return known;
}

function readFlight(value: unknown): SavedFlight | null {
  const data = asRecord(value);
  const design = readDesign(data?.['design']);
  const mission = MISSIONS.find(({ id }) => id === data?.['mission']);
  if (!data || !design || !mission || !Array.isArray(data['burns'])) return null;
  const { seed, t } = data;
  if (!isNumber(seed, 0, 2 ** 32) || !isNumber(t, 0, 1e8)) return null;
  if (data['burns'].length > MOST_BURNS) return null;
  const burns: PlannedBurn[] = [];
  for (const entry of data['burns']) {
    const burn = asRecord(entry);
    if (!burn || !isNumber(burn['time'], 0, 1e8) || !isNumber(burn['push'], -1e5, 1e5)) return null;
    const at = burn['at'] === 'highest' || burn['at'] === 'lowest' ? burn['at'] : null;
    burns.push({ time: burn['time'], push: burn['push'], at });
  }
  return {
    mission: mission.id,
    ambitious: data['ambitious'] === true && mission.ambitious !== undefined,
    design,
    seed,
    burns,
    t,
  };
}
