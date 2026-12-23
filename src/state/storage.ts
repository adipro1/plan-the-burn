import { create } from 'zustand';
import { type Save, readSave } from '../game/save.ts';

const KEY = 'plan-the-burn';

// Storage can be switched off or full. The game then works, it only forgets.
function load(): Save {
  try {
    return readSave(localStorage.getItem(KEY));
  } catch {
    return readSave(null);
  }
}

/** What the browser remembers. Every change is stored at once. */
export const useSave = create<Save>()(() => load());

useSave.subscribe((save) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    console.warn('The browser did not let the game save.');
  }
});
