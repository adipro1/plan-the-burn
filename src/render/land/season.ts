import type { Color } from 'three';

/** The green of the meadows, as a factor for the middle of each month from January on. */
const MONTHS = [
  [1.06, 0.93, 0.92],
  [1.06, 0.94, 0.92],
  [1.03, 0.98, 0.95],
  [0.97, 1.03, 0.96],
  [0.95, 1.05, 0.95],
  [1, 1.02, 0.96],
  [1.1, 1, 0.88],
  [1.16, 0.99, 0.82],
  [1.1, 0.98, 0.85],
  [1.09, 0.95, 0.84],
  [1.08, 0.93, 0.88],
  [1.06, 0.92, 0.92],
] as const;
/** The game begins on the first of March, half a month before the middle of it. */
const START = 1.5;

/** The colour of the grass on a day of the game. Each month runs softly into the next. */
export function seasonOf(day: number, target: Color): Color {
  const month = START + day / 30.44;
  const from = MONTHS[Math.floor(month) % 12] ?? MONTHS[2];
  const to = MONTHS[(Math.floor(month) + 1) % 12] ?? MONTHS[2];
  const share = month % 1;
  return target.setRGB(
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  );
}
