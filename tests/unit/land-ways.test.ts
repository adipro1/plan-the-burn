import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Vector3,
} from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { LAND, PLOTS, WAYS } from '../../src/data/land.ts';
import type { BuildingKind } from '../../src/game/company/state.ts';
import { Barrier } from '../../src/render/land/Barrier.ts';
import { clearStand } from '../../src/render/land/HallCraft.ts';
import { crewPeople, EVERYTHING } from '../../src/render/land/Life.ts';
import { lifeProps } from '../../src/render/land/LifeProps.ts';
import { Movers, SIZES, STANDING } from '../../src/render/land/Movers.ts';
import { type PlotView, Site } from '../../src/render/land/Site.ts';
import { worksPlace } from '../../src/render/land/Works.ts';
import { readBuilding, StandingMap } from '../standing.ts';

/** So much room somebody needs, m. */
const PERSON = 0.5;
const box = () => new Mesh(new BoxGeometry(), new MeshBasicMaterial());
const views = (level: number, step?: number): PlotView[] =>
  (['hall', 'office'] as const).map((kind) => ({
    plot: kind === 'hall' ? 1 : 2,
    kind,
    level,
    stage: 0,
    ...(step !== undefined && { larger: true, step }),
  }));
/** Everything that the hall and the office can look like. */
const STATES: readonly (readonly [string, PlotView[]])[] = [
  ['at first', views(1)],
  ...[1, 2, 3, 4].map((step) => [`growing, picture ${String(step)}`, views(1, step)] as const),
  ['larger', views(2)],
  ['growing again', views(2, 4)],
  ['the largest', views(3)],
];

let originals: Record<'hall' | 'office' | 'yard', Object3D>;
const copy = (name: keyof typeof originals) => {
  const model = originals[name].clone();
  // The site cuts pieces out of the yard, so every land needs shapes of its own.
  model.traverse((part) => {
    if (part instanceof Mesh) part.geometry = (part.geometry as BufferGeometry).clone();
  });
  return model;
};

/** The land with its real models, as a map of what stands in the way. */
function landWith(plots: readonly PlotView[]): StandingMap {
  const buildings = { hall: copy('hall'), office: copy('office'), yard: copy('yard') };
  buildings.hall.position.set(LAND.hall[0], LAND.level, LAND.hall[1]);
  buildings.office.position.set(LAND.office[0], LAND.level, LAND.office[1]);
  buildings.yard.position.set(0, LAND.level, 0);
  const ground = box();
  ground.scale.set(2000, 0.01, 2000);
  ground.position.y = LAND.level;
  ground.updateMatrixWorld();
  const site = new Site(buildings, ground);
  site.show(plots);
  const map = new StandingMap();
  map.add(site.group, (name) => /shade|cloth/.test(name));
  return map;
}
let props: Mesh;
let barrier: Barrier;
beforeAll(async () => {
  const [hall, office, yard] = await Promise.all(['hall', 'office', 'yard'].map(readBuilding));
  if (!hall || !office || !yard) throw new Error('No models.');
  clearStand(hall);
  yard.position.set(0, LAND.level, 0);
  barrier = new Barrier(yard);
  barrier.update(true, 10);
  originals = { hall, office, yard };
  props = new Mesh(lifeProps(EVERYTHING).shape());
}, 30000);

const curve = (name: keyof typeof WAYS, closed: boolean) =>
  new CatmullRomCurve3(
    WAYS[name].map(([x, z]) => new Vector3(x, 0, z)),
    closed,
    'centripetal',
  );
const spot = ({ x, z }: { x: number; z: number }) => `${x.toFixed(1)}, ${z.toFixed(1)}`;

describe('the ways over the land', () => {
  it.each(STATES)('lead through nothing while the buildings are %s', (_, plots) => {
    const map = landWith(plots);
    map.add(props);
    map.add(barrier.group);
    const hits: string[] = [];
    for (const name of ['walk', 'hall', 'yard'] as const) {
      const way = curve(name, true);
      for (const at of way.getSpacedPoints(Math.ceil(way.getLength() / 0.2)))
        if (map.hits(at.x, at.z, 0, PERSON, PERSON)) hits.push(`${name} ${spot(at)}`);
    }
    for (const [name, [long, wide], ahead] of [
      ['fork', SIZES.fork, SIZES.forkAhead],
      ['delivery', SIZES.truck, 0],
      ['road', SIZES.truck, 0],
      ['back', SIZES.truck, 0],
    ] as const) {
      const way = curve(name, false);
      const count = Math.ceil(way.getLength() / 0.4);
      for (let i = 0; i <= count; i++) {
        const [at, to] = [way.getPointAt(i / count), way.getTangentAt(i / count)];
        if (Math.abs(at.x) > 80) continue;
        const [x, z] = [at.x + to.x * ahead, at.z + to.z * ahead];
        if (map.hits(x, z, Math.atan2(-to.z, to.x), long, wide)) hits.push(`${name} ${spot(at)}`);
      }
    }
    for (const [x, z] of STANDING)
      if (map.hits(x, z, 0, PERSON, PERSON)) hits.push(`standing ${spot({ x, z })}`);
    expect(hits).toEqual([]);
  });

  it('keep those who walk apart from those who stand and work there', () => {
    const { people } = crewPeople(EVERYTHING, [{ kind: 'hall', plot: 1 }], null, () => LAND.level);
    const there = [
      ...people.map(({ at: [x, , z] }) => ({ x, z })),
      ...STANDING.map(([x, z]) => ({ x, z })),
    ];
    const close: string[] = [];
    for (const [name, closed, room] of [
      ['walk', true, 0.75],
      ['hall', true, 0.75],
      ['yard', true, 0.75],
      ['fork', false, 1.1],
      ['delivery', false, 1.8],
    ] as const)
      for (const at of curve(name, closed).getSpacedPoints(1500))
        for (const one of there)
          if (Math.hypot(at.x - one.x, at.z - one.z) < room) close.push(`${name}: ${spot(one)}`);
    expect([...new Set(close)]).toEqual([]);
  });
});

const plotOf = (kind: BuildingKind) => (kind === 'hall' ? 1 : kind === 'office' ? 2 : 3);

describe('the people at work', () => {
  const KINDS = ['hall', 'office', 'lab', 'tests', 'warehouse', 'control', 'station'] as const;
  it.each(KINDS.flatMap((kind) => [1, 2, 3].map((level) => [kind, level] as const)))(
    'stand in no wall of the %s, level %i',
    (kind, level) => {
      const plot = plotOf(kind);
      const hits: string[] = [];
      for (const larger of level < 3 ? [false, true] : [false]) {
        const map = landWith([{ plot, kind, level, stage: 0, ...(larger && { larger, step: 4 }) }]);
        const place = {
          kind,
          plot,
          ...(larger && { works: worksPlace(kind, level).yard }),
        };
        const { people } = crewPeople(EVERYTHING, [place], null, () => LAND.level);
        const [px, pz] = PLOTS[plot] ?? [0, 0];
        for (const { at, act } of people) {
          const [x, , z] = at;
          if (Math.abs(x - px) > 30 || Math.abs(z - pz) > 22 || act === 'sit') continue;
          if (map.hits(x, z, 0, 0.3, 0.3)) hits.push(`${spot({ x: x - px, z: z - pz })} ${act}`);
        }
      }
      expect(hits).toEqual([]);
    },
  );
});

/** The models that the movers want to find, as empty shapes. */
const models = () => {
  const group = new Group();
  for (const name of ['person', 'shade person', 'truck', 'shade truck']) {
    const mesh = box();
    mesh.name = name;
    group.add(mesh);
  }
  return group;
};

describe('people and vehicles', () => {
  it('never touch each other, and nobody waits for ever', () => {
    const movers = new Movers(models(), null, barrier);
    movers.show(true, true);
    const eye = new Vector3(0, 100, 100);
    const step = 1 / 20;
    const hits: string[] = [];
    let last = movers.places.people;
    const waited = last.map(() => 0);
    let longest = 0;
    let came = false;
    for (let time = 0; time < 900; time += step) {
      if (Math.abs(time % 120) < step) movers.deliver();
      movers.update(time, eye, step, true);
      const { people, vehicles } = movers.places;
      const drivesIn = vehicles.some(({ x, z }) => x > 0 && x < 4 && Math.abs(z - 63) < 5.5);
      if (drivesIn && !barrier.isOpen) hits.push(`${time.toFixed(0)} s: the barrier is closed`);
      if (drivesIn) came = true;
      const deep = { long: 0.3, wide: 0.3 };
      people.forEach((one, i) => {
        for (const { x, z, c, s, long, wide } of vehicles) {
          const [dx, dz] = [one.x - x, one.z - z];
          if (
            Math.abs(dx * c - dz * s) < long / 2 + deep.long &&
            Math.abs(dx * s + dz * c) < wide / 2 + deep.wide
          )
            hits.push(`${time.toFixed(0)} s: somebody and a vehicle at ${spot(one)}`);
        }
        people.slice(i + 1).forEach((other) => {
          if (Math.hypot(one.x - other.x, one.z - other.z) < 0.55)
            hits.push(`${time.toFixed(0)} s: two people at ${spot(one)}`);
        });
        const before = last[i];
        const moved = before && Math.hypot(before.x - one.x, before.z - one.z) > step * 0.2;
        waited[i] = moved ? 0 : (waited[i] ?? 0) + step;
        longest = Math.max(longest, waited[i] ?? 0);
      });
      const [a, b] = vehicles.length > 1 ? [vehicles.at(-1), vehicles[0]] : [];
      if (a && b && Math.hypot(a.x - b.x, a.z - b.z) < 2) hits.push(`vehicles at ${spot(a)}`);
      last = people;
    }
    expect([...new Set(hits)].slice(0, 12)).toEqual([]);
    expect(longest).toBeLessThan(30);
    expect(came).toBe(true);
    // It closes behind them.
    expect(barrier.isOpen).toBe(false);
  }, 60000);
});
