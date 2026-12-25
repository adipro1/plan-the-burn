import {
  type BufferGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Room } from '../../land/LandStage.ts';
import type { Screen } from '../../land/Screen.ts';
import { Bits } from '../../workshop/Bits.ts';
import {
  type Detail,
  finTurn as turnOf,
  type Piece,
  RocketKit,
  type RocketModel,
} from '../buildRocket.ts';
import type { RocketDesign } from '../design.ts';
import type { Livery } from '../looks.ts';
import { castSimply } from '../shadow.ts';
import { frameOf, PLACES } from '../riders.ts';
import { Bay, EYE, STAND } from './Bay.ts';
import { photographRiders } from './portraits.ts';

/** What the player can point at. Stages count from 1, from the ground up. */
export type PartName =
  'nose' | 'fins' | 'boosters' | `tank-${number}` | `engine-${number}` | `rider-${number}`;
/** A whole stage can be pointed at too. */
export type PointName = PartName | `stage-${number}`;
/** The number in the name of a part, or 1. */
export const stageOf = (name: PointName): number => Number(/-(\d+)$/.exec(name)?.[1] ?? 1);

/** The name looks at the player, a little to the side. */
const FRONT = -0.42;
const SKY = 0x5cc0ff;
/** Free space over the tip and under the foot, m. */
const ABOVE = 0.45;
const BELOW = 0.5;
/** Nothing is shown larger than this, m in the height of the free space. */
const CLOSEST = 4.9;
const TICK = 1 / 120;

type Kind = 'nose' | 'fairing' | 'tank' | 'engine' | 'fins' | 'boosters' | 'rider';
/** The way that a part comes from, and by which it leaves again. */
const COMES_FROM: Readonly<Record<Kind, number>> = {
  nose: 1.5,
  fairing: 1.1,
  tank: 1.3,
  engine: -0.95,
  fins: 0.95,
  boosters: 1.6,
  rider: 1.1,
};
/** When each part comes in while the hall opens, s. */
const FIRST: Readonly<Record<Kind, number>> = {
  engine: 0.1,
  tank: 0.3,
  nose: 0.55,
  fairing: 0.75,
  fins: 0.8,
  boosters: 0.8,
  rider: 1,
};
/** Seconds between the stages while the hall opens. */
const NEXT_STAGE = 0.22;
/** A whole stage hangs on the crane and comes from the side, m. */
const CRANE = 3.4;
/** How far the shell stands open while the player looks at the load, as a share of its radius. */
const OPEN = 0.95;
/** The same while strangers look for a seat, so that nothing stands in front of their places. */
const WIDE_OPEN = 1.95;
/**
 * Up there the picture shows at least so much, in sizes of one little satellite, and this share of
 * it lies below their middle.
 */
const UP_THERE = { high: 4.7, wide: 7.5, below: 0.36 } as const;

const kindOf = (key: string): Kind =>
  key === 'nose' || key === 'load' || key === 'capsule'
    ? 'nose'
    : key.startsWith('rider')
      ? 'rider'
      : key.startsWith('fairing')
        ? 'fairing'
        : key.startsWith('booster')
          ? 'boosters'
          : key.startsWith('fin') || key.startsWith('steering')
            ? 'fins'
            : key.endsWith('engines')
              ? 'engine'
              : 'tank';
const levelOf = (key: string): number => Number(/^stage-(\d)/.exec(key)?.[1] ?? 1);
const partOf = (key: string): PartName => {
  const kind = kindOf(key);
  if (kind === 'fairing') return 'nose';
  if (kind === 'rider') return key as PartName;
  return kind === 'tank' || kind === 'engine' ? `${kind}-${levelOf(key)}` : kind;
};
const isAt = (part: PartName, wanted: PointName | null): boolean =>
  part === wanted ||
  (wanted !== null &&
    wanted.startsWith('stage') &&
    /^(tank|engine)/.test(part) &&
    stageOf(part) === stageOf(wanted));

/** One piece of the rocket, on its way to its place or away from it. */
interface Placed {
  readonly part: PartName;
  readonly kind: Kind;
  readonly piece: Piece;
  /** It comes with its whole stage on the hook. */
  readonly crane: boolean;
  /** How far it is from its place, along its own way: up and down, or outwards. */
  off: number;
  speed: number;
  wait: number;
  seated: boolean;
  /** How far too high it stands, because the parts below it have changed, m. */
  high: number;
  sinks: number;
}
interface Leaving {
  readonly kind: Kind;
  readonly piece: Piece;
  readonly model: RocketModel;
  readonly crane: boolean;
  /** Where it stood, m over its foot. */
  readonly y: number;
  off: number;
  speed: number;
}

/** Which stage came or went between two rockets, if that is all that happened to the stages. */
function stageStep(old: RocketDesign, next: RocketDesign): { at: number; by: 1 | -1 } | null {
  const by = next.stages.length - old.stages.length;
  if (by !== 1 && by !== -1) return null;
  const [short, long] = by === 1 ? [old, next] : [next, old];
  const text = short.stages.map((one) => JSON.stringify(one));
  for (let at = long.stages.length - 1; at >= 0; at--) {
    const rest = long.stages.filter((_, i) => i !== at).map((one) => JSON.stringify(one));
    if (rest.join() === text.join()) return { at, by };
  }
  return null;
}

/** The hall in which the player puts a rocket together. It grows and snaps with every change. */
export class RocketHall implements Room {
  on = false;
  readonly camera = new PerspectiveCamera(30, 1.8, 1, 60);
  /** A part has reached its place. */
  onSeat: (part: PartName) => void = () => undefined;
  /** Something that will be needed soon. It is made while nothing moves. */
  readonly #soon: RocketDesign[] = [];
  #rests = 0;
  /** Where the hook hangs, or null while it is not needed. */
  #hook: { y: number; way: number; r: number } | null = null;
  /** A click on a part, or beside everything. */
  onPick: (part: PartName | null) => void = () => undefined;
  /** After every picture, for names that follow the parts. */
  onFrame: () => void = () => undefined;
  /** Pictures of the hall so far, so that a page can wait for the first ones. */
  pictures = 0;

  readonly #kit: RocketKit;
  readonly #bay = new Bay();
  readonly #bits = new Bits();
  readonly #placed = new Map<string, Placed>();
  readonly #leaving: Leaving[] = [];
  #model: RocketModel | null = null;
  #parked: RocketModel | null = null;
  #design: RocketDesign | null = null;
  #said = '';
  /** Length of each tank as it is drawn now, with its speed, and as it should be. */
  readonly #lengths: { now: number; speed: number; aim: number; seated: boolean }[] = [];
  #turn = FRONT;
  #aim = FRONT;
  #clock = 0;
  #moving = 1;
  #size = { width: 1, height: 1 };
  readonly #covered = { left: 0, right: 0, top: 0, below: 0 };
  /** The window of the camera: its middle and its height, m. */
  readonly #view = { x: 0, y: 3, high: 7 };
  #jump = true;
  // Blue skins over the parts.
  readonly #skin = ghost(0);
  readonly #hover = ghost(0);
  readonly #wish = ghost(0);
  #chosen: PointName | null = null;
  #glow = 0;
  #hovered: PointName | null = null;
  readonly #skins = new Map<string, Mesh[]>();
  #ghosts: Object3D[] = [];
  /** The part that softly calls for a look. */
  #calling: PointName | null = null;
  /** Shows in blue where fins would go. */
  wished = false;
  /** The player is up at the nose, where strangers get their seats. */
  #upThere = false;
  #eye: number = EYE.height;

  private constructor(kit: RocketKit) {
    this.#kit = kit;
  }

  /** Loads the hall and draws every rocket once out of sight that `all` can bring. */
  static async load(
    gl: WebGLRenderer,
    screen: Screen,
    all: readonly RocketDesign[],
  ): Promise<RocketHall> {
    const kit = await RocketKit.load();
    const hall = new RocketHall(kit);
    await Promise.all([hall.#bay.load(gl), document.fonts.load("800 60px 'Archivo'")]);
    hall.#bay.scene.add(hall.#bits.points);
    // Each piece is cooked once. The page may draw in between.
    for (const design of all) {
      kit.build(design, detailOf(design)).dispose();
      await pause();
    }
    const [first] = all;
    if (first) {
      hall.show({ ...first, fins: 'fixed' }, 'still');
      hall.choose('engine-1');
      hall.wished = true;
      hall.#makeGhosts();
      hall.#hovered = 'tank-1';
      hall.#bits.sparks(new Vector3(0, 1, 0), 4);
      hall.#frame(0.02);
      const { key, scene } = hall.#bay;
      key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
      screen.begin(gl, false);
      await gl.compileAsync(scene, hall.camera);
      screen.begin(gl, false);
      gl.render(scene, hall.camera);
      gl.setRenderTarget(null);
    }
    hall.clear();
    return hall;
  }

  /** A black first stage that waits beside the new rocket, or nothing. */
  park(design: RocketDesign | null): void {
    this.#parked?.removeFromParent();
    this.#parked?.dispose();
    this.#parked = null;
    if (design) {
      const model = this.#kit.build({ ...design, boosters: null, fins: 'none', soot: 1 }, 'hall');
      for (const { key, group } of model.pieces.values())
        if (!key.startsWith('stage-1') || key.endsWith('ring')) group.removeFromParent();
        else castSimply(group);
      const r = (design.stages[0]?.diameter ?? 1.2) / 2;
      // Behind the new one, on the side where the panels leave room.
      model.position.set(-r * 2 - 2.4, 0.12, -r - 2.6);
      model.rotation.y = -0.6;
      this.#parked = model;
      this.#bay.scene.add(model);
    }
    this.#move(0.2);
  }

  clear(): void {
    this.park(null);
    for (const { piece } of [...this.#placed.values(), ...this.#leaving])
      piece.group.removeFromParent();
    this.#placed.clear();
    this.#leaving.length = 0;
    this.#skins.clear();
    this.#ghosts = [];
    this.#bay.table.children
      .filter((one) => one.userData['ghost'])
      .forEach((one) => one.removeFromParent());
    this.#model?.dispose();
    this.#model = this.#design = null;
    this.#said = '';
    this.#lengths.length = 0;
    this.#turn = this.#aim = FRONT;
    this.#jump = true;
    this.#soon.length = 0;
    this.#hook = null;
    this.#bay.hang(null);
    this.#chosen = this.#hovered = this.#calling = null;
    this.wished = false;
    this.#upThere = false;
  }

  /** Brings the rocket up to date. `first` lets every part come in one after the other. */
  show(design: RocketDesign, how: 'still' | 'first' | 'change' = 'change'): void {
    const said = JSON.stringify(design);
    if (said === this.#said) return;
    this.#said = said;
    const old = this.#model;
    const step = how === 'change' && this.#design ? stageStep(this.#design, design) : null;
    const model = this.#kit.build(design, detailOf(design));
    // Fins are flat, and only a few corners anyway.
    for (const [key, { group }] of model.pieces) if (kindOf(key) !== 'fins') castSimply(group);
    /** How high everything stood until now. */
    const stood = new Map<string, number>();
    for (const [key, { piece, high }] of this.#placed)
      stood.set(key, piece.home.y + high + this.#stretch(key));
    if (step) this.#renumber(step, stood, old, design.stages[step.at] ?? { length: 1 });
    this.#model = model;
    this.#design = design;
    this.#moving = 1.2;
    design.stages.forEach(({ length }, i) => {
      const known = this.#lengths[i];
      if (!known) this.#lengths[i] = { now: length, speed: 0, aim: length, seated: true };
      else if (known.aim !== length) {
        known.aim = length;
        known.seated = false;
      }
      if (how === 'still') Object.assign(this.#lengths[i] ?? {}, { now: length, speed: 0 });
    });
    this.#lengths.length = design.stages.length;
    this.#skins.clear();
    for (const [key, placed] of this.#placed) {
      const next = model.pieces.get(key);
      const { kind } = placed;
      placed.piece.group.removeFromParent();
      // A tank only changes its length, and everything else that stays the same just stays.
      const tank = next !== undefined && kind === 'tank' && sameWidth(next, placed.piece);
      const same = next !== undefined && (tank || sameShape(next, placed.piece));
      if (!same) {
        if (old && how === 'change') {
          // The ring between two stages goes with the upper one.
          const ring = step?.by === -1 && key.endsWith('ring');
          this.#leave(placed, old, stood.get(key) ?? 0, ring);
        }
        this.#placed.delete(key);
        continue;
      }
      const high = how === 'change' ? (stood.get(key) ?? 0) - next.home.y - this.#stretch(key) : 0;
      this.#placed.set(key, { ...placed, piece: next, high });
    }
    const size = this.#grand();
    for (const [key, piece] of model.pieces) {
      const kind = kindOf(key);
      this.#bay.table.add(piece.group);
      if (this.#placed.has(key)) continue;
      const crane =
        step?.by === 1 &&
        (key.startsWith(`stage-${String(step.at + 1)}`) || key === `stage-${String(step.at)}-ring`);
      const level = kind === 'tank' || kind === 'engine' ? levelOf(key) - 1 : 0;
      const late = kind === 'fairing' && key.endsWith('b') ? 0.05 : 0;
      const after = (design.stages.length - 1) * NEXT_STAGE;
      this.#placed.set(key, {
        part: partOf(key),
        kind,
        piece,
        crane,
        off: how === 'still' ? 0 : crane ? CRANE * size : COMES_FROM[kind] * size,
        speed: 0,
        wait:
          how === 'first'
            ? FIRST[kind] +
              late +
              (kind === 'tank' || kind === 'engine' ? level * NEXT_STAGE : after)
            : crane
              ? 0.1
              : 0,
        seated: how === 'still',
        high: 0,
        sinks: 0,
      });
    }
    if (old && !this.#leaving.some((one) => one.model === old)) old.dispose();
    this.#makeGhosts();
  }

  /** A stage came or went, so the ones above it get other numbers. */
  #renumber(
    { at, by }: { at: number; by: 1 | -1 },
    stood: Map<string, number>,
    old: RocketModel | null,
    came: { readonly length: number },
  ): void {
    const moved: [string, Placed][] = [];
    const heights: [string, number][] = [];
    for (const [key, placed] of this.#placed) {
      const level = levelOf(key) - 1;
      if (!key.startsWith('stage') || level < at) continue;
      this.#placed.delete(key);
      const y = stood.get(key) ?? 0;
      stood.delete(key);
      if (by === -1 && level === at) {
        placed.piece.group.removeFromParent();
        if (old) this.#leave(placed, old, y, true);
        continue;
      }
      const next = key.replace(/\d/, String(level + 1 + by));
      moved.push([next, { ...placed, part: partOf(next) }]);
      heights.push([next, y]);
    }
    for (const [key, placed] of moved) this.#placed.set(key, placed);
    for (const [key, y] of heights) stood.set(key, y);
    if (by === -1) this.#lengths.splice(at, 1);
    else {
      const { length } = came;
      this.#lengths.splice(at, 0, { now: length, speed: 0, aim: length, seated: true });
    }
  }

  #leave({ kind, piece, off }: Placed, model: RocketModel, y: number, crane: boolean): void {
    for (const one of piece.group.children) if (one.userData['skin']) one.visible = false;
    this.#leaving.push({ kind, piece, model, crane, y, off: crane ? 0.02 : off, speed: 0 });
    this.#bay.table.add(piece.group);
  }

  /** How much longer everything below a piece is now than it will be. */
  #stretch(key: string): number {
    const level = key.startsWith('stage')
      ? levelOf(key) - (key.endsWith('ring') ? 0 : 1)
      : /^(fin-|booster|steering)/.test(key)
        ? 0
        : this.#lengths.length;
    let more = 0;
    for (let i = 0; i < level; i++) {
      const length = this.#lengths[i];
      if (length) more += length.now - length.aim;
    }
    return more;
  }

  /** Ways grow with the size of the rocket, but less than the rocket itself. */
  #grand(): number {
    return Math.min(3.2, Math.max(1, (this.#model?.height ?? 4) / 7));
  }

  /** These may be asked for next. They are made one by one while nothing moves. */
  prepare(designs: readonly RocketDesign[]): void {
    this.#soon.splice(0, Infinity, ...designs);
  }

  /** The chosen part shines up once in blue. */
  choose(part: PointName | null): void {
    if (part === this.#chosen) return;
    this.#chosen = part;
    this.#glow = part ? 1 : 0;
    this.#dress();
  }

  /** The part that a name on the page points at. */
  point(part: PointName | null): void {
    if (part === this.#hovered) return;
    this.#hovered = part;
    this.#dress();
  }

  /** This part goes on shining until the player looks at it. */
  call(part: PointName | null): void {
    if (part === this.#calling) return;
    this.#calling = part;
    this.#dress();
  }

  /** The screen says what it wants to know and to show. */
  tell(orders: Partial<Pick<RocketHall, 'onSeat' | 'onPick' | 'onFrame' | 'wished'>>): void {
    Object.assign(this, orders);
  }

  cover(left: number, right: number, top: number, below: number): void {
    Object.assign(this.#covered, { left, right, top, below });
  }

  /** Goes up to the open nose, or back to the whole rocket. */
  visitNose(on: boolean): void {
    this.#upThere = on;
    this.#move(0.2);
  }

  /** The frame for strangers: its middle over the floor, and the size of what it holds, m. */
  #frameAt(): { y: number; ring: number; size: number } {
    const last = this.#design?.stages.at(-1)?.diameter ?? 1.2;
    const { ring, size, y } = frameOf((last / 2) * 0.9, this.#noseRadius());
    return { ring, size, y: STAND + (this.#model?.pieces.get('load')?.home.y ?? 0) + y };
  }

  /** Where the middle of a place for a stranger is, in pixels of the page. */
  placeOf(place: number): { x: number; y: number } {
    const { ring, size, y } = this.#frameAt();
    const turn = (PLACES[place] ?? 0) + this.#turn;
    return this.#pixelOf(Math.sin(turn) * (ring + size * 0.6), y - (Math.cos(turn) * size) / 9);
  }

  /** Pictures of the satellites of these strangers. */
  photograph(gl: WebGLRenderer, livery: Livery, who: readonly string[]): Map<string, string> {
    const pictures = photographRiders(gl, this.#bay, this.#kit, livery, who);
    this.#move(0.2);
    return pictures;
  }

  /** Everything is taken: sparks all around the open nose. */
  celebrate(): void {
    const [low, high] = this.#spanOf('nose');
    const r = this.#noseRadius() * 1.6;
    for (let i = 0; i < 9; i++) {
      const turn = -1.5 + (i / 8) * 3;
      this.#bits.sparks(
        new Vector3(Math.sin(turn) * r, low + (high - low) * 0.42, Math.cos(turn) * r),
        22,
        2.6,
      );
    }
  }

  setHour(hour: number): void {
    this.#bay.setHour(hour);
  }

  turn(by: number): void {
    this.#aim += by;
  }

  /** The right edge of a part, in pixels of the page. */
  screenOf(part: PointName): { x: number; y: number } {
    const [low, high] = this.#spanOf(part);
    const r = this.#radius(stageOf(part) - 1);
    const out =
      part === 'fins'
        ? r * 1.7
        : part === 'boosters'
          ? this.#reach()
          : part === 'nose'
            ? this.#noseRadius() * 0.75
            : part.startsWith('engine')
              ? r * 0.7
              : r;
    return this.#pixelOf(out, part === 'nose' ? low + (high - low) * 0.4 : (low + high) / 2);
  }

  #pixelOf(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.#size;
    const { x: cx, y: cy, high } = this.#view;
    const scale = height / high;
    return { x: width / 2 + (x - cx) * scale, y: height / 2 - (y - cy) * scale };
  }

  #radius(stage = 0): number {
    return (this.#design?.stages[stage]?.diameter ?? 1.2) / 2;
  }
  #noseRadius(): number {
    const { stages = [], nose } = this.#design ?? {};
    return Math.max(nose?.diameter ?? 0, stages.at(-1)?.diameter ?? 1.2) / 2;
  }
  /** Radius of everything around the axis of the lowest stage, m. */
  #reach(): number {
    const { boosters, fins } = this.#design ?? {};
    const r = this.#radius();
    if (boosters) return r + 0.12 + (boosters.across ?? r);
    return fins === 'none' ? r : r * 1.7;
  }

  /** Where the lower end of a piece is now, m over the floor. */
  #footOf(key: string): number {
    const placed = this.#placed.get(key);
    return STAND + (placed ? placed.piece.home.y + placed.high + this.#stretch(key) : 0.9);
  }

  /** From where to where a part reaches over the floor, m. */
  #spanOf(part: PointName): readonly [low: number, high: number] {
    const stage = stageOf(part);
    const foot = this.#footOf(`stage-${String(stage)}-tank`);
    const long = this.#lengths[stage - 1]?.now ?? 1;
    const hangs = this.#design?.stages[stage - 1]?.hangs ?? 0.9;
    if (part === 'nose')
      return [
        this.#footOf(this.#design?.nose.kind === 'fairing' ? 'fairing-a' : 'nose'),
        STAND + this.#height(),
      ];
    if (part === 'fins') return [foot - 0.4, foot + Math.min(0.75, long)];
    if (part === 'boosters') {
      const low = this.#footOf('booster-1');
      return [low, low + (this.#design?.boosters?.length ?? 4)];
    }
    if (part.startsWith('engine')) return [stage === 1 ? STAND - 0.1 : foot - hangs, foot - 0.16];
    if (part.startsWith('tank')) return [foot - 0.16, foot + long];
    return [stage === 1 ? STAND : foot - hangs, foot + long];
  }

  /** How tall the rocket is drawn now. */
  #height(): number {
    return (this.#model?.height ?? 4) + this.#stretch('nose') + 0.25;
  }

  /** Clicks and drags on the picture itself. */
  listen(canvas: HTMLCanvasElement, signal: AbortSignal): void {
    let down: { part: PartName | null; far: number } | null = null;
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (this.on) down = { part: this.#pick(event), far: 0 };
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (!this.on) return;
        if (!down) {
          const part = this.#pick(event);
          canvas.style.cursor = part ? 'pointer' : 'grab';
          this.point(part);
          return;
        }
        down.far += Math.abs(event.movementX) + Math.abs(event.movementY);
        if (down.far < 6) return;
        canvas.style.cursor = 'grabbing';
        this.point(null);
        this.turn(event.movementX * 0.008);
        this.#turn += event.movementX * 0.004;
      },
      { signal },
    );
    const up = (event: PointerEvent) => {
      const click = down && down.far < 6 ? down : null;
      down = null;
      if (click && this.on && event.type === 'pointerup') this.onPick(click.part);
    };
    canvas.addEventListener('pointerup', up, { signal });
    canvas.addEventListener('pointercancel', up, { signal });
    canvas.addEventListener('pointerleave', () => this.point(null), { signal });
  }

  /** The outline of the rocket is so simple that nobody has to ask every triangle. */
  #pick(event: PointerEvent): PartName | null {
    const { width, height } = this.#size;
    const { x: cx, y: cy, high } = this.#view;
    const scale = high / height;
    const x = Math.abs(cx + (event.offsetX - width / 2) * scale);
    const y = cy - (event.offsetY - height / 2) * scale;
    const within = (part: PartName) => {
      const [low, top] = this.#spanOf(part);
      return y >= low && y <= top;
    };
    const { stages = [], boosters, fins } = this.#design ?? {};
    const r = this.#radius();
    if (boosters && x > r && x < this.#reach() && within('boosters')) return 'boosters';
    if (x > r && x < r * 2.1 && (fins !== 'none' || this.wished) && within('fins')) return 'fins';
    if (within('nose')) return x < this.#noseRadius() + 0.12 ? 'nose' : null;
    for (let i = 0; i < stages.length; i++) {
      if (x > this.#radius(i) + 0.12) continue;
      const names = [`tank-${i + 1}`, `engine-${i + 1}`] as const;
      const found = names.find(within);
      if (found) return found;
    }
    return null;
  }

  // One picture.

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#size = { width, height };
    this.#frame(seconds);
    this.#bits.update(seconds, screen.drawn(false)[1]);
    const { key, scene } = this.#bay;
    if (this.#moving > 0) {
      this.#moving -= seconds;
      this.#rests = 0;
      key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
    }
    // A second of quiet is time to make what may come next, one rocket for a picture.
    this.#rests += seconds;
    if (this.#rests > 0.35 && this.#soon.length > 0) {
      const next = this.#soon.shift();
      if (next) this.#kit.build(next, detailOf(next)).dispose();
    }
    const exposure = gl.toneMappingExposure;
    gl.toneMappingExposure = 0.92;
    screen.begin(gl, false);
    gl.render(scene, this.camera);
    screen.end(gl);
    gl.toneMappingExposure = exposure;
    this.pictures += 1;
    this.onFrame();
  }

  #frame(seconds: number): void {
    this.#clock += seconds;
    const gap = this.#aim - this.#turn;
    this.#turn += gap * (1 - Math.exp(-seconds * 7));
    if (Math.abs(gap) > 0.002) this.#move(0.1);
    this.#bay.table.rotation.y = this.#turn;

    const steps = Math.min(16, Math.max(1, Math.ceil(seconds / TICK)));
    const step = seconds / steps;
    for (let i = 0; i < steps; i++) this.#spring(step);
    this.#place();
    this.#look(seconds);

    if (this.#glow > 0) {
      this.#glow = Math.max(0, this.#glow - seconds * 1.5);
      // A skin that nobody sees any more is not drawn either.
      if (this.#glow === 0) this.#dress();
    }
    this.#skin.opacity = 0.42 * this.#glow * this.#glow;
    this.#hover.opacity = 0.13;
    this.#wish.opacity = 0.24 + 0.14 * Math.sin(this.#clock * 4.2);
    for (const one of this.#ghosts) one.visible = this.wished;
  }

  #move(seconds: number): void {
    this.#moving = Math.max(this.#moving, seconds);
  }

  /** Stiff springs that swing over a little: the click of something heavy into its place. */
  #spring(dt: number): void {
    for (const [i, length] of this.#lengths.entries()) {
      const way = length.aim - length.now;
      // A long way takes a little longer than a short one, but never as long as its share.
      length.speed = (length.speed + way * 190 * dt) * Math.exp(-15 * dt);
      length.now += length.speed * dt;
      if (Math.abs(way) > 0.001) this.#move(0.15);
      if (!length.seated && Math.abs(way) < 0.03) {
        length.seated = true;
        this.#sparkle(this.#footOf(`stage-${String(i + 1)}-tank`) + length.aim, 26, i);
        this.onSeat(`tank-${i + 1}`);
      }
    }
    const size = this.#grand();
    // The shell stands open while the player looks at what is inside.
    const open =
      (this.#upThere ? WIDE_OPEN : this.#chosen === 'nose' ? OPEN : 0) * this.#noseRadius();
    for (const one of this.#placed.values()) {
      if (one.high !== 0) {
        one.sinks = (one.sinks - one.high * 170 * dt) * Math.exp(-17 * dt);
        one.high += one.sinks * dt;
        if (Math.abs(one.high) < 0.001 && Math.abs(one.sinks) < 0.01) one.high = one.sinks = 0;
        this.#move(0.15);
      }
      if (one.wait > 0) {
        one.wait -= dt;
        continue;
      }
      const rest = one.kind === 'fairing' ? open : 0;
      // What hangs on the crane comes slowly, and only the last bit is a click.
      const [pull, slow] = one.crane ? [62, 13.5] : [210, 19];
      one.speed = (one.speed - (one.off - rest) * pull * dt) * Math.exp(-slow * dt);
      one.off += one.speed * dt;
      if (Math.abs(one.off - rest) > 0.002) this.#move(0.15);
      if (one.seated || Math.abs(one.off - rest) > 0.03 * size) continue;
      one.seated = true;
      // Four fins lock in together and make one sound.
      const { key } = one.piece;
      const many = one.kind === 'fins' || one.kind === 'boosters';
      if (many ? key.endsWith('1') : key !== 'fairing-b' && !(one.crane && !key.endsWith('tank'))) {
        this.#seat(one.part);
        this.onSeat(one.part);
      }
    }
    for (let i = this.#leaving.length - 1; i >= 0; i--) {
      const one = this.#leaving[i];
      if (!one) continue;
      const way = Math.sign(COMES_FROM[one.kind]);
      one.speed += (one.crane ? 1 : way) * 11 * size * dt;
      one.off += one.speed * dt;
      this.#move(0.15);
      if (Math.abs(one.off) < (one.crane ? CRANE : 1.15) * size) continue;
      one.piece.group.removeFromParent();
      this.#leaving.splice(i, 1);
      if (!this.#leaving.some(({ model }) => model === one.model) && one.model !== this.#model)
        one.model.dispose();
    }
  }

  #seat(part: PartName): void {
    const [low, high] = this.#spanOf(part);
    const r = this.#radius();
    if (part.startsWith('rider')) {
      const turn = (PLACES[stageOf(part) - 1] ?? 0) + this.#turn;
      const way = this.#noseRadius() * 0.5;
      const y = this.#footOf(part);
      this.#bits.sparks(new Vector3(Math.sin(turn) * way, y, Math.cos(turn) * way), 26, 1.8);
    } else if (part === 'fins' || part === 'boosters') {
      for (const side of [-1, 1])
        this.#bits.sparks(new Vector3(side * r, (low + high) / 2, r), 14, 2);
    } else if (part.startsWith('engine')) this.#sparkle(high, 18, stageOf(part) - 1);
    else this.#sparkle(low, 24, part === 'nose' ? this.#lengths.length - 1 : stageOf(part) - 1);
  }

  /** Sparks all around a joint, on the side that can be seen. */
  #sparkle(y: number, count: number, stage: number): void {
    const r = this.#radius(stage) + 0.05;
    for (let i = 0; i < 5; i++) {
      const turn = ((i - 2) / 2) * 1.35;
      this.#bits.sparks(
        new Vector3(Math.sin(turn) * r, y, Math.cos(turn) * r),
        Math.ceil(count / 5),
        1.6,
      );
    }
  }

  /** Puts everything where the numbers say. */
  #place(): void {
    let hook: { x: number; y: number; r: number } | null = null;
    for (const one of this.#placed.values()) {
      const { piece, off, wait, kind, crane } = one;
      const y = piece.home.y + one.high + this.#stretch(piece.key);
      this.#put(kind, piece, off, y, crane);
      const level = this.#lengths[levelOf(piece.key) - 1];
      if (level && kind === 'tank' && piece.key.endsWith('tank'))
        piece.group.scale.y = level.now / level.aim;
      piece.group.visible = wait <= 0 || off === 0;
      if (crane && !one.seated && piece.key.endsWith('tank'))
        hook = {
          x: off,
          y: STAND + y + (level?.now ?? 1) + off * 0.16,
          r: this.#radius(levelOf(piece.key) - 1),
        };
    }
    for (const { kind, piece, off, y, crane } of this.#leaving) {
      this.#put(kind, piece, off, y, crane);
      const gone = Math.abs(off) / (crane ? CRANE : 1.15) / this.#grand();
      piece.group.scale.setScalar(Math.max(0.02, crane ? 1 - gone ** 4 : 1 - gone * 0.86));
    }
    this.#lift(hook);
    const rim = this.#model?.pieces.get('stage-1-tank');
    const box = rim && firstMesh(rim.group)?.geometry;
    const thick = Math.sqrt(this.#radius() / 0.6);
    if (rim && box) {
      if (!box.boundingBox) box.computeBoundingBox();
      this.#bay.hold(
        this.#radius() + 0.03,
        this.#footOf('stage-1-tank') + (box.boundingBox?.min.y ?? 0) + 0.03 * thick,
        thick,
        this.#design?.boosters?.count === 2,
      );
    }
    this.#bay.reach(STAND + this.#height());
  }

  /** The hook holds a stage until it clicks into its place, and then goes up. */
  #lift(at: { x: number; y: number; r: number } | null): void {
    if (at) this.#hook = { y: at.y, way: at.x, r: at.r };
    const hook = this.#hook;
    if (!hook) return;
    if (!at) {
      hook.y += 0.02 + (hook.y - STAND) * 0.012;
      if (hook.y > this.#view.y + this.#view.high) this.#hook = null;
      this.#move(0.05);
    }
    this.#bay.hang(this.#hook && new Vector3(SIDE.x * hook.way, hook.y, SIDE.z * hook.way), hook.r);
  }

  #put(kind: Kind, { group, home }: Piece, off: number, y: number, crane: boolean): void {
    group.position.set(home.x, STAND + y, home.z);
    if (crane) {
      // The crane stands in the hall and does not turn with the rocket.
      const way = SIDE_NOW.copy(SIDE).applyAxisAngle(UP, -this.#turn);
      group.position.addScaledVector(way, off);
      group.position.y += off * 0.16;
    } else if (kind === 'fins' || kind === 'boosters' || kind === 'fairing' || kind === 'rider') {
      const turn =
        kind === 'boosters'
          ? Math.atan2(home.x, home.z)
          : kind === 'fairing' || kind === 'rider'
            ? group.rotation.y
            : finTurn(this.#design, group.name);
      group.position.x += Math.sin(turn) * off;
      group.position.z += Math.cos(turn) * off;
    } else group.position.y += off;
  }

  /** The whole rocket always stands in the space that the panels leave free. */
  #look(seconds: number): void {
    const { width, height } = this.#size;
    const { left, right, top, below } = this.#covered;
    const free = Math.max(80, height - top - below);
    const wide = Math.max(80, width - left - right);
    const tall = (this.#model?.height ?? 4) + 0.25;
    // The floor in front of a tall rocket belongs to the picture, with whoever stands there.
    const floor = BELOW * Math.max(1, tall / 12);
    const need = Math.max(CLOSEST, STAND + tall * 1.02 + ABOVE + floor);
    const reach = this.#design?.boosters || tall > 7 ? this.#reach() * 2 + 4.2 : 3;
    // Up at the nose the frame with its three places counts, and the load that stands on it.
    const at = this.#frameAt();
    const seen = at.size * UP_THERE.high;
    const across = at.size * UP_THERE.wide;
    const high = this.#upThere
      ? Math.max(seen / free, across / wide) * height
      : Math.max(need / free, reach / wide) * height;
    const scale = high / Math.max(1, height);
    const x = (width / 2 - (left + wide / 2)) * scale;
    const foot = this.#upThere ? at.y - free * scale * UP_THERE.below : -floor;
    const y = foot - below * scale + high / 2;
    const eye = this.#upThere ? at.y + at.size * 2.6 : EYE.height;
    const ease = this.#jump || seconds === 0 ? 1 : 1 - Math.exp(-seconds * 5);
    this.#bay.carry(this.#reach() + 0.35, tall, this.#jump ? 0 : seconds);
    this.#jump = false;
    const view = this.#view;
    view.x += (x - view.x) * ease;
    view.y += (y - view.y) * ease;
    view.high += (high - view.high) * ease;
    this.#eye += (eye - this.#eye) * ease;
    this.#bay.frame(
      this.camera,
      view.x,
      view.y,
      (view.high * width) / Math.max(1, height),
      view.high,
      this.#eye,
    );
  }

  // Blue skins.

  #dress(): void {
    for (const [key, { part, piece }] of this.#placed) {
      const wanted = isAt(part, this.#hovered)
        ? this.#hover
        : isAt(part, this.#chosen) && this.#glow > 0
          ? this.#skin
          : isAt(part, this.#calling) && !isAt(part, this.#chosen)
            ? this.#wish
            : null;
      let skins = this.#skins.get(key);
      if (!skins && wanted) this.#skins.set(key, (skins = coat(piece.group)));
      for (const skin of skins ?? []) {
        skin.visible = wanted !== null;
        if (wanted) skin.material = wanted;
      }
    }
  }

  #makeGhosts(): void {
    for (const one of this.#ghosts) one.removeFromParent();
    this.#ghosts = [];
    this.#dress();
    const design = this.#design;
    if (!design || design.fins !== 'none') return;
    const model = this.#kit.build({ ...design, fins: 'fixed' }, detailOf(design));
    for (const [key, { group, home }] of model.pieces) {
      if (kindOf(key) !== 'fins') continue;
      group.position.copy(home).setY(home.y + STAND);
      group.traverse((one) => {
        if (!(one instanceof Mesh)) return;
        one.material = this.#wish;
        one.castShadow = one.receiveShadow = false;
      });
      group.userData['ghost'] = true;
      group.visible = this.wished;
      this.#ghosts.push(group);
      this.#bay.table.add(group);
    }
    model.dispose();
  }
}

const UP = new Vector3(0, 1, 0);
const detailOf = ({ stages, nose }: RocketDesign): Detail =>
  // Up at the nose the player is so near that every bolt counts.
  stages.length > 1 && !nose.riders ? 'hall' : 'workshop';
/** From where the crane brings a stage: from the left and a little from behind. */
const SIDE = new Vector3(-0.94, 0, -0.34);
const SIDE_NOW = new Vector3();
const finTurn = (design: RocketDesign | null, key: string): number =>
  (design && turnOf(design, key)) ?? Math.PI / 4;

/** Whether two tanks are only of different length. */
const sameWidth = (a: Piece, b: Piece): boolean => widthOf(a) === widthOf(b);
function widthOf({ key, group }: Piece): string {
  if (!key.endsWith('tank')) return key;
  const shape = firstMesh(group)?.geometry;
  if (shape && !shape.boundingBox) shape.computeBoundingBox();
  return (shape?.boundingBox?.max.x ?? 0).toFixed(1);
}

const firstMesh = (group: Object3D): Mesh | undefined =>
  group.children.find((one): one is Mesh => one instanceof Mesh);

const sameShape = (a: Piece, b: Piece): boolean => a.like === b.like;

/** A second skin over a piece, in the same places. */
function coat(group: Object3D): Mesh[] {
  const skins = group.children
    .filter(
      (one): one is Mesh<BufferGeometry, Material> =>
        one instanceof Mesh && !one.material.transparent,
    )
    .map((one) => {
      const skin = one.clone(false);
      skin.castShadow = skin.receiveShadow = false;
      skin.visible = false;
      skin.userData['skin'] = true;
      return skin;
    });
  if (skins.length) group.add(...skins);
  return skins;
}

const ghost = (opacity: number) =>
  new MeshBasicMaterial({
    color: SKY,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });

const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
