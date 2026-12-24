import {
  type BufferGeometry,
  InstancedMesh,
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
import { type Piece, RocketKit, type RocketModel } from '../buildRocket.ts';
import type { RocketDesign } from '../design.ts';
import { castSimply } from '../shadow.ts';
import { Bay, STAND } from './Bay.ts';

/** What the player can point at. */
export type PartName = 'nose' | 'tank' | 'engine' | 'fins';
export const PART_NAMES: readonly PartName[] = ['nose', 'tank', 'fins', 'engine'];

/** The name looks at the player, a little to the side. */
const FRONT = -0.42;
const SKY = 0x5cc0ff;
/** Free space over the tip and under the foot, m. */
const ABOVE = 0.45;
const BELOW = 0.5;
/** Nothing is shown larger than this, m in the height of the free space. */
const CLOSEST = 4.9;
const TICK = 1 / 120;

/** The way that a part comes from, and by which it leaves again. */
const COMES_FROM: Readonly<Record<PartName, number>> = {
  nose: 1.5,
  tank: 1.3,
  engine: -0.95,
  fins: 0.95,
};
/** When each part comes in while the hall opens, s. */
const FIRST: Readonly<Record<PartName, number>> = { engine: 0.1, tank: 0.3, nose: 0.55, fins: 0.8 };

const partOf = (key: string): PartName =>
  key === 'nose' || key.startsWith('fairing') || key === 'load'
    ? 'nose'
    : key.startsWith('fin') || key.startsWith('steering')
      ? 'fins'
      : key.endsWith('engines')
        ? 'engine'
        : 'tank';

/** One piece of the rocket, on its way to its place or away from it. */
interface Placed {
  readonly part: PartName;
  readonly piece: Piece;
  /** How far it is from its place, along its own way: up and down, or outwards for fins. */
  off: number;
  speed: number;
  wait: number;
  seated: boolean;
}
interface Leaving {
  readonly part: PartName;
  readonly piece: Piece;
  readonly model: RocketModel;
  off: number;
  speed: number;
}

/** The hall in which the player puts a rocket together. It grows and snaps with every change. */
export class RocketHall implements Room {
  on = false;
  readonly camera = new PerspectiveCamera(30, 1.8, 1, 60);
  /** A part has reached its place. */
  onSeat: (part: PartName) => void = () => undefined;
  /** A click on a part, or beside everything. */
  onPick: (part: PartName | null) => void = () => undefined;
  /** After every picture, for names that follow the parts. */
  onFrame: () => void = () => undefined;

  readonly #kit: RocketKit;
  readonly #bay = new Bay();
  readonly #bits = new Bits();
  readonly #placed = new Map<string, Placed>();
  readonly #leaving: Leaving[] = [];
  #model: RocketModel | null = null;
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
  #chosen: PartName | null = null;
  #glow = 0;
  #hovered: PartName | null = null;
  readonly #skins = new Map<string, Mesh[]>();
  #ghosts: Object3D[] = [];
  /** The part that softly calls for a look. */
  #calling: PartName | null = null;
  /** Shows in blue where fins would go. */
  wished = false;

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
      kit.build(design).dispose();
      await pause();
    }
    const [first] = all;
    if (first) {
      hall.show({ ...first, fins: 'fixed' }, 'still');
      hall.choose('engine');
      hall.wished = true;
      hall.#makeGhosts();
      hall.#hovered = 'tank';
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

  clear(): void {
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
    this.#chosen = this.#hovered = this.#calling = null;
    this.wished = false;
  }

  /** Brings the rocket up to date. `first` lets every part come in one after the other. */
  show(design: RocketDesign, how: 'still' | 'first' | 'change' = 'change'): void {
    const said = JSON.stringify(design);
    if (said === this.#said) return;
    this.#said = said;
    const old = this.#model;
    const model = this.#kit.build(design);
    this.#model = model;
    // Fins are flat, and only a few corners anyway.
    for (const [key, { group }] of model.pieces) if (partOf(key) !== 'fins') castSimply(group);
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
      const { part } = placed;
      placed.piece.group.removeFromParent();
      // A tank only changes its length, and everything else that stays the same just stays.
      const same = next !== undefined && (part === 'tank' || sameShape(next, placed.piece));
      if (!same && old && how === 'change') {
        for (const one of placed.piece.group.children)
          if (one.userData['skin']) one.visible = false;
        this.#leaving.push({ part, piece: placed.piece, model: old, off: placed.off, speed: 0 });
        this.#bay.table.add(placed.piece.group);
      }
      if (!same) this.#placed.delete(key);
      else this.#placed.set(key, { ...placed, piece: next });
    }
    for (const [key, piece] of model.pieces) {
      const part = partOf(key);
      this.#bay.table.add(piece.group);
      if (this.#placed.has(key)) continue;
      this.#placed.set(key, {
        part,
        piece,
        off: how === 'still' ? 0 : COMES_FROM[part],
        speed: 0,
        wait: how === 'first' ? FIRST[part] : 0,
        seated: how === 'still',
      });
    }
    if (old && !this.#leaving.some((one) => one.model === old)) old.dispose();
    this.#makeGhosts();
  }

  /** The chosen part shines up once in blue. */
  choose(part: PartName | null): void {
    if (part === this.#chosen) return;
    this.#chosen = part;
    this.#glow = part ? 1 : 0;
    this.#dress();
  }

  /** The part that a name on the page points at. */
  point(part: PartName | null): void {
    if (part === this.#hovered) return;
    this.#hovered = part;
    this.#dress();
  }

  /** This part goes on shining until the player looks at it. */
  call(part: PartName | null): void {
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

  setHour(hour: number): void {
    this.#bay.setHour(hour);
  }

  turn(by: number): void {
    this.#aim += by;
  }

  /** The right edge of a part, in pixels of the page. */
  screenOf(part: PartName): { x: number; y: number } {
    const [low, high] = this.#spanOf(part);
    const r = this.#radius();
    const out =
      part === 'fins' ? r * 1.7 : part === 'nose' ? r * 0.75 : part === 'engine' ? r * 0.7 : r;
    return this.#pixelOf(out, part === 'nose' ? low + (high - low) * 0.4 : (low + high) / 2);
  }

  #pixelOf(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.#size;
    const { x: cx, y: cy, high } = this.#view;
    const scale = height / high;
    return { x: width / 2 + (x - cx) * scale, y: height / 2 - (y - cy) * scale };
  }

  #radius(): number {
    return (this.#design?.stages[0]?.diameter ?? 1.2) / 2;
  }

  /** From where to where a part reaches over the floor, m. */
  #spanOf(part: PartName): readonly [low: number, high: number] {
    const foot = STAND + (this.#model?.pieces.get('stage-1-tank')?.home.y ?? 0.9);
    const top = foot + this.#lengths.reduce((sum, { now }) => sum + now, 0) + this.#between();
    const first = this.#lengths[0]?.now ?? 1;
    switch (part) {
      case 'engine':
        return [STAND - 0.1, foot - 0.16];
      case 'tank':
        return [foot - 0.16, foot + first];
      case 'nose':
        return [top, STAND + this.#height()];
      case 'fins':
        return [foot - 0.4, foot + Math.min(0.75, first)];
    }
  }

  /** Everything between the tanks: the rings that hold stages together. */
  #between(): number {
    const { stages = [] } = this.#design ?? {};
    const nose = [...(this.#model?.pieces.values() ?? [])].find(
      ({ key }) => partOf(key) === 'nose',
    );
    const foot = this.#model?.pieces.get('stage-1-tank')?.home.y ?? 0;
    return nose ? nose.home.y - foot - stages.reduce((sum, { length }) => sum + length, 0) : 0;
  }

  /** How tall the rocket is drawn now. */
  #height(): number {
    const more = this.#lengths.reduce((sum, { now, aim }) => sum + now - aim, 0);
    return (this.#model?.height ?? 4) + more + 0.25;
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
    const r = this.#radius();
    const within = (part: PartName) => {
      const [low, top] = this.#spanOf(part);
      return y >= low && y <= top;
    };
    if (x > r && x < r * 2.1 && within('fins')) return 'fins';
    if (x > r + 0.12) return null;
    return (['nose', 'tank', 'engine'] as const).find(within) ?? null;
  }

  // One picture.

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#size = { width, height };
    this.#frame(seconds);
    this.#bits.update(seconds, screen.drawn(false)[1]);
    const { key, scene } = this.#bay;
    if (this.#moving > 0) {
      this.#moving -= seconds;
      key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
    }
    const exposure = gl.toneMappingExposure;
    gl.toneMappingExposure = 0.92;
    screen.begin(gl, false);
    gl.render(scene, this.camera);
    screen.end(gl);
    gl.toneMappingExposure = exposure;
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
        this.#sparkle(
          STAND +
            (this.#model?.pieces.get(`stage-${String(i + 1)}-tank`)?.home.y ?? 0) +
            length.aim,
          26,
        );
        this.onSeat('tank');
      }
    }
    for (const one of this.#placed.values()) {
      if (one.wait > 0) {
        one.wait -= dt;
        continue;
      }
      one.speed = (one.speed - one.off * 210 * dt) * Math.exp(-19 * dt);
      one.off += one.speed * dt;
      if (Math.abs(one.off) > 0.002) this.#move(0.15);
      if (one.seated || Math.abs(one.off) > 0.03) continue;
      one.seated = true;
      // Four fins lock in together and make one sound.
      if (one.part !== 'fins' || one.piece.key.endsWith('1')) {
        this.#seat(one.part);
        this.onSeat(one.part);
      }
    }
    for (let i = this.#leaving.length - 1; i >= 0; i--) {
      const one = this.#leaving[i];
      if (!one) continue;
      const way = Math.sign(COMES_FROM[one.part]);
      one.speed += way * 11 * dt;
      one.off += one.speed * dt;
      this.#move(0.15);
      if (Math.abs(one.off) < 1.15) continue;
      one.piece.group.removeFromParent();
      this.#leaving.splice(i, 1);
      if (!this.#leaving.some(({ model }) => model === one.model) && one.model !== this.#model)
        one.model.dispose();
    }
  }

  #seat(part: PartName): void {
    const [low, high] = this.#spanOf(part);
    if (part === 'fins') {
      const r = this.#radius();
      for (const side of [-1, 1])
        this.#bits.sparks(new Vector3(side * r, (low + high) / 2, r), 14, 2);
    } else this.#sparkle(part === 'engine' ? high : low, part === 'engine' ? 18 : 24);
  }

  /** Sparks all around a joint, on the side that can be seen. */
  #sparkle(y: number, count: number): void {
    const r = this.#radius() + 0.05;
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
    for (const { part, piece, off, wait } of this.#placed.values()) {
      this.#put(part, piece, off, true);
      piece.group.visible = wait <= 0 || off === 0;
    }
    for (const { part, piece, off } of this.#leaving) {
      this.#put(part, piece, off, false);
      piece.group.scale.setScalar(Math.max(0.02, 1 - Math.abs(off) * 0.75));
    }
    const rim = this.#model?.pieces.get('stage-1-tank');
    const box = rim && firstMesh(rim.group)?.geometry;
    if (rim && box) {
      if (!box.boundingBox) box.computeBoundingBox();
      this.#bay.hold(
        this.#radius() + 0.03,
        STAND + rim.home.y + (box.boundingBox?.min.y ?? 0) + 0.03,
      );
    }
    this.#bay.reach(STAND + this.#height());
  }

  #put(part: PartName, { key, group, home }: Piece, off: number, stays: boolean): void {
    group.position.copy(home);
    group.position.y += STAND;
    const stage = Number(/^stage-(\d)/.exec(key)?.[1] ?? 0) - 1;
    // Everything above a tank rides on it while its length changes.
    const below =
      part === 'nose'
        ? this.#lengths.length
        : Math.max(0, key.endsWith('ring') ? stage + 1 : stage);
    if (stays)
      for (let i = 0; i < below; i++) {
        const length = this.#lengths[i];
        if (length) group.position.y += length.now - length.aim;
      }
    if (part === 'fins') {
      const turn = Math.PI / 4 + (Number(key.at(-1)) - 1) * (Math.PI / 2);
      group.position.x += Math.sin(turn) * off;
      group.position.z += Math.cos(turn) * off;
    } else group.position.y += off;
    if (part !== 'tank' || !key.endsWith('tank')) return;
    const length = this.#lengths[stage];
    if (stays && length) group.scale.y = length.now / length.aim;
  }

  /** The whole rocket always stands in the space that the panels leave free. */
  #look(seconds: number): void {
    const { width, height } = this.#size;
    const { left, right, top, below } = this.#covered;
    const free = Math.max(80, height - top - below);
    const wide = Math.max(80, width - left - right);
    const tall = this.#lengths.reduce((sum, { now, aim }) => sum + aim - now, 0) + this.#height();
    const need = Math.max(CLOSEST, STAND + tall + ABOVE + BELOW);
    const high = Math.max(need / free, 3 / wide) * height;
    const scale = high / Math.max(1, height);
    const x = (width / 2 - (left + wide / 2)) * scale;
    const y = -BELOW - below * scale + high / 2;
    const ease = this.#jump || seconds === 0 ? 1 : 1 - Math.exp(-seconds * 5);
    this.#jump = false;
    const view = this.#view;
    view.x += (x - view.x) * ease;
    view.y += (y - view.y) * ease;
    view.high += (high - view.high) * ease;
    this.#bay.frame(
      this.camera,
      view.x,
      view.y,
      (view.high * width) / Math.max(1, height),
      view.high,
    );
  }

  // Blue skins.

  #dress(): void {
    for (const [key, { part, piece }] of this.#placed) {
      const wanted =
        part === this.#hovered
          ? this.#hover
          : part === this.#chosen && this.#glow > 0
            ? this.#skin
            : part === this.#calling && part !== this.#chosen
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
    const model = this.#kit.build({ ...design, fins: 'fixed' });
    for (const [key, { group, home }] of model.pieces) {
      if (partOf(key) !== 'fins') continue;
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

const firstMesh = (group: Object3D): Mesh | undefined =>
  group.children.find((one): one is Mesh => one instanceof Mesh);

/** Pieces from the same recipe share their mesh. */
function sameShape(a: Piece, b: Piece): boolean {
  const [one, two] = [a, b].map(({ group }) =>
    group.children
      .filter(({ userData }) => !userData['skin'])
      .map((child) => {
        const count = child instanceof InstancedMesh ? child.count : 1;
        return `${(child as Mesh).geometry.uuid} ${String(count)}`;
      }),
  );
  return one?.join() === two?.join();
}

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
