import { BODIES } from '../../data/company/bodies.ts';
import { BUILDINGS } from '../../data/company/buildings.ts';
import { MISSIONS } from '../../data/company/missions.ts';
import { MOMENTS } from '../../data/company/moments.ts';
import { PARTS } from '../../data/company/parts.ts';
import { handlers } from './company.ts';
import type { Company } from './state.ts';

/** Changes whenever an older save could no longer be read as it is. */
export const SAVE_VERSION = 1;

export interface Save {
  readonly company: Company;
  /** The last notice that the player has seen. */
  readonly seen: number;
}

export const writeSave = (save: Save): string => JSON.stringify({ version: SAVE_VERSION, ...save });

/** Reads a save. Anything broken gives null, so it can never crash the game. */
export function readSave(text: string | null): Save | null {
  if (!text) return null;
  try {
    const save = JSON.parse(text) as unknown;
    if (!isRecord(save) || save['version'] !== SAVE_VERSION) return null;
    const { company, seen } = save;
    if (!isCompany(company) || !isNumber(seen)) return null;
    // The crew's opinions are not worth losing a game for: whatever is odd is left out.
    if (company.crew !== undefined && !isCrew(company.crew)) delete company.crew;
    if (company.aunt !== undefined && !(isNumber(company.aunt) && company.aunt >= 0))
      delete company.aunt;
    if (company.skips !== undefined && !(isNumber(company.skips) && company.skips >= 0))
      delete company.skips;
    return { company, seen };
  } catch {
    return null;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const LISTS = [
  'bookings',
  'buildings',
  'applicants',
  'stock',
  'designs',
  'crafts',
  'contracts',
  'technologies',
  'research',
  'satellites',
  'reports',
  'achieved',
  'calendar',
  'notices',
] as const;
const NUMBERS = ['day', 'dice', 'nextId', 'money', 'plots'] as const;
const TEAMS = ['engineering', 'assembly', 'research', 'operations'] as const;

function isCrew(value: unknown): boolean {
  if (!isRecord(value) || !isNumber(value['next']) || !isNumber(value['lastBet'])) return false;
  const { moment, told, open, met, fame } = value;
  const isMoment = (one: unknown) =>
    isRecord(one) &&
    typeof one['key'] === 'string' &&
    one['key'] in MOMENTS &&
    Array.isArray(one['people']) &&
    one['people'].length === 2;
  const isEnd = (one: unknown) =>
    isMoment(one) && isRecord(one) && isNumber(one['end']) && isNumber(one['choice']);
  return (
    (moment === null || isMoment(moment)) &&
    (told === null || isEnd(told)) &&
    Array.isArray(open) &&
    open.every(isEnd) &&
    isRecord(met) &&
    Array.isArray(fame) &&
    fame.every((one) => isRecord(one) && isNumber(one['day']) && isNumber(one['by']))
  );
}

const known = (key: string) => PARTS[key] !== undefined || BODIES[key] !== undefined;

/** Checks everything that the rules would stumble over: the shape, and the names of things. */
function isCompany(value: unknown): value is Company {
  if (!isRecord(value) || value['version'] !== 1) return false;
  if (typeof value['name'] !== 'string' || typeof value['rescue'] !== 'boolean') return false;
  if (!['easy', 'normal', 'hard'].includes(value['difficulty'] as string)) return false;
  if (!NUMBERS.every((key) => isNumber(value[key]))) return false;
  if (!LISTS.every((key) => Array.isArray(value[key]))) return false;
  const { teams } = value;
  if (!isRecord(teams)) return false;
  if (!TEAMS.every((team) => isRecord(teams[team]) && isNumber(teams[team]['size']))) return false;
  const company = value as unknown as Company;
  return (
    company.calendar.every((entry) => entry.type in handlers && isNumber(entry.day)) &&
    company.buildings.every((building) => building.kind in BUILDINGS) &&
    company.contracts.every((one) => MISSIONS.some((mission) => mission.key === one.mission)) &&
    company.stock.every((item) => known(item.part)) &&
    company.designs.every(
      (design) => BODIES[design.body] !== undefined && Object.values(design.parts).every(known),
    )
  );
}
