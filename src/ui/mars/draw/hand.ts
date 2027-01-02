/**
 * The handwriting of somebody who is seven: every letter is a few strokes, and none of them sits
 * exactly on the line. Letters are about 10 units high, tall ones 17, and the line is at y 0.
 */
export const LETTERS: Readonly<Record<string, readonly [width: number, path: string]>> = {
  a: [10, 'M8-8Q4-12 1.500-6T4 .5 8-6M8.500-10Q8-3 9.500 0'],
  b: [10, 'M1.500-17Q1-8 1.500 0M1.500-6Q5-11 8-6T2 0'],
  c: [9, 'M8-8.500Q4-12 1.500-6T8-1'],
  d: [10, 'M7.500-7Q4-11 1.500-5.500T4 .5 7.500-4M8-17Q7.500-8 8.500 0'],
  e: [9.5, 'M1.500-5.500L8-6.500Q7-11 4-10T1.500-4 8-1.500'],
  f: [8, 'M8-15.500Q4-19 3.500-12L3.500 .5M.5-8.500L7-9.500'],
  h: [10, 'M1.500-17L2 0M2-6Q6-12 7.500-7L8 0'],
  i: [4, 'M2-9.500L2.500 0M1.800-14.500L2.300-13.500'],
  k: [9, 'M1.500-17L2 0M8-9.500L2-4.500 8.500 .5'],
  l: [4, 'M2-17Q1.500-8 2.500 0'],
  m: [14, 'M1.500-9.500L2 0M2-6Q5-12 7-6L7 0M7-6Q10-12 12-6L12.500 0'],
  n: [10, 'M1.500-9.500L2 0M2-6Q6-12 7.500-7L8 0'],
  o: [10, 'M5-10Q.5-9 1.500-4T6 0 8.500-6 4.500-10'],
  p: [10, 'M1.500-9.500L2 7M1.800-6Q5-12 8-6.500T2-.5'],
  r: [8, 'M1.500-9.500L2 0M2-5Q4-10 7.500-9'],
  s: [8, 'M7-9Q2-11 2-7.500T6.500-3.500 1-.5'],
  t: [8, 'M4-15L4-2Q4.500 .5 7.500-1M.5-9.500L7.500-10.500'],
  u: [10, 'M1.500-9.500Q1 0 5 0T8-6M8-10L8.800 0'],
  v: [9, 'M1-9.500L4.500 0 8.500-10'],
  w: [13, 'M1-9.500L3.500 0 6.500-7.500 9.500 0 12.500-10'],
  y: [9, 'M1-9.500L4.800-1M8.500-10L2.500 7'],
  '7': [9, 'M1-15L8-16 3.500 0M2-7.500L7-8.500'],
  '?': [9, 'M1-13Q3-18 7-15.500T4.500-7L4.500-4.500M4.300-.8L4.900 0'],
};
const SPACE = 7;

const chance = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export interface Written {
  readonly path: string;
  readonly at: string;
}
/** A line of writing, as strokes with their places. The same line always looks the same. */
export function write(line: string, seed: number): Written[] {
  let x = 0;
  return [...line].flatMap((letter, i) => {
    const drawn = LETTERS[letter];
    if (!drawn) {
      x += SPACE;
      return [];
    }
    const [width, path] = drawn;
    const n = seed * 40 + i;
    const size = 0.92 + chance(n) * 0.2;
    const at = `translate(${x.toFixed(1)} ${((chance(n + 500) - 0.5) * 2.6).toFixed(1)}) rotate(${((chance(n + 900) - 0.5) * 11).toFixed(1)}) scale(${size.toFixed(2)})`;
    x += width * size + 1.6;
    return [{ path, at }];
  });
}
