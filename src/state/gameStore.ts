import { create } from 'zustand';
import { type Save, cleanName, readSave } from '../game/save.ts';
import { useFlight } from './flightStore.ts';

/** What the player is looking at. */
export type Stage = 'title' | 'launch' | 'flight' | 'naming' | 'founded';

export interface GameStore {
  readonly stage: Stage;
  /** The pictures of Earth are there, so the game can start. */
  readonly ready: boolean;
  readonly agency: string | null;
  setReady: () => void;
  launch: () => void;
  arrive: () => void;
  askForName: () => void;
  found: (name: string) => void;
  flyAgain: () => void;
}

const KEY = 'plan-the-burn';

/** Length of the launch film, s. */
export const FILM_LENGTH = 9;
/** Moments in the film that are both seen and heard, s. */
export const IGNITION = 0.5;
export const SEPARATION = 6.75;
/** Seconds since the film started. It changes every frame, so it lives outside React. */
export const film = { t: 0 };

// Storage can be switched off or full. The game then works, it only forgets.
function load(): Save {
  try {
    return readSave(localStorage.getItem(KEY));
  } catch {
    return readSave(null);
  }
}

function store(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    console.warn('The browser did not let the game save.');
  }
}

const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export const useGame = create<GameStore>()((set, get) => ({
  stage: 'title',
  ready: false,
  agency: load().agency,

  setReady: () => set({ ready: true }),
  launch: () => {
    if (get().stage !== 'title' || !get().ready) return;
    film.t = 0;
    // The film is all movement, so people who asked for less go straight to the flight.
    set({ stage: lessMotion.matches ? 'flight' : 'launch' });
  },
  arrive: () => {
    if (get().stage === 'launch') set({ stage: 'flight' });
  },
  askForName: () => {
    const won = useFlight.getState().flownOutcome?.verdict === 'good';
    if (get().stage === 'flight' && won) set({ stage: 'naming' });
  },
  found: (typed) => {
    const agency = cleanName(typed);
    if (get().stage !== 'naming' || !agency) return;
    store({ version: 1, agency });
    set({ agency, stage: 'founded' });
  },
  flyAgain: () => {
    useFlight.getState().flyAgain();
    set({ stage: 'flight' });
  },
}));

/** Moves the launch film forward by one drawn frame. */
export function tickFilm(realSeconds: number): void {
  if (useGame.getState().stage !== 'launch') return;
  film.t += realSeconds;
  if (film.t >= FILM_LENGTH) useGame.getState().arrive();
}
