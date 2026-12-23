import { describe, expect, it } from 'vitest';
import { act, advance } from '../../src/game/company/engine.ts';
import { order, priceOf, sellPart, shopHandlers, SUPPLIERS } from '../../src/game/company/shop.ts';
import type { Company, Supplier } from '../../src/game/company/state.ts';
import { companyTextC } from '../../src/text/company-c.ts';
import { must, refusal, start } from './company-c-help.ts';

const arrival = (supplier: Supplier) =>
  must(start(), order('small-battery', supplier)).stock[0]?.arrives ?? 0;

describe('suppliers', () => {
  it('charge a quarter less or half as much again', () => {
    const normal = priceOf('small-battery', 'standard');
    expect(priceOf('small-battery', 'budget')).toBeCloseTo(normal * 0.75);
    expect(priceOf('small-battery', 'premium')).toBeCloseTo(normal * 1.5);
  });

  it('are slow when cheap and fast when dear', () => {
    expect(arrival('budget')).toBeGreaterThan(arrival('standard'));
    expect(arrival('standard')).toBeGreaterThan(arrival('premium'));
  });

  it('are late now and then, as often as they are known for, and always deliver in the end', () => {
    for (const supplier of ['budget', 'standard', 'premium'] as const) {
      let late = 0;
      for (let dice = 0; dice < 2000; dice++) {
        const ordered = must(start({ dice: dice * 7919 }), order('small-battery', supplier));
        const later = advance(ordered, 60, shopHandlers);
        expect(later.stock[0]?.delivered).toBe(true);
        if (later.notices.some((notice) => notice.kind === 'delivery-late')) late += 1;
      }
      expect(late / 2000).toBeCloseTo(SUPPLIERS[supplier].late, 1);
      expect(late).toBeGreaterThan(0);
    }
  });
});

/** Orders until there is a reason to stop. */
const fill = (company: Company) => {
  let count = 0;
  for (let now = company; ; count++) {
    const result = act(now, order('small-tank', 'budget'));
    if (!result.ok) return { count, why: result.why };
    now = result.company;
  }
};

describe('ordering', () => {
  it('takes the money at once and delivers on the promised day', () => {
    const ordered = must(start(), order('small-battery', 'standard'));
    expect(ordered.money).toBeCloseTo(12 - 0.12);
    expect(ordered.stock[0]?.delivered).toBe(false);
    expect(advance(ordered, 13, shopHandlers).stock[0]?.delivered).toBe(false);
    expect(advance(ordered, 14, shopHandlers).stock[0]?.delivered).toBe(true);
  });

  it('holds six loose parts in the shed and ten in the first warehouse', () => {
    expect(fill(start())).toEqual({ count: 6, why: 'store-full' });
    const larger = start();
    larger.buildings.push({ id: 90, kind: 'warehouse', plot: 0, level: 1, works: null });
    expect(fill(larger)).toEqual({ count: 10, why: 'store-full' });
  });

  it('refuses what is unknown, not researched or too dear', () => {
    const poor = { ...start(), money: 0.01 };
    expect(refusal(start(), order('warp-drive', 'standard'))).toBe('unknown-part');
    expect(refusal(start(), order('star-tracker', 'standard'))).toBe('not-researched');
    expect(refusal(poor, order('small-battery', 'standard'))).toBe('not-enough-money');
    const wise = { ...start(), technologies: ['star-tracker'] };
    expect(refusal(wise, order('star-tracker', 'standard'))).toBeNull();
  });
});

describe('selling', () => {
  it('brings back 60 percent of what was paid', () => {
    const there = advance(must(start(), order('rod-antenna', 'premium')), 30, shopHandlers);
    const id = there.stock[0]!.id;
    const sold = must(there, sellPart(id));
    expect(sold.money - there.money).toBeCloseTo(0.28 * 1.5 * 0.6);
    expect(sold.stock).toEqual([]);
  });

  it('refuses parts on their way and parts of a spacecraft', () => {
    const ordered = must(start(), order('rod-antenna', 'standard'));
    const id = ordered.stock[0]!.id;
    expect(refusal(ordered, sellPart(id))).toBe('not-delivered-yet');
    ordered.stock[0]!.craft = 5;
    expect(refusal(ordered, sellPart(id))).toBe('part-in-use');
  });

  it('does not trip over a delivery that is gone', () => {
    const ordered = must(start(), order('rod-antenna', 'standard'));
    ordered.stock = [];
    expect(advance(ordered, 30, shopHandlers).stock).toEqual([]);
  });
});

it('has a sentence for every refusal here', () => {
  for (const key of ['unknown-part', 'not-researched', 'store-full', 'not-enough-money'])
    expect(companyTextC.refusals).toHaveProperty(key);
});
