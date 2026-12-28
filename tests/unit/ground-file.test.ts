import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { LAND } from '../../src/data/land.ts';
import { readGround } from '../../src/render/land/grid.ts';

const file = new Uint8Array(gunzipSync(readFileSync('public/land/ground.bin')));
const { n, places, slopes } = readGround(file.buffer);

describe('the packed ground', () => {
  it('is a full grid from west to east and from north to south', () => {
    expect(places.length).toBe(n * n * 3);
    for (let i = 1; i < n; i++) {
      expect(places[i * 3]!).toBeGreaterThan(places[i * 3 - 3]!);
      expect(places[i * n * 3 + 2]!).toBeGreaterThan(places[(i - 1) * n * 3 + 2]!);
    }
  });

  it('has the level land in its middle, with straight slopes', () => {
    let nearest = 0;
    let least = Infinity;
    for (let k = 0; k < n * n; k++) {
      const far = Math.hypot(places[k * 3]!, places[k * 3 + 2]!);
      if (far < least) [least, nearest] = [far, k];
    }
    expect(Math.abs(places[nearest * 3 + 1]! - LAND.level)).toBeLessThan(2);
    // A slope is a direction of length 127.
    for (let k = 0; k < n * n; k += 997)
      expect(
        Math.abs(Math.hypot(slopes[k * 4]!, slopes[k * 4 + 1]!, slopes[k * 4 + 2]!) - 127),
      ).toBeLessThan(3);
  });
});
