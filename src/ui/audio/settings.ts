import { create } from 'zustand';
import { useLand } from '../../state/landStore.ts';
import { type Bus, DEFAULT_VOLUME, DEFAULT_VOLUMES, type Volumes } from './mix.ts';

const KEY = 'field-to-orbit-sound';

/** How loud each kind of sound is, 0 to 1. The volume of everything is in the land store. */
export const useMix = create<{ volumes: Volumes }>()(() => ({ volumes: DEFAULT_VOLUMES }));

export const setBus = (bus: Bus, value: number): void =>
  useMix.setState(({ volumes }) => ({ volumes: { ...volumes, [bus]: value } }));

const share = (value: unknown, otherwise: number): number =>
  typeof value === 'number' && value >= 0 && value <= 1 ? value : otherwise;

/** Reads what the player chose last time and keeps it from now on. */
export function rememberSound(): () => void {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof stored === 'object' && stored !== null) {
      const old = stored as Record<string, unknown>;
      useLand.setState({
        volume: share(old['volume'], DEFAULT_VOLUME),
        muted: old['muted'] === true,
      });
      const { music, effects, around, radio } = DEFAULT_VOLUMES;
      useMix.setState({
        volumes: {
          music: share(old['music'], music),
          effects: share(old['effects'], effects),
          around: share(old['around'], around),
          radio: share(old['radio'], radio),
        },
      });
    }
  } catch {
    // A broken note is as good as none.
  }
  let last = '';
  const keep = () => {
    const { volume, muted } = useLand.getState();
    const text = JSON.stringify({ volume, muted, ...useMix.getState().volumes });
    if (text === last) return;
    last = text;
    try {
      localStorage.setItem(KEY, text);
    } catch {
      // The browser keeps nothing. The game goes on.
    }
  };
  const stops = [
    useLand.subscribe((now, before) => {
      if (now.volume !== before.volume || now.muted !== before.muted) keep();
    }),
    useMix.subscribe(keep),
  ];
  return () => stops.forEach((stop) => stop());
}
