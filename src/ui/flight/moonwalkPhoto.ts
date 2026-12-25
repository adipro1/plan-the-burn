import type { Company } from '../../game/company/state.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { keyOf } from '../../state/slots.ts';

/**
 * The picture of the two at the flag, taken out of the film. It lies beside the saved game, because it
 * is far too large to be a part of it. It is known by the agency and by the day of the landing.
 */
interface Kept {
  readonly flight: string;
  readonly picture: string;
}
let kept: Kept | null = null;
let fresh: string | null = null;

/** Copies what has just been drawn. */
export function takeMoonwalk(canvas: HTMLCanvasElement): void {
  const small = document.createElement('canvas');
  [small.width, small.height] = [1280, Math.round((1280 * canvas.height) / canvas.width)];
  small.getContext('2d')?.drawImage(canvas, 0, 0, small.width, small.height);
  fresh = small.toDataURL('image/jpeg', 0.86);
}

const nameOf = ({ name, moonwalk }: Company): string | null =>
  moonwalk ? `${name} ${String(moonwalk.day)} ${moonwalk.first}` : null;

/** The address of the picture, or null if there is none. */
export function moonwalkPhoto(company: Company): string | null {
  const flight = nameOf(company);
  if (flight === null) return null;
  if (kept?.flight === flight) return kept.picture;
  const { slot } = useAgency.getState();
  try {
    // The landing is booked after the film, so the picture gets its name only now.
    if (fresh !== null) {
      kept = { flight, picture: fresh };
      fresh = null;
      if (slot !== null) localStorage.setItem(keyOf(slot, 'moonwalk'), JSON.stringify(kept));
      return kept.picture;
    }
    if (slot === null) return null;
    const found = JSON.parse(
      localStorage.getItem(keyOf(slot, 'moonwalk')) ?? 'null',
    ) as Kept | null;
    if (found?.flight !== flight || !found.picture.startsWith('data:image/')) return null;
    kept = found;
    return found.picture;
  } catch {
    // Without room for it the picture lasts as long as the page.
    return kept?.flight === flight ? kept.picture : null;
  }
}
