import { create } from 'zustand';
import { type Save, cleanName, readSave } from '../game/save.ts';
import { useFlight } from './flightStore.ts';

/** What the player is looking at. */
export type Stage = 'title' | 'launch' | 'flight' | 'naming' | 'founded';

export interface GameStore {
  readonly stage: Stage;
  /** The pictures of Earth are there, so the game can start. */
  readonly ready: boolean;
  /** The camera has backed away from the craft and shows the whole path. */
  readonly settled: boolean;
  /** The player skipped the film, so the first view is short too. */
  readonly hurried: boolean;
  readonly agency: string | null;
  setReady: () => void;
  settle: (settled: boolean) => void;
  launch: () => void;
  arrive: () => void;
  skipFilm: () => void;
  askForName: () => void;
  found: (name: string) => void;
  flyAgain: () => void;
}

const KEY = 'plan-the-burn';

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
  settled: false,
  hurried: false,
  agency: load().agency,

  setReady: () => set({ ready: true }),
  settle: (settled) => set({ settled }),
  launch: () => {
    if (get().stage !== 'title' || !get().ready) return;
    // The film is all movement, so people who asked for less go straight to the flight.
    set({ stage: lessMotion.matches ? 'flight' : 'launch' });
  },
  arrive: () => {
    if (get().stage === 'launch') set({ stage: 'flight' });
  },
  skipFilm: () => {
    if (get().stage === 'launch') set({ stage: 'flight', hurried: true });
  },
  askForName: () => {
    const won = useFlight.getState().flownOutcome?.verdict === 'good';
    if (get().stage === 'flight' && won) set({ stage: 'naming' });
  },
  found: (typed) => {
    const agency = cleanName(typed);
    if (get().stage !== 'naming' || !agency) return;
    store({ version: 1, agency });
    useFlight.getState().waitForSunrise();
    set({ agency, stage: 'founded' });
  },
  flyAgain: () => {
    useFlight.getState().flyAgain();
    set({ stage: 'flight' });
  },
}));
