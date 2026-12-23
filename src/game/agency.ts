import { MISSIONS, type Mission, type MissionId, findMission } from '../data/missions.ts';
import { RESEARCH, type ResearchId } from '../data/research.ts';
import type { Save, SavedResult } from './save.ts';

/** Research points earned, spent and left. Only the best flight of each mission counts. */
export function points({ results, research }: Pick<Save, 'results' | 'research'>) {
  const earned = Object.values(results).reduce((sum, result) => sum + result.points, 0);
  const spent = research.reduce((sum, id) => sum + RESEARCH[id].cost, 0);
  return { earned, spent, left: earned - spent };
}

export function isOpen(mission: Mission, results: Save['results']): boolean {
  return !mission.after || results[mission.after] !== undefined;
}

/** What headquarters suggests: the first open mission that has not been flown yet. */
export function suggested(results: Save['results']): Mission {
  return (
    MISSIONS.find((mission) => !results[mission.id] && isOpen(mission, results)) ??
    findMission('first-orbit')
  );
}

/** Why research cannot be bought, or null when it can. */
export function hindrance(
  id: ResearchId,
  save: Pick<Save, 'results' | 'research'>,
): 'known' | 'order' | 'points' | null {
  if (save.research.includes(id)) return 'known';
  const { cost, requires } = RESEARCH[id];
  if (requires && !save.research.includes(requires)) return 'order';
  return points(save).left < cost ? 'points' : null;
}

/** Gives research back, together with everything that was built on it. All points return. */
export function giveBack(id: ResearchId, research: readonly ResearchId[]): ResearchId[] {
  const kept = research.filter((other) => other !== id);
  return kept.filter((other) => {
    const { requires } = RESEARCH[other];
    return !requires || kept.includes(requires);
  });
}

/** Keeps the better of two flights. A repeat pays only what it adds. */
export function betterResult(old: SavedResult | undefined, now: SavedResult): SavedResult {
  return old && old.points >= now.points ? old : now;
}

export type Results = Partial<Record<MissionId, SavedResult>>;
