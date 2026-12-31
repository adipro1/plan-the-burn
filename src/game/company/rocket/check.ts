import { ENGINES, NOSES, WIDTHS } from '../../../data/company/rockets.ts';

/** Checks rockets that come out of a save: the one in the hall, and those that wait for a window. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isListOrNothing = (value: unknown) => value === undefined || Array.isArray(value);

export const isPlan = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value['nose'] === 'string' &&
  value['nose'] in NOSES &&
  Array.isArray(value['stages']) &&
  value['stages'].length > 0 &&
  value['stages'].every(
    (one: unknown) =>
      isRecord(one) &&
      String(one['engine']) in ENGINES &&
      String(one['width']) in WIDTHS &&
      isNumber(one['count']) &&
      isNumber(one['tank']),
  );

/** Whether somebody can go on with a rocket that has been built, or is being built. */
export const isBuiltRocket = (value: unknown): boolean =>
  isRecord(value) &&
  isPlan(value['plan']) &&
  Array.isArray(value['faults']) &&
  Array.isArray(value['risks']) &&
  [value['firings'], value['offers'], value['late'], value['seats']].every(isListOrNothing);
