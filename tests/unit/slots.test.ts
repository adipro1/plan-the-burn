import { describe, expect, it } from 'vitest';
import { play, startCompany } from '../../src/game/company/company.ts';
import { writeSave } from '../../src/game/company/save.ts';
import {
  canKeep,
  memoryShelf,
  claim,
  copySlot,
  deleteSlot,
  EARLIER_AFTER,
  importSlot,
  isOurs,
  keyOf,
  latestSlot,
  rawSlot,
  readSlot,
  restoreEarlier,
  type Shelf,
  SLOTS,
  takeOverOldGame,
  writeAbout,
  writeSlot,
} from '../../src/state/slots.ts';

/** A browser's storage with so much room, in letters. */
function shelfOf(room = Infinity): Shelf & { readonly things: Map<string, string> } {
  const things = new Map<string, string>();
  return {
    things,
    getItem: (key) => things.get(key) ?? null,
    removeItem: (key) => void things.delete(key),
    setItem(key, text) {
      let used = key.length + text.length;
      for (const [other, value] of things) if (other !== key) used += other.length + value.length;
      if (used > room) {
        const error = new Error('The quota has been exceeded.');
        error.name = 'QuotaExceededError';
        throw error;
      }
      things.set(key, text);
    },
  };
}
const none = (): never => {
  throw new Error('denied');
};
const OLD = 'field-to-orbit';
const PICTURE = `data:image/webp;base64,${'A'.repeat(4000)}`;
const game = (name: string, day = 0) => {
  const company = startCompany(name, 'normal', 7);
  return writeSave({ company: day ? play(company, day) : company, seen: 1 });
};
const nameIn = (shelf: Shelf, slot: (typeof SLOTS)[number]) => {
  const state = readSlot(shelf, slot);
  return state.kind === 'game' ? state.save.company.name : state.kind;
};

describe('the game from before there were slots', () => {
  it('moves into slot 1 letter by letter', () => {
    const shelf = shelfOf();
    const text = game('Nordlicht', 40);
    shelf.setItem(OLD, text);
    expect(takeOverOldGame(shelf)).toBe(1);
    expect(rawSlot(shelf, 1)).toBe(text);
    expect(shelf.getItem(OLD)).toBeNull();
    expect(takeOverOldGame(shelf)).toBeNull();
    expect(latestSlot(shelf)).toBe(1);
  });

  it('is kept even when it is broken', () => {
    const shelf = shelfOf();
    shelf.setItem(OLD, '{"version":1,');
    expect(takeOverOldGame(shelf)).toBe(1);
    expect(readSlot(shelf, 1).kind).toBe('broken');
    expect(rawSlot(shelf, 1)).toBe('{"version":1,');
  });

  it('never replaces a game that is already there', () => {
    const shelf = shelfOf();
    writeSlot(shelf, 1, game('First'), 0);
    shelf.setItem(OLD, game('Second'));
    expect(takeOverOldGame(shelf)).toBe(2);
    expect(nameIn(shelf, 1)).toBe('First');
    expect(nameIn(shelf, 2)).toBe('Second');
  });

  it('stays where it is when there is no room for two', () => {
    const text = game('Nordlicht');
    const shelf = shelfOf(text.length * 1.5);
    shelf.setItem(OLD, text);
    expect(takeOverOldGame(shelf)).toBeNull();
    expect(shelf.getItem(OLD)).toBe(text);
    expect(readSlot(shelf, 1).kind).toBe('empty');
  });
});

describe('slots', () => {
  it('survives anything that lies in one of them, and leaves the others alone', () => {
    const shelf = shelfOf();
    writeSlot(shelf, 2, game('Safe'), 0);
    for (const text of [
      '',
      '{',
      'null',
      '7',
      '[]',
      '{"version":1}',
      '{"version":1,"company":{}}',
    ]) {
      shelf.setItem(keyOf(1), text);
      shelf.setItem(keyOf(1, 'about'), text);
      shelf.setItem(keyOf(1, 'earlier'), text);
      expect(readSlot(shelf, 1), text).toEqual({ kind: 'broken', earlier: null });
      expect(nameIn(shelf, 2)).toBe('Safe');
    }
    shelf.setItem(keyOf(1), '{"version":99,"company":{}}');
    expect(readSlot(shelf, 1)).toEqual({ kind: 'newer' });
    expect(latestSlot(shelf)).toBe(2);
    deleteSlot(shelf, 1);
    expect(readSlot(shelf, 1).kind).toBe('empty');
    expect(nameIn(shelf, 2)).toBe('Safe');
  });

  it('works without any storage', () => {
    const shelf: Shelf = { getItem: none, setItem: none, removeItem: none };
    expect(readSlot(shelf, 1).kind).toBe('empty');
    expect(takeOverOldGame(shelf)).toBeNull();
    expect(latestSlot(shelf)).toBeNull();
    expect(writeSlot(shelf, 1, game('A'), 0)).toBe('off');
    expect(() => deleteSlot(shelf, 1)).not.toThrow();
  });

  it('goes on with the game that was played last', () => {
    const shelf = shelfOf();
    for (const [slot, played] of [
      [1, 500],
      [3, 900],
      [4, 100],
    ] as const) {
      writeSlot(shelf, slot, game(`Game ${String(slot)}`), 0);
      writeAbout(shelf, slot, { played });
    }
    expect(latestSlot(shelf)).toBe(3);
  });

  it('keeps the picture when only the time changes', () => {
    const shelf = shelfOf();
    writeSlot(shelf, 1, game('A'), 0);
    writeAbout(shelf, 1, { picture: PICTURE });
    writeAbout(shelf, 1, { played: 5 });
    expect(readSlot(shelf, 1)).toMatchObject({ about: { played: 5, picture: PICTURE } });
    shelf.setItem(keyOf(1, 'about'), '{"played":"x","picture":"javascript:alert(1)"}');
    expect(readSlot(shelf, 1)).toMatchObject({ about: { played: 0, picture: null } });
  });

  it('copies into an empty slot only', () => {
    const shelf = shelfOf();
    writeSlot(shelf, 1, game('A'), 0);
    writeSlot(shelf, 2, game('B'), 0);
    expect(copySlot(shelf, 1, 2)).toBe('off');
    expect(nameIn(shelf, 2)).toBe('B');
    expect(copySlot(shelf, 1, 3)).toBe('ok');
    expect(rawSlot(shelf, 3)).toBe(rawSlot(shelf, 1));
    expect(copySlot(shelf, 4, 4)).toBe('off');
  });

  it('takes a game from a file, and nothing else', () => {
    const shelf = shelfOf();
    expect(importSlot(shelf, 1, 'my holiday photos')).toBe('unreadable');
    expect(importSlot(shelf, 1, '{"version":1,"company":null}')).toBe('unreadable');
    expect(readSlot(shelf, 1).kind).toBe('empty');
    expect(importSlot(shelf, 1, game('From a file'))).toBe('ok');
    expect(nameIn(shelf, 1)).toBe('From a file');
    expect(importSlot(shelf, 1, game('Another'))).toBe('off');
    expect(nameIn(shelf, 1)).toBe('From a file');
  });
});

describe('the earlier state of a slot', () => {
  it('is kept for some months and brings a broken game back', () => {
    const shelf = shelfOf();
    for (const day of [0, 20, EARLIER_AFTER - 1]) writeSlot(shelf, 1, game('A', day), day);
    const dayOf = () => {
      const state = readSlot(shelf, 1);
      return 'earlier' in state ? state.earlier?.company.day : undefined;
    };
    expect(dayOf()).toBe(0);
    writeSlot(shelf, 1, game('A', EARLIER_AFTER + 1), EARLIER_AFTER + 1);
    expect(dayOf()).toBe(EARLIER_AFTER - 1);

    shelf.setItem(keyOf(1), '{"version":1,"comp');
    expect(readSlot(shelf, 1).kind).toBe('broken');
    expect(restoreEarlier(shelf, 1)).toBe('ok');
    expect(nameIn(shelf, 1)).toBe('A');
  });

  it('does not become a broken one', () => {
    const shelf = shelfOf();
    shelf.setItem(keyOf(1), '{"broken');
    writeSlot(shelf, 1, game('New'), 0);
    expect(shelf.getItem(keyOf(1, 'earlier'))).toBeNull();
    expect(restoreEarlier(shelf, 1)).toBe('off');
    expect(nameIn(shelf, 1)).toBe('New');
  });
});

describe('a full storage', () => {
  it('gives up pictures and the earlier state before the game itself', () => {
    const text = game('A', 30);
    const shelf = shelfOf(text.length * 1.6);
    expect(writeSlot(shelf, 1, game('A'), 0)).toBe('ok');
    shelf.setItem(keyOf(2, 'about'), JSON.stringify({ played: 3, picture: 'data:image/x' }));
    expect(writeSlot(shelf, 1, text, 30)).toBe('ok');
    expect(rawSlot(shelf, 1)).toBe(text);
  });

  it('says so, and the last saved state stays', () => {
    const small = game('A');
    const shelf = shelfOf(small.length + 200);
    expect(writeSlot(shelf, 1, small, 0)).toBe('ok');
    expect(writeSlot(shelf, 1, `${small}${' '.repeat(5000)}`, 0)).toBe('full');
    expect(rawSlot(shelf, 1)).toBe(small);
  });
});

describe('two pages with the same game', () => {
  it('lets only the one save that opened it last', () => {
    const shelf = shelfOf();
    claim(shelf, 1, 'first page');
    expect(isOurs(shelf, 1, 'first page')).toBe(true);
    claim(shelf, 1, 'second page');
    expect(isOurs(shelf, 1, 'first page')).toBe(false);
    expect(isOurs(shelf, 1, 'second page')).toBe(true);
    expect(isOurs(shelf, 2, 'second page')).toBe(false);
  });
});

const refuse = (name: string) => (): never => {
  throw new DOMException('No', name);
};
describe('a browser that forbids to keep anything', () => {
  it('is noticed, and a full one is not taken for one', () => {
    const denied = refuse('SecurityError');
    expect(canKeep({ getItem: denied, setItem: denied, removeItem: denied })).toBe(false);
    const full = { ...memoryShelf(), setItem: refuse('QuotaExceededError') };
    expect(canKeep(full)).toBe(true);
    const shelf = memoryShelf();
    expect(canKeep(shelf)).toBe(true);
    expect(shelf.getItem('field-to-orbit/test')).toBeNull();
  });

  it('still lets several games exist until the page is closed', () => {
    const shelf = memoryShelf();
    expect(importSlot(shelf, 2, game('A'))).toBe('ok');
    expect(latestSlot(shelf)).toBe(2);
    deleteSlot(shelf, 2);
    expect(latestSlot(shelf)).toBeNull();
  });
});
