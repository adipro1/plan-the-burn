import { ROCKET_JOBS, SPACE } from '../data/company/rockets.ts';

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0, useGrouping: true });
const THIN_SPACE = '\u202f';

export function number(value: number): string {
  // A real minus sign, and thin spaces between thousands.
  return whole
    .format(Math.round(value) || 0)
    .replace('-', '\u2212')
    .replaceAll(',', THIN_SPACE);
}

export const km = (value: number) => (Number.isFinite(value) ? `${number(value)} km` : '∞');
/** Heights that somebody has to reach, km. */
const LINES = [SPACE, ...Object.values(ROCKET_JOBS).map(({ height }) => height)];
/** Whole km. A height just below a line that counts never reads as if it had reached it. */
const wholeKm = (value: number) => {
  const near = Math.round(value);
  return LINES.some((line) => value < line && near >= line) ? Math.floor(value) : near;
};
/** A height that begins on the ground, km. */
export const climbed = (value: number) =>
  value < 1 ? metres(value * 1000) : value < 20 ? `${value.toFixed(1)} km` : km(wholeKm(value));
/** How far up something came on its way to a height, as in 26 of 100 km. */
export const climbedOf = (value: number, goal: number) =>
  value < 1
    ? `${climbed(value)} of ${km(goal)}`
    : `${climbed(value).replace(' km', '')} of ${km(goal)}`;
export const metres = (value: number) => `${number(value)} m`;
/** The speed of time, rounded to two digits: 377 becomes 380×. */
export const times = (value: number) => `${number(Number(value.toPrecision(2)))}×`;
export const metresPerSecond = (value: number) => `${number(value)} m/s`;
/** A small speed difference, with one decimal. */
export const precise = (value: number) => `${value.toFixed(1)} m/s`;
export const kmPerSecond = (value: number) => `${value.toFixed(2)} km/s`;

/** From km/s, in steps that can be read while they change. */
export const kmPerHour = (value: number) => {
  const v = value * 3600;
  return `${number(v < 2000 ? v : Math.round(v / 10) * 10)} km/h`;
};

export function countdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** Kilograms, with thin spaces between thousands. */
export const watts = (value: number) => `${number(value)} W`;
export const kg = (value: number) => `${number(value)} kg`;
/** A share, as in 0.4 %. */
export const percent = (value: number) => `${Number((value * 100).toFixed(1))} %`;
/** Tenths of a chance. Ten of ten is only for what cannot go wrong, and none for what cannot work. */
export const tensOf = (chance: number) =>
  chance >= 1 ? 10 : chance <= 0 ? 0 : Math.min(9, Math.max(1, Math.round(chance * 10)));
/** The chance that somebody does something well, as people say it. */
export const inTen = (chance: number) => `${String(tensOf(chance))} in 10`;
/** The chance of a rocket: the middle of the estimate, everywhere in the same words. */
export const chanceOf = ([low, high]: readonly [number, number]) =>
  percent(Math.round(((low + high) / 2) * 100) / 100);
export const degrees = (value: number) => `${value}°`;
export const kilonewtons = (value: number) => `${number(value / 1000)} kN`;
/** A length of time in the largest units that fit, as in 14 min or 5 h 20 min. */
export function duration(seconds: number): string {
  if (!Number.isFinite(seconds)) return '∞';
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes} min`;
  return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
}

/** Millions of credits, with a real minus sign. */
export const million = (value: number) =>
  `${Number(value.toFixed(Math.abs(value) < 1 ? 2 : 1))} M`.replace('-', '\u2212');
/** A price down to the last ten thousand, for bills that people add up. */
export const price = (value: number) => `${String(Number(value.toFixed(2)))} M`.replace('-', '−');
/**
 * A value and its limit with as many decimals as it takes to see which one is larger. So nobody
 * ever reads 66 of 66 beside a red bar, or 1.15 of 1.1 beside a green one.
 */
export function against(value: number, limit: number, digits = 0): readonly [string, string] {
  for (let n = digits; n < 4; n++) {
    const [a, b] = [Number(value.toFixed(n)), Number(limit.toFixed(n))];
    if (a > b === value > limit) return [String(a), String(b)];
  }
  return [String(value), String(limit)];
}
/** Pay of a person: thousands are easier to read than 0.02 M. */
export const pay = (value: number) =>
  Math.abs(value) < 0.1
    ? `${String(Math.round(value * 1000)).replace('-', '−')} K`
    : million(value);
const dates = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
/** The agency opens on the first of March 2027. */
export const date = (day: number) => dates.format(Date.UTC(2027, 2, 1 + day));
const soon = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** Without the year, for something that is near. */
export const monthDay = (day: number) => soon.format(Date.UTC(2027, 2, 1 + day));
