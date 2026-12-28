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
type Slot = ReturnType<typeof useAgency.getState>['slot'];
let kept: Kept | null = null;
/** Of a flight that is still on its way. It has no name until it is booked. */
let fresh: string | null = null;

/** Copies what has just been drawn. Only the first landing hangs on the wall. */
export function takeMoonwalk(canvas: HTMLCanvasElement): void {
  const { company, slot } = useAgency.getState();
  if (company?.moonwalk) return;
  pack(canvas, (picture) => {
    fresh = picture;
    keep(slot, { flight: '', picture });
  });
}
/** The same picture once more, for a landing whose own one is not there any longer. */
export function retakeMoonwalk(
  canvas: HTMLCanvasElement,
  company: Company,
  then: (picture: string) => void,
): void {
  const { slot } = useAgency.getState();
  pack(canvas, (picture) => {
    kept = { flight: nameOf(company) ?? '', picture };
    keep(slot, kept);
    then(picture);
  });
}
function pack(canvas: HTMLCanvasElement, then: (picture: string) => void): void {
  const small = document.createElement('canvas');
  [small.width, small.height] = [1280, Math.round((1280 * canvas.height) / canvas.width)];
  small.getContext('2d')?.drawImage(canvas, 0, 0, small.width, small.height);
  // It is packed beside the film, so that no picture of the film comes late.
  small.toBlob(
    (blob) => {
      if (!blob) return;
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        then(String(reader.result));
      });
      reader.readAsDataURL(blob);
    },
    'image/jpeg',
    0.86,
  );
}
function keep(slot: Slot, photo: Kept): void {
  try {
    if (slot !== null) localStorage.setItem(keyOf(slot, 'moonwalk'), JSON.stringify(photo));
  } catch {
    // Without room for it the picture lasts as long as the page.
  }
}

const nameOf = ({ name, moonwalk }: Company): string | null =>
  moonwalk ? `${name} ${String(moonwalk.day)} ${moonwalk.first}` : null;

/** The address of the picture, or null if there is none. */
export function moonwalkPhoto(company: Company): string | null {
  const flight = nameOf(company);
  if (flight === null) return null;
  if (kept?.flight === flight) return kept.picture;
  const { slot } = useAgency.getState();
  if (fresh !== null) kept = { flight, picture: fresh };
  else if (slot !== null)
    try {
      const found = JSON.parse(
        localStorage.getItem(keyOf(slot, 'moonwalk')) ?? 'null',
      ) as Kept | null;
      const mine = found?.flight === flight || found?.flight === '';
      if (!found || !mine || !found.picture.startsWith('data:image/')) return null;
      kept = { flight, picture: found.picture };
      if (found.flight !== '') return kept.picture;
    } catch {
      return null;
    }
  if (kept?.flight !== flight) return null;
  // The landing is booked after the film, so the picture gets its name only now.
  fresh = null;
  keep(slot, kept);
  return kept.picture;
}
