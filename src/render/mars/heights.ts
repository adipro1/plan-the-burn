import type { MarsSite } from '../../game/company/rocket/mars.ts';
import { MARS_RADIUS } from '../../sim/mars/entry.ts';
import { type Flat, crater, dice, hills, smooth, throwDice } from '../moon/heights.ts';

/**
 * The ground of Mars as a function: old soft plains, dunes that the wind still moves, and the place
 * where a river once ran into a lake. The same place always has the same height. Everything in m,
 * and x runs along the flight. No browser and no graphics here, so tests can walk on it.
 */
interface Place {
  /** Stones on 100 m². */
  readonly stones: number;
  /** The Sun: degrees over the horizon, and from where, rad. 0 is straight from behind. */
  readonly sun: number;
  readonly from: number;
  /** How much of the ground is dark sand, 0 to 1. */
  readonly sand: number;
}
export const MARS_PLACES: Readonly<Record<MarsSite, Place>> = {
  plain: { stones: 5, sun: 27, from: 0.55, sand: 0.25 },
  dunes: { stones: 0.4, sun: 21, from: 0.75, sand: 1 },
  river: { stones: 17, sun: 24, from: 0.5, sand: 0.35 },
};

/** m from one dune to the next, and how high they are. */
const DUNES = { apart: 104, high: 7.5 } as const;
/** The old shore: how far to the side it begins, and how high it is, m. */
export const SHORE = { z: -210, high: 74 } as const;
const LARGEST = 6000;

/** Hard layers stand out, and soft ones slide. From 0 at the foot to 1 at the top. */
const step = (value: number, soft: number): number => {
  const s = Math.min(1, Math.max(0, value)) * 5;
  const whole = Math.floor(s);
  const sharp = (whole + smooth(0.45, 0.95, s - whole)) / 5;
  // Edges that are finer than the mesh would only make teeth.
  return sharp + (Math.min(1, Math.max(0, value)) - sharp) * soft;
};

export class MarsLand {
  readonly site: MarsSite;
  readonly place: Place;
  readonly flats: readonly Flat[];
  readonly #levels = new Map<Flat, number>();

  constructor(site: MarsSite, flats: readonly Flat[]) {
    this.site = site;
    this.place = MARS_PLACES[site];
    this.flats = flats;
  }

  heightAt(x: number, z: number, fine: number): number {
    let h = this.#wild(x, z, fine);
    // Where the wheels come down, the ground is as the landing found it.
    for (const flat of this.flats) {
      const far = Math.hypot(x - flat.x, z - flat.z) / flat.wide;
      if (far > 13) continue;
      let level = this.#levels.get(flat);
      if (level === undefined) this.#levels.set(flat, (level = this.#wild(flat.x, flat.z, 6)));
      const down = (x - flat.x) * Math.cos(flat.towards) + (z - flat.z) * Math.sin(flat.towards);
      const there = level - down * Math.tan((flat.slope * Math.PI) / 180);
      h += (there + this.#small(x, z, fine) - h) * (1 - smooth(3.5, 13, far));
    }
    return h - (x * x + z * z) / (2 * MARS_RADIUS);
  }

  #small(x: number, z: number, fine: number): number {
    return (
      0.045 * hills(x / 2.1, z / 2.1, 31) + (fine < 0.5 ? 0.015 * hills(x / 0.6, z / 0.6, 32) : 0)
    );
  }

  #wild(x: number, z: number, fine: number): number {
    const { site } = this;
    let h =
      22 * hills(x / 2900, z / 2900, 21) +
      4 * hills(x / 430, z / 430, 22) +
      0.55 * hills(x / 61, z / 61, 23) +
      0.16 * hills(x / 14, z / 14, 24);
    if (fine < 2) h += this.#small(x, z, fine);
    h += this.#skyline(x, z);
    if (site === 'dunes') h += this.#dune(x, z, fine);
    if (site === 'river') h += this.#river(x, z, fine);
    return h + this.#craters(x, z, fine, site === 'dunes' ? 0.08 : 0.34);
  }

  /** The wind comes from behind. It carries sand up a long slope, and on the far side it slides. */
  #dune(x: number, z: number, fine: number): number {
    const bend = 46 * hills(x / 420, z / 170, 41) + 13 * hills(x / 90, z / 48, 42);
    const p = (x + bend) / DUNES.apart;
    const f = p - Math.floor(p);
    const shape = f < 0.74 ? smooth(0.08, 0.74, f) ** 1.15 : 1 - smooth(0.74, 0.97, f);
    const tall = 0.35 + 0.65 * smooth(-0.6, 0.5, hills(x / 330 + 7, z / 210, 43));
    let h = DUNES.high * tall * shape;
    if (fine < 1.2) {
      // Smaller ones ride on the large ones.
      const q = (x + 2.6 * hills(x / 11, z / 9, 44) + 0.25 * z) / 5.2;
      const g = q - Math.floor(q);
      h += 0.13 * (g < 0.7 ? smooth(0, 0.7, g) : 1 - smooth(0.7, 1, g));
    }
    return h;
  }

  /** A cliff of layers that settled in a lake, a table that was left standing, and the river bed. */
  #river(x: number, z: number, fine: number): number {
    const soft = smooth(1, 9, fine);
    const edge =
      60 * hills(x / 260, z / 260, 51) + 21 * (1 - smooth(4, 14, fine)) * hills(x / 64, z / 64, 52);
    const past = (SHORE.z - z + edge) / 120;
    let h = SHORE.high * (0.35 * smooth(0, 1, past) + 0.65 * step(past, soft));
    const table = 1.25 - Math.hypot((x - 560) / 210, (z + 40 + edge * 0.6) / 130);
    h = Math.max(h, 52 * (0.35 * smooth(0, 0.6, table) + 0.65 * step(table / 0.62, soft)));
    const bed = (z - 62 - 34 * Math.sin(x / 190) - 9 * hills(x / 50, z / 50, 53)) / 34;
    return h - 4.5 * Math.exp(-(bed ** 4));
  }

  /** Few, and worn down: here wind and dust have had the time that the Moon never had. */
  #craters(x: number, z: number, fine: number, share: number): number {
    let h = 0;
    let cell = LARGEST;
    for (let k = 0; k < 8 && cell * 0.3 > fine; k++, cell /= 2.4) {
      const [i, j] = [Math.floor(x / cell), Math.floor(z / cell)];
      for (let p = i - 1; p <= i + 1; p++)
        for (let q = j - 1; q <= j + 1; q++) {
          throwDice(p, q, k + 60);
          const [a = 0, b = 0, c = 0, e = 0] = dice;
          if (e > share) continue;
          const r = cell * (0.08 + 0.24 * c * c);
          const d = Math.hypot(x - (p + a) * cell, z - (q + b) * cell) / r;
          if (d < 2.4) h += r * crater(d, 0.12 + 0.42 * (e / share));
        }
    }
    return h;
  }

  /** The rim of the great crater in which all three places lie. */
  #skyline(x: number, z: number): number {
    const far = Math.hypot(x, z);
    if (far < 3500) return 0;
    const turn = Math.atan2(z, x);
    const ring = smooth(6000, 21000, far) * (1 - 0.7 * smooth(32000, 80000, far));
    const where = 0.35 + 0.65 * smooth(-0.4, 0.6, hills(turn * 1.6 + 11, far / 22000, 25));
    const shape =
      0.66 +
      0.26 * hills(x / 5200, z / 5200, 26) +
      0.16 * hills(x / 1700, z / 1700, 27) +
      0.07 * hills(x / 520, z / 520, 28);
    return 1500 * ring * where * Math.max(0, shape);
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
