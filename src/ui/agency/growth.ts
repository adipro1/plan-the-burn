import { BUILDINGS, LEVEL_NEEDS, PERKS } from '../../data/company/buildings.ts';
import { levelLocked } from '../../game/company/land.ts';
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
export function gains(kind: BuildingKind, level: Level): readonly Gain[] {
  const { room, upkeep } = BUILDINGS[kind][level];
  const { names, faster, slower, more, cheaper, shorter, sooner } = text;
  const list = (() => {
    switch (kind) {
      case 'hall': {
        const { crafts, pace } = PERKS.hall[level];
        return [
          [names.weight, kg(room)],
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
}
export function growthOf(company: Company, building: Building): Growth | null {
  const { kind, level: now, works } = building;
  if (now === 3) return null;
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
  };
}

/** The best building of a kind, which is the one that other screens speak of. */
export const bestOf = (company: Company, kind: BuildingKind): Building | undefined =>
  company.buildings
    .filter((one) => one.kind === kind && one.level > 0)
    .toSorted((x, y) => y.level - x.level)[0];
