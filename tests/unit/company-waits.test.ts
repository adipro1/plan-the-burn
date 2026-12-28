import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../../src/data/company/buildings.ts';
import { SKIPS } from '../../src/data/company/skips.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { handlers } from '../../src/game/company/company.ts';
import { saveDesign } from '../../src/game/company/design.ts';
import { advance } from '../../src/game/company/engine.ts';
import { launch } from '../../src/game/company/flight.ts';
import { isWaiting, nextStep } from '../../src/game/company/guide.ts';
import { sellBuilding, upgrade } from '../../src/game/company/land.ts';
import { startResearch, stopResearch } from '../../src/game/company/research.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import {
  adWorth,
  canWait,
  notWorthTelling,
  waitLeft,
  waitNow,
} from '../../src/game/company/skips.ts';
import type { Building, BuildingKind, Company, Level } from '../../src/game/company/state.ts';
import { assemblyDays, runTest, startCraft } from '../../src/game/company/workshop.ts';
import { stepText } from '../../src/text/agency.ts';
import { basics, firstFlight, must, signed, start } from './company-c-help.ts';

const building = (kind: BuildingKind, plot: number, level: 0 | Level = 1): Building => ({
  id: 900 + plot,
  kind,
  plot,
  level,
  works: null,
});
const flights = (n: number, more = {}) =>
  Array.from({ length: n }, (_, i) => ({ ...firstFlight, craft: -1 - i, ...more }));
/** An agency with a hall, an office and a lab, two good flights and one job. */
const agency = (more: Partial<Company> = {}): Company =>
  start({
    plots: 5,
    reports: flights(2),
    achieved: ['university-radio'],
    contracts: [signed(500, 'small-message-low')],
    buildings: [building('hall', 1), building('office', 2, 2), building('lab', 0)],
    technologies: ['earth-camera', 'better-antenna', 'reliable-electronics'],
    ...more,
  });
const ordered = (company: Company): Company => {
  const now = must(company, saveDesign('Echo', 'small-satellite', basics));
  return must(now, startCraft(now.designs[0]!.id, 500));
};

const news = (id: number, kind: string) => ({ id, day: 1, kind, values: {}, stop: true });
const busyLab = () => must(agency({ contracts: [], money: 40 }), startResearch('insulating-foil'));
const quiet = (one: Company) => expect(nextStep(one).kind).toBe('free');
const hinted = (company: Company) => {
  const step = nextStep(company);
  return step.kind === 'enlarge' ? step.building : step.kind;
};
const labGoal = (company: Company) =>
  chaptersOf(company)[0]!.steps.find(({ key }) => key === 'lab')!.done;

describe('the wait that a skip can jump over', () => {
  it('covers the whole way to the finished satellite, and follows it to the rocket', () => {
    let company = ordered(agency());
    const craft = () => company.crafts[0]!;
    const build = assemblyDays(company, craft());
    expect(nextStep(company)).toEqual({ kind: 'wait', why: 'parts' });
    expect(waitLeft(company)).toBe(craft().until! + build);
    while (craft().stage === 'parts') company = advance(company, company.day + 1, handlers);
    expect(nextStep(company)).toEqual({ kind: 'wait', why: 'assembly' });
    expect(waitLeft(company)).toBe(craft().until! - company.day);
    while (craft().stage !== 'ready') company = advance(company, company.day + 1, handlers);
    // Now there is something to do.
    expect(waitLeft(company)).toBeNull();
    const tested = must(company, runTest(craft().id, 'shaking'));
    expect(waitLeft(tested)).toBe(tested.crafts[0]!.until! - tested.day);
    const sent = must(company, launch(craft().id, { insured: false }));
    expect(waitLeft(sent)).toBe(sent.crafts[0]!.until! - sent.day);
  });

  it('never gives away a delay that nobody knows yet', () => {
    // The same promise, whatever the dice are going to say.
    const promises = Array.from({ length: 30 }, (_, dice) => waitLeft(ordered(agency({ dice }))));
    expect(new Set(promises).size).toBe(1);
  });

  it('counts builders and scientists if no satellite is on its way', () => {
    const free = agency({ contracts: [], money: 40 });
    expect(nextStep(free)).toEqual({ kind: 'free' });
    expect(waitLeft(free)).toBeNull();
    const works = must(free, upgrade(901));
    expect(waitLeft(works)).toBe(BUILDINGS.hall[2].days);
    const both = must(works, startResearch('insulating-foil'));
    expect(waitLeft(both)).toBeLessThanOrEqual(BUILDINGS.hall[2].days);
    expect(waitLeft(must(free, startResearch('insulating-foil')))).toBeGreaterThan(0);
  });

  it('says what it is about, and names an idea only if the player has to do something then', () => {
    const lab = building('lab', 0);
    const works = { level: 2, ready: 12 } as const;
    const buildings = [{ ...building('hall', 1), works }, building('office', 2, 2), lab];
    // The last ideas for the milestone. Afterwards the scientists need something new.
    const early = agency({ technologies: ['earth-camera'], money: 40, buildings });
    const studying = ordered(must(early, startResearch('better-antenna')));
    studying.teams.research.size = 5;
    studying.research[0]!.done = studying.research[0]!.needed - 65;
    const idea = waitNow(studying)!;
    expect(idea).toMatchObject({ kind: 'research', technology: 'better-antenna' });
    // The builders finish before that, but nobody has to do anything about it.
    expect(idea.days).toBeGreaterThan(12);
    // An idea that nothing hangs on does not end the wait for the satellite.
    const free = ordered(must(agency({ money: 40 }), startResearch('insulating-foil')));
    expect(waitNow(free)).toMatchObject({ kind: 'making', craft: free.crafts[0]!.id });
    const builders = must(agency({ contracts: [], money: 40 }), upgrade(901));
    expect(waitNow(builders)).toMatchObject({ kind: 'works', building: 901 });
  });

  it('knows the month that empties the bank, a late job, and the visit of the mayor', () => {
    const month = { id: 1, day: 30, type: 'month', about: 0 };
    const poor = must(agency({ contracts: [], money: 6.1, calendar: [month] }), upgrade(901));
    expect(waitNow({ ...poor, money: 0.01 })).toMatchObject({ kind: 'money', until: 30 });
    const late = { id: 2, day: 5, type: 'deadline', about: 500 };
    const busy = ordered(agency());
    const calendar = [late, ...busy.calendar];
    expect(waitNow({ ...busy, calendar })).toMatchObject({ kind: 'deadline', days: 5 });
    // His letter can be told after a skip, as long as there is time left before he comes.
    const letter = { id: 3, day: 2, type: 'tax-letter', about: 0 };
    const long = must(agency({ contracts: [], money: 40 }), upgrade(901));
    expect(waitNow({ ...long, calendar: [letter, ...long.calendar] })).toMatchObject({
      kind: 'mayor',
      until: 32,
    });
  });

  it('is worth an advertisement only if it is long, and only without a skip left', () => {
    const none = agency({ contracts: [], money: 40, skips: 0 });
    expect(adWorth(none)).toBe(false);
    const works = must(none, upgrade(901));
    expect(adWorth(works)).toBe(true);
    expect(adWorth({ ...works, skips: 1 })).toBe(false);
    const nearly = BUILDINGS.hall[2].days - SKIPS.worthAd;
    expect(adWorth({ ...works, day: works.day + nearly })).toBe(true);
    expect(adWorth({ ...works, day: works.day + nearly + 1 })).toBe(false);
  });

  it('tells only the news that count when it is over', () => {
    const [lab, idea, office] = [
      news(1, 'building-ready'),
      news(2, 'research-done'),
      news(3, 'building-ready'),
    ] as const;
    expect([lab, idea].every(canWait)).toBe(true);
    // Known things never end a skip early. The mayor's letter is told in time, see `waitNow`.
    expect(['tax-letter', 'tax-paid', 'tax-gift'].every((one) => canWait(news(4, one)))).toBe(true);
    expect(canWait(news(4, 'deadline-missed'))).toBe(false);
    expect(notWorthTelling([lab, idea, office])).toEqual([1, 3]);
    expect(notWorthTelling([lab, office])).toEqual([1]);
    expect(notWorthTelling([lab])).toEqual([]);
  });
});

describe('the hint about a larger building', () => {
  it('comes when a second project could run, with a reason, and time goes on', () => {
    const company = busyLab();
    const step = nextStep(company);
    expect(step).toEqual({ kind: 'enlarge', building: 'lab', id: 900 });
    expect(stepText(step).about).toBeTruthy();
    expect(isWaiting(company)).toBe(true);
    // While the builders are there, nobody asks for more.
    expect(nextStep(must(company, upgrade(900))).kind).toBe('free');
  });

  it('stays away from the poor, from beginners, and some weeks after a flight', () => {
    const company = busyLab();
    quiet({ ...company, money: BUILDINGS.lab[2].cost + 2 });
    quiet({ ...company, reports: flights(2, { outcome: 'lost' }).concat(flights(1)) });
    quiet({ ...company, day: 60 });
  });

  it('knows a reason for the hall, the office, the tests and mission control', () => {
    const rich = { money: 40 };
    const two = [signed(500, 'small-message-low'), signed(501, 'small-load-low')];
    const waiting = ordered(agency({ ...rich, contracts: two }));
    expect(hinted(waiting)).toBe('hall');
    const small = agency({
      ...rich,
      contracts: [],
      buildings: [building('hall', 1), building('office', 2), building('lab', 0)],
    });
    expect(hinted(small)).toBe('office');
    const lost = (why: object) =>
      agency({
        ...rich,
        contracts: [],
        reports: [...flights(2), { ...firstFlight, craft: -7, outcome: 'lost', ...why }],
        buildings: [
          building('hall', 1),
          building('office', 2, 2),
          building('lab', 0),
          building('tests', 3),
          building('control', 4),
        ],
      });
    expect(hinted(lost({ test: 'vacuum' }))).toBe('tests');
    expect(hinted(lost({ trouble: 'wind' }))).toBe('control');
    expect(hinted(lost({ test: 'shaking' }))).toBe('free');
    for (const kind of ['tests', 'control', 'office', 'hall', 'lab'] as const)
      expect(stepText({ kind: 'enlarge', building: kind, id: 1 }).text).toBeTruthy();
  });

  it('comes before scientists who would have no desk', () => {
    const full = agency({
      technologies: [],
      contracts: [],
      money: 12,
      buildings: [building('hall', 1), building('office', 2), building('lab', 0)],
      day: 90,
    });
    full.teams.research.size = 0;
    expect(nextStep(full)).toMatchObject({ kind: 'enlarge', building: 'office' });
    // Without the money for it, somebody else has to make room.
    expect(nextStep({ ...full, money: 3 }).kind).toBe('hire-scientists');
    const builders = must(full, upgrade(902));
    expect(nextStep(builders).kind).toBe('free');
  });
});

describe('the goal of a first lab', () => {
  it('stays reached when the lab is sold, also in a saved game', () => {
    const company = agency({ technologies: [] });
    expect(labGoal(company)).toBe(true);
    const sold = must(company, sellBuilding(900));
    expect(labGoal(sold)).toBe(true);
    expect(labGoal(readSave(writeSave({ company: sold, seen: 0 }))!.company)).toBe(true);
    // Nor does it need a finished idea.
    const begun = must(company, startResearch('insulating-foil'));
    expect(labGoal(must(must(begun, stopResearch('insulating-foil')), sellBuilding(900)))).toBe(
      true,
    );
    expect(labGoal(agency({ technologies: [], buildings: [building('hall', 1)] }))).toBe(false);
  });

  it('is not reached by selling a lab that was never finished', () => {
    const half = agency({ technologies: [], buildings: [building('lab', 0, 0)] });
    expect(labGoal(must(half, sellBuilding(900)))).toBe(false);
  });
});
