import {
  AdditiveBlending,
  Box3,
  type BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LessEqualDepth,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Raycaster,
  SRGBColorSpace,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { TestKind } from '../../game/company/state.ts';
import { loadSatellite } from '../craft/Satellite.ts';
import type { PartModel, SatelliteKit } from '../craft/Satellite.ts';
import type { Screen } from '../land/Screen.ts';
import { Bits } from './Bits.ts';
import { EYE, FOOT, Room } from './Room.ts';

/** What stands on the stand. */
export interface Shown {
  readonly body: string;
  readonly parts: Readonly<Record<string, string>>;
  readonly cargo: boolean;
  readonly pink?: boolean;
}

const FIELD_OF_VIEW = 32;
/** The front of the satellite looks at the player, a little to the side. */
const FRONT = -Math.PI / 2 + 0.42;
const BEHIND = FRONT + Math.PI;
/** Spots that are on the back. The stand turns by itself to show them. */
/** The only part that changes the whole body instead of sitting on it. */
const FOIL = 'insulating-foil';
const ON_THE_BACK = new Set(['tank', 'computer']);
/** The way that a part comes from when a click puts it in, by its spot. */
const COMES_FROM: Readonly<Record<string, readonly [number, number, number]>> = {
  antenna: [0, 1.1, 0],
  battery: [1.1, 0.1, 0.2],
  panels: [0.6, 0.9, 0],
  'instrument-1': [1.2, 0.2, 0],
  engine: [0.9, -0.1, 0.4],
  tank: [-1.1, 0.2, 0],
  computer: [-1.1, 0.3, 0],
  guidance: [-0.3, 1, 0],
};
const SKY = 0x5cc0ff;
const TICK = 1 / 120;

/** A part on the satellite, on its way there, or falling off. */
interface Placed {
  readonly spot: string;
  readonly key: string;
  readonly model: PartModel;
  readonly holder: Group;
  /** The middle of the part, in the satellite's own places. */
  readonly middle: Vector3;
  /** How far away from its seat it is, and where it is going. */
  readonly offset: Vector3;
  readonly speed: Vector3;
  readonly aim: Vector3;
  readonly spin: Quaternion;
  readonly turning: Vector3;
  scale: number;
  aimScale: number;
  seated: boolean;
  /** Leaves the room when it has arrived. */
  leaving: boolean;
  falling: boolean;
  /** A broken wing hangs down: how far, and how fast it swings. */
  hang: number;
  hangSpeed: number;
  hangs: boolean;
  /** Seconds before it starts to move. */
  wait: number;
  /** Seconds for which it still smokes. */
  smokes: number;
}

/** What the screen can set at any time. Each entry is explained at the field with its name. */
export type Orders = Partial<
  Pick<Workshop, 'chosen' | 'wanted' | 'test' | 'level' | 'onSeat' | 'onPick' | 'onPull'>
>;

/** The room in which the player builds and tests a satellite with their own hands. */
export class Workshop {
  /** Whether it is drawn instead of the land. */
  on = false;
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1.8, 0.3, 60);
  /** Pictures of all parts for the cards in the tray. */
  readonly pictures = new Map<string, string>();
  /** A part has reached its seat. */
  onSeat: () => void = () => undefined;
  /** A click on a part, on the body, or beside everything. */
  onPick: (spot: string | null) => void = () => undefined;
  /** The player starts to pull the chosen part off. */
  onPull: (spot: string, x: number, y: number) => void = () => undefined;
  /** The part that is chosen now. */
  chosen: string | null = null;
  /** The test on the bench, and how hard the player pulls the lever: -1 to 1. */
  test: TestKind | null = null;
  level = 0;

  readonly #room = new Room();
  readonly #bits = new Bits();
  /** The hour that its window shows. */
  setHour(hour: number): void {
    this.#room.setHour(hour);
  }
  readonly #craft = new Group();
  readonly #inside = new Group();
  readonly #placed = new Map<string, Placed>();
  /** Parts that are on their way out. */
  readonly #going: Placed[] = [];
  #held: Placed | null = null;
  #near = false;
  readonly #hand = new Vector2();
  #bodyKey = '';
  #bodyScale = 1;
  #body: Object3D | null = null;
  #door: Object3D | null = null;
  #cargo: Object3D | null = null;
  #kit: SatelliteKit | null = null;
  /** Blue shapes that show where something fits. */
  readonly #ghosts = new Map<string, Group>();
  readonly #calm = ghost(0.22);
  readonly #bright = ghost(0.6);
  readonly #mark = ghost(0.34);
  #hinted: string | null = null;
  #marked: Group | null = null;
  #markedKey = '';
  #turn = FRONT;
  #turnAim = FRONT;
  #turnRest = 0;
  readonly #bolts: { mesh: Mesh; speed: Vector3; turning: Vector3 }[] = [];
  #boltsOut = false;
  #flame: Mesh<ConeGeometry, ShaderMaterial> | null = null;
  #clock = 0;
  #moving = 1;
  #chamber = false;
  #dim = 0;
  #warm = 0;
  #size = { width: 1, height: 1 };
  /** Pixels at the edges that panels cover. */
  readonly #covered = { left: 0, right: 0, top: 0, below: 0 };
  readonly #shifted = { x: 0, y: 0 };
  /** How many metres the picture is high now. */
  #need = 4.5;
  readonly #ray = new Raycaster();

  async load(gl: WebGLRenderer, screen: Screen, pause: () => Promise<void>): Promise<void> {
    const kit = await loadSatellite();
    this.#kit = kit;
    this.#room.folds = kit.folds;
    await this.#room.load(gl);
    await pause();
    this.#craft.position.y = FOOT;
    this.#craft.add(this.#inside);
    this.#room.scene.add(this.#craft, this.#bits.points);
    this.#makeBolts();
    this.#makeFlame();
    // The first picture needs a shadow picture, even an empty one.
    this.#room.key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
    await this.#photograph(gl, pause);
    this.#room.key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
    // Everything is drawn once out of sight, so that nothing stutters when a part appears.
    const all = Object.keys(PARTS);
    this.show({ body: 'small-satellite-light', parts: { cover: 'insulating-foil' }, cargo: true });
    const extra = all.map((key) => kit.part(key).object);
    this.#inside.add(...extra);
    this.#bits.sparks(new Vector3(0, 1, 0), 4);
    this.hint('rod-antenna', 'antenna');
    if (this.#flame) this.#flame.visible = true;
    this.#frame(0.02);
    screen.begin(gl, false);
    gl.render(this.#room.scene, this.camera);
    gl.setRenderTarget(null);
    this.#inside.remove(...extra);
    this.hint(null, null);
    this.clear();
  }

  /** Empties the stand. */
  clear(): void {
    for (const one of [...this.#placed.values(), ...this.#going]) one.holder.removeFromParent();
    if (this.#held) this.#held.holder.removeFromParent();
    this.#placed.clear();
    this.#going.length = 0;
    this.#held = null;
    this.#bodyKey = '';
    this.chosen = null;
    this.test = null;
    this.level = 0;
    this.#turn = this.#turnAim = FRONT;
    this.repair();
    for (const { mesh } of this.#bolts) mesh.visible = false;
  }

  /** Brings the satellite up to date. With `still`, everything is in its place at once. */
  show({ body, parts, cargo, pink = false }: Shown, still = false): void {
    const kit = this.#kit;
    if (!kit) return;
    this.#moving = 1;
    const bodyKey = `${body} ${String(parts['cover'] === FOIL)} ${String(cargo)} ${String(pink)}`;
    if (bodyKey !== this.#bodyKey) {
      if (this.#bodyKey && !still) {
        this.#bodyScale = 1.07;
        this.#bits.sparks(new Vector3(0, FOOT + 0.6, 0.6), 46, 3);
        this.onSeat();
      }
      this.#bodyKey = bodyKey;
      this.#body?.removeFromParent();
      this.#cargo?.removeFromParent();
      const made = kit.body(body, parts['cover'] === FOIL, pink);
      this.#body = made.object;
      this.#door = made.door;
      this.#cargo = cargo ? kit.cargo() : null;
      this.#inside.add(made.object, ...(this.#cargo ? [this.#cargo] : []));
    }
    for (const [spot, placed] of this.#placed)
      if (parts[spot] !== placed.key) {
        this.#placed.delete(spot);
        this.#sendAway(placed);
      }
    let wait = 0;
    for (const [spot, key] of Object.entries(parts)) {
      if (key === FOIL || this.#placed.has(spot)) continue;
      const placed = this.#make(spot, key);
      this.#placed.set(spot, placed);
      if (still) placed.seated = true;
      else {
        placed.offset.set(...(COMES_FROM[spot] ?? [0, 1, 0]));
        placed.scale = 0.6;
        placed.wait = wait;
        wait += 0.09;
        this.#lookAt(spot);
      }
    }
  }

  /** A part, or for a body and its foil the whole body. */
  #model(key: string): PartModel {
    const kit = this.#kit;
    if (!kit) throw new Error('The workshop is not loaded yet.');
    const foil = key === FOIL;
    if (foil || key in BODIES)
      return { object: kit.body(foil ? 'small-satellite' : key, foil).object, wings: [] };
    const model = kit.part(key);
    pose(model, 0);
    return model;
  }

  #make(spot: string, key: string): Placed {
    const model = this.#model(key);
    // A second instrument sits on the back, in the same way as the first one on the front.
    if (spot === 'instrument-2') model.object.rotation.y = Math.PI;
    const holder = new Group();
    holder.add(model.object);
    const middle = spot === 'body' || key === FOIL ? MIDDLE.clone() : middleOf(model);
    this.#inside.add(holder);
    return {
      spot,
      key,
      model,
      holder,
      middle,
      offset: new Vector3(),
      speed: new Vector3(),
      aim: new Vector3(),
      spin: new Quaternion(),
      turning: new Vector3(),
      scale: 1,
      aimScale: 1,
      seated: false,
      leaving: false,
      falling: false,
      hang: 0,
      hangSpeed: 0,
      hangs: false,
      wait: 0,
      smokes: 0,
    };
  }

  /** Down to the tray, and gone. */
  #sendAway(placed: Placed, to?: Vector2): void {
    placed.leaving = true;
    placed.seated = false;
    placed.falling = false;
    placed.aimScale = 0.12;
    const target = this.#under(to ?? new Vector2(0, -1.15), 6.4);
    placed.aim.copy(this.#craft.worldToLocal(target).sub(placed.middle));
    this.#going.push(placed);
  }

  /** A place in the room under a point of the picture, so many m in front of the camera. */
  #under(at: Vector2, far: number): Vector3 {
    this.camera.updateMatrixWorld();
    this.#ray.setFromCamera(at, this.camera);
    return this.#ray.ray.at(far, new Vector3());
  }

  #lookAt(spot: string): void {
    this.#turnAim = nearest(ON_THE_BACK.has(spot) ? BEHIND : FRONT, this.#turn);
    this.#turnRest = ON_THE_BACK.has(spot) ? 2.6 : 0;
  }

  // The hand of the player.

  /** Takes a part into the hand. */
  grab(spot: string, key: string, x: number, y: number): void {
    const old = this.#placed.get(spot);
    if (old?.key === key) {
      // The part that is already there comes off.
      this.#placed.delete(spot);
      this.#held = old;
      old.seated = false;
    } else {
      this.#held = this.#make(spot, key);
      this.#held.scale = 0.3;
      this.hold(x, y);
      this.#held.offset.copy(this.#held.aim);
    }
    this.#near = false;
    this.#lookAt(spot);
    this.#turnRest = 1e9;
    this.hint(key, spot);
    this.hold(x, y);
  }

  /** The screen says what it wants to know and to show. */
  tell(orders: Orders): void {
    Object.assign(this, orders);
  }

  /** What sits in a spot now. */
  keyAt = (spot: string): string | undefined => this.#placed.get(spot)?.key;

  /** The hand moves to a point of the page. Returns whether the part would snap in there. */
  hold(x: number, y: number): boolean {
    const held = this.#held;
    if (!held) return false;
    const { width, height } = this.#size;
    this.#hand.set((x / width) * 2 - 1, 1 - (y / height) * 2);
    const seat = this.screenOf(held.spot, held.key);
    const reach = height * (held.spot === 'panels' || held.spot === 'body' ? 0.27 : 0.19);
    // Every part has only one place, so it may be dropped anywhere on the satellite.
    const middle = this.screenOf('body', '');
    const on = Math.hypot((middle.x - x) / 1.35, middle.y - y) < height * 0.3;
    this.#near = on || Math.hypot(seat.x - x, seat.y - y) < reach;
    return this.#near;
  }

  /** Lets go. Returns whether the part stays on the satellite. */
  release(back?: { x: number; y: number }): boolean {
    const held = this.#held;
    if (!held) return false;
    this.#held = null;
    const replaced = this.#placed.get(held.spot);
    if (replaced) replaced.holder.visible = true;
    this.#turnRest = this.#near && ON_THE_BACK.has(held.spot) ? 1.6 : 0.01;
    this.hint(null, null);
    if (this.#near) {
      const old = this.#placed.get(held.spot);
      if (old) this.#sendAway(old);
      held.aim.set(0, 0, 0);
      held.aimScale = 1;
      if (held.spot === 'body' || held.key === FOIL) held.holder.removeFromParent();
      else this.#placed.set(held.spot, held);
      return true;
    }
    const { width, height } = this.#size;
    this.#sendAway(held, back && new Vector2((back.x / width) * 2 - 1, 1 - (back.y / height) * 2));
    return false;
  }

  /** Where a part sits, in pixels of the page. */
  screenOf(spot: string, key: string): { x: number; y: number } {
    const at = this.#craft.localToWorld(this.#middleOf(spot, key).clone()).project(this.camera);
    return {
      x: ((at.x + 1) / 2) * this.#size.width,
      y: ((1 - at.y) / 2) * this.#size.height,
    };
  }
  readonly #middles = new Map<string, Vector3>();
  #middleOf(spot: string, key: string): Vector3 {
    if (spot === 'body' || key === FOIL || spot === 'panels') return MIDDLE;
    let found = this.#middles.get(key);
    if (!found && this.#kit) {
      this.#middles.set(key, (found = middleOf(this.#model(key))));
    }
    return found ?? MIDDLE;
  }

  /** Shows in bright blue where a part would go. */
  hint(key: string | null, spot: string | null): void {
    this.#hinted = key;
    if (spot && !this.#held) this.#lookAt(spot);
    else if (!spot && !this.#held) this.#turnRest = Math.min(this.#turnRest, 0.5);
    if (key && spot) this.#ghostOf(key);
  }

  /** The spots that are still empty glow quietly, each in the shape of a part that fits. */
  wanted: readonly string[] = [];

  #ghostOf(key: string): Group {
    let found = this.#ghosts.get(key);
    if (!found && this.#kit) {
      found = this.#model(key).object;
      this.#ghosts.set(key, found);
      this.#inside.add(found);
    }
    return found ?? new Group();
  }

  /** The patch of the job, for the crate of the client. */
  setPatch(picture: CanvasImageSource & TexImageSource): void {
    const texture = new Texture(picture as HTMLCanvasElement);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    this.#kit?.setPatch(texture);
  }

  // The test bench.

  /** A part comes loose and falls to the floor, or smokes if heat and cold have broken it. */
  breakOff(key: string, how: TestKind): void {
    const placed = [...this.#placed.values()].find((one) => one.key === key);
    this.#moving = 3;
    if (!placed) return this.#breakBody(how);
    const at = this.#craft.localToWorld(placed.middle.clone());
    this.#bits.sparks(placed.spot === 'panels' ? this.#root(1) : at, 40, 3);
    if (how === 'vacuum') placed.smokes = 3;
    else if (placed.spot === 'panels') placed.hangs = true;
    else {
      placed.falling = true;
      placed.seated = false;
      const away = placed.middle.clone().setY(0);
      if (away.length() < 0.2) away.set(1, 0, 0.35);
      placed.speed.copy(away.setLength(1.5)).setY(1.3);
      placed.turning.set(rough(5), rough(3), rough(5));
    }
  }

  #breakBody(how: TestKind): void {
    const front = this.#craft.localToWorld(new Vector3(0.6, 0.9, 0.2));
    this.#bits.sparks(front, 40, 3);
    if (how === 'vacuum') {
      this.#bodySmokes = 3;
      return;
    }
    this.#boltsOut = true;
    for (const { mesh, speed, turning } of this.#bolts) {
      mesh.visible = true;
      mesh.position.copy(front).add(new Vector3(rough(0.35), rough(0.3), 0));
      speed.set(rough(1), 0.8 + Math.random(), 0.8 + Math.random() * 1.2);
      turning.set(rough(14), rough(14), rough(14));
    }
  }
  #bodySmokes = 0;

  /** The crew puts everything back where it belongs. */
  repair(): void {
    this.#boltsOut = false;
    for (const placed of this.#placed.values()) {
      if (placed.falling) placed.wait = 0;
      placed.falling = placed.hangs = false;
      placed.smokes = 0;
    }
    this.#bodySmokes = 0;
    this.#moving = 2;
  }

  #root(side: 1 | -1): Vector3 {
    return this.#craft.localToWorld(new Vector3(0, 0.58, 0.62 * side));
  }

  #makeBolts(): void {
    const kit = this.#kit;
    if (!kit) return;
    const shape = new CylinderGeometry(0.03, 0.03, 0.075, 8);
    const count = shape.getAttribute('position').count;
    shape.setAttribute('color', new Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    for (let i = 0; i < 7; i++) {
      const mesh = new Mesh(shape, kit.material('steel'));
      mesh.castShadow = true;
      mesh.visible = false;
      this.#room.scene.add(mesh);
      this.#bolts.push({ mesh, speed: new Vector3(), turning: new Vector3() });
    }
  }

  #makeFlame(): void {
    const flame = new Mesh(
      new ConeGeometry(0.2, 1, 32, 1, true).translate(0, -0.5, 0).rotateX(Math.PI),
      new ShaderMaterial({
        uniforms: { power: { value: 0 }, time: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 at;
          varying vec3 out_;
          varying vec3 eye;
          void main() {
            at = uv;
            out_ = normalize(normalMatrix * normal);
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            eye = normalize(-p.xyz);
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: /* glsl */ `
          uniform float power;
          uniform float time;
          varying vec2 at;
          varying vec3 out_;
          varying vec3 eye;
          void main() {
            float edge = pow(abs(dot(out_, eye)), 1.6);
            float down = 1.0 - at.y;
            float wave = 0.8 + 0.2 * sin(down * 34.0 - time * 40.0);
            float strong = edge * pow(1.0 - down, 1.5) * wave * power;
            gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.12), vec3(0.6, 0.8, 1.0), pow(1.0 - down, 5.0)) * strong * 1.9, 1.0);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    );
    flame.rotation.x = Math.PI;
    flame.visible = false;
    this.#inside.add(flame);
    this.#flame = flame;
  }

  // Looking around.

  cover(left: number, right: number, top: number, below: number): void {
    Object.assign(this.#covered, { left, right, top, below });
  }

  /** Turns the stand. */
  turn(by: number): void {
    this.#turnAim += by;
    this.#turnRest = 0;
  }

  /** Clicks and drags on the picture itself. */
  listen(canvas: HTMLCanvasElement, signal: AbortSignal): void {
    let down: { spot: string | null; far: number } | null = null;
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (this.on) down = { spot: this.#pick(event), far: 0 };
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (!this.on) return;
        if (!down) {
          canvas.style.cursor = this.test === null && this.#pick(event) ? 'pointer' : 'grab';
          return;
        }
        down.far += Math.abs(event.movementX) + Math.abs(event.movementY);
        if (this.#held) return;
        if (down.spot !== null && down.spot === this.chosen && down.spot !== 'body') {
          // The chosen part comes along with the hand. Everything else turns the stand.
          if (down.far > 14) this.onPull(down.spot, event.clientX, event.clientY);
          return;
        }
        canvas.style.cursor = 'grabbing';
        this.turn(event.movementX * 0.0075);
        this.#turn += event.movementX * 0.004;
      },
      { signal },
    );
    const up = (event: PointerEvent) => {
      const click = down && down.far < 6 ? down : null;
      down = null;
      if (click && this.on && event.type === 'pointerup') this.onPick(click.spot);
    };
    canvas.addEventListener('pointerup', up, { signal });
    canvas.addEventListener('pointercancel', up, { signal });
  }

  #pick(event: PointerEvent): string | null {
    const { width, height } = this.#size;
    this.#ray.setFromCamera(
      new Vector2((event.offsetX / width) * 2 - 1, 1 - (event.offsetY / height) * 2),
      this.camera,
    );
    let best: { spot: string; far: number } | null = null;
    const things: [string, Object3D | null][] = [
      ['body', this.#body],
      ...[...this.#placed].map(([spot, { holder }]) => [spot, holder] as [string, Object3D]),
    ];
    for (const [spot, object] of things) {
      const hit = object && this.#ray.intersectObject(object, true)[0];
      // Small parts are easier to hit than the body behind them.
      const far = hit ? hit.distance + (spot === 'body' ? 0.12 : 0) : Infinity;
      if (hit && far < (best?.far ?? Infinity)) best = { spot, far };
    }
    return best?.spot ?? null;
  }

  // One picture.

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#size = { width, height };
    this.#frame(seconds);
    this.#bits.update(seconds, screen.drawn(false)[1]);
    const { key, scene } = this.#room;
    if (this.#moving > 0) {
      this.#moving -= seconds;
      key.shadow.needsUpdate = true;
      gl.shadowMap.needsUpdate = true;
    }
    const exposure = gl.toneMappingExposure;
    gl.toneMappingExposure = 0.92;
    screen.begin(gl, false);
    gl.render(scene, this.camera);
    screen.end(gl);
    gl.toneMappingExposure = exposure;
  }

  #frame(seconds: number): void {
    this.#clock += seconds;
    this.#look(seconds);
    this.#shake(seconds);
    const steps = Math.min(16, Math.max(1, Math.ceil(seconds / TICK)));
    const step = seconds / steps;
    const held = this.#held;
    if (held) this.#carry(held);
    for (const placed of [...this.#placed.values(), ...this.#going, ...(held ? [held] : [])]) {
      for (let i = 0; i < steps; i++) this.#move(placed, step);
      this.#put(placed, seconds);
    }
    for (let i = this.#going.length - 1; i >= 0; i--) {
      const one = this.#going[i];
      if (!one || one.scale > 0.2) continue;
      one.holder.removeFromParent();
      this.#going.splice(i, 1);
    }
    this.#dropBolts(seconds);
    this.#showGhosts();
    this.#bodyScale += (1 - this.#bodyScale) * (1 - Math.exp(-seconds * 11));
    this.#body?.scale.setScalar(this.#bodyScale);
    if (this.#door) {
      // The bay stays open for the battery and closes for a test.
      const wanted = this.test === null ? -2.05 : 0;
      const before = this.#door.rotation.y;
      this.#door.rotation.y += (wanted - before) * (1 - Math.exp(-seconds * 6));
      if (Math.abs(wanted - before) > 0.01) this.#moving = Math.max(this.#moving, 0.1);
    }
  }

  #look(seconds: number): void {
    if (this.#turnRest > 0 && this.#turnRest < 1e8) {
      this.#turnRest -= seconds;
      if (this.#turnRest <= 0) this.#turnAim = nearest(FRONT, this.#turn);
    }
    const gap = this.#turnAim - this.#turn;
    this.#turn += gap * (1 - Math.exp(-seconds * 6));
    if (Math.abs(gap) > 0.002) this.#moving = Math.max(this.#moving, 0.1);
    this.#craft.rotation.y = this.#turn;

    const { camera } = this;
    const { width, height } = this.#size;
    const { left, right, top, below } = this.#covered;
    camera.aspect = width / Math.max(1, height);
    // The satellite with both wings always fits between the panels.
    const free = Math.max(1, height - top - below);
    const room = Math.max(1, width - left - right);
    const panels = this.#placed.get('panels')?.key;
    const span = panels === 'folding-panel' ? 6.7 : panels === 'long-panels' ? 5.5 : 4.3;
    const wish = Math.max(3.08 / free, span / room) * height;
    this.#need += (wish - this.#need) * (seconds === 0 ? 1 : 1 - Math.exp(-seconds * 6));
    const need = this.#need;
    camera.fov = (2 * Math.atan(need / 2 / EYE.far) * 180) / Math.PI;
    camera.position.set(0, EYE.height + 0.35, EYE.far);
    camera.lookAt(0, 1.72, 0);
    const ease = seconds === 0 ? 1 : 1 - Math.exp(-seconds * 7);
    this.#shifted.x += ((right - left) / 2 - this.#shifted.x) * ease;
    this.#shifted.y += ((below - top) / 2 - this.#shifted.y) * ease;
    camera.setViewOffset(width, height, this.#shifted.x, this.#shifted.y, width, height);
    camera.updateMatrixWorld();
  }

  /** Everything that the lever does: rattling, heat and cold, or the fire of the engine. */
  #shake(seconds: number): void {
    const { test, level } = this;
    const t = this.#clock;
    const power = test === 'shaking' ? Math.abs(level) ** 1.4 : 0;
    const by = power * 0.05;
    const x = by * (Math.sin(t * 71) + 0.6 * Math.sin(t * 113 + 1));
    const y = by * 0.7 * Math.sin(t * 97 + 2);
    this.#craft.position.set(x, FOOT + y, by * 0.6 * Math.sin(t * 83 + 4));
    this.#inside.rotation.z = by * 0.6 * Math.sin(t * 61);
    this.#inside.rotation.x = by * 0.5 * Math.sin(t * 77 + 1);
    this.#room.table.position.set(x, y, this.#craft.position.z);
    const fire = test === 'firing' ? Math.max(0, level) : 0;
    this.#chamber = test === 'vacuum';
    const slow = 1 - Math.exp(-seconds * 5);
    this.#warm += ((test === 'vacuum' ? level : 0) - this.#warm) * slow;
    const dim = test === 'vacuum' ? 0.62 : fire > 0 ? 0.4 * fire : 0;
    this.#dim += (dim - this.#dim) * slow;
    this.#room.light(seconds, this.#chamber, this.#warm, this.#dim);
    if (this.#flame) {
      this.#flame.visible = fire > 0.01;
      this.#flame.position.y = this.#placed.get('engine')?.key === 'small-thruster' ? -0.4 : -0.16;
      this.#flame.scale.set(1, 0.3 + fire * 0.75, 1);
      const { power: strong, time } = this.#flame.material.uniforms;
      if (strong) strong.value = fire;
      if (time) time.value = t;
    }
    const { glow } = this.#room;
    glow.position.set(0, fire > 0 ? 0.75 : 1.9, fire > 0 ? 0 : 1.6);
    glow.intensity = fire * 26 * (0.9 + 0.1 * Math.sin(t * 60)) + Math.max(0, this.#warm) * 16;
    if (this.#warm < -0.25 && Math.random() < seconds * 55 * -this.#warm)
      this.#bits.frost(new Vector3(0, FOOT + 0.8, 0.5), 1.5);
    if (this.#bodySmokes > 0) {
      this.#bodySmokes -= seconds;
      if (Math.random() < seconds * 26)
        this.#bits.smoke(this.#craft.localToWorld(new Vector3(0.1, 1.15, 0.1)));
    }
    if (power > 0 || fire > 0) this.#moving = Math.max(this.#moving, 0.15);
  }

  /** A held part follows the hand, and is drawn to its seat when it is near. */
  #carry(held: Placed): void {
    this.#moving = Math.max(this.#moving, 0.2);
    // The part that it would replace makes room.
    const old = this.#placed.get(held.spot);
    if (old) old.holder.visible = !this.#near;
    if (this.#near) {
      held.aim.set(0, 0, 0);
      held.aimScale = 1;
      return;
    }
    const plane = new Plane(new Vector3(0, 0, 1), -0.9);
    this.#ray.setFromCamera(this.#hand, this.camera);
    const at = this.#ray.ray.intersectPlane(plane, new Vector3());
    if (at) held.aim.copy(this.#craft.worldToLocal(at).sub(held.middle));
    held.aimScale = held.spot === 'panels' || held.spot === 'body' ? 0.45 : 1;
  }

  #move(placed: Placed, dt: number): void {
    if (placed.wait > 0) {
      placed.wait -= dt;
      return;
    }
    const { offset, speed, aim, spin } = placed;
    if (placed.falling) return this.#fall(placed, dt);
    // A stiff spring that swings over a little: the click of something heavy into its place.
    const carried = placed === this.#held;
    const [pull, slow] = carried ? [260, 30] : placed.leaving ? [60, 14] : [210, 19];
    WAY.copy(aim).sub(offset);
    speed.addScaledVector(WAY, pull * dt).multiplyScalar(Math.exp(-slow * dt));
    offset.addScaledVector(speed, dt);
    placed.scale +=
      (placed.aimScale - placed.scale) * (1 - Math.exp(-dt * (placed.leaving ? 7 : 12)));
    if (!spin.equals(LEVEL)) spin.slerp(LEVEL, 1 - Math.exp(-dt * 6));
    if (!placed.leaving && !carried && !placed.seated && offset.length() < 0.03) {
      placed.seated = true;
      this.#seat(placed);
    }
    if (speed.lengthSq() > 1e-4 || !placed.seated) this.#moving = Math.max(this.#moving, 0.1);
  }

  #seat({ spot, middle }: Placed): void {
    if (spot === 'panels') {
      this.#bits.sparks(this.#root(1), 22);
      this.#bits.sparks(this.#root(-1), 22);
    } else this.#bits.sparks(this.#craft.localToWorld(middle.clone()), 30);
    this.onSeat();
  }

  #fall(placed: Placed, dt: number): void {
    const { offset, speed, spin, turning, middle } = placed;
    speed.y -= 9.8 * dt;
    offset.addScaledVector(speed, dt);
    const floor = 0.1 - FOOT - middle.y;
    if (offset.y < floor) {
      offset.y = floor;
      speed.set(speed.x * 0.6, Math.abs(speed.y) > 0.6 ? -speed.y * 0.32 : 0, speed.z * 0.6);
      turning.multiplyScalar(0.5);
    }
    const angle = turning.length() * dt;
    if (angle > 1e-5)
      spin.premultiply(TURN.setFromAxisAngle(WAY.copy(turning).normalize(), angle)).normalize();
    this.#moving = Math.max(this.#moving, 0.1);
  }

  /** Puts the shape where the numbers say. */
  #put(placed: Placed, seconds: number): void {
    const { holder, middle, offset, spin, scale, model } = placed;
    holder.quaternion.copy(spin);
    holder.scale.setScalar(scale);
    holder.position
      .copy(middle)
      .multiplyScalar(-scale)
      .applyQuaternion(spin)
      .add(middle)
      .add(offset);
    const rattle = this.test === 'shaking' ? Math.abs(this.level) ** 2 * 0.012 : 0;
    if (rattle > 0 && !placed.falling) {
      const n = placed.middle.x * 9 + placed.middle.y * 5;
      holder.position.x += rattle * Math.sin(this.#clock * 151 + n);
      holder.position.y += rattle * Math.sin(this.#clock * 127 + n * 2);
    }
    const [first] = model.wings;
    if (first) {
      placed.hangSpeed += ((placed.hangs ? 1.25 : 0) - placed.hang) * 34 * Math.min(seconds, 0.03);
      placed.hangSpeed *= Math.exp(-seconds * 2.6);
      placed.hang += placed.hangSpeed * Math.min(seconds, 0.03);
      if (Math.abs(placed.hangSpeed) > 0.01) this.#moving = Math.max(this.#moving, 0.1);
      // New panels open once all the way, so that everybody sees what they do.
      pose(model, placed.hang);
    }
    if (placed.smokes > 0) {
      placed.smokes -= seconds;
      if (Math.random() < seconds * 26)
        this.#bits.smoke(
          placed.spot === 'panels'
            ? this.#root(1)
            : this.#craft.localToWorld(placed.middle.clone().setY(placed.middle.y + 0.1)),
        );
    }
  }

  #dropBolts(seconds: number): void {
    for (const { mesh, speed, turning } of this.#bolts) {
      if (!mesh.visible) continue;
      if (!this.#boltsOut) {
        mesh.visible = false;
        continue;
      }
      speed.y -= 9.8 * seconds;
      mesh.position.addScaledVector(speed, seconds);
      mesh.rotation.x += turning.x * seconds;
      mesh.rotation.z += turning.z * seconds;
      if (mesh.position.y > 0.03) continue;
      mesh.position.y = 0.03;
      speed.set(speed.x * 0.6, Math.abs(speed.y) > 0.5 ? -speed.y * 0.35 : 0, speed.z * 0.6);
      turning.multiplyScalar(0.45);
    }
  }

  #showGhosts(): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.#clock * 4.2);
    this.#calm.opacity = 0.18 + 0.2 * pulse;
    this.#bright.opacity = this.#near ? 0.12 : 0.42 + 0.26 * pulse;
    this.#mark.opacity = 0.2 + 0.16 * pulse;
    const quiet = this.#hinted === null && this.test === null;
    if (quiet) for (const key of this.wanted) this.#ghostOf(key);
    for (const [key, group] of this.#ghosts) {
      const bright = key === this.#hinted && this.test === null;
      group.visible = bright || (quiet && this.wanted.includes(key));
      if (group.visible) dress(group, bright ? this.#bright : this.#calm);
    }
    // The chosen part has a blue skin.
    const placed = this.chosen === null ? undefined : this.#placed.get(this.chosen);
    const markedKey = this.chosen === 'body' ? this.#bodyKey : (placed?.key ?? '');
    if (markedKey !== this.#markedKey) {
      this.#markedKey = markedKey;
      this.#marked?.removeFromParent();
      this.#marked = null;
      if (markedKey && this.#kit) {
        this.#marked = this.#model(placed?.key ?? markedKey.split(' ')[0] ?? '').object;
        dress(this.#marked, this.#mark);
        this.#inside.add(this.#marked);
        if (this.chosen && ON_THE_BACK.has(this.chosen)) this.#lookAt(this.chosen);
        if (this.chosen) this.#turnRest = 1e9;
      } else this.#turnRest = Math.min(this.#turnRest, 0.3);
    }
    if (this.#marked) this.#marked.visible = this.#held === null && (placed?.seated ?? true);
  }

  /** Takes a picture of every part for its card, with the light of the room. */
  async #photograph(gl: WebGLRenderer, pause: () => Promise<void>): Promise<void> {
    const kit = this.#kit;
    if (!kit) return;
    const [wide, high] = [240, 180];
    const target = Object.assign(
      new WebGLRenderTarget(wide, high, { samples: 4, colorSpace: SRGBColorSpace }),
      // As in Screen: Three.js then finishes the colours in the materials.
      { isXRRenderTarget: true },
    );
    target.texture.internalFormat = 'RGBA8';
    const camera = new PerspectiveCamera(24, wide / high, 0.1, 40);
    const { scene } = this.#room;
    const hidden = scene.children.filter((one) => (one as Mesh).isMesh || (one as Group).isGroup);
    for (const one of hidden) one.visible = false;
    const pixels = new Uint8Array(wide * high * 4);
    const page = document.createElement('canvas');
    page.width = wide;
    page.height = high;
    const pen = page.getContext('2d');
    for (const key of [...Object.keys(PARTS), ...Object.keys(BODIES)]) {
      const model = this.#model(key);
      const { object } = model;
      // One wing is enough to know a panel by.
      if (model.wings.length > 0) object.children[1]?.removeFromParent();
      scene.add(object);
      const area = new Box3().setFromObject(object);
      const middle = area.getCenter(new Vector3());
      const size = area.getSize(new Vector3()).length() / 2;
      const side = middle.x < -0.4 ? -1 : 1;
      const way = new Vector3(side, 0.55, model.wings.length > 0 ? -0.35 : 0.62).normalize();
      camera.position.copy(middle).addScaledVector(way, (size / Math.sin(0.21)) * 0.93);
      camera.lookAt(middle);
      // Without this, a picture of the land sometimes stays where the shadows belong.
      gl.resetState();
      const [color, alpha] = [gl.getClearColor(new Color()), gl.getClearAlpha()];
      const { toneMappingExposure: exposure } = gl;
      gl.toneMappingExposure = 1;
      gl.setClearColor(0x000000, 0);
      gl.setRenderTarget(target);
      gl.clear();
      // The land only draws shadows when it asks for them, and without any the light looks wrong.
      this.#room.key.shadow.needsUpdate = true;
      gl.shadowMap.needsUpdate = true;
      gl.render(scene, camera);
      gl.readRenderTargetPixels(target, 0, 0, wide, high, pixels);
      gl.setRenderTarget(null);
      gl.setClearColor(color, alpha);
      gl.toneMappingExposure = exposure;
      object.removeFromParent();
      if (!pen) continue;
      const picture = pen.createImageData(wide, high);
      for (let y = 0; y < high; y++)
        picture.data.set(
          pixels.subarray((high - 1 - y) * wide * 4, (high - y) * wide * 4),
          y * wide * 4,
        );
      pen.putImageData(picture, 0, 0);
      this.pictures.set(key, page.toDataURL('image/webp', 0.9));
      await pause();
    }
    target.dispose();
    for (const one of hidden) one.visible = true;
  }
}

const MIDDLE = new Vector3(0, 0.58, 0);
const LEVEL = new Quaternion();
const TURN = new Quaternion();
const WAY = new Vector3();
const rough = (reach: number) => (Math.random() - 0.5) * 2 * reach;

/** The way to an angle that needs the least turning. */
const nearest = (angle: number, from: number) =>
  angle + Math.round((from - angle) / (2 * Math.PI)) * 2 * Math.PI;

/**
 * Panels stand open here, and those that fold stand in a zigzag. `hang` lets the first wing hang
 * down from its hinge.
 */
function pose({ wings }: PartModel, hang: number): void {
  wings.forEach((chain, side) =>
    chain.forEach((hinge, k) => {
      const fan = chain.length === 1 ? 0 : k === 0 ? 0.45 : k % 2 === 1 ? -1.05 : 1.05;
      hinge.rotation.set(side === 0 && k === 0 ? hang : 0, side === 0 ? fan : -fan, 0);
    }),
  );
}

function middleOf(model: PartModel): Vector3 {
  if (model.wings.length > 0) return MIDDLE.clone();
  model.object.updateMatrixWorld(true);
  const area = new Box3().setFromObject(model.object);
  return area.isEmpty() ? MIDDLE.clone() : area.getCenter(new Vector3());
}

const ghost = (opacity: number) =>
  new MeshBasicMaterial({
    color: SKY,
    transparent: true,
    opacity,
    depthWrite: false,
    depthFunc: LessEqualDepth,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    toneMapped: false,
  });

function dress(group: Object3D, material: Material): void {
  group.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const mesh = part as Mesh<BufferGeometry, Material>;
    mesh.material = material;
    mesh.castShadow = mesh.receiveShadow = false;
  });
}
