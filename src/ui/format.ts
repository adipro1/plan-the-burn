const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0, useGrouping: true });
const THIN_SPACE = '\u202f';

function number(value: number): string {
  // A real minus sign, and thin spaces between thousands.
  return whole
    .format(Math.round(value) || 0)
    .replace('-', '\u2212')
    .replaceAll(',', THIN_SPACE);
}

export const km = (value: number) => (Number.isFinite(value) ? `${number(value)} km` : '∞');
/** The speed of time, rounded to two digits: 377 becomes 380×. */
export const times = (value: number) => `${number(Number(value.toPrecision(2)))}×`;
export const metresPerSecond = (value: number) => `${number(value)} m/s`;
/** A small speed difference, with one decimal. */
export const precise = (value: number) => `${value.toFixed(1)} m/s`;
export const kmPerSecond = (value: number) => `${value.toFixed(2)} km/s`;

export function countdown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
