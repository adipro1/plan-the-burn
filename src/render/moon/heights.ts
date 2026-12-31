import type { MoonSite } from '../../game/company/rocket/moon.ts';

/**
 * The ground of the Moon as a function: craters of all sizes over soft hills, and what each landing
 * place is known for. The same place always has the same height. Everything in m, and x runs along
 * the flight. No browser and no graphics here, so tests can walk on it.
 */
export interface Flat {
  readonly x: number;
  readonly z: number;
  /** Degrees, and where down is, rad. */
  readonly slope: number;
  readonly towards: number;
  /** m along the flight that it goes on, because a craft may drift while it sinks. */
  readonly long: number;
  /** Larger craft need more of it: 1 for the robot. */
  readonly wide: number;
}

/** Four numbers between 0 and 1 for a cell, always the same. */
export const dice = new Float64Array(4);
export function throwDice(i: number, j: number, k: number): void {
  let a = Math.imul(i, 0x27d4eb2f) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k + 1, 0x9e3779b1);
  for (let n = 0; n < 4; n++) {
    a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d);
    a = Math.imul(a ^ (a >>> 12), 0x297a2d39);
    a ^= a >>> 15;
    dice[n] = (a >>> 0) / 4294967296;
  }
}

export const smooth = (from: number, to: number, x: number): number => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** Soft hills, about -1 to 1. */
export function hills(x: number, z: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j];
  const [a, b] = [u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)];
  const low = corner(i, j, seed) * (1 - a) + corner(i + 1, j, seed) * a;
  return low * (1 - b) + (corner(i, j + 1, seed) * (1 - a) + corner(i + 1, j + 1, seed) * a) * b;
}
/** One number between -1 and 1 for a corner of the grid of the hills. */
function corner(i: number, j: number, seed: number): number {
  let a = Math.imul(i, 0x27d4eb2f) ^ Math.imul(j, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d);
  a = Math.imul(a ^ (a >>> 13), 0x297a2d39);
  return ((a ^ (a >>> 16)) >>> 0) / 2147483648 - 1;
}

/**
 * A crater with radius 1: a bowl, a rim, and what was thrown out around it. `fresh` is 1 for a sharp
 * new one and 0 for one that dust has almost filled.
 */
export function crater(d: number, fresh: number): number {
  if (d >= 2.4) return 0;
  const deep = 0.07 + 0.3 * fresh * fresh;
  const rim = 0.02 + 0.055 * fresh;
  if (d >= 1) return rim * ((2.4 - d) / 1.4) ** 3;
  // The rim is round when it is old.
  const bowl = d ** (2.1 + 0.9 * fresh);
  return -deep + (deep + rim) * bowl - rim * 0.25 * (1 - fresh) * smooth(0.86, 1, d);
}

/** The largest cell of craters, m. Each step halves it. */
const LARGEST = 24000;
const STEPS = 16;
interface Place {
  /** Height of the soft hills, m, and how many craters there are. */
  readonly hills: number;
  readonly craters: number;
  /** The Sun: degrees over the horizon, and from where, rad. 0 is straight from behind. */
  readonly sun: number;
  readonly from: number;
  /** The Earth in the sky: degrees up, and where, rad from the way ahead to the right. */
  readonly earth: readonly [up: number, side: number];
  /** Stones on 100 m². */
  readonly stones: number;
}
export const PLACES: Readonly<Record<MoonSite, Place>> = {
  plain: { hills: 0.45, craters: 0.62, sun: 11.5, from: 0.42, earth: [24, -1.65], stones: 5 },
  crater: { hills: 1, craters: 0.72, sun: 8, from: 0.62, earth: [12, -1.5], stones: 9 },
  tube: { hills: 1.25, craters: 0.7, sun: 9.5, from: 0.5, earth: [19, -1.6], stones: 17 },
};

/** Mean radius, m. */
const MOON = 1737400;
/** The great crater of the second place: how far its middle is, and its size. */
const GREAT = { x: 4180, z: -1500, r: 4000 } as const;
/** The hole in the roof of the lava tube. */
export const HOLE = { x: 118, z: -86, r: 27, deep: 46 } as const;

export class MoonLand {
  readonly site: MoonSite;
  readonly place: Place;
  readonly flats: readonly Flat[];
  constructor(site: MoonSite, flats: readonly Flat[]) {
    this.site = site;
    this.place = PLACES[site];
    this.flats = flats;
  }

  /** Height of the ground. Craters smaller than `fine` are left out. */
  heightAt(x: number, z: number, fine: number): number {
    let h = this.#wild(x, z, fine);
    // Where the legs stand, the ground is as flat as the landing found it.
    for (const flat of this.flats) {
      const past = Math.min(flat.long, Math.max(0, x - flat.x));
      const far = Math.hypot(x - flat.x - past, z - flat.z) / flat.wide;
      if (far > 13) continue;
      const level = this.#levelOf(flat);
      const down = (x - flat.x) * Math.cos(flat.towards) + (z - flat.z) * Math.sin(flat.towards);
      const flatHere = level - down * Math.tan((flat.slope * Math.PI) / 180);
      // Small unevenness stays, or it would look like a table.
      const rough = this.#small(x, z, fine);
      h += (flatHere + rough - h) * (1 - smooth(4, 13, far));
    }
    return h - (x * x + z * z) / (2 * MOON);
  }

  readonly #levels = new Map<Flat, number>();
  #levelOf(flat: Flat): number {
    let level = this.#levels.get(flat);
    if (level === undefined) this.#levels.set(flat, (level = this.#wild(flat.x, flat.z, 6)));
    return level;
  }

  #small(x: number, z: number, fine: number): number {
    return (
      0.05 * hills(x / 1.9, z / 1.9, 91) + (fine < 0.5 ? 0.02 * hills(x / 0.6, z / 0.6, 92) : 0)
    );
  }

  #wild(x: number, z: number, fine: number): number {
    const { site, place } = this;
    const { hills: high, craters } = place;
    let h =
      high * (46 * hills(x / 2600, z / 2600, 1) + 9 * hills(x / 520, z / 520, 2)) +
      high * (1.5 * hills(x / 74, z / 74, 3) + 0.32 * hills(x / 17, z / 17, 4));
    if (fine < 2) h += this.#small(x, z, fine);
    h += this.#skyline(x, z);
    if (site === 'crater') {
      const d = Math.hypot(x - GREAT.x, z - GREAT.z) / GREAT.r;
      // Terraces and slides on the inner wall.
      const wall = smooth(0.45, 0.8, d) * (1 - smooth(0.9, 1, d));
      // Four billion years have rounded its rim.
      const rim =
        (crater(Math.max(0, d - 0.03), 0.86) + 2 * crater(d, 0.86) + crater(d + 0.03, 0.86)) / 4;
      h += GREAT.r * rim + wall * 90 * hills(x / 420, z / 420, 7);
      const peak = Math.exp(-(((x - GREAT.x - 240) / 520) ** 2) - ((z - GREAT.z + 130) / 400) ** 2);
      h += peak * (170 + 90 * hills(x / 330, z / 330, 8));
    }
    if (site === 'tube') {
      const d = Math.hypot(x - HOLE.x, z - HOLE.z) + 2.6 * hills(x / 9, z / 9, 9);
      h -= HOLE.deep * (1 - smooth(HOLE.r - 3.5, HOLE.r + 1.5, d));
      h -= 3.6 * (1 - smooth(HOLE.r, HOLE.r * 2.3, d));
      // The tube goes on under the ground, and its roof has sunk in here and there.
      const along = x + 0.6 * z;
      const bend = 60 * Math.sin(along / 310) + 24 * Math.sin(along / 97);
      const across = (z + 86 - (x - HOLE.x) * 0.45 - bend + 60 * Math.sin(66.4 / 310)) / 40;
      const deep = smooth(0.1, 0.8, hills(along / 130, 0.5, 10) * 0.7 + 0.5);
      h -= 9 * deep * Math.exp(-across * across) * smooth(60, 160, Math.hypot(x, z));
    }
    let cell = LARGEST;
    for (let k = 0; k < STEPS && cell * 0.42 > fine; k++, cell /= 2) {
      const [i, j] = [Math.floor(x / cell), Math.floor(z / cell)];
      const near = this.#cellsAt(k, i, j, cell, craters);
      for (let n = 0; n < near.count; n++) {
        const at = n * 4;
        const r = near.list[at + 2] ?? 0;
        if (r < fine) continue;
        const [dx, dz] = [x - (near.list[at] ?? 0), z - (near.list[at + 1] ?? 0)];
        const far = dx * dx + dz * dz;
        if (far < r * r * 5.76) h += r * crater(Math.sqrt(far) / r, near.list[at + 3] ?? 0);
      }
    }
    return h;
  }

  readonly #near = Array.from({ length: STEPS }, () => ({
    i: NaN,
    j: NaN,
    count: 0,
    /** x, z, radius and freshness of each. */
    list: new Float64Array(36),
  }));
  /** The craters in and around a cell. Neighbours on the ground mostly ask for the same ones. */
  #cellsAt(k: number, i: number, j: number, cell: number, craters: number) {
    const near = this.#near[k];
    if (!near) throw new Error('No craters of this size.');
    if (near.i === i && near.j === j) return near;
    near.i = i;
    near.j = j;
    near.count = 0;
    for (let p = i - 1; p <= i + 1; p++)
      for (let q = j - 1; q <= j + 1; q++) {
        throwDice(p, q, k + 20);
        const [a = 0, b = 0, c = 0, e = 0] = dice;
        if (e > craters) continue;
        const r = cell * (0.1 + 0.32 * c * c * c);
        // Most are old. The largest ones never look sharp from near by.
        const fresh = (e / craters) ** 2.4 * (r > 900 ? 0.55 : 0.95);
        near.list.set([(p + a) * cell, (q + b) * cell, r, fresh], near.count * 4);
        near.count += 1;
      }
    return near;
  }

  /** Mountains far away, older than everything else. */
  #skyline(x: number, z: number): number {
    const far = Math.hypot(x, z);
    if (far < 2600) return 0;
    const ranges = this.site === 'plain' ? 0.35 : this.site === 'crater' ? 0.7 : 1;
    const turn = Math.atan2(z, x);
    const ring = smooth(2600, 11000, far) * (1 - 0.75 * smooth(26000, 70000, far));
    const where = smooth(-0.25, 0.7, hills(turn * 1.35 + 40, far / 16000, 12));
    const shape = 0.62 + 0.3 * hills(x / 3900, z / 3900, 13) + 0.2 * hills(x / 1300, z / 1300, 14);
    return 1750 * ranges * ring * where * Math.max(0, shape);
  }

  /** Which way is up on the ground, as x, y, z. */
  normalAt(x: number, z: number, fine: number): readonly [number, number, number] {
    const e = Math.max(0.15, fine);
    const dx = (this.heightAt(x + e, z, fine) - this.heightAt(x - e, z, fine)) / (2 * e);
    const dz = (this.heightAt(x, z + e, fine) - this.heightAt(x, z - e, fine)) / (2 * e);
    const long = Math.hypot(dx, 1, dz);
    return [-dx / long, 1 / long, -dz / long];
  }
}
