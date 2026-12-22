import { describe, expect, it } from 'vitest';
import { EMPTY_SAVE, LONGEST_NAME, cleanName, readSave } from '../../src/game/save.ts';

describe('save', () => {
  it('reads what it wrote', () => {
    const save = { version: 1, agency: 'Nordlicht' };
    expect(readSave(JSON.stringify(save))).toEqual(save);
  });

  it('turns anything broken or unknown into an empty save', () => {
    for (const stored of [null, '', '{', 'null', '7', '[]', '{"version":99,"agency":"x"}'])
      expect(readSave(stored), String(stored)).toEqual(EMPTY_SAVE);
    expect(readSave('{"version":1,"agency":{"a":1}}')).toEqual(EMPTY_SAVE);
  });

  it('tidies names', () => {
    expect(cleanName('  Deep \n\t Blue  ')).toBe('Deep Blue');
    expect(cleanName('\u0000 \u200b ')).toBeNull();
    expect([...(cleanName('🚀'.repeat(99)) ?? '')]).toHaveLength(LONGEST_NAME);
  });
});
