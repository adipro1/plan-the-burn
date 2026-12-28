import { freeSlot, gameAsText, moveAway, playSlot, shelf } from './agencyStore.ts';
import { importSlot } from './slots.ts';

/**
 * Pages like itch.io show the game inside their own page. Some browsers then forbid it to save
 * anything. In a window of its own the same game may save, so it can move there, with the agency
 * that is being played: the new window asks for it, and says when it has it.
 */
const MARK = '#own-window';
type Word =
  | { readonly say: 'give' }
  | { readonly say: 'game'; readonly text: string | null }
  | { readonly say: 'got' };

/** Nobody waits longer than this for an answer, ms. */
const PATIENCE = 4000;

/** Whether the game is shown inside another page. */
export const isEmbedded = (): boolean => {
  try {
    return window.self !== window.top;
  } catch {
    // The page around it is a stranger's, and that is an answer, too.
    return true;
  }
};

const wordOf = ({ data, origin }: MessageEvent): Word | null => {
  if (origin !== window.location.origin || typeof data !== 'object' || data === null) return null;
  return 'say' in data ? (data as Word) : null;
};

let own: Window | null = null;

/** Opens the game in a window of its own. False if the browser forbids that. */
export function openOwnWindow(): boolean {
  own = window.open(`${window.location.href.replace(/#.*/, '')}${MARK}`, '_blank');
  return own !== null;
}
export const showOwnWindow = (): void => own?.focus();

/** Gives the agency to the window that this page has opened. */
function answer(event: MessageEvent): void {
  const word = wordOf(event);
  if (!word || !own || event.source !== own) return;
  if (word.say === 'give') {
    const text = gameAsText();
    own.postMessage({ say: 'game', text } satisfies Word, window.location.origin);
  }
  if (word.say === 'got') moveAway(true);
}

/** Listens for the other window as long as the page is there. Returns a function that stops it. */
export function listenToOwnWindow(): () => void {
  window.addEventListener('message', answer);
  return () => window.removeEventListener('message', answer);
}

/** Whether this is the window of its own, just opened by the page around the game. */
export const isOwnWindow = (): boolean =>
  window.location.hash === MARK && window.opener !== null && !isEmbedded();

/** Asks the page that has opened this window for its agency, and goes on with it. */
export function fetchGame(): Promise<boolean> {
  const from = window.opener as Window;
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return new Promise((done) => {
    const end = (moved: boolean) => {
      clearTimeout(timer);
      window.removeEventListener('message', hear);
      done(moved);
    };
    const hear = (event: MessageEvent) => {
      const word = event.source === from ? wordOf(event) : null;
      if (word?.say !== 'game') return;
      const slot = word.text === null ? null : freeSlot();
      if (slot === null || word.text === null || importSlot(shelf, slot, word.text) !== 'ok')
        return end(false);
      if (playSlot(slot)) from.postMessage({ say: 'got' } satisfies Word, window.location.origin);
      return end(true);
    };
    const timer = setTimeout(() => end(false), PATIENCE);
    window.addEventListener('message', hear);
    from.postMessage({ say: 'give' } satisfies Word, window.location.origin);
  });
}
