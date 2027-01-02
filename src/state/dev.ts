import type { ChapterInfo } from '../data/company/chapters.ts';
import { startCompany } from '../game/company/company.ts';
import { readSave, writeSave } from '../game/company/save.ts';
import type { devText } from '../text/dev.ts';
import { playSlot, shelf } from './agencyStore.ts';
import { deleteSlot, TEST_SLOT, writeSlot } from './slots.ts';

export type Spot = keyof typeof devText.spots;

/** Where each chapter can be started. `field` is a new game, the others are files in tests/saves. */
export const SPOTS: Readonly<Partial<Record<ChapterInfo['key'], readonly Spot[]>>> = {
  orbit: ['field', 'busy', 'trouble'],
  rocket: ['chapter-2-start', 'capsule'],
  moon: ['chapter-3-start', 'before-the-moon-flight'],
  mars: [
    'chapter-4-start',
    'orbiter-at-mars',
    'before-the-airbags',
    'at-the-asteroid',
    'before-the-mars-landing',
    'on-the-mars-drive',
  ],
  europa: [
    'chapter-5-start',
    'ready-to-leave',
    'past-home',
    'at-jupiter',
    'last-dive',
    'europa-ending',
  ],
};

/** The file for itch.io has no test menu, so it needs no test games either. */
const FILES: Record<string, () => Promise<string>> =
  import.meta.env.VITE_ITCH === '1'
    ? {}
    : import.meta.glob<string>('../../tests/saves/*.json', { query: '?raw', import: 'default' });

/** Puts a test game in the place that only this menu uses, and plays it. */
export async function startAt(spot: Spot, name: string): Promise<boolean> {
  const text = await textOf(spot, name).catch(() => null);
  if (text === null) return false;
  deleteSlot(shelf, TEST_SLOT);
  return writeSlot(shelf, TEST_SLOT, text, 0) === 'ok' && playSlot(TEST_SLOT);
}

async function textOf(spot: Spot, name: string): Promise<string | null> {
  if (spot === 'field') {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
    const company = startCompany(name, 'normal', seed);
    return writeSave({ company, seen: company.nextId });
  }
  const save = readSave((await FILES[`../../tests/saves/${spot}.json`]?.()) ?? null);
  return save && writeSave({ ...save, company: { ...save.company, name } });
}
