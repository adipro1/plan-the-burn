import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import type { CapsuleDesign } from '../../../../game/company/rocket/capsule.ts';
import { Yard } from '../../../moon/craft.ts';
import { RocketKit } from '../../../rocket/buildRocket.ts';
import { Bay } from '../../../rocket/hall/Bay.ts';
import type { Livery } from '../../../rocket/looks.ts';
import type { Room } from '../../LandStage.ts';
import type { Screen } from '../../Screen.ts';
import {
  type CapsulePiece,
  type CapsuleSize,
  hingeOf,
  piecesOf,
  sizeOfCapsule,
  towerTop,
} from './Capsule.ts';

/** The capsule stands so high over the floor, m, on a ring that holds its rim. */
const TABLE = 0.78;
const FRONT = -0.42;

interface Shown {
  readonly piece: CapsulePiece;
  readonly group: Group;
  /** How far it still is from its place, m, and how fast it comes. */
  off: number;
  speed: number;
  leaves: boolean;
}

/** From where each part comes, m: up, or towards the player. */
const COMES: Readonly<Record<CapsulePiece['name'], readonly [y: number, z: number]>> = {
  shield: [-0.5, 0],
  wall: [0, 0.4],
  door: [0, 0.7],
  lid: [0.8, 0],
  bags: [0.6, 0],
  inside: [0.3, 0],
  tower: [2.6, 0],
  service: [0, 0],
  wings: [0, 0],
};

/** The place in the hall where the crew capsule is put together. It opens, and every part clicks in. */
export class CapsuleRoom implements Room {
  on = false;
  readonly camera = new PerspectiveCamera(30, 1.8, 1, 60);
  /** A part has reached its place. */
  onSeat: (part: CapsulePiece['name']) => void = () => undefined;
  /** Somebody wants to know about both. The answer forgets them again. */
  hear({ seat, tap }: { seat: () => void; tap: () => void }): () => void {
    this.onSeat = seat;
    this.onTap = tap;
    return () => {
      this.onSeat = () => undefined;
      this.onTap = () => undefined;
    };
  }
  readonly #bay = new Bay();
  readonly #yard: Yard;
  readonly #made = new Map<string, Group>();
  readonly #shown = new Map<CapsulePiece['name'], Shown>();
  readonly #going: Shown[] = [];
  /** Everything over the shield. */
  readonly #stand = new Group();
  readonly #ring: Mesh;
  #size: CapsuleSize = sizeOfCapsule(1);
  #tower = true;
  #open = 0;
  #wish = 0;
  #turn = FRONT;
  #aim = FRONT;
  #covered = { left: 0, right: 0, top: 0, below: 0 };
  readonly #view = { x: 0, y: 2.4, high: 6 };
  #jump = true;
  #moving = 1;
  #last: CapsuleDesign | null = null;

  private constructor(kit: RocketKit, livery: Livery) {
    this.#yard = new Yard(kit.surface, livery);
    this.#ring = holder();
    this.#bay.table.clear();
    this.#bay.table.add(this.#ring, this.#stand);
  }

  static async load(
    gl: WebGLRenderer,
    screen: Screen,
    livery: Livery,
    design: CapsuleDesign,
  ): Promise<CapsuleRoom> {
    const kit = await RocketKit.load();
    const room = new CapsuleRoom(kit, livery);
    await Promise.all([room.#bay.load(gl), document.fonts.load("800 60px 'Archivo'")]);
    room.#bay.table.clear();
    room.#bay.table.add(room.#ring, room.#stand);
    for (const piece of piecesOf({ ...design, escape: true })) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      room.#group(piece);
    }
    room.show(design);
    room.#frame(0);
    screen.begin(gl, false);
    await gl.compileAsync(room.#bay.scene, room.camera);
    screen.begin(gl, false);
    gl.render(room.#bay.scene, room.camera);
    gl.setRenderTarget(null);
    return room;
  }

  /** Each shape is cooked once. */
  #group(piece: CapsulePiece): Group {
    const known = this.#made.get(piece.key);
    if (known) return known;
    const made = this.#yard.make(piece.make, 0.012);
    this.#made.set(piece.key, made);
    return made;
  }

  /** Shows this capsule. What is new flies to its place, and what is gone flies away. */
  show(design: CapsuleDesign): void {
    const first = this.#last === null;
    const larger = this.#last !== null && this.#last.seats !== design.seats;
    this.#last = design;
    this.#size = sizeOfCapsule(design.seats);
    this.#tower = design.escape;
    const wanted = piecesOf(design);
    for (const [name, shown] of this.#shown) {
      const same = wanted.find((piece) => piece.name === name);
      if (same?.key === shown.piece.key) continue;
      this.#shown.delete(name);
      // Only a tower is seen on its way out. Everything else is replaced in its place.
      if (name === 'tower' && !larger) this.#going.push({ ...shown, leaves: true, speed: 0 });
      else shown.group.removeFromParent();
    }
    for (const piece of wanted) {
      if (this.#shown.has(piece.name)) continue;
      const back = this.#going.findIndex((one) => one.piece.key === piece.key);
      const old = back >= 0 ? this.#going.splice(back, 1)[0] : undefined;
      const group = this.#group(piece);
      this.#stand.add(group);
      this.#shown.set(piece.name, {
        piece,
        group,
        off: old?.off ?? (first ? 0 : piece.name === 'tower' ? 1 : 0.35),
        speed: 0,
        leaves: false,
      });
    }
    this.#moving = 0.4;
  }

  /** Swings the front open and lifts the lid, or closes both. */
  open(on: boolean): void {
    this.#wish = on ? 1 : 0;
  }
  get isOpen(): boolean {
    return this.#wish === 1;
  }

  /** The pixels at each edge that lie under panels. */
  cover(covered: { left: number; right: number; top: number; below: number }): void {
    this.#covered = covered;
  }
  setHour(hour: number): void {
    this.#bay.setHour(hour);
  }
  turn(by: number): void {
    this.#aim += by;
  }

  /** A click on the capsule itself. */
  onTap: () => void = () => undefined;
  /** Drags turn it, and a click opens it. */
  listen(canvas: HTMLCanvasElement, signal: AbortSignal): void {
    let down = false;
    let far = 0;
    canvas.addEventListener('pointerdown', () => ((down = this.on), (far = 0)), { signal });
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (!this.on) return;
        canvas.style.cursor = down ? 'grabbing' : 'grab';
        if (!down) return;
        far += Math.abs(event.movementX) + Math.abs(event.movementY);
        if (far < 6) return;
        this.turn(event.movementX * 0.008);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerup',
      () => {
        if (down && far < 6 && this.on) this.onTap();
        down = false;
      },
      { signal },
    );
    canvas.addEventListener('pointercancel', () => (down = false), { signal });
  }

  /** What the last picture took, for the lab. */
  drawn = { calls: 0, triangles: 0 };

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#frame(seconds, width, height);
    const { key, scene } = this.#bay;
    if (this.#moving > 0) {
      this.#moving -= seconds;
      key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
    }
    const exposure = gl.toneMappingExposure;
    gl.toneMappingExposure = 0.92;
    screen.begin(gl, false);
    gl.render(scene, this.camera);
    this.drawn = { calls: gl.info.render.calls, triangles: gl.info.render.triangles };
    screen.end(gl);
    gl.toneMappingExposure = exposure;
  }

  #frame(seconds: number, width = 16, height = 9): void {
    const step = Math.min(0.05, seconds);
    const near = (rate: number) => 1 - Math.exp(-seconds * rate);
    this.#turn += (this.#aim - this.#turn) * near(7);
    if (Math.abs(this.#aim - this.#turn) > 0.002) this.#moving = Math.max(this.#moving, 0.1);
    this.#bay.table.rotation.y = this.#turn;
    const gap = this.#wish - this.#open;
    this.#open += this.#jump ? gap : gap * near(4.2);
    if (Math.abs(gap) > 0.002) this.#moving = Math.max(this.#moving, 0.1);
    const size = this.#size;
    const deep = size.r * 0.2;
    this.#stand.position.y = TABLE + deep;
    this.#ring.scale.set(size.r, 1, size.r);
    for (const one of [...this.#shown.values(), ...this.#going]) {
      const before = Math.abs(one.off);
      if (one.leaves) one.off += step * (0.6 + 3.4 * one.off);
      else {
        one.speed = (one.speed - one.off * 190 * step) * Math.exp(-18 * step);
        one.off += one.speed * step;
        if (before > 0.04 && Math.abs(one.off) <= 0.04) this.onSeat(one.piece.name);
      }
      if (Math.abs(one.off) > 0.002) this.#moving = Math.max(this.#moving, 0.12);
      this.#place(one);
    }
    for (let i = this.#going.length - 1; i >= 0; i--) {
      const one = this.#going[i];
      if (one && one.off > 2) {
        one.group.removeFromParent();
        this.#going.splice(i, 1);
      }
    }
    this.#look(seconds, width, height);
    this.#jump = false;
  }

  #place({ piece, group, off }: Shown): void {
    const size = this.#size;
    const { name } = piece;
    const [y, z] = COMES[name];
    group.position.set(0, y * off, z * off);
    group.rotation.set(0, 0, 0);
    const open = this.#open;
    if (name === 'lid' || name === 'tower') group.position.y += 0.62 * size.r * open;
    if (name === 'bags') group.visible = open > 0.01;
    if (name === 'service' || name === 'wings') {
      // It would hide the shield, so it waits aside until everything is closed.
      group.visible = false;
    }
    if (name === 'door' && open > 0) {
      const [hx, hz] = hingeOf(size);
      const turn = -2.4 * open;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      group.rotation.y = turn;
      group.position.x += hx - (hx * cos + hz * sin);
      group.position.z += hz - (-hx * sin + hz * cos);
    }
  }

  #look(seconds: number, width: number, height: number): void {
    const size = this.#size;
    const { left, right, top, below } = this.#covered;
    const foot = TABLE + size.r * 0.2;
    const high = foot + (this.#tower ? towerTop(size) : size.lid) + 0.62 * size.r * this.#open;
    const free = [Math.max(80, width - left - right), Math.max(80, height - top - below)] as const;
    const [low, up] = [0.05, high + 0.35];
    const across = size.r * (2.5 + 1.15 * this.#open);
    // The height of the window at which all of it fits into the free part of the page.
    const wish = Math.max(((up - low) * height) / free[1], (across * height) / free[0], 3);
    const near = this.#jump ? 1 : 1 - Math.exp(-seconds * 4.5);
    const view = this.#view;
    view.high += (wish - view.high) * near;
    const metre = view.high / height;
    const x = ((right - left) / 2) * metre - size.r * 0.3 * this.#open;
    const y = (low + up) / 2 + ((top - below) / 2) * metre;
    view.x += (x - view.x) * near;
    view.y += (y - view.y) * near;
    this.#bay.reach(high);
    // Whoever sits inside shows how large it is.
    this.#bay.carry(1, 0, seconds);
    this.#bay.frame(this.camera, view.x, view.y, view.high * (width / height), view.high, 2.5);
  }

  dispose(): void {
    this.#yard.dispose();
    for (const group of this.#made.values())
      group.traverse((one) => {
        if (one instanceof Mesh) (one.geometry as BufferGeometry).dispose();
      });
  }
}

/** The ring that carries the rim, for a capsule with a radius of 1 m. */
function holder(): Mesh {
  const parts = [
    new CylinderGeometry(1.02, 1.12, 0.14, 72, 1, true).translate(0, TABLE + 0.1, 0),
    new CylinderGeometry(0.9, 0.9, 0.14, 72, 1, true).scale(-1, 1, 1).translate(0, TABLE + 0.1, 0),
    new CylinderGeometry(1.3, 1.34, 0.1, 72).translate(0, 0.05, 0),
    ...[0, 1, 2, 3].map((i) =>
      new CylinderGeometry(0.045, 0.06, TABLE + 0.06, 16)
        .translate(1.02, TABLE / 2 + 0.03, 0)
        .rotateY((i * Math.PI) / 2 + 0.78),
    ),
  ];
  const place = parts.flatMap((part) => [...part.toNonIndexed().getAttribute('position').array]);
  const face = parts.flatMap((part) => [...part.toNonIndexed().getAttribute('normal').array]);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  shape.setAttribute('normal', new BufferAttribute(new Float32Array(face), 3));
  const mesh = new Mesh(
    shape,
    new MeshStandardMaterial({ color: 0x22395c, roughness: 0.5, metalness: 0.2 }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
