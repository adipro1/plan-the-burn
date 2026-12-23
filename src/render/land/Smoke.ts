import { type Camera, Vector3 } from 'three';
import { PAD } from '../../data/land.ts';
import { createRandom } from '../../sim/rng.ts';
import type { Puff, Puffs } from './Puffs.ts';

interface Moving extends Puff {
  vx: number;
  vy: number;
  vz: number;
  age: number;
  /** How long it lives, s. */
  life: number;
  /** Size at the start and how fast it grows. */
  first: number;
  growth: number;
  strength: number;
  spin: number;
  trail: boolean;
}

const MOST = 560;

/** The steam and smoke of the launch: clouds out of the flame trench, and the trail behind the rocket. */
export class Smoke {
  readonly #puffs: Puffs;
  #all: Moving[] = [];
  #owed = 0;
  readonly #last = new Vector3();
  #trailing = false;
  #random = createRandom(77);

  constructor(puffs: Puffs) {
    this.#puffs = puffs;
  }

  clear(): void {
    this.#all = [];
    this.#owed = 0;
    this.#trailing = false;
    this.#random = createRandom(77);
  }

  /**
   * `seconds` of simulation time have passed. `nozzle` is where the fire comes out, `power` how
   * strong it is and `height` how far it is above the pad, m. Without a camera nothing is drawn.
   */
  update(
    seconds: number,
    nozzle: Vector3,
    power: number,
    height: number,
    camera: Camera | null,
  ): void {
    const random = this.#random;
    const [px, pz] = PAD.at;
    // Out of both ends of the trench, and over the deck while the flames still reach it.
    if (power > 0 && height < 170) {
      const near = 1 - height / 170;
      this.#owed += seconds * 46 * power * near;
      while (this.#owed >= 1) {
        this.#owed--;
        const side = random() < 0.5 ? -1 : 1;
        const over = height > 6 && random() < 0.35;
        const speed = (over ? 20 : 34) * (0.55 + 0.6 * random());
        const wide = (random() - 0.5) * (over ? 3 : 0.8);
        this.#add({
          x: px + side * (over ? 4 : 12.5) + (random() - 0.5) * 3,
          y: PAD.level + (over ? 6.5 : 2.2) + random() * 2,
          z: pz + (random() - 0.5) * 6,
          vx: side * speed * Math.cos(wide),
          vy: 1.5 + random() * 3.5,
          vz: speed * Math.sin(wide),
          first: 3.4 + random() * 2.2,
          growth: 5.2 + random() * 2.4,
          life: 34 + random() * 14,
          strength: 0.86,
          heat: over ? 0.25 : 0.5,
          trail: false,
        });
      }
    }
    // The trail: one ball every few metres of the way, wider apart higher up.
    if (power > 0 && height > 12) {
      if (!this.#trailing) this.#last.copy(nozzle);
      this.#trailing = true;
      const gap = 5 + Math.min(height, 14000) * 0.0042;
      let way = STEP.copy(nozzle).sub(this.#last).length();
      // After a cut the trail starts again, rather than filling kilometres at once.
      if (way > gap * 60) {
        this.#last.addScaledVector(STEP.normalize(), way - gap * 60);
        way = gap * 60;
      }
      STEP.normalize();
      while (way > gap) {
        way -= gap;
        this.#last.addScaledVector(STEP, gap);
        const thin = Math.exp(-Math.max(height - 6000, 0) / 9000);
        this.#add({
          x: this.#last.x - STEP.x * 22 + (random() - 0.5) * 2,
          y: this.#last.y - STEP.y * 22,
          z: this.#last.z + (random() - 0.5) * 2,
          vx: -STEP.x * 14 + (random() - 0.5) * 3,
          vy: -STEP.y * 14 + (random() - 0.5) * 3,
          vz: (random() - 0.5) * 3,
          first: 3.4 + gap * 0.24 + random(),
          growth: 3.4 + height / 2200,
          life: 42,
          strength: 0.62 * thin,
          heat: 0.28,
          trail: true,
        });
      }
    }
    for (const p of this.#all) {
      p.age += seconds;
      const slow = Math.exp(-seconds * (p.trail ? 0.9 : 0.62));
      p.vx = p.vx * slow + 1.6 * (1 - slow);
      p.vz *= slow;
      p.vy = p.vy * slow + (p.trail ? 0.6 : 3.6) * (1 - slow);
      p.x += p.vx * seconds;
      p.y += p.vy * seconds;
      p.z += p.vz * seconds;
      p.size = p.first + p.growth * 3.4 * (1 - Math.exp(-p.age / 3.4)) + p.age * p.growth * 0.1;
      p.turn += p.spin * seconds * Math.exp(-p.age * 0.2);
      p.heat *= Math.exp(-seconds * 4.5);
      const left = 1 - p.age / p.life;
      p.cover = p.strength * Math.min(1, p.age * 5) * Math.min(1, Math.max(0, left) * 2.2);
    }
    this.#all = this.#all.filter((p) => p.age < p.life);
    if (this.#all.length > MOST) this.#all.splice(0, this.#all.length - MOST);
    if (camera) this.#puffs.draw(this.#all, camera);
  }

  #add(p: Omit<Moving, 'age' | 'size' | 'turn' | 'cell' | 'cover' | 'spin'>): void {
    const random = this.#random;
    this.#all.push({
      ...p,
      age: 0,
      size: p.first,
      cover: 0,
      turn: random() * Math.PI * 2,
      cell: Math.floor(random() * 4),
      spin: (random() - 0.5) * 0.7,
    });
  }
}

const STEP = new Vector3();

/** Fair weather clouds over the sea, each a heap of a few balls with a flat foot. */
export function fairWeather(): Puff[] {
  const random = createRandom(12);
  const out: Puff[] = [];
  for (let k = 0; k < 40; k++) {
    const turn = random() * Math.PI * 2;
    const far = 5200 + random() * 21000;
    const x = Math.cos(turn) * far;
    const z = Math.sin(turn) * far - 1500;
    // The sky over the pad stays free, so that the climb can be seen.
    if (Math.hypot(x - PAD.at[0], z - PAD.at[1]) < 4200) continue;
    const big = 260 + random() * 420;
    const foot = 1150 + random() * 120;
    const count = 9 + Math.floor(random() * 7);
    for (let i = 0; i < count; i++) {
      const aside = random() - 0.5;
      const size = big * (0.28 + 0.75 * random() * (1 - Math.abs(aside) * 1.5) + 0.12);
      out.push({
        x: x + aside * big * 4.2,
        y: foot + size * (0.42 + 0.35 * random()),
        z: z + (random() - 0.5) * big * 1.6,
        size: size * 1.35,
        turn: (random() - 0.5) * 1.1,
        cell: Math.floor(random() * 4),
        cover: 0.93,
        heat: 0,
      });
    }
  }
  return out;
}
