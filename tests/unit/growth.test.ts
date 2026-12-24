import { describe, expect, it } from 'vitest';
import { BUILDINGS, NEIGHBOURS } from '../../src/data/company/buildings.ts';
import { startCompany } from '../../src/game/company/company.ts';
import type { Building, BuildingKind } from '../../src/game/company/state.ts';
import { dealText, neighbourText } from '../../src/text/land-deals.ts';
import { gains, growthOf, winsOfLevel } from '../../src/ui/agency/growth.ts';
import { NEIGHBOUR_LOOKS } from '../../src/ui/crew/neighbours.tsx';

describe('what the levels of buildings say', () => {
  it('speaks of the same things on every level', () => {
    for (const kind of Object.keys(BUILDINGS) as BuildingKind[]) {
      const names = ([1, 2, 3] as const).map((level) => gains(kind, level).map((one) => one.name));
      expect(names[1]).toEqual(names[0]);
      expect(names[2]).toEqual(names[0]);
      for (const { value } of gains(kind, 2)) expect(value).not.toBe('');
    }
  });

  it('takes the numbers from the rules', () => {
    const [people] = gains('office', 2);
    expect(people?.value).toBe(String(BUILDINGS.office[2].room));
  });

  it('has something good to tell when a building has become larger', () => {
    for (const kind of ['hall', 'office', 'lab', 'tests', 'warehouse', 'control'] as const)
      for (const level of [2, 3] as const) {
        const wins = winsOfLevel(kind, level);
        expect(wins.length).toBeGreaterThan(1);
        expect(wins.every((win) => win !== '' && !win.includes('undefined'))).toBe(true);
      }
    expect(winsOfLevel('lab', 2)).toEqual(['Two projects at once', 'Research 40 % faster']);
  });

  it('says what is in the way of a larger building', () => {
    const company = startCompany('Test', 'normal', 1);
    const hall: Building = { id: 1, kind: 'hall', plot: 1, level: 1, works: null };
    expect(growthOf(company, hall)).toMatchObject({ level: 2, locked: 'more-wins', ready: false });
    expect(growthOf(company, { ...hall, level: 3 })).toBeNull();
  });
});

describe('the neighbours', () => {
  it('all have a face, a name and something to say', () => {
    for (const { key, needs } of NEIGHBOURS) {
      expect(NEIGHBOUR_LOOKS[key]).toBeDefined();
      const words = neighbourText(key);
      expect(Object.values(words).every((word) => word !== '')).toBe(true);
      expect(dealText.wish(needs)).not.toBe('');
    }
  });
});
