import { LETTERS, type Written } from '../../mars/draw/hand.ts';

/**
 * Mina's hand, some years later. She forms her letters as she did at seven, only smaller and
 * steadier, and with more of them: a letter more years old leans more and runs together.
 */
const MORE: Readonly<Record<string, readonly [width: number, path: string]>> = {
  g: [10, 'M8-8Q4-12 1.500-6T4 .5 8-6M8.500-10Q9 2 7 6T1.500 5'],
  j: [5, 'M3.500-9.500Q4 4 2 6T-1.500 5M3-14.500L3.500-13.500'],
  q: [10, 'M8-8Q4-12 1.500-6T4 .5 8-6M8.500-10L7.500 6 10.500 3.500'],
  x: [9, 'M1-9.500L8 0M8-9.500L1 0'],
  '!': [5, 'M2.500-16L2.200-5M2-1L2.400 0'],
  '.': [4, 'M1.500-.8L2 0'],
  ',': [4, 'M2-1L1 2.500'],
  '0': [9, 'M5-16Q1-15 1.500-7T5 0 8-8 5-16'],
  '1': [6, 'M1-12L4-16 4 0'],
  '2': [9, 'M1.500-13Q4-18 7.500-14T1.500 0L8.500-.5'],
  '3': [9, 'M1.500-15Q8-17 7-12T3.500-8.500Q9-8 8-3T1-1'],
  '4': [9, 'M6-16L1-5 9-5.500M6.500-9L6.500 0'],
  '5': [9, 'M8-16L2.500-16 2-9.500Q8-11 8-5T1-.5'],
  '6': [9, 'M7-16Q1-10 1.500-4T6 0 7.500-6 2-5'],
  '8': [9, 'M7-13Q4-18 2-14T7-6 5 0 2-4 7-12'],
  '9': [9, 'M8-12Q4-18 1.500-12T5-8 8-13L6.500 0'],
};

const chance = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A line of writing, as strokes with their places. The same line always looks the same. */
export function writeAt(line: string, seed: number, age: number): Written[] {
  // At seven nothing sits on the line. At fifteen nearly everything does.
  const loose = Math.max(0.22, 1 - (age - 7) * 0.1);
  const lean = Math.min(13, (age - 7) * 1.6);
  let x = 0;
  return [...line].flatMap((letter, i) => {
    const drawn = LETTERS[letter] ?? MORE[letter];
    if (!drawn) {
      x += 6.5;
      return [];
    }
    const [width, path] = drawn;
    const n = seed * 40 + i;
    const size = 0.96 + chance(n) * 0.2 * loose;
    const at = `translate(${x.toFixed(1)} ${((chance(n + 500) - 0.5) * 2.6 * loose).toFixed(1)}) rotate(${((chance(n + 900) - 0.5) * 11 * loose).toFixed(1)}) skewX(${(-lean).toFixed(1)}) scale(${size.toFixed(2)})`;
    x += width * size + 1.6 * loose;
    return [{ path, at }];
  });
}
