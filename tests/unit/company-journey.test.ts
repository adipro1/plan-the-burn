import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../../src/data/company/chapters.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import {
  chapterNow,
  freshMarks,
  goalOfFlight,
  goalOfNotice,
  marksOf,
  nextGoal,
  placeOfGoal,
  shareOf,
} from '../../src/game/company/journey.ts';
import type { Company, Notice } from '../../src/game/company/state.ts';
import { chapterName, journeyText } from '../../src/text/journey.ts';
import { ChapterCard } from '../../src/ui/agency/JourneyCards.tsx';
import { stateOf } from '../../src/ui/agency/JourneyMap.tsx';
import { flyNext, nextFlight, play } from '../../src/game/company/company.ts';
import { toTheLaunch } from '../first-launch.ts';
import { firstFlight, signed, start } from './company-c-help.ts';

const flights = (n: number) => Array.from({ length: n }, (_, i) => ({ ...firstFlight, craft: -i }));
const begun = (more: Partial<Company> = {}) =>
  start({ plots: 2, reports: flights(1), achieved: ['university-radio'], ...more });
const eyes = ['earth-camera', 'better-antenna', 'reliable-electronics'];
const fresh = (before: Company, after: Company) => freshMarks(marksOf(before), marksOf(after));
const over = begun({ technologies: eyes, achieved: ['university-radio', 'earth-photos'] });

describe('the chapter that is played', () => {
  it('is the first one until all its goals are reached', () => {
    const chapter = chapterNow(begun());
    expect([chapter.number, chapter.state, nextGoal(chapter)?.key]).toEqual([1, 'now', 'lab']);
    expect(shareOf(chapterNow(start()))).toBe(0);
    expect(shareOf(chapter)).toBe(0.25);
    expect(shareOf(chapterNow(begun({ technologies: ['earth-camera'] })))).toBeCloseTo(7 / 12);
  });

  it('stays the last one that is built after its end', () => {
    const chapter = chapterNow(over);
    expect(chapter.state).toBe('done');
    expect(nextGoal(chapter)).toBeNull();
    expect(shareOf(chapter)).toBe(1);
    const built = CHAPTERS.filter(({ goals }) => goals.length > 0);
    expect(built).toContainEqual(expect.objectContaining({ number: chapter.number }));
  });
});

describe('the way to a goal', () => {
  it('leads to a screen that is open already', () => {
    expect(placeOfGoal(begun(), 'lab')).toBe('build');
    expect(placeOfGoal(begun(), 'eyes')).toBe('build');
    const lab = { id: 902, kind: 'lab', plot: 2, level: 1, works: null } as const;
    expect(placeOfGoal(begun({ buildings: [lab] }), 'eyes')).toBe('research');
    expect(placeOfGoal(begun(), 'whole-earth')).toBe('jobs');
    expect(placeOfGoal(begun({ contracts: [signed(5, 'earth-photos')] }), 'whole-earth')).toBe(
      'craft',
    );
  });
});

describe('what is celebrated', () => {
  it('is each new goal, once', () => {
    const before = begun();
    const after = begun({ technologies: eyes.slice(0, 1) });
    expect(fresh(before, after).goals).toEqual(['lab']);
    expect(fresh(after, { ...after, day: 9 })).toEqual({ goals: [], unlocks: [] });
  });

  it('is what two good flights open', () => {
    const { unlocks } = fresh(begun(), begun({ reports: flights(2) }));
    expect(unlocks).toEqual(['larger', 'land', 'extras']);
  });

  it('is a neighbour who has seen enough, and each one only once', () => {
    expect(fresh(start({ plots: 2 }), begun()).unlocks).toEqual([]);
    expect(fresh(begun(), begun({ reports: flights(2) })).unlocks).toContain('land');
    const four = begun({ reports: flights(4) });
    // The next neighbour has seen enough already when the first one is gone.
    expect(fresh(four, { ...four, plots: 3 }).unlocks).toEqual(['land']);
    expect(fresh(four, { ...four, money: 0 }).unlocks).toEqual([]);
  });

  it('is not the last goal, because the end of a chapter has its own screen', () => {
    expect(fresh(begun({ technologies: eyes }), over).goals).toEqual([]);
  });
});

const notice = (id: number, kind: string, values: Notice['values']): Notice => ({
  id,
  day: 9,
  kind,
  values,
  stop: true,
});

describe('the card that tells of a goal', () => {
  it('is the one about the lab, and only about the first', () => {
    const lab = notice(1, 'building-ready', { building: 'lab', level: 1 });
    expect(goalOfNotice(begun(), lab)).toBe('lab');
    expect(goalOfNotice(begun({ technologies: ['earth-camera'] }), lab)).toBeNull();
    expect(goalOfNotice(begun({ hadLab: true }), lab)).toBeNull();
    const office = notice(1, 'building-ready', { building: 'office', level: 1 });
    expect(goalOfNotice(begun(), office)).toBeNull();
  });

  it('is the one about the last idea that the goal needs', () => {
    const notices = eyes.map((technology, i) => notice(i, 'research-done', { technology }));
    const goals = (technologies: string[]) =>
      notices.map((one) => goalOfNotice(begun({ technologies, notices }), one));
    expect(goals(eyes)).toEqual([null, null, 'eyes']);
    expect(goals(eyes.slice(1))).toEqual([null, null, null]);
  });

  it('is the result of the first flight that sends a signal', () => {
    const { company } = toTheLaunch(7);
    const flown = flyNext(play(company, nextFlight(company)!.day - 1))!;
    const [report] = flown.reports;
    expect(report && goalOfFlight(flown, report)).toBe('first-signal');
    expect(report && goalOfFlight(flown, { ...report, outcome: 'lost' })).toBeNull();
  });
});

describe('the words of the journey', () => {
  it('say how close the next chapter is', () => {
    expect(journeyText.left(1, 'rocket')).toBe('One goal left until your own rocket');
    expect(journeyText.left(3, 'moon')).toBe('Three goals left until your first astronauts');
  });

  it('say how many chapters there are, and that the last one is being made', () => {
    expect(journeyText.chapterOf(1)).toBe('Chapter 1 of 5');
    const chapters = chaptersOf(begun());
    expect(chapters.map((chapter) => stateOf(chapters, chapter))).toEqual([
      journeyText.states.now,
      ...Array.from({ length: 3 }, () => journeyText.states.later),
      journeyText.states.building,
    ]);
  });

  it('name every goal of Mars, and show the way to it', () => {
    const mars = CHAPTERS.find(({ key }) => key === 'mars');
    expect(mars?.goals).toEqual(['to-mars', 'mars-scout', 'red-yard', 'rover-lands', 'old-river']);
    for (const goal of mars?.goals ?? []) {
      expect(journeyText.goals[goal]).toBeTruthy();
      expect(journeyText.progress[goal](0, 1)).toBeTruthy();
    }
  });

  it('have a large picture for every chapter but the first', () => {
    for (const { key, number } of CHAPTERS)
      expect(ChapterCard({ chapter: key }) !== null, key).toBe(number > 1);
  });

  it('name every chapter, and promise three things for each that is still to come', () => {
    expect(chapterName(CHAPTERS[0] ?? { number: 1, key: 'orbit' })).toBe('Chapter 1: First light');
    for (const { key, steps } of chaptersOf(begun())) {
      expect(journeyText.names[key]).toBeTruthy();
      expect(journeyText.promises[key]).toHaveLength(steps.length > 0 ? 0 : 3);
    }
  });
});
