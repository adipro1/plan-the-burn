import { BUILDINGS, LEVEL_NEEDS, PERKS } from '../../data/company/buildings.ts';
import { largestOf, levelLocked, officeRoom } from '../../game/company/land.ts';
import { headcount } from '../../game/company/people.ts';
import { LEFT } from '../../game/company/way.ts';
import type { Building, BuildingKind, Company, Level } from '../../game/company/state.ts';
import { levelText as text } from '../../text/levels.ts';
import { kg, percent } from '../format.ts';

/** One thing that a building does for the agency, in words that can stand beside another level. */
export interface Gain {
  readonly name: string;
  readonly value: string;
}

const share = (x: number) => percent(Number(Math.abs(x).toFixed(3)));
/** A factor in words, or that everything is as usual. */
const factor = (value: number, more: (x: string) => string, less: (x: string) => string) =>
  Math.abs(value - 1) < 0.001 ? text.usual : (value > 1 ? more : less)(share(value - 1));

/** What a level of a building does, straight from the numbers that the rules use. */
export function gains(kind: BuildingKind, level: Level, chapter = 1): readonly Gain[] {
  const { room, upkeep } = BUILDINGS[kind][level];
  const { names, faster, slower, more, cheaper, shorter, sooner } = text;
  const list = (() => {
    switch (kind) {
      case 'hall': {
        const { crafts, pace } = PERKS.hall[level];
        return [
          [chapter > 1 ? names.rockets : names.weight, kg(room)],
          [names.crafts, text.crafts(crafts)],
          [names.building, factor(pace, faster, slower)],
        ];
      }
      case 'office': {
        const { strain, pay: better } = PERKS.office[level];
        return [
          [names.people, String(room)],
          [names.strain, factor(strain, faster, slower)],
          [names.pay, factor(better, more, cheaper)],
        ];
      }
      case 'lab':
        return [
          [names.projects, String(room)],
          [names.research, factor(PERKS.lab[level].pace, faster, slower)],
        ];
      case 'tests': {
        const { price, days } = PERKS.tests[level];
        return [
          [names.machines, text.machines[room] ?? ''],
          [names.testPrice, factor(price, more, cheaper)],
          [names.testDays, factor(days, more, shorter)],
        ];
      }
      case 'warehouse': {
        const { parts, days } = PERKS.warehouse[level];
        return [
          [names.parts, String(room)],
          [names.partsPrice, factor(parts, more, cheaper)],
          [names.partsDays, factor(days, more, sooner)],
        ];
      }
      case 'control': {
        const { seconds, chance } = PERKS.control[level];
        return [
          [names.missions, String(room)],
          [names.seconds, seconds === 0 ? text.usual : text.seconds(seconds)],
          [names.chance, chance === 0 ? text.usual : text.oftener(share(chance))],
        ];
      }
      case 'station':
      case 'pad':
        return [];
    }
  })();
  // Always in thousands, so that two levels can be compared.
  return [...list, [names.upkeep, text.thousands(Math.round(upkeep * 1000))]].map(
    ([name = '', value = '']) => ({ name, value }),
  );
}

/** How much a factor has changed. */
const change = (now: number, then: number) => share(now / then - 1);

/** What a level brings that the one before did not have, the main thing first. */
export function winsOfLevel(kind: BuildingKind, level: 2 | 3, chapter = 1): readonly string[] {
  const before = (level - 1) as Level;
  const { room } = BUILDINGS[kind][level];
  const { better: wins } = text;
  switch (kind) {
    case 'hall': {
      const [now, then] = [PERKS.hall[level], PERKS.hall[before]];
      return [
        wins.crafts(now.crafts),
        wins.building(change(now.pace, then.pace)),
        wins.weight(kg(room)),
        ...(chapter > 1 ? [wins.rockets] : []),
      ];
    }
    case 'office': {
      const [now, then] = [PERKS.office[level], PERKS.office[before]];
      return [
        wins.desks(room),
        wins.strain(change(now.strain, then.strain)),
        wins.pay(change(now.pay, then.pay)),
      ];
    }
    case 'lab':
      return [
        wins.projects(room),
        wins.research(change(PERKS.lab[level].pace, PERKS.lab[before].pace)),
      ];
    case 'tests': {
      const [now, then] = [PERKS.tests[level], PERKS.tests[before]];
      return [
        wins.machines[room] ?? '',
        wins.testPrice(change(now.price, then.price)),
        wins.testDays(change(now.days, then.days)),
      ];
    }
    case 'warehouse': {
      const [now, then] = [PERKS.warehouse[level], PERKS.warehouse[before]];
      return [
        wins.partsPrice(share(1 - now.parts)),
        wins.partsDays(change(now.days, then.days)),
        wins.parts(room),
      ];
    }
    case 'control': {
      const { seconds, chance } = PERKS.control[level];
      return [wins.missions(room), wins.seconds(seconds), wins.chance(share(chance))];
    }
    case 'station':
    case 'pad':
      return [];
  }
}

/** How a building can grow now. Null when it is as large as it gets. */
export interface Growth {
  readonly level: Level;
  readonly cost: number;
  readonly days: number;
  readonly locked: 'chapter-not-open' | 'more-wins' | null;
  readonly needs: { readonly chapter: number; readonly wins: number };
  /** M that are missing, 0 when there is enough. */
  readonly short: number;
  /** One click is all it takes. */
  readonly ready: boolean;
  /** M that stay in the bank afterwards, and whether that is enough to live on. */
  readonly left: number;
  readonly wise: boolean;
}
export function growthOf(company: Company, building: Building): Growth | null {
  const { kind, level: now, works } = building;
  if (now >= largestOf(company, kind)) return null;
  const level = (now + 1) as Level;
  const { cost, days } = BUILDINGS[kind][level];
  const locked = levelLocked(company, level);
  const short = Math.max(0, cost - company.money);
  return {
    level,
    cost,
    days,
    locked,
    needs: LEVEL_NEEDS[level],
    short,
    ready: works === null && locked === null && short === 0,
    left: company.money - cost,
    wise: works === null && locked === null && company.money - cost >= LEFT,
  };
}

/** Whether every desk is taken, so that nobody can be hired. */
export const noDesk = (company: Company): boolean => headcount(company) >= officeRoom(company);

/** The best building of a kind, which is the one that other screens speak of. */
export const bestOf = (company: Company, kind: BuildingKind): Building | undefined =>
  company.buildings
    .filter((one) => one.kind === kind && one.level > 0)
    .toSorted((x, y) => y.level - x.level)[0];
