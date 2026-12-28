import { SKIPS } from '../data/company/skips.ts';
import { rewardAdvert } from './agencyStore.ts';

/** What a player of advertisements gets to work with. */
export interface AdvertPlace {
  /** The empty frame in the dialog. A real provider would put its film in here. */
  readonly frame: HTMLElement;
  /** Tells how many seconds are left, about once a second. */
  readonly onLeft: (seconds: number) => void;
  /** Goes off when the player closes the dialog. */
  readonly signal: AbortSignal;
}
/** Plays one advertisement. The answer is whether it was watched to its end. */
export type AdvertPlayer = (place: AdvertPlace) => Promise<boolean>;

/** Only waits. It loads nothing and tells nobody anything. Time counts while the page is seen. */
const standIn: AdvertPlayer = ({ onLeft, signal }) =>
  new Promise((resolve) => {
    let left: number = SKIPS.adSeconds;
    onLeft(left);
    const timer = setInterval(() => {
      if (document.hidden) return;
      left -= 1;
      onLeft(left);
      if (left > 0) return;
      clearInterval(timer);
      resolve(true);
    }, 1000);
    signal.addEventListener('abort', () => {
      clearInterval(timer);
      resolve(false);
    });
  });

/** The one place to change when the game gets real advertisements. */
const player: AdvertPlayer = standIn;

/** The skips come in the moment the advertisement ends, not only when its dialog is closed. */
export const playAdvert: AdvertPlayer = async (place) => {
  const watched = await player(place);
  if (watched && !place.signal.aborted) rewardAdvert();
  return watched;
};
