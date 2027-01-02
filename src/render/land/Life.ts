import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  IcosahedronGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAND, LIFE_SPOTS, MEADOW, PLOTS } from '../../data/land.ts';
import { GROWTH, type Growth, type Life } from '../../game/company/life.ts';
import type { FlightMood } from '../../state/landStore.ts';
import { cloth, dimLamps, flagsLow, lampOutside } from './Buildings.ts';
import { type Ahead, type Steps, finish } from './Ahead.ts';
import { letGo, meshOf, standing } from './Kit.ts';
import {
  LifePeople,
  MOODS,
  type Somebody,
  lightPeople,
  setCrowd,
  turnHeads,
} from './LifePeople.ts';
import {
  BLIMP_HEIGHT,
  CAR_BAYS,
  bigDish,
  blimp,
  bulbs,
  fair,
  fairSize,
  flagPoles,
  flagsOf,
  lifeProps,
} from './LifeProps.ts';
import { detail } from './far.ts';
import { upload } from './Upload.ts';
import { jupiterDot, VIGIL, vigilPeople } from './Vigil.ts';
import { LifeShow } from './LifeShow.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';
import { createRandom } from '../../sim/rng.ts';

/** Seconds that everybody celebrates, or stands together after a loss. */
export const PARTY = 17;
/** Seconds in which the guests walk away over the meadow. */
const LEAVING = 14;
const FLOOR = LAND.level;

export interface LifeLand {
  /** Height of the ground, m. */
  readonly height: (x: number, z: number) => number;
  /** The cars of the car park, as shapes around their own middle. */
  readonly cars: readonly BufferGeometry[];
  readonly carPaint: Material;
  readonly light: { readonly sun: Color; readonly sky: Color };
}

/** Where a building stands and what kind it is, as far as people work around it. */
export interface Workplace {
  readonly kind: string;
  readonly plot: number;
  /** Builders are here: around the middle of the plot, m. */
  readonly works?: readonly [x: number, z: number];
}

/** Everything on the land that tells how the agency is doing: things, people and parties. */
/** Everything at once, to draw it before the game starts. Nothing is then new in the middle of it. */
export const EVERYTHING: Life = {
  wins: 99,
  losses: 1,
  grown: GROWTH,
  next: null,
  patches: [],
  crew: 30,
  cars: 2,
  bicycles: 2,
  guests: 40,
  wreck: true,
  work: { hall: true, tests: true, lab: true, warehouse: true, parts: true },
  mood: 1,
};
/** Before anybody has come. */
export const NOTHING: Life = {
  ...EVERYTHING,
  wins: 0,
  losses: 0,
  grown: [],
  crew: 0,
  cars: 0,
  bicycles: 0,
  guests: 0,
  wreck: false,
  work: { hall: false, tests: false, lab: false, warehouse: false, parts: false },
};

/** What sort of evening it is. The night belongs to the end of the story. */
export type Evening = 'win' | 'loss' | 'night';

export class LifeView {
  readonly group = new Group();
  readonly #land: LifeLand;
  readonly #crew = new LifePeople(90);
  readonly #guests = new LifePeople(400, 40);
  readonly #show: LifeShow;
  readonly #dish = bigDish().mesh('life dish');
  readonly #blimp = blimp().mesh('life blimp');
  readonly #board: Mesh<PlaneGeometry, MeshLambertMaterial>;
  readonly #fairs = new Map<number, Mesh>();
  #props: Mesh | null = null;
  #flags: Mesh | null = null;
  #poles: Mesh | null = null;
  #lamps: Mesh | null = null;
  #cars: Mesh | null = null;
  #life: Life | null = null;
  #places: readonly Workplace[] = [];
  #shown = '';
  #bulbsFor = '';
  #carsFor = '';
  #peopleFor = '';
  #guestsFor = -1;
  /** The mood of the guests, the one before, and since when, s. */
  #mood: FlightMood = null;
  #now = 0;
  #before = 0;
  #since = 0;
  /** When the guests began to leave, or NaN while they stay or are gone. */
  #left = Number.NaN;
  #party: Evening | null = null;
  readonly #jupiter = jupiterDot();
  /** How tall Mina is on the last evening, and how much light the lamps around her still give. */
  #mina = 0.66;
  #lamplight = 1;
  /** How bright they are as long as they burn: inside, outside, and behind the windows. */
  #burning: readonly number[] = [1, 1, 1];
  /** Somebody has switched them off. */
  lampsOut = false;
  /** The four moons of Jupiter can be seen, as in binoculars. */
  moons = false;
  #partyAt = 0;
  #low = 0;
  readonly #weld = [0, 0, 0, 0];
  readonly #steam = [0, 0, 0];
  readonly #lift = new Color();
  /** Something new has come or gone, so the shadows of the land are old. */
  changed = false;

  constructor(land: LifeLand) {
    this.#land = land;
    const [fx, fz] = LIFE_SPOTS.fire;
    this.#show = new LifeShow(land.light, [fx, FLOOR, fz]);
    const [wx, wz] = LIFE_SPOTS.wall;
    this.#board = new Mesh(new PlaneGeometry(14.96, 4.62), boardPaint());
    this.#board.position.set(wx, FLOOR + 3.4, wz + 0.03);
    this.#board.receiveShadow = true;
    const [dx, dz] = LIFE_SPOTS.dish;
    this.#dish.position.set(dx, FLOOR + 4.3, dz);
    const [bx, bz] = LIFE_SPOTS.blimp;
    this.#blimp.position.set(bx, FLOOR + BLIMP_HEIGHT, bz);
    // It sways, so its shadow would jump from time to time.
    this.#blimp.castShadow = this.#dish.castShadow = false;
    for (const mesh of this.#show.meshes) this.group.add(mesh);
    this.group.add(this.#jupiter);
    this.group.add(this.#crew.group, this.#guests.group, this.#board, this.#dish, this.#blimp);
  }

  /** Shows what the agency has come to. Cheap when nothing is different. */
  show(life: Life, places: readonly Workplace[]): void {
    this.#life = life;
    this.#places = places;
    this.#build();
  }

  /** The picture on the wall: the name of the agency and its patches. */
  setBoard(picture: HTMLCanvasElement): void {
    const { material } = this.#board;
    material.map?.dispose();
    const texture = new CanvasTexture(picture);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    material.map = texture;
  }

  #build(): void {
    const life = this.#life;
    if (!life) return;
    const shown = [life.grown.length, life.wreck, life.cars, life.bicycles].join(' ');
    if (shown !== this.#shown) {
      // Things of another game must not stay until the new ones are ready.
      if (life.grown.length < this.#stands) this.#clearProps();
      this.#shown = shown;
      const steps = this.#grow(life, shown);
      if (this.ahead) this.ahead.add(steps);
      else finish(steps);
    }
    const party = this.#party === 'win';
    const lit = `${String(life.grown.length)} ${String(party)}`;
    if (lit !== this.#bulbsFor) {
      this.#bulbsFor = lit;
      if (this.#lamps) letGo(this.#lamps);
      this.#lamps = bulbMesh(life, party);
      if (this.#lamps) this.group.add(this.#lamps);
    }
    const parked = String(life.cars);
    if (parked !== this.#carsFor) {
      this.#carsFor = parked;
      if (this.#cars) {
        detail.remove(this.#cars);
        letGo(this.#cars);
      }
      this.#cars = this.#parkCars(life.cars);
      if (this.#cars) {
        this.group.add(this.#cars);
        detail.add(this.#cars);
      }
      this.changed = true;
    }
    const working = JSON.stringify([
      life.work,
      life.grown.length,
      life.crew,
      this.#party,
      this.#places,
    ]);
    if (working !== this.#peopleFor) {
      this.#peopleFor = working;
      const { people, weld } = crewPeople(
        life,
        this.#places,
        this.#party,
        this.#land.height,
        this.#mina,
      );
      this.#weld.splice(0, 4, ...weld);
      const waits = this.#party === 'night' ? null : this.#neighbour;
      this.#crew.show(waits ? [waits, ...people] : people);
    }
  }

  /** Once the game runs, new things are made in small steps with this. */
  ahead: Ahead | null = null;
  /** How many things have come to the land that is shown. */
  #stands = 0;

  *#grow(life: Life, shown: string): Steps {
    const kit = lifeProps(life);
    const shape = kit.empty ? null : yield* kit.steps();
    if (shape && detail.worth(shape)) yield* detail.prepare(shape);
    if (shape && this.ahead) {
      // One list of its corners goes to the chip with every picture.
      upload.add(shape);
      for (let k = 0; k <= Object.keys(shape.attributes).length; k++) yield 'wait';
    }
    // The next change has come in the meantime.
    if (shown !== this.#shown) return;
    this.#clearProps();
    this.#stands = life.grown.length;
    if (shape) {
      this.#props = standing(shape, 'life');
      this.group.add(this.#props);
      detail.add(this.#props);
    }
    this.#flags = flagMesh(life);
    if (this.#flags) this.group.add(this.#flags);
    this.#poles = meshOf(flagPoles(life), 'flag poles');
    if (this.#poles) this.group.add(this.#poles);
    const has = (name: Growth) => life.grown.includes(name);
    this.#board.visible = has('wall');
    this.#dish.visible = has('dish');
    this.#blimp.visible = has('blimp') && this.#party !== 'night';
    this.changed = true;
  }

  #clearProps(): void {
    if (this.#props) detail.remove(this.#props);
    for (const mesh of [this.#props, this.#flags, this.#poles]) if (mesh) letGo(mesh);
    this.#props = this.#flags = this.#poles = null;
  }

  #parkCars(own: number): Mesh | null {
    const { cars, height, carPaint } = this.#land;
    const placed: BufferGeometry[] = [];
    const park = (x: number, z: number, turn: number, i: number) => {
      const shape = cars[(i * 5 + 1) % cars.length];
      if (!shape) return;
      const at = new Matrix4().makeRotationY(turn).setPosition(x, height(x, z), z);
      placed.push(shape.clone().applyMatrix4(at));
    };
    CAR_BAYS.slice(0, own).forEach(([x, z], i) => park(x, z, i % 3 ? 0 : Math.PI, i));
    if (placed.length === 0) return null;
    const mesh = new Mesh(mergeGeometries(placed), carPaint);
    mesh.name = 'life cars';
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  /** The meadow above the cliff on launch day. The first guests stand where the view is best. */
  #invite(guests: number): void {
    const { height } = this.#land;
    const random = createRandom(29);
    const [ex, ez] = MEADOW.eye;
    const list: Somebody[] = [];
    // The first ones stand right in front of the camera, so that their heads frame the picture.
    for (const [dx, away, size] of FRONT.slice(0, guests)) {
      const [x, z] = [ex + dx, ez - away];
      const small = size < 0.8;
      list.push({
        at: [x, height(x, z) + 0.02, z],
        turn: Math.PI / 2 + 0.1 - dx * 0.04,
        act: 'guest',
        ...(small && { size }),
      });
    }
    let group: { x: number; z: number; left: number } | null = null;
    for (let tries = 0; list.length < guests && tries < guests * 12; tries++) {
      if (!group || group.left <= 0) {
        // More people means that they stand further to the sides, not closer together.
        const wide = 6 + 72 * Math.sqrt(list.length / 400);
        const x = ex + (random() + random() - 1) * wide * 1.25;
        const z = ez - 10 - random() ** 1.3 * (9 + 19 * Math.sqrt(list.length / 400));
        group = { x, z, left: 1 + Math.floor(random() * 4.5) };
      }
      const x = group.x + (random() - 0.5) * 2.2;
      const z = group.z + (random() - 0.5) * 1.5;
      group.left -= 1;
      if (x < MEADOW.west || x > MEADOW.east || z < MEADOW.north || z > MEADOW.south) continue;
      // Nobody stands in the way of the camera, and nobody on somebody else's feet.
      const away = ez - z;
      if (away < 14 && Math.abs(x - ex + away * 0.1) < 0.5) continue;
      if (list.some(({ at }) => Math.hypot(at[0] - x, at[2] - z) < 0.62)) continue;
      list.push({
        at: [x, height(x, z) + 0.02, z],
        turn: Math.PI / 2 + 0.12 + (random() - 0.5) * 0.7,
        act: 'guest',
        ...(random() < 0.14 && { size: 0.66 }),
      });
    }
    // Those near the camera come first: they are drawn round.
    const from = ({ at: [x, , z] }: Somebody) => Math.hypot(x - ex, z - ez);
    this.#guests.show(list.toSorted((a, b) => from(a) - from(b)));
  }

  /** The flight decides how the guests feel. Null means that they go home. */
  setMood(mood: FlightMood): void {
    if (mood === this.#mood) return;
    this.#mood = mood;
    const guests = this.#life?.guests ?? 0;
    if (mood === null) {
      this.#left = this.#guests.group.visible ? outdoor.time.value : Number.NaN;
      return;
    }
    this.#left = Number.NaN;
    if (!this.#guests.group.visible || this.#guestsFor !== guests) {
      this.#guestsFor = guests;
      this.#invite(guests);
      this.#pitch(guests);
      this.#build();
    }
    this.#before = this.#now;
    this.#now = MOODS[mood];
    this.#since = outdoor.time.value;
  }

  /** The meadow is empty at once. */
  clearGuests(): void {
    this.#mood = null;
    this.#left = Number.NaN;
    this.#guests.show([]);
    this.#guestsFor = -1;
    this.#pitch(0);
    this.#build();
  }

  /** Puts up the tents, or takes them down for 0 guests. */
  #pitch(guests: number): void {
    const size = guests > 0 ? fairSize(guests) : 0;
    if (size > 0 && !this.#fairs.has(size)) {
      const mesh = fair(size as 1 | 2 | 3, this.#land.height).mesh('life fair');
      this.#fairs.set(size, mesh);
      this.group.add(mesh);
    }
    for (const [own, mesh] of this.#fairs) mesh.visible = own === size;
    this.changed = true;
  }

  /** `mina` is how tall she is. It is only needed for the last evening. */
  setParty(party: Evening | null, grand = false, mina = 0.66): void {
    if (party === this.#party) return;
    this.#mina = mina;
    this.#lamplight = 1;
    this.lampsOut = this.moons = false;
    this.#jupiter.visible = party === 'night';
    // It would hang right in front of the stars.
    if (this.#life) this.#blimp.visible = party !== 'night' && this.#life.grown.includes('blimp');
    this.#party = party;
    this.#partyAt = outdoor.time.value;
    this.#show.setParty(party === 'night' ? null : party, grand);
    this.#build();
  }

  /** The neighbour at the gate of the land that could be for sale. */
  setNeighbour(who: Somebody | null): void {
    this.#neighbour = who;
    this.#peopleFor = '';
    this.#build();
  }
  #neighbour: Somebody | null = null;
  /** The neighbour walks away. Nobody else is first in the list of people. */
  walkNeighbour(x: number, y: number, z: number, turn: number, size: number): void {
    if (this.#neighbour && this.#party !== 'night') this.#crew.moveFirst(x, y, z, turn, size);
  }

  /** Dust flies up where a building has just grown. */
  land(at: readonly [x: number, y: number, z: number], half: readonly [number, number]): void {
    this.#show.land(at, half);
  }

  /** No dust of an earlier game hangs in the air. */
  settleDust(): void {
    this.#show.settleDust();
  }

  setChimneys(list: readonly { readonly kind: string; readonly at: Vector3 }[]): void {
    const which: Readonly<Record<string, number>> = { lab: 0, tests: 1, hall: 2 };
    this.#show.setChimneys(
      list.map(({ kind, at }) => ({ at: at.toArray(), which: which[kind] ?? 0 })),
    );
  }

  /** `against` is 1 for the camera behind the guests, where people are dark in front of the sky. */
  /** Whether the people around the hall are drawn at all. */
  crowds(on: boolean): void {
    this.#crew.draw(on);
    this.#guests.draw(on);
  }

  update(time: number, seconds: number, against: number): void {
    const life = this.#life;
    if (!life) return;
    const left = Number.isNaN(this.#left) ? 0 : (time - this.#left) / LEAVING;
    if (left >= 1) {
      this.clearGuests();
    }
    setCrowd(this.#now, this.#before, time - this.#since, Math.min(1, left));
    lightPeople(against);
    this.#dish.rotation.y = Math.sin(time * 0.05) * 1.9;
    this.#blimp.rotation.set(
      0.03 * Math.sin(time * 0.5),
      0.5 + 0.25 * Math.sin(time * 0.13),
      0.04 * Math.sin(time * 0.37),
    );
    // Work can be seen from far away: steam, and the blue light of welding.
    const calm = 1 - Math.exp(-seconds * 0.8);
    const { lab, tests, hall } = life.work;
    [lab, tests, hall].forEach((on, i) => {
      const now = this.#steam[i] ?? 0;
      this.#steam[i] = now + ((on ? 1 : 0) - now) * calm;
    });
    const show = this.#party && this.#party !== 'night' ? time - this.#partyAt : -1;
    this.#show.update(show, this.#weld, this.#steam, seconds);
    const low = this.#party === 'loss' || this.#mood === 'shocked' ? 1 : 0;
    this.#low += (low - this.#low) * calm;
    flagsLow.value = this.#low;
    if (this.#party === 'win') {
      // The fire flickers over everybody around it, and each burst lights the lawn for a moment.
      const [x, z] = LIFE_SPOTS.fire;
      const flash = this.#show.flash(show, this.#lift);
      const flicker = 1 + 0.16 * Math.sin(time * 13) + 0.1 * Math.sin(time * 31.7);
      const warm = 1.5 * flicker * Math.min(1, show / 1.5);
      outdoor.fireAt.value.set(x, FLOOR + 2 + flash * 5, z);
      outdoor.fireColor.value
        .setRGB(1.05 * warm, 0.42 * warm, 0.1 * warm)
        .add(this.#lift.multiplyScalar(flash * 1.2));
      this.#lit = true;
    } else if (this.#party === 'night') {
      // The lamps at the hall light everybody from the front, until somebody switches them off.
      const { lampsInside, lampsOutside, windows, night } = outdoor;
      const lamps = [lampsInside, lampsOutside, windows];
      if (!this.lampsOut) this.#burning = lamps.map(({ value }) => value);
      const wanted = this.lampsOut ? 0 : 1;
      this.#lamplight += (wanted - this.#lamplight) * (1 - Math.exp(-seconds * 2.2));
      if (this.lampsOut)
        lamps.forEach((lamp, i) => {
          // One room keeps a little light, so that the hall is still there.
          lamp.value = (this.#burning[i] ?? 0) * (0.03 + 0.97 * this.#lamplight);
        });
      dimLamps(0.02 + 0.98 * this.#lamplight);
      outdoor.dark.value = 1 - this.#lamplight;
      turnHeads(1 - this.#lamplight);
      outdoor.clear.value = 1;
      const { lamp, jupiter } = VIGIL;
      outdoor.fireAt.value.set(...lamp);
      outdoor.fireColor.value.setRGB(1, 0.62, 0.3).multiplyScalar(1.1 * this.#lamplight);
      const { bright, moons } = this.#jupiter.material.uniforms;
      if (bright) bright.value = jupiter * night.value * (1.25 - 0.45 * this.#lamplight);
      if (moons)
        moons.value += ((this.moons ? 1 : 0) - moons.value) * (1 - Math.exp(-seconds * 0.9));
      this.#lit = true;
    } else if (this.#lit) {
      this.#lit = false;
      dimLamps(1);
      turnHeads(0);
      outdoor.clear.value = outdoor.dark.value = 0;
      outdoor.fireColor.value.setRGB(0, 0, 0);
    }
  }
  #lit = false;

  /** The middle of a thing that has come, a little above it. */
  static placeOf(name: Growth): Vector3 {
    const high = { wall: 7, dish: 11, rocket: 13, blimp: BLIMP_HEIGHT + 3, ring: 12, dome: 7 };
    const [x, z] = LIFE_SPOTS[name];
    return new Vector3(x, FLOOR + ((high as Partial<Record<Growth, number>>)[name] ?? 5), z);
  }
}

/** The people who are always there, and those who celebrate. */
export function crewPeople(
  life: Life,
  places: readonly Workplace[],
  party: Evening | null,
  height: LifeLand['height'],
  mina = 0.66,
): { people: Somebody[]; weld: [x: number, y: number, z: number, on: number] } {
  let weld: [number, number, number, number] = [0, 0, 0, 0];
  if (party === 'night') return { people: vigilPeople(life.crew, mina), weld };
  const list: Somebody[] = [];
  const add = (
    x: number,
    z: number,
    turn: number,
    act: Somebody['act'],
    more: { size?: number; y?: number } = {},
  ) => {
    const { size, y = 0 } = more;
    list.push({ at: [x, FLOOR + 0.03 + y, z], turn, act, ...(size && { size }) });
  };
  // Builders carry, measure and discuss, by day and in the evening.
  for (const { plot, works } of places) {
    if (!works) continue;
    const [px, pz] = PLOTS[plot] ?? [0, 0];
    const [wx, wz] = [px + works[0], pz + works[1]];
    const y = height(wx, wz) - FLOOR;
    add(wx - 2.6, wz + 1.2, 2.2, 'work', { y });
    add(wx + 2.2, wz + 1.2, 2.6, 'point', { y });
    add(wx + 1.1, wz + 1, -0.2, 'talk', { y });
    add(wx + 4, wz + 3.3, 1.3, 'work', { y });
  }
  const has = (name: Growth) => life.grown.includes(name);
  if (!has('camp')) return { people: list, weld };
  // South is minus a quarter turn, because a person without a turn looks east.
  const south = -Math.PI / 2;
  if (party) {
    gathering(life, party, add);
  } else {
    const [x, z] = LIFE_SPOTS.camp;
    add(x - 1.2, z + 3.5, 1.7, 'sit');
    add(x + 1.3, z + 2.6, 2.6, 'talk');
    if (life.crew > 3) add(x + 0.2, z + 3.6, 0.9, 'stand');
  }
  if (has('coffee')) {
    const [x, z] = LIFE_SPOTS.coffee;
    add(x - 3.1, z - 0.6, south, 'work', { y: 0.55 });
    if (!party) {
      for (const [dx, dz, turn, act] of [
        [0.5, -0.6, -0.9, 'sit'],
        [1.7, 0.9, 2.5, 'sit'],
        [3.7, 0.6, -1, 'sit'],
        [4.9, 2.1, 2.4, 'sit'],
        [0.8, 2.6, -0.9, 'sit'],
        [-2.6, 1.7, 1.5, 'stand'],
        [-1.7, 2.1, 2, 'talk'],
      ] as const)
        add(x + dx, z + dz, turn, act);
    }
  }
  if (has('wall') && !party) {
    const [x, z] = LIFE_SPOTS.wall;
    add(x - 2.4, z + 3.2, 1.5, 'point');
    add(x - 1.6, z + 3.3, 1.8, 'stand');
    if (has('garden')) add(x + 3.8, z + 3.6, 1.4, 'film');
  }
  if (has('garden')) {
    add(-7.2, 21.1, 0, 'sit');
    add(7.2, 31.9, Math.PI, 'sit');
    add(5.6, 36.2, 0.3, 'work');
  }
  if (has('rocket')) {
    const [x, z] = LIFE_SPOTS.rocket;
    add(x - 1.4, z + 5.6, 1.4, 'film');
    add(x - 0.4, z + 5.9, 1.7, 'talk');
  }
  if (has('dish')) add(LIFE_SPOTS.dish[0] - 2.8, LIFE_SPOTS.dish[1] + 3.6, 1.6, 'work');
  if (has('playground') && party !== 'loss') {
    const [x, z] = LIFE_SPOTS.playground;
    add(x + 2.5, z + 1.6, south, 'sit', { size: 0.62, y: 0.12 });
    add(x - 3.6, z + 1.6, 0.4, 'jump', { size: 0.6 });
    add(x + 0.4, z - 2.6, 2.4, 'dance', { size: 0.66 });
    add(x - 5.4, z + 3.7, 1.2, 'wave');
  }
  if (has('helipad')) add(LIFE_SPOTS.helipad[0] + 2.6, LIFE_SPOTS.helipad[1] + 1.2, 2.6, 'work');
  // At work: one who welds at the hall, one at the desk of the shaker, one in the yard.
  for (const { kind, plot } of places) {
    const [px, pz] = PLOTS[plot] ?? [0, 0];
    if (kind === 'hall' && life.work.hall && !party) {
      // At the corner of the hall, where neither the forklift nor anybody else comes by.
      add(px + 10.6, pz + 15.9, Math.PI, 'work');
      // The others hold things, look at plans and give directions to the forklift.
      add(px - 9.4, pz + 16, 0.5, 'point');
      add(px - 10.7, pz + 16.1, -0.1, 'work');
      add(px - 1.6, pz + 13.2, 1.8, 'work');
      add(px + 2.3, pz + 12.6, 2.6, 'work');
      weld = [px + 10, FLOOR + 0.85, pz + 15.9, 1];
    }
    if (kind === 'tests') {
      add(px - 4.2, pz + 0.8, Math.PI, life.work.tests ? 'work' : 'talk');
      if (life.work.tests) add(px - 13.6, pz + 4.6, 0.8, 'point');
    }
    if (kind === 'warehouse') add(px + 3.6, pz + 8.4, life.work.warehouse ? 0.4 : 2, 'work');
    if (kind === 'lab') {
      add(px - 9.2, pz + 8.5, south, 'sit');
      if (life.work.lab) add(px + 6.6, pz + 9.4, 2.2, 'talk');
    }
  }
  return { people: list, weld };
}

/** Around the fire after a success, or close together after a loss. */
function gathering(
  life: Life,
  party: 'win' | 'loss',
  add: (x: number, z: number, turn: number, act: Somebody['act']) => void,
): void {
  const [x, z] = LIFE_SPOTS.fire;
  const random = createRandom(5);
  const count = Math.min(44, 14 + life.crew);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 * (i % 2 ? 1 : 1.03);
    if (party === 'win') {
      const r = 3.6 + (i % 3) * 1.5 + random() * 0.6;
      const d = random();
      const act =
        d < 0.58 ? 'dance' : d < 0.76 ? 'jump' : d < 0.86 ? 'wave' : d < 0.94 ? 'film' : 'talk';
      add(
        x + Math.cos(a) * r * 1.35,
        z + Math.sin(a) * Math.min(r, 4.4),
        a + 1 + random() * 2,
        act,
      );
    } else {
      // Two loose rows that look at the board, with somebody's arm around somebody.
      const r = 1 + Math.sqrt(i / count) * 5;
      add(
        x + Math.cos(i * 2.4) * r * 1.5,
        z - 1.6 + Math.sin(i * 2.4) * r * 0.62,
        Math.PI / 2 + (random() - 0.5) * 0.9,
        random() < 0.72 ? 'mourn' : random() < 0.5 ? 'despair' : 'stand',
      );
    }
  }
}

/** Who stands in front, m to the east of the camera, m before it, and how tall. */
const FRONT = [
  [-1.4, 6.5, 1],
  [1.6, 6.9, 1],
  [-2.05, 6.9, 1],
  [1.2, 6.8, 0.7],
  [2.05, 6.6, 1],
  [-2.5, 7.2, 1],
  [2.75, 7.6, 1],
] as const;

/** The board is lit by its own lamps in the evening. */
const boardPaint = () =>
  makeOutdoor(new MeshLambertMaterial({ map: blank() }), {
    color: 'lampLight.y = 0.32 * smoothstep(-0.2, 1.0, vMapUv.y);',
  });

/** So that the shader with a picture is ready before there is one. */
function blank(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 4;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The added flags, in the same moving cloth as the two at the gate. */
function flagMesh(life: Life): Mesh | null {
  const flags = flagsOf(life);
  if (flags.length === 0) return null;
  const parts = flags.map(([x, z, kind]) => {
    const shape = new PlaneGeometry(2.7, 1.65, 14, 6).translate(x + 1.42, FLOOR + 8.55, z);
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.48 + kind * 0.5);
    return shape;
  });
  const mesh = new Mesh(mergeGeometries(parts), cloth());
  mesh.receiveShadow = true;
  return mesh;
}

function bulbMesh(life: Life, party: boolean): Mesh | null {
  const one = new IcosahedronGeometry(party ? 0.08 : 0.055, 0);
  // A clone of a ball would work out the whole ball again. This only copies its corners.
  const parts = bulbs(life, party).map(([x, y, z]) =>
    new BufferGeometry().copy(one).translate(x, y, z),
  );
  return parts.length > 0 ? new Mesh(mergeGeometries(parts), lampOutside()) : null;
}

/** Takes the parked cars out of the merged yard, each around the middle of its bay. */
export function cutCars(yard: Object3D): { shapes: BufferGeometry[]; paint: Material | null } {
  let vehicles: Mesh | null = null;
  yard.traverse((part) => {
    if (part instanceof Mesh && part.name.replace(/_/g, ' ').includes('vehicles')) vehicles = part;
  });
  const mesh = vehicles as Mesh | null;
  if (!mesh) return { shapes: [], paint: null };
  mesh.updateWorldMatrix(true, false);
  const shape = (mesh.geometry as BufferGeometry).index
    ? mesh.geometry.toNonIndexed()
    : mesh.geometry.clone();
  const names = Object.keys(shape.attributes);
  const place = shape.getAttribute('position');
  const at = new Vector3();
  const lists = new Map<number, number[]>();
  for (let i = 0; i < place.count; i += 3) {
    at.fromBufferAttribute(place, i).applyMatrix4(mesh.matrixWorld);
    const bay = Math.round((at.x - FIRST_BAY) / 2.7);
    const list = lists.get(bay) ?? [];
    list.push(i, i + 1, i + 2);
    lists.set(bay, list);
  }
  const shapes = [...lists].map(([bay, corners]) => {
    const car = new BufferGeometry();
    for (const name of names) {
      const from = shape.getAttribute(name);
      const to = new Float32Array(corners.length * from.itemSize);
      corners.forEach((corner, k) => {
        for (let c = 0; c < from.itemSize; c++)
          to[k * from.itemSize + c] = from.getComponent(corner, c);
      });
      car.setAttribute(name, new BufferAttribute(to, from.itemSize));
    }
    car.applyMatrix4(mesh.matrixWorld).translate(-FIRST_BAY - bay * 2.7, -LAND.level, -BAY_ROW);
    return car;
  });
  return { shapes, paint: Array.isArray(mesh.material) ? null : mesh.material };
}
/** Where `land/buildings.py` has parked them, m. */
const FIRST_BAY = -46.2;
const BAY_ROW = 44.1;
