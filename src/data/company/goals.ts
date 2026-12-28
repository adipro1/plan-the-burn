import { ABOVE_STATIONS } from './rockets.ts';

/** Goals of the agency's good name. Each is reached once, and none of them has a deadline. */
export interface Goal {
  /** What is counted. The rules know how. */
  readonly counts: Count;
  readonly needed: number;
  /** M from admirers, and what people say about it for a year. */
  readonly money: number;
  readonly fame: number;
  /** Nobody hears of it before this chapter. */
  readonly chapter?: number;
}
export type Count =
  | 'wins'
  | 'run'
  | 'bets'
  | 'saves'
  | 'kept'
  | 'patches'
  | 'scrap'
  | 'cheap'
  | 'heavy'
  | 'cases'
  | 'photos'
  | 'milestone'
  | 'height';

export const GOALS: Readonly<Record<string, Goal>> = {
  'three-up': { counts: 'wins', needed: 3, money: 0, fame: 0.03 },
  detective: { counts: 'cases', needed: 2, money: 0.2, fame: 0.02 },
  'steady-hand': { counts: 'saves', needed: 3, money: 0.2, fame: 0.03 },
  'mad-client': { counts: 'bets', needed: 1, money: 0, fame: 0.03 },
  scrapheap: { counts: 'scrap', needed: 1, money: 0.4, fame: 0.03 },
  'small-change': { counts: 'cheap', needed: 1, money: 0.2, fame: 0.02 },
  strongman: { counts: 'heavy', needed: 175, money: 0.2, fame: 0.02 },
  'photo-album': { counts: 'photos', needed: 5, money: 0.3, fame: 0.03 },
  'the-whole-earth': { counts: 'milestone', needed: 1, money: 0, fame: 0.05 },
  'lucky-seven': { counts: 'run', needed: 7, money: 0.6, fame: 0.04 },
  constellation: { counts: 'kept', needed: 6, money: 0.5, fame: 0.03 },
  'mad-clients': { counts: 'bets', needed: 4, money: 0.8, fame: 0.05 },
  sewing: { counts: 'patches', needed: 15, money: 0.6, fame: 0.04 },
  'twenty-five': { counts: 'wins', needed: 25, money: 1, fame: 0.05 },
  'above-stations': { counts: 'height', needed: ABOVE_STATIONS, money: 1, fame: 0.04, chapter: 2 },
  'full-wall': { counts: 'patches', needed: 28, money: 2, fame: 0.06 },
};
