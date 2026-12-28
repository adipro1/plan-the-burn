import { LAST_JOB } from '../../data/company/rockets.ts';
import { type RocketReport, hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { keyOf } from '../../state/slots.ts';

/**
 * The picture of the player's own station, taken from the last moment of the docking. It lies beside
 * the saved game, because it is far too large to be a part of it.
 */
interface Kept {
  /** The flight it was taken on, so that no other game ever shows it. */
  readonly flight: string;
  readonly picture: string;
}
let kept: Kept | null = null;

/** The flight that has docked, or undefined. */
export const dockingOf = (company: Company): RocketReport | undefined =>
  hangarOf(company).reports.findLast(({ job, success }) => job === LAST_JOB && success);
const nameOf = (company: Company): string | null => {
  const report = dockingOf(company);
  return report ? `${company.name} ${String(report.id)} ${String(report.day)}` : null;
};

export function keepStation(canvas: HTMLCanvasElement): void {
  const { company, slot } = useAgency.getState();
  const flight = company && nameOf(company);
  if (!flight) return;
  kept = { flight, picture: canvas.toDataURL('image/jpeg', 0.86) };
  if (slot === null) return;
  try {
    localStorage.setItem(keyOf(slot, 'station'), JSON.stringify(kept));
  } catch {
    // Without room for it the picture lasts as long as the page.
  }
}

/** The address of the picture, or null if there is none. */
export function stationPhoto(company: Company): string | null {
  const flight = nameOf(company);
  if (flight === null) return null;
  if (kept?.flight === flight) return kept.picture;
  const { slot } = useAgency.getState();
  if (slot === null) return null;
  try {
    const found = JSON.parse(localStorage.getItem(keyOf(slot, 'station')) ?? 'null') as Kept | null;
    if (found?.flight !== flight || !found.picture.startsWith('data:image/')) return null;
    kept = found;
    return found.picture;
  } catch {
    return null;
  }
}
