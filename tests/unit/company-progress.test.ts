import { describe, expect, it } from 'vitest';
import { PERKS } from '../../src/data/company/buildings.ts';
import { CHAPTERS } from '../../src/data/company/chapters.ts';
import { findMission } from '../../src/data/company/missions.ts';
import { SKIPS } from '../../src/data/company/skips.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { flyNext, handlers, play, startCompany } from '../../src/game/company/company.ts';
import { offer, openOffers, trust } from '../../src/game/company/contracts.ts';
import { saveDesign } from '../../src/game/company/design.ts';
import { advance } from '../../src/game/company/engine.ts';
import { planFlight } from '../../src/game/company/flightPlan.ts';
import { MILESTONE, nextStep } from '../../src/game/company/guide.ts';
import {
  benches,
  buyPlot,
  hallLimit,
  labRoom,
  officeRoom,
  ownPlots,
  perk,
  placeBuilding,
  upgrade,
  warehouseRoom,
} from '../../src/game/company/land.ts';
import { peopleHandlers } from '../../src/game/company/people.ts';
import { daysLeft, researchHandlers, startResearch } from '../../src/game/company/research.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import { daysOf, order, priceOf } from '../../src/game/company/shop.ts';
import { giveSkips, skipsOf, takeSkip } from '../../src/game/company/skips.ts';
import type {
  Building,
  BuildingKind,
  Company,
  Craft,
  Level,
} from '../../src/game/company/state.ts';
import { buildDays, startCraft, testOffer } from '../../src/game/company/workshop.ts';
import { toTheLaunch } from '../first-launch.ts';
import { basics, firstFlight, must, refusal, signed, start } from './company-c-help.ts';

// All the rules together, without any stand-ins.

const building = (kind: BuildingKind, level: 0 | Level, plot: number): Building => ({
  id: 900 + plot,
  kind,
  plot,
  level,
  works: null,
});
/** An agency after its first flight that has a hall and this building. */
const having = (kind: BuildingKind, level: 0 | Level, more: Partial<Company> = {}): Company =>
  start({
    reports: [firstFlight],
    contracts: [signed(500, 'university-radio')],
    buildings: kind === 'hall' ? [building(kind, level, 1)] : hallAnd(building(kind, level, 2)),
    ...more,
  });
const hallAnd = (...others: Building[]) => [building('hall', 1, 1), ...others];
const inWorkshop = (company: Company, crafts: number): Company => {
  let now = must(company, saveDesign('Echo', 'small-satellite', basics));
  for (let i = 0; i < crafts; i++)
    now = must(now, startCraft(now.designs[0]!.id, i === 0 ? 500 : null));
  return now;
};
const design = { body: 'small-satellite', parts: basics };

const halls = (...levels: (0 | Level)[]) =>
  benches(start({ buildings: levels.map((level, at) => building('hall', level, at)) }));
const shakeOffer = (level: Level) => {
  const built = advance(inWorkshop(having('tests', level), 1), 200, handlers);
  const found = testOffer(built, built.crafts[0]!, 'shaking');
  if (typeof found === 'string') throw new Error(found);
  return found;
};
const bodyPrice = (company?: Company) => priceOf('small-satellite', 'standard', company);

describe('what a larger building does', () => {
  it('is known by its best building, and only once that is finished', () => {
    expect(perk(start(), 'lab')).toBeNull();
    expect(perk(having('lab', 0), 'lab')).toBeNull();
    expect(perk(having('lab', 1), 'lab')).toBe(PERKS.lab[1]);
    const two = start({
      money: 50,
      reports: [firstFlight, { ...firstFlight, craft: -2 }],
      buildings: hallAnd(building('lab', 1, 0), building('lab', 1, 2)),
    });
    const works = must(two, upgrade(900));
    expect(perk(works, 'lab')).toBe(PERKS.lab[1]);
    expect(perk(advance(works, 400, handlers), 'lab')).toBe(PERKS.lab[2]);
  });

  it('makes nothing worse on the way up', () => {
    for (const levels of Object.values(PERKS) as Record<Level, Record<string, number>>[])
      for (const key of Object.keys(levels[1])) {
        const row = [1, 2, 3].map((level) => levels[level as Level][key]!);
        // Prices, days and strain go down. Everything else goes up.
        const down = ['price', 'days', 'parts', 'strain'].includes(key) ? -1 : 1;
        expect((row[1]! - row[0]!) * down, key).toBeGreaterThan(0);
        expect((row[2]! - row[1]!) * down, key).toBeGreaterThan(0);
      }
  });

  it('assembles faster in a larger hall, and two satellites at once', () => {
    expect(buildDays(having('hall', 2), design)).toBeLessThan(buildDays(having('hall', 1), design));
    const stages = (level: Level) =>
      advance(inWorkshop(having('hall', level), 3), 28, handlers)
        .crafts.map(({ stage }) => stage)
        .toSorted();
    expect(stages(1)).toEqual(['assembly', 'parts', 'parts']);
    expect(stages(2)).toEqual(['assembly', 'assembly', 'parts']);
    expect(stages(3)).toEqual(['assembly', 'assembly', 'assembly']);
    expect(hallLimit(having('hall', 2))).toBeGreaterThan(hallLimit(having('hall', 1)));
  });

  it('counts the benches of all halls that are finished', () => {
    expect(halls()).toBe(0);
    expect(halls(0)).toBe(0);
    expect(halls(1, 0)).toBe(1);
    expect(halls(2, 1)).toBe(3);
  });

  it('tests for less money and in less time in a larger centre', () => {
    const [one, two, three] = [shakeOffer(1), shakeOffer(2), shakeOffer(3)];
    expect(two.price).toBeCloseTo(one.price * PERKS.tests[2].price, 1);
    expect(three.price).toBeLessThan(two.price);
    expect(two.days).toBe(Math.ceil(one.days * PERKS.tests[2].days));
    expect(three.days).toBeLessThan(two.days);
  });

  it('finishes research sooner in a larger lab', () => {
    const team = { leader: { person: 'sunniva-dahlberg', experience: 0 }, size: 3, tired: 0 };
    const days = (level: Level) => {
      const lab = having('lab', level);
      lab.teams.research = structuredClone(team);
      const now = must(lab, startResearch('earth-camera'));
      const promised = daysLeft(now, 'earth-camera')!;
      const all = { ...peopleHandlers, ...researchHandlers };
      let real = now;
      while (!real.technologies.includes('earth-camera')) real = advance(real, 999, all);
      expect(Math.abs(real.day - promised)).toBeLessThanOrEqual(3);
      return real.day;
    };
    expect(days(2)).toBeLessThan(days(1) * 0.85);
    expect(days(3)).toBeLessThan(days(2));
    expect(labRoom(having('lab', 2))).toBe(2);
  });

  it('buys cheaper and gets it sooner with a larger warehouse', () => {
    const none = start();
    const [one, two] = [having('warehouse', 1), having('warehouse', 2)];
    expect(bodyPrice(none)).toBe(bodyPrice());
    expect(bodyPrice(one)).toBeCloseTo(bodyPrice() * PERKS.warehouse[1].parts, 2);
    expect(bodyPrice(two)).toBeCloseTo(bodyPrice() * PERKS.warehouse[2].parts, 2);
    expect(daysOf('standard', one)).toBe(daysOf('standard', none));
    expect(daysOf('standard', two)).toBeLessThan(daysOf('standard', one));
    // And that is what is really paid, and when it really comes.
    const bought = must(two, order('small-battery', 'standard'));
    const [item] = bought.stock;
    expect(two.money - bought.money).toBeCloseTo(priceOf('small-battery', 'standard', two));
    expect(item?.arrives).toBe(daysOf('standard', two));
    expect(advance(bought, item!.arrives, handlers).stock[0]?.delivered).toBe(true);
    expect(warehouseRoom(two)).toBeGreaterThan(warehouseRoom(one));
  });

  it('keeps people fresh in a larger office, and clients pay more', () => {
    const tired = (level: Level) => {
      const company = having('office', level);
      company.teams.assembly = { leader: null, size: 1, tired: 0 };
      const busy: Craft = { ...inWorkshop(company, 1).crafts[0]!, stage: 'assembly', until: 999 };
      company.crafts = [busy];
      peopleHandlers['week']!(company, 0);
      return company.teams.assembly.tired;
    };
    expect(tired(1)).toBeGreaterThan(0);
    expect(tired(2)).toBeCloseTo(tired(1) * PERKS.office[2].strain);
    expect(tired(3)).toBeCloseTo(tired(1) * PERKS.office[3].strain);
    // The good name of the agency has nothing to do with its address.
    expect(trust(having('office', 2))).toBe(trust(having('office', 1)));
    const paid = (level: Level, mission: string, until: number) => {
      const company = having('office', level);
      offer(company, findMission(mission), 'university', 10, 100, until);
      return company.contracts.at(-1)!.pay;
    };
    for (const mission of ['small-message-low', 'weather-camera', 'bet-egg']) {
      expect(paid(1, mission, 100)).toBe(10);
      expect(paid(2, mission, 100)).toBeCloseTo(10 * PERKS.office[2].pay);
    }
    // The milestone is worth the same for everybody.
    expect(paid(2, 'earth-photos', 1_000_000)).toBe(10);
    expect(officeRoom(having('office', 2))).toBeGreaterThan(officeRoom(having('office', 1)));
  });

  it('answers trouble better from a larger mission control', () => {
    let compared = 0;
    for (let dice = 0; dice < 60; dice++) {
      const plan = (level: Level) => {
        const company = having('control', level);
        const flying = inWorkshop(company, 1);
        flying.dice = dice * 104_729;
        return planFlight(flying, flying.crafts[0]!);
      };
      const [one, two] = [plan(1), plan(2)];
      expect(two.trouble).toBe(one.trouble);
      one.options.forEach(({ key, chance }, at) => {
        const better = two.options[at]!;
        expect(better.key).toBe(key);
        // Nothing gets certain by it, and what is certain stays so.
        if (chance === 1 || better.chance > 0.94 || chance < 0.06) return;
        expect(better.chance - chance).toBeCloseTo(PERKS.control[2].chance);
        compared += 1;
      });
    }
    expect(compared).toBeGreaterThan(20);
  });
});

describe('time skips', () => {
  it('start with three, and there are never more', () => {
    let company = startCompany('Test', 'normal', 1);
    expect(skipsOf(company)).toBe(SKIPS.most);
    company = must(company, giveSkips(5));
    expect(skipsOf(company)).toBe(3);
    for (const left of [2, 1, 0]) {
      company = must(company, takeSkip());
      expect(skipsOf(company)).toBe(left);
    }
    expect(refusal(company, takeSkip())).toBe('no-skips');
    // One that was over at once comes back, and an advertisement fills them up.
    expect(skipsOf(must(company, giveSkips(1)))).toBe(1);
    expect(skipsOf(must(company, giveSkips(SKIPS.perAd)))).toBe(3);
  });

  it('come back with every flight, whatever becomes of it', () => {
    const { company } = toTheLaunch(4);
    expect(skipsOf(flyNext({ ...company, skips: 0 })!)).toBe(SKIPS.perFlight);
    expect(skipsOf(flyNext({ ...company, skips: 3 })!)).toBe(3);
    expect(skipsOf(flyNext(company)!)).toBe(3);
  });
});

const stateOf = (company: Company) => chaptersOf(company).map(({ state }) => state);
const stepsOf = (company: Company) =>
  chaptersOf(company)[0]!.steps.map(({ have, needed, done }) => [have, needed, done]);

describe('the chapters', () => {
  const { technologies } = findMission(MILESTONE);
  const eyes = technologies.length;

  it('begin with the first, and everything else is still to come', () => {
    const company = startCompany('Test', 'normal', 1);
    expect(stateOf(company)).toEqual(['now', 'later', 'later', 'later', 'later']);
    expect(stepsOf(company)).toEqual([
      [0, 1, false],
      [0, 1, false],
      [0, eyes, false],
      [0, 3, false],
    ]);
    expect(chaptersOf(company).map(({ key }) => key)).toEqual(CHAPTERS.map(({ key }) => key));
  });

  it('show how far the agency is', () => {
    const company = flyNext(toTheLaunch(1).company)!;
    expect(stepsOf(company)[0]).toEqual([1, 1, true]);
    // A lab counts when it is open.
    company.buildings.push(building('lab', 0, 0));
    expect(stepsOf(company)[1]).toEqual([0, 1, false]);
    company.buildings.at(-1)!.level = 1;
    expect(stepsOf(company)[1]).toEqual([1, 1, true]);
    company.technologies.push(technologies[0]!);
    expect(stepsOf(company)[2]).toEqual([1, eyes, eyes === 1]);
    // What was learned stays, even if the lab is sold.
    company.buildings = company.buildings.filter(({ kind }) => kind !== 'lab');
    expect(stepsOf(company)[1]).toEqual([1, 1, true]);
    expect(stateOf(company)[0]).toBe('now');
  });

  it('go on to the second when the first is finished', () => {
    const company = flyNext(toTheLaunch(1).company)!;
    company.technologies = [...technologies];
    company.achieved.push(MILESTONE);
    expect(stepsOf(company).every(([, , done]) => done)).toBe(true);
    expect(stepsOf(company)[3]).toEqual([3, 3, true]);
    expect(stateOf(company)).toEqual(['done', 'now', 'later', 'later', 'later']);
  });
});

/** After two flights, with a hall, an office and no free land. */
const full = (): Company => {
  const company = flyNext(toTheLaunch(1).company)!;
  company.buildings.push(building('office', 1, 2));
  company.reports.push({ ...firstFlight, craft: -5 });
  company.contracts = company.contracts.filter(({ stage }) => stage !== 'offered');
  company.money = 8;
  company.teams.assembly.size = 1;
  return company;
};

describe('the way to more land', () => {
  it('is shown when the lab has no place and the neighbour would sell', () => {
    const company = full();
    expect(nextStep(company)).toEqual({ kind: 'land', building: 'lab' });
    const bought = must(company, buyPlot());
    expect(nextStep(bought)).toEqual({ kind: 'build', building: 'lab' });
    const [third] = ownPlots(bought).slice(2);
    expect(nextStep(must(bought, placeBuilding('lab', third!))).kind).not.toBe('build');
  });

  it('is not shown before the neighbour wants to sell', () => {
    const early = full();
    early.reports = early.reports.map((one) => ({ ...one, outcome: 'lost' }));
    expect(nextStep(early).kind).not.toBe('land');
  });

  it('never closes: until the shepherd has seen two good flights there is work to do', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const company = flyNext(toTheLaunch(seed).company)!;
      company.buildings.push(building('office', 1, 2));
      expect(refusal(company, buyPlot())).toBe('neighbour-waits');
      expect(openOffers(company).length).toBeGreaterThan(0);
      expect(nextStep(company).kind).toBe('sign');
      company.reports.push({ ...firstFlight, craft: -9 });
      expect(must(company, buyPlot()).plots).toBe(3);
    }
  });
});

/** An agency as it was saved before land had to be bought from neighbours. */
const old = (): Company => {
  const { skips: _, ...company } = {
    ...flyNext(toTheLaunch(2).company)!,
    plots: 4,
    buildings: [
      building('hall', 1, 0),
      building('office', 1, 1),
      building('lab', 1, 2),
      building('tests', 2, 3),
    ],
  };
  return company;
};
const reopened = (company: object) =>
  readSave(JSON.stringify({ version: 1, company, seen: 3 }))?.company;

describe('a save from before the neighbours', () => {
  it('opens as it was, with all its land and all skips', () => {
    const company = old();
    const opened = reopened(company)!;
    expect(opened).toEqual(company);
    expect('skips' in opened).toBe(false);
    expect(skipsOf(opened)).toBe(3);
    for (const { plot } of opened.buildings) expect(ownPlots(opened)).toContain(plot);
    expect(refusal({ ...opened, money: 50 }, placeBuilding('control', 4))).toBe('plot-not-yours');
    // It goes on, and can be saved again.
    const later = play(opened, opened.day + 40);
    expect(readSave(writeSave({ company: later, seen: 3 }))?.company).toEqual(later);
  });

  it('keeps the skips that are left, and nothing that is no number of skips', () => {
    expect(skipsOf(reopened({ ...old(), skips: 1 })!)).toBe(1);
    for (const skips of ['many', null, -2]) expect(skipsOf(reopened({ ...old(), skips })!)).toBe(3);
  });
});
