import { readSave, type Save, SAVE_VERSION } from '../game/company/save.ts';

/**
 * Several games side by side in one browser. Each slot has keys of its own, so whatever happens to
 * one of them never touches another:
 *
 * - `field-to-orbit/2` is the game itself, exactly as `writeSave` makes it.
 * - `field-to-orbit/2/earlier` is the same game some months ago, for when the first one breaks.
 * - `field-to-orbit/2/about` says when it was played last, and has a small picture of the land.
 * - `field-to-orbit/2/tab` is the page that plays it. The page that opened it last may save it.
 *
 * Before there were slots, the only game lay in `field-to-orbit`.
 */
export const SLOTS = [1, 2, 3, 4] as const;
/** The place of the test menu. It is in no list, so a test never touches the games of a player. */
export const TEST_SLOT = 9 as const;
export type Slot = (typeof SLOTS)[number] | typeof TEST_SLOT;

/** Days in the game after which the earlier state is replaced by a newer one. */
export const EARLIER_AFTER = 90;

// The game was called so before it became Mission Horizon. Another key would lose every saved game.
const KEY = 'field-to-orbit';
/** More than this is certainly not a game of ours. */
const LONGEST_FILE = 3_000_000;

/** The part of `localStorage` that is needed here. */
export type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface About {
  /** When it was played last, in ms since 1970, or 0 if nobody knows. */
  readonly played: number;
  /** The land as a small picture, as a data address. */
  readonly picture: string | null;
}

export type SlotState =
  | { readonly kind: 'empty' }
  | {
      readonly kind: 'game';
      readonly save: Save;
      readonly about: About;
      readonly earlier: Save | null;
    }
  /** Something is there that cannot be read. It stays until the player decides. */
  | { readonly kind: 'broken'; readonly earlier: Save | null }
  /** Saved by a newer version of the game. */
  | { readonly kind: 'newer' };

/** How writing went. `full` means that the browser has no more room, `off` that it forbids it. */
export type Written = 'ok' | 'full' | 'off';

export const keyOf = (slot: Slot, part?: 'earlier' | 'about' | 'tab' | 'station' | 'moonwalk') =>
  part ? `${KEY}/${String(slot)}/${part}` : `${KEY}/${String(slot)}`;

/** A place that forgets everything with the page, for browsers that forbid any other. */
export function memoryShelf(): Shelf {
  const kept = new Map<string, string>();
  return {
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, text) => void kept.set(key, text),
    removeItem: (key) => void kept.delete(key),
  };
}

/** Whether the browser lets this page keep anything. A full one does, once there is room again. */
export function canKeep(shelf: Shelf): boolean {
  const key = `${KEY}/test`;
  const written = set(shelf, key, '1');
  remove(shelf, key);
  return written !== 'off';
}

function get(shelf: Shelf, key: string): string | null {
  try {
    return shelf.getItem(key);
  } catch {
    // Some browsers forbid storage. The game then works without saving.
    return null;
  }
}

function set(shelf: Shelf, key: string, text: string): Written {
  try {
    shelf.setItem(key, text);
    return 'ok';
  } catch (error) {
    return isFull(error) ? 'full' : 'off';
  }
}

function remove(shelf: Shelf, key: string): void {
  try {
    shelf.removeItem(key);
  } catch {
    // Nothing was there then.
  }
}

const isFull = (error: unknown): boolean =>
  error instanceof Error && /quota/i.test(`${error.name} ${error.message}`);

/** What is in a slot. Never throws, whatever lies there. */
export function readSlot(shelf: Shelf, slot: Slot): SlotState {
  const text = get(shelf, keyOf(slot));
  if (text === null) return { kind: 'empty' };
  const save = readSave(text);
  if (!save && isNewer(text)) return { kind: 'newer' };
  const earlier = readSave(get(shelf, keyOf(slot, 'earlier')));
  return save
    ? { kind: 'game', save, about: readAbout(shelf, slot), earlier }
    : { kind: 'broken', earlier };
}

function isNewer(text: string): boolean {
  try {
    const { version } = JSON.parse(text) as { version?: unknown };
    return typeof version === 'number' && version > SAVE_VERSION;
  } catch {
    return false;
  }
}

function readAbout(shelf: Shelf, slot: Slot): About {
  try {
    const { played, picture } = JSON.parse(get(shelf, keyOf(slot, 'about')) ?? '{}') as {
      played?: unknown;
      picture?: unknown;
    };
    return {
      played: typeof played === 'number' && Number.isFinite(played) ? played : 0,
      picture: typeof picture === 'string' && picture.startsWith('data:image/') ? picture : null,
    };
  } catch {
    return { played: 0, picture: null };
  }
}

/**
 * The only game of an older version moves into the first free slot, letter by letter, even when it
 * cannot be read. The old place is emptied only after the new one holds the same.
 */
export function takeOverOldGame(shelf: Shelf): Slot | null {
  const text = get(shelf, KEY);
  if (text === null) return null;
  const free = SLOTS.find((slot) => get(shelf, keyOf(slot)) === null);
  if (free === undefined) return null;
  if (set(shelf, keyOf(free), text) !== 'ok' || get(shelf, keyOf(free)) !== text) {
    // No room for two of them at once. The old one stays where it is.
    remove(shelf, keyOf(free));
    return null;
  }
  remove(shelf, KEY);
  return free;
}

/** The slot that was played last, or the first one with a game. */
export function latestSlot(shelf: Shelf): Slot | null {
  let best: { slot: Slot; played: number } | null = null;
  for (const slot of SLOTS) {
    const state = readSlot(shelf, slot);
    if (state.kind !== 'game') continue;
    if (!best || state.about.played > best.played) best = { slot, played: state.about.played };
  }
  return best?.slot ?? null;
}

/** Whether this page is the one that plays the slot. */
export const isOurs = (shelf: Shelf, slot: Slot, tab: string): boolean =>
  get(shelf, keyOf(slot, 'tab')) === tab;

/** From now on this page plays the slot. Any other page that had it open stops saving it. */
export const claim = (shelf: Shelf, slot: Slot, tab: string): Written =>
  set(shelf, keyOf(slot, 'tab'), tab);

/**
 * Writes the game into its slot. When there is no room, first the pictures and then the earlier
 * states make way, because the game itself is worth more.
 */
export function writeSlot(shelf: Shelf, slot: Slot, text: string, day: number): Written {
  const before = get(shelf, keyOf(slot));
  if (before !== null && before !== text) keepEarlier(shelf, slot, before, day);
  let written = set(shelf, keyOf(slot), text);
  if (written !== 'full') return written;
  for (const one of SLOTS) {
    const { played } = readAbout(shelf, one);
    set(shelf, keyOf(one, 'about'), JSON.stringify({ played }));
  }
  written = set(shelf, keyOf(slot), text);
  if (written !== 'full') return written;
  remove(shelf, keyOf(slot, 'earlier'));
  return set(shelf, keyOf(slot), text);
}

let lastEarlier: { readonly text: string | null; readonly day: number | null } = {
  text: null,
  day: null,
};

/** Puts the last saved state aside if the one that is there already is old enough. */
function keepEarlier(shelf: Shelf, slot: Slot, before: string, day: number): void {
  const text = get(shelf, keyOf(slot, 'earlier'));
  // It is the same for months, and reading it takes a moment. So its day is remembered.
  if (text !== lastEarlier.text) lastEarlier = { text, day: readSave(text)?.company.day ?? null };
  const kept = lastEarlier.day;
  if (kept !== null && kept <= day && day - kept < EARLIER_AFTER) return;
  // Only a state that can be read is worth keeping.
  if (readSave(before)) set(shelf, keyOf(slot, 'earlier'), before);
}

export function writeAbout(shelf: Shelf, slot: Slot, about: Partial<About>): void {
  set(shelf, keyOf(slot, 'about'), JSON.stringify({ ...readAbout(shelf, slot), ...about }));
}

export function deleteSlot(shelf: Shelf, slot: Slot): void {
  remove(shelf, keyOf(slot));
  for (const part of ['earlier', 'about', 'tab', 'station', 'moonwalk'] as const)
    remove(shelf, keyOf(slot, part));
}

/** Copies a game into an empty slot, with its picture. */
export function copySlot(shelf: Shelf, from: Slot, to: Slot): Written {
  const text = get(shelf, keyOf(from));
  if (text === null || get(shelf, keyOf(to)) !== null) return 'off';
  const written = set(shelf, keyOf(to), text);
  if (written === 'ok') writeAbout(shelf, to, readAbout(shelf, from));
  return written;
}

/** Goes back to the earlier state. What was there before becomes the earlier one if it is readable. */
export function restoreEarlier(shelf: Shelf, slot: Slot): Written {
  const earlier = get(shelf, keyOf(slot, 'earlier'));
  if (!readSave(earlier) || earlier === null) return 'off';
  const now = get(shelf, keyOf(slot));
  const written = set(shelf, keyOf(slot), earlier);
  if (written !== 'ok') return written;
  if (now !== null && readSave(now)) set(shelf, keyOf(slot, 'earlier'), now);
  return 'ok';
}

/** The slot exactly as it is stored, also when it is broken, for a file. */
export const rawSlot = (shelf: Shelf, slot: Slot): string | null => get(shelf, keyOf(slot));

/** Puts a game from a file into an empty slot. */
export function importSlot(shelf: Shelf, slot: Slot, text: string): Written | 'unreadable' {
  if (text.length > LONGEST_FILE) return 'unreadable';
  const save = readSave(text);
  if (!save) return 'unreadable';
  if (get(shelf, keyOf(slot)) !== null) return 'off';
  const written = set(shelf, keyOf(slot), text);
  if (written !== 'ok') remove(shelf, keyOf(slot));
  return written;
}
