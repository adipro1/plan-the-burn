import {
  type BufferGeometry,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  Vector3,
} from 'three';
import { type DecalSheet, DecalShape, drawDecals } from './decals.ts';
import type { RocketDesign } from './design.ts';
import { addEngine, addThrustPlate, ENGINES, type EngineKey, placesOf } from './engines.ts';
import { addInterstage, addTank } from './hull.ts';
import { addFolded } from './legs.ts';
import { type Livery, looksOf } from './looks.ts';
import { shadeOf } from './shade.ts';
import { addFrame, addRider, frameOf, PLACES } from './riders.ts';
import { Shape } from './Shape.ts';
import { addBooster, addFin, addSteeringFin } from './sides.ts';
import { decalSurface, loadSheets, rocketSurface } from './surface.ts';
import {
  addCapsule,
  addFairingHalf,
  addLoadStand,
  addNose,
  capsuleHeight,
  fairingShape,
  noseLength,
} from './tops.ts';

/**
 * `workshop` has every bolt. `hall` is for tall rockets, whose bolts are smaller than a point of the
 * picture there, and `flight` for a rocket seen from far away.
 */
export type Detail = 'workshop' | 'hall' | 'flight';

/** One piece that moves on its own: a stage, a booster, half of the fairing. */
export interface Piece {
  readonly key: string;
  /** The same for pieces that look the same, in whatever detail. */
  readonly like: string;
  readonly group: Group;
  /** Where it belongs when the rocket is whole. */
  readonly home: Vector3;
  /** Where it goes in the exploded view, from its home. */
  readonly away: Vector3;
}

/** A finished rocket. Height 0 is the lowest nozzle, its axis is upright, its name looks at +z. */
export class RocketModel extends Group {
  readonly pieces = new Map<string, Piece>();
  /** From the lowest nozzle to the tip, m. */
  height = 0;
  /** Middle of every nozzle's mouth, with its radius, for flames. The piece says who carries it. */
  readonly nozzles: { readonly piece: string; readonly at: Vector3; readonly r: number }[] = [];
  /** Where the load stands. */
  readonly load = new Vector3();
  readonly #owned: { dispose(): void }[] = [];

  own(thing: { dispose(): void }): void {
    this.#owned.push(thing);
  }

  /** 0 is a whole rocket; at 1 all parts hang apart so that everything between them shows. */
  explode(amount: number): void {
    for (const { group, home, away } of this.pieces.values())
      group.position.copy(home).addScaledVector(away, amount);
  }

  /** Frees the memory of this rocket's own parts. The kit keeps the rest for the next one. */
  dispose(): void {
    for (const thing of this.#owned) thing.dispose();
  }
}

interface Cooked {
  readonly hull: BufferGeometry;
  readonly letters: BufferGeometry | null;
}
interface Lettering {
  readonly sheet: DecalSheet;
  readonly lettering: MeshStandardMaterial;
}
const MOST_PIECES = 110;

/** Shares the material and finished engines between all rockets. */
export class RocketKit {
  readonly surface: MeshStandardMaterial;
  readonly #engines = new Map<string, BufferGeometry>();
  readonly #pieces = new Map<string, Cooked>();
  readonly #letters = new Map<string, Lettering>();

  constructor(surface: MeshStandardMaterial) {
    this.surface = surface;
  }

  static async load(): Promise<RocketKit> {
    return new RocketKit(rocketSurface(await loadSheets()));
  }

  /**
   * One engine alone, for a card in the tray or for a cluster. `below` is how far down the shadow of
   * the plate above it reaches, as a share of its height.
   */
  engine(
    key: EngineKey,
    livery: Livery,
    detail: keyof typeof QUALITY = 'workshop',
    below = 0,
  ): BufferGeometry {
    const name = `${key} ${livery.hull} ${detail} ${String(below)}`;
    const known = this.#engines.get(name);
    if (known) return known;
    const shape = new Shape(looksOf(livery), QUALITY[detail]);
    addEngine(shape, key);
    const size = ENGINES[key].height;
    const made = shape.finish((p, n, i) => {
      const open = shadeOf(p, n, i, size * 0.0085, size * 0.3);
      if (below > 0)
        for (let c = 0; c < open.length; c++)
          open[c] =
            (open[c] ?? 1) * (0.45 + 0.55 * Math.min(1, -(p[c * 3 + 1] ?? 0) / size / below));
      return open;
    });
    this.#engines.set(name, made);
    return made;
  }

  /**
   * Finished meshes by their recipe, so that a change in the workshop only makes the piece anew that
   * really changed. The oldest ones give their memory back; a mesh still in use comes back by itself.
   */
  piece(recipe: string, make: () => Cooked): Cooked {
    const known = this.#pieces.get(recipe) ?? make();
    this.#pieces.delete(recipe);
    this.#pieces.set(recipe, known);
    for (const [old, { hull, letters }] of this.#pieces) {
      if (this.#pieces.size <= MOST_PIECES) break;
      this.#pieces.delete(old);
      hull.dispose();
      letters?.dispose();
    }
    return known;
  }

  /** The letters of a livery are drawn once and shared by all rockets that wear it. */
  letters(livery: Livery): Lettering {
    const name = JSON.stringify(livery);
    let known = this.#letters.get(name);
    if (!known) {
      const sheet = drawDecals(livery);
      known = { sheet, lettering: decalSurface(sheet.picture) };
      this.#letters.set(name, known);
    }
    return known;
  }

  /** The satellite of a stranger alone, for its picture. */
  rider(who: string, livery: Livery): BufferGeometry {
    return this.piece(`rider ${who} ${livery.hull}`, () => {
      const shape = new Shape(looksOf(livery));
      addRider(shape, who, 0.42);
      return { hull: shape.finish((p, n, i) => shadeOf(p, n, i, 0.012, 0.3)), letters: null };
    }).hull;
  }

  build(design: RocketDesign, detail: Detail = 'workshop'): RocketModel {
    return build(this, design, detail);
  }
}

/** Engines that stand close together hide most of each other and need fewer corners. */
const QUALITY = {
  workshop: 1,
  pair: 0.7,
  cluster: 0.45,
  ring: 0.33,
  hall: 0.46,
  flight: 0.34,
} as const;

interface Work {
  /** Everything that decides how the piece looks. The same recipe is never cooked twice. */
  recipe: string;
  readonly steps: ((s: Shape, d: DecalShape) => void)[];
  readonly home: Vector3;
  readonly away: Vector3;
}

function build(kit: RocketKit, design: RocketDesign, detail: Detail): RocketModel {
  const { livery, stages, boosters, nose } = design;
  const looks = looksOf(livery);
  const quality = QUALITY[detail];
  const far = detail === 'flight';
  const { sheet, lettering } = kit.letters(livery);
  const model = new RocketModel();
  const paint = JSON.stringify(livery);
  const works = new Map<string, Work>();
  /** The halves of the fairing are made looking at +z and turned afterwards. */
  const turns = new Map<string, number>();
  const clustersOf = new Map<string, InstancedMesh>();
  let lift = 0;

  /** Adds to a piece. Seen from far away, everything that flies together is one mesh. */
  const add: Add = (key, together, y, recipe, make) => {
    const name = far ? together : key;
    let work = works.get(name);
    if (!work) {
      const home = new Vector3(0, y, 0);
      work = { recipe: `${detail} ${paint}`, steps: [], home, away: new Vector3(0, lift, 0) };
      works.set(name, work);
    }
    const height = y - work.home.y;
    work.recipe += ` ${String(height)} ${JSON.stringify(recipe)}`;
    work.steps.push((s, d) => {
      d.lift = height;
      s.at(0, height, 0, () => {
        make(s, d);
      });
    });
  };
  const cook = ({ recipe, steps }: Pick<Work, 'recipe' | 'steps'>, fine: number) =>
    kit.piece(recipe, () => {
      const shape = new Shape(looks, quality);
      const decals = new DecalShape();
      for (const step of steps) step(shape, decals);
      return {
        hull: shape.finish((p, n, i) => shadeOf(p, n, i, fine, 0.5)),
        letters: decals.empty ? null : decals.finish(),
      };
    });

  const clusters = stages.map(({ diameter, engine, count, nozzle, hangs }) => {
    const { height, exit } = ENGINES[engine];
    const wide = nozzle === undefined ? exit : nozzle / 2;
    const { places, scale: squeeze } = placesOf(count, diameter / 2 - 0.03, wide);
    const scale = (squeeze * wide) / exit;
    // An engine may be a little shorter or longer than its model, but never look squashed.
    const long = hangs === undefined ? 1 : hangs / (height * scale);
    const tall = scale * Math.min(1.12, Math.max(0.72, long));
    return { places, scale, tall, height: height * tall, exit: exit * scale };
  });
  // The plate that the engines hang from is a little thick.
  let y = (clusters[0]?.height ?? 0) + 0.05;
  const firstY = y;
  stages.forEach((stage, i) => {
    const r = stage.diameter / 2;
    const cluster = clusters[i];
    if (!cluster) return;
    const together = `stage-${String(i + 1)}`;
    const { places, scale, tall, height, exit } = cluster;
    const engines = `${together}-engines`;
    add(engines, together, y, ['plate', r, places, exit], (s) => {
      addThrustPlate(s, r - 0.05, places, exit * 0.62);
    });
    const crowd = places.length > 1;
    const one = kit.engine(
      stage.engine,
      livery,
      far
        ? 'flight'
        : detail === 'hall' && places.length < 5
          ? 'cluster'
          : places.length > 4
            ? 'ring'
            : places.length > 3
              ? 'cluster'
              : crowd
                ? 'pair'
                : 'workshop',
      crowd ? 0.75 : 0.5,
    );
    const all = new InstancedMesh(one, kit.surface, places.length);
    all.castShadow = all.receiveShadow = true;
    const lower = y - (works.get(far ? together : engines)?.home.y ?? y);
    for (const [n, [x, z]] of places.entries())
      all.setMatrixAt(
        n,
        // The pipes and pumps of a ring look inwards, where neighbours leave them room.
        new Matrix4()
          .makeRotationY(Math.atan2(x, z))
          .scale(new Vector3(scale, tall, scale))
          .setPosition(x, lower - 0.05, z),
      );
    model.own(all);
    clustersOf.set(far ? together : engines, all);
    for (const [x, z] of places)
      model.nozzles.push({
        piece: far ? together : engines,
        at: new Vector3(x, lower - 0.05 - height, z),
        r: exit,
      });
    const skirt = i === 0 ? height * 0.4 : 0;
    lift += skirt + 0.55;
    const tank = {
      r,
      length: stage.length,
      level: i,
      stripes: livery.stripes,
      frost: design.frost ?? 0,
      soot: i === 0 ? (design.soot ?? 0) : 0,
      skirt,
    };
    add(`${together}-tank`, together, y, ['tank', tank], (s, d) => {
      addTank(s, d, { ...tank, sheet });
    });
    const { legs } = design;
    if (i === 0 && legs !== undefined)
      add(`${together}-tank`, together, y, ['legs', r, stage.length, height, legs], (s) => {
        addFolded(s, r, stage.length, height, legs);
      });
    if (i === 0) addFins(design, r, stage.length, y, add);
    y += stage.length;
    const next = stages[i + 1];
    const above = clusters[i + 1];
    if (!next || !above) return;
    const wide = next.diameter / 2;
    const room = Math.max(above.height + r * 0.38 + 0.12, Math.abs(wide - r) * 3.2);
    lift += r * 0.38 + 0.45;
    const at = y;
    add(`${together}-ring`, together, at, ['ring', r, wide, room], (s, d) => {
      addInterstage(s, d, r, wide, room);
    });
    y += room;
    lift += above.height + 0.45;
  });

  const last = stages.at(-1);
  const r = (last?.diameter ?? 1.2) / 2;
  const dome = r * 0.38;
  lift += dome + 0.45;
  model.load.set(0, y + 0.4, 0);
  if (nose.kind === 'cone' || nose.kind === 'round') {
    const { kind } = nose;
    // The tank's round top reaches into the nose.
    add('nose', 'nose', y, [kind, r], (s, d) => {
      addNose(s, d, r, kind, livery);
    });
    y += noseLength(r, kind);
  } else if (nose.kind === 'capsule') {
    add('capsule', 'nose', y, ['capsule', r], (s, d) => {
      addCapsule(s, d, r);
    });
    y += capsuleHeight(r);
  } else {
    const wide = Math.max(r, (nose.diameter ?? r * 2) / 2);
    const length = nose.length ?? wide * 4.6;
    const line = fairingShape(r + 0.004, wide + 0.004, length);
    const { riders } = nose;
    const foot = y + dome * 0.9;
    const stand = r * 0.9;
    const frame = riders ? frameOf(stand, wide) : null;
    add('load', 'load', foot, ['load', r, nose.load, riders ? wide : 0], (s) => {
      addLoadStand(s, stand, nose.load ?? false, frame?.high);
      if (frame) addFrame(s, stand, wide);
    });
    riders?.forEach((who, i) => {
      if (who === null || !frame) return;
      const name = `rider-${String(i + 1)}`;
      add(name, 'load', foot + frame.y, ['rider', who, frame], (s) => {
        s.at(0, 0, frame.ring + 0.015, () => addRider(s, who, frame.size));
      });
      turns.set(name, PLACES[i] ?? 0);
    });
    for (const [name, side] of [
      ['fairing-a', 1],
      ['fairing-b', -1],
    ] as const) {
      add(name, name, y, ['fairing', line], (s, d) => {
        addFairingHalf(s, d, line, livery);
      });
      const work = works.get(name);
      const turn = 1.75 + (side < 0 ? Math.PI : 0);
      work?.away.set(Math.sin(turn) * wide * 1.6, lift + 0.3, Math.cos(turn) * wide * 1.6);
      turns.set(name, turn);
    }
    y += length;
  }
  model.height = y;

  if (boosters && boosters.count > 0 && stages[0]) {
    const core = stages[0].diameter / 2;
    const rb = boosters.across === undefined ? Math.min(0.62, core * 0.56) : boosters.across / 2;
    const length =
      boosters.length === undefined
        ? Math.max(rb * 6, stages[0].length * 0.86)
        : boosters.length - rb * 1.45;
    const gap = 0.12;
    const soot = design.soot ?? 0;
    const { hull, letters } = cook(
      {
        recipe: `${detail} ${paint} booster ${JSON.stringify([rb, length, gap, soot])}`,
        steps: [
          (s, d) => {
            addBooster(s, d, { r: rb, length, gap, livery, sheet, soot });
          },
        ],
      },
      0.02,
    );
    const foot = Math.max(rb * 1.45 + 0.05, firstY * 0.75);
    const start = boosters.count === 2 ? Math.PI / 2 : Math.PI / 4;
    const like = `booster ${JSON.stringify([rb, length, boosters.count])}`;
    for (let i = 0; i < boosters.count; i++) {
      const turn = start + (i / boosters.count) * Math.PI * 2;
      const way = new Vector3(Math.sin(turn), 0, Math.cos(turn));
      const key = `booster-${String(i + 1)}`;
      const home = way
        .clone()
        .multiplyScalar(core + rb + gap)
        .setY(foot);
      const away = way
        .clone()
        .multiplyScalar(core * 0.8 + 0.5)
        .setY(0.55);
      const meshes = [mesh(hull, kit.surface)];
      if (letters) meshes.push(mesh(letters, lettering));
      place(model, key, like, home, away, meshes, turn);
      model.nozzles.push({ piece: key, at: new Vector3(0, -rb * 1.45, 0), r: rb * 0.68 });
    }
  }

  for (const [key, work] of works) {
    const turn = finTurn(design, key);
    if (turn !== null)
      work.away.add(new Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(0.7));
  }
  for (const [key, work] of works) {
    const { home, away } = work;
    const { hull, letters } = cook(work, far ? 0.05 : 0.016);
    const meshes: Mesh[] = [mesh(hull, kit.surface)];
    const engines = clustersOf.get(key);
    if (engines) meshes.push(engines);
    if (letters) meshes.push(mesh(letters, lettering));
    const level = Number(/^stage-(\d)-engines/.exec(key)?.[1] ?? 0);
    const engine = level > 0 ? JSON.stringify(stages[level - 1]) : '';
    const like = `${work.recipe.replace(detail, '')} ${engine.replace(/"length":[^,]*,/, '')}`;
    place(model, key, like, home, away, meshes, turns.get(key) ?? 0);
  }
  return model;
}

type Add = (
  key: string,
  together: string,
  y: number,
  /** What decides how it looks, besides the livery. */
  recipe: unknown,
  make: (s: Shape, d: DecalShape) => void,
) => void;

/** The direction of a fin by the name of its piece, or null for anything else. */
export function finTurn({ boosters }: RocketDesign, key: string): number | null {
  const number = /^(?:fin|steering)-(\d)$/.exec(key)?.[1];
  // Two boosters stand left and right, four stand between the fins.
  const from = boosters && boosters.count > 2 ? 0 : Math.PI / 4;
  return number ? from + ((Number(number) - 1) * Math.PI) / 2 : null;
}

function addFins(design: RocketDesign, r: number, length: number, y: number, add: Add): void {
  const { fins, livery } = design;
  if (fins === 'none') return;
  for (let i = 0; i < 4; i++) {
    const turn = finTurn(design, `fin-${String(i + 1)}`) ?? 0;
    if (fins !== 'steering')
      add(`fin-${String(i + 1)}`, 'stage-1', y - 0.12, ['fin', r, turn], (s) => {
        s.turned(turn, () => {
          addFin(s, r + 0.02, Math.min(1.25, r * 1.05), livery);
        });
      });
    if (fins !== 'fixed')
      add(`steering-${String(i + 1)}`, 'stage-1', y + length - 0.62, ['steering', r, turn], (s) => {
        s.turned(turn, () => {
          addSteeringFin(s, r, 0.7 + r * 0.4);
        });
      });
  }
}

function mesh(geometry: BufferGeometry, material: Material): Mesh {
  const one = new Mesh(geometry, material);
  one.castShadow = one.receiveShadow = !material.transparent;
  if (material.transparent) one.receiveShadow = true;
  return one;
}

function place(
  model: RocketModel,
  key: string,
  like: string,
  home: Vector3,
  away: Vector3,
  meshes: readonly Mesh[],
  turn: number,
): void {
  const group = new Group();
  group.name = key;
  group.position.copy(home);
  group.rotation.y = turn;
  group.add(...meshes);
  model.add(group);
  model.pieces.set(key, { key, like, group, home, away });
}
