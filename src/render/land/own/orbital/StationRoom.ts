import {
  DoubleSide,
  Group,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Scene,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Damage, GuestKey, ModuleKey } from '../../../../data/company/orbital.ts';
import type { StationEvent } from '../../../../game/company/orbital/state.ts';
import { meetText } from '../../../../text/meet.ts';
import { loadSatellite } from '../../../craft/Satellite.ts';
import { loadSheets, rocketSurface } from '../../../rocket/surface.ts';
import type { Room } from '../../LandStage.ts';
import type { Planet } from '../../Planet.ts';
import type { Screen } from '../../Screen.ts';
import { Puffs, spaceMirror } from '../meet/effects.ts';
import { type Lamp, MeetKit } from '../meet/kit.ts';
import { Ghost, type Outside, buildOutside } from './Outside.ts';
import { OrbitSky, between, soft } from './OrbitSky.ts';
import { Rooms } from './Rooms.ts';
import { LUGGAGE, THINGS_OF, type ThingKey, buildThing } from './Things.ts';
import { type Dwells, type Role, roleOf, wayBetween } from './cast.ts';
import { indoors, roomLight } from './indoors.ts';
import { CUT, MIDDLE, PORTS, type RoomKey, endOf } from './layout.ts';
import { Dweller } from './people.ts';

export interface Space {
  readonly planet: Planet;
  readonly noise: Texture;
}
/** Everything about the station that can be seen. */
export interface StationLook {
  readonly modules: readonly ModuleKey[];
  /** What has just come and is being docked. */
  readonly arriving: ModuleKey | null;
  readonly people: readonly Dwells[];
  readonly broken: readonly Damage[];
  readonly event: StationEvent | null;
  readonly guest: GuestKey | null;
  readonly trouble: boolean;
  readonly accent: number;
}
export type StationView = 'outside' | 'inside';
interface Mark {
  readonly key: string;
  /** On the page, 0 to 1. */
  x: number;
  y: number;
}

/** From where a module comes: it glides in along this way. */
const COMES: Readonly<Record<ModuleKey, readonly [number, number]>> = {
  living: [1, 0],
  power: [0, 1],
  greenhouse: [0, 1],
  cupola: [0, -1],
  dock: [1, 0],
};
const DOCKS = 9;
const FLOATS = 0.92;
/** The Adriatic, with all of Italy and its lights. */
const BELOW = { latitude: 43, longitude: 6 };

/** Somebody on the way through the station. */
class Walker {
  readonly body: Dweller;
  #role: Role | null = null;
  #way: readonly (readonly [number, number])[] = [];
  #lengths: number[] = [];
  #gone = 0;
  #long = 0;
  readonly #at = new Vector3();
  readonly #turn = new Quaternion();
  readonly #aim = new Quaternion();
  #fresh = true;

  constructor(body: Dweller) {
    this.body = body;
    body.object.scale.setScalar(FLOATS);
  }
  get role(): Role | null {
    return this.#role;
  }
  go(role: Role): void {
    if (this.#role === role) return;
    const old = this.#role;
    this.#role = role;
    this.body.feels = role.feels ?? 'happy';
    if (!old) return;
    this.#way = wayBetween({ ...old, x: this.#at.x, y: this.#at.y }, role);
    this.#lengths = [];
    this.#long = 0;
    for (let i = 1; i < this.#way.length; i++) {
      const [a, b] = [this.#way[i - 1], this.#way[i]];
      const part = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
      this.#lengths.push(part);
      this.#long += part;
    }
    this.#gone = 0;
  }
  update(seconds: number, clock: number, number: number): void {
    const role = this.#role;
    if (!role) return;
    const { body } = this;
    const { object } = body;
    const moves = this.#gone < this.#long - 0.02;
    let [x, y, z] = [role.x, role.y, role.z];
    if (moves) {
      // A push, a long glide, and a soft stop.
      const left = this.#long - this.#gone;
      const speed = 0.22 + 1.05 * soft(this.#gone * 1.6 + 0.1) * soft(left * 1.1);
      this.#gone = Math.min(this.#long, this.#gone + speed * seconds);
      let rest = this.#gone;
      let i = 0;
      while (i < this.#lengths.length - 1 && rest > (this.#lengths[i] ?? 0))
        rest -= this.#lengths[i++] ?? 0;
      const [a, b] = [this.#way[i], this.#way[i + 1]];
      if (a && b) {
        const share = rest / Math.max(0.01, this.#lengths[i] ?? 1);
        [x, y, z] = [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, -0.04];
        const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const long = this.#long > 1.4 && far > 0.25;
        body.pose(long ? 'swim' : 'float');
        // The head goes first, the face a little to us.
        if (long) {
          this.#aim.setFromAxisAngle(FRONT, Math.atan2(-(b[0] - a[0]), b[1] - a[1]));
          this.#aim.multiply(SIDE.setFromAxisAngle(UP, b[0] > a[0] ? -0.7 : 0.7));
        }
      }
    } else {
      body.pose(role.pose);
      this.#aim.setFromAxisAngle(FRONT, role.roll);
      this.#aim.multiply(SIDE.setFromAxisAngle(UP, role.yaw));
    }
    const calm = role.pose === 'sleep' ? 0.25 : 1;
    const t = clock + number * 7;
    if (!moves) {
      x += 0.035 * calm * Math.sin(t * 0.43);
      y += 0.045 * calm * Math.sin(t * 0.57 + 1);
      this.#aim.multiply(SIDE.setFromAxisAngle(FRONT, 0.05 * calm * Math.sin(t * 0.39)));
    }
    if (this.#fresh) {
      this.#at.set(x, y, z);
      this.#turn.copy(this.#aim);
      this.#fresh = false;
    }
    this.#at.lerp(SPOT.set(x, y, z), 1 - Math.exp(-seconds * 7));
    this.#turn.slerp(this.#aim, 1 - Math.exp(-seconds * 2.6));
    object.position.copy(this.#at);
    object.quaternion.copy(this.#turn);
    body.update(seconds, clock);
  }
}

/** The own station, from outside above the Earth, and open like a doll's house. */
export class StationRoom implements Room {
  on = false;
  readonly camera = new PerspectiveCamera(36, 1.8, 0.1, 900);
  view: StationView = 'outside';
  /** The room that is looked at from near by. */
  near: RoomKey | null = null;
  /** The module that is about to be chosen shows itself in light. */
  chosen: ModuleKey | null = null;
  plans = false;
  /** Px that are under a panel at the left and at the lower edge. */
  readonly covered = { left: 0, bottom: 0 };
  readonly people: Mark[] = [];
  readonly places: Mark[] = [];
  onSound: ((what: 'puff' | 'touch' | 'latch') => void) | null = null;
  /** The newest module hangs in its place. */
  onDocked: (() => void) | null = null;

  readonly #space: Space;
  readonly #scene = new Scene();
  readonly #kit: MeetKit;
  readonly #harbour: MeetKit;
  readonly #outside: Outside;
  readonly #rooms: Rooms;
  readonly #sky: OrbitSky;
  readonly #surface: MeshStandardMaterial;
  readonly #matte: MeshStandardMaterial;
  readonly #cut = new Plane(new Vector3(0, 0, -1), 30);
  readonly #walkers: Walker[] = [];
  readonly #ghosts = new Map<ModuleKey, Ghost>();
  readonly #things = new Map<ThingKey, Group>();
  readonly #puffs = new Puffs();
  #look: StationLook;
  #clock = 0;
  #picture = 0;
  /** Seconds since the start of a day of the crew. */
  #open = 0;
  #docks = 0;
  #docked = false;
  #turned = 0;
  readonly #eye = new Vector3(14, 3, 16);
  readonly #aim = new Vector3(5, 0, 0);
  #fov = 34;
  #settled = false;
  /** Rad: where the Sun begins, and how fast it goes. */
  hour = 0.9;

  private constructor(
    space: Space,
    look: StationLook,
    kits: [MeetKit, MeetKit],
    surface: MeshStandardMaterial,
  ) {
    this.#space = space;
    this.#look = look;
    [this.#kit, this.#harbour] = kits;
    this.#surface = surface;
    this.#outside = buildOutside(
      this.#kit,
      look.modules,
      look.arriving,
      look.accent,
      this.#harbour,
    );
    this.#rooms = new Rooms(look.modules);
    this.#rooms.object.visible = false;
    const scene = this.#scene;
    scene.add(this.#outside.object, this.#rooms.object, this.#puffs.points);
    this.#sky = new OrbitSky(scene, this.#kit.halo);
    this.#matte = this.#rooms.matte;
    const { ships } = this.#outside;
    ships.crew.position.x = PORTS.crew;
    ships.guest.position.x = PORTS.guest;
    ships.guest.rotation.y = Math.PI;
    this.#docked = look.arriving === null;
    for (const key of ['lab', ...look.modules] as RoomKey[]) this.places.push({ key, x: 0, y: 0 });
  }

  static async make(
    gl: WebGLRenderer,
    screen: Screen,
    space: Space,
    look: StationLook,
  ): Promise<StationRoom> {
    const [satellites, sheets] = await Promise.all([
      loadSatellite(),
      loadSheets(),
      document.fonts.load("800 60px 'Archivo'"),
    ]);
    const kits: [MeetKit, MeetKit] = [
      new MeetKit(satellites.folds, meetText.painted),
      new MeetKit(satellites.folds, meetText.painted),
    ];
    await pause();
    const room = new StationRoom(space, look, kits, indoors(rocketSurface(sheets), true));
    await pause();
    room.#outside.object.traverse((one) => {
      const { material } = one as unknown as { material?: MeshStandardMaterial };
      if (!material || one.type === 'Sprite') return;
      if (isOf(one, room.#outside.ships.crew) || isOf(one, room.#outside.ships.guest)) return;
      material.clippingPlanes = [room.#cut];
      material.side = DoubleSide;
    });
    for (const [i, { key }] of look.people.entries()) {
      room.#join(key, i);
      await pause();
    }
    for (const key of ['living', 'power', 'greenhouse', 'cupola', 'dock'] as const)
      if (!look.modules.includes(key)) {
        const ghost = new Ghost(room.#harbour, key);
        room.#ghosts.set(key, ghost);
        room.#scene.add(ghost.mesh);
        await pause();
      }
    for (const key of [...Object.values(THINGS_OF), ...Object.values(LUGGAGE)]) {
      if (room.#things.has(key)) continue;
      const thing = buildThing(key, room.#matte);
      thing.visible = false;
      room.#things.set(key, thing);
      room.#scene.add(thing);
    }
    room.#scene.environment = spaceMirror(gl, space.noise);
    gl.localClippingEnabled = true;
    room.#sky.set(room.hour);
    screen.begin(gl, true);
    room.#all(true);
    const programs = gl.compileAsync(room.#scene, room.camera);
    gl.setRenderTarget(null);
    await programs;
    return room;
  }
  #all(on: boolean): void {
    this.#rooms.object.visible = on;
    for (const { body } of this.#walkers) body.object.visible = on;
    for (const thing of this.#things.values()) thing.visible = on;
    for (const ghost of this.#ghosts.values()) ghost.set(on ? 0.5 : 0, false, 0);
  }
  /** Draws everything once behind the dark, so that nothing stutters later. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    this.#all(true);
    this.#puffs.jet(new Vector3(), UP, 1);
    this.#puffs.update(0.01, 100);
    this.camera.updateMatrixWorld();
    screen.begin(gl, true);
    gl.localClippingEnabled = true;
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, this.camera);
    gl.setRenderTarget(null);
    this.#puffs.clear();
    this.#all(false);
  }
  #join(key: string, number: number): Walker {
    const walker = new Walker(new Dweller(this.#surface, key, number));
    this.#walkers.push(walker);
    this.#scene.add(walker.body.object);
    this.people.push({ key, x: 0, y: 0 });
    return walker;
  }

  /** What of it is looked at, and how much of the picture a panel covers. */
  aim(
    { view, near, plans, chosen }: Pick<StationRoom, 'view' | 'near' | 'plans' | 'chosen'>,
    bottom: number,
  ): void {
    Object.assign(this, { view, near, plans, chosen });
    this.covered.bottom = bottom;
  }
  /** People come, go and quarrel. For other modules a new room is made. */
  show(look: StationLook): void {
    this.#look = look;
    for (const [i, { key }] of look.people.entries())
      if (!this.#walkers.some(({ body }) => body.key === key)) this.#join(key, i);
  }
  setHour(): void {
    // Up here the Sun follows from the flight.
  }
  turn(by: number): void {
    this.#turned = Math.min(1.1, Math.max(-1.1, this.#turned + by));
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#clock += seconds;
    const clock = this.#clock;
    const wants = this.view === 'inside' ? 1 : 0;
    this.#open += (wants - this.#open) * (1 - Math.exp(-seconds * 3));
    if (Math.abs(wants - this.#open) < 0.002) this.#open = wants;
    const open = soft(this.#open);
    this.#cut.constant = CUT + 5.8 * (1 - open);
    this.#rooms.object.visible = this.#open > 0.02;
    this.#sky.set(this.hour + clock * 0.021);
    this.#live(seconds, clock);
    this.#dock(seconds);
    this.#dress(clock);
    this.#frame(seconds, width, height);
    const { camera } = this;
    const [, high] = screen.drawn(true);
    this.#puffs.light = 0.12 + 0.88 * this.#sky.day;
    this.#puffs.update(seconds, high);
    const before = gl.toneMappingExposure;
    const exposure = this.#sky.exposure;
    gl.toneMappingExposure = exposure;
    roomLight.value = 1.02 / exposure;
    this.#rooms.shining.color.setScalar(0.95 / exposure);
    gl.localClippingEnabled = true;
    screen.begin(gl, true);
    this.#sky.drawPlanet(gl, this.#space.planet, camera, clock * 0.0045, BELOW);
    // The Sun is slow, so the shadows need not be new in every picture.
    gl.shadowMap.needsUpdate = this.#picture++ % 4 === 0 || !this.#docked;
    gl.clearDepth();
    gl.render(this.#scene, camera);
    screen.end(gl);
    gl.toneMappingExposure = before;
  }

  #live(seconds: number, clock: number): void {
    const { modules, people, event, guest, trouble } = this.#look;
    const seen = this.#rooms.object.visible;
    // While something has to be decided nobody goes anywhere.
    const home = { modules, people, event, trouble: trouble ? guest : null };
    for (const [i, walker] of this.#walkers.entries()) {
      const at = people.findIndex(({ key }) => key === walker.body.key);
      walker.body.object.visible = seen && at >= 0;
      if (at < 0) continue;
      walker.go(this.#same(walker, roleOf(home, at, clock)));
      walker.update(seconds, clock, i);
    }
    for (const thing of this.#things.values()) thing.visible = false;
    const key = event ? THINGS_OF[event.key] : trouble && guest ? LUGGAGE[guest] : undefined;
    const who = event ? event.who[0] : guest;
    const owner = this.#walkers.find(({ body }) => body.key === who)?.body.object;
    const thing = key && this.#things.get(key);
    if (thing && owner && seen) {
      thing.visible = true;
      const far = key === 'screwdriver' ? 1.05 : key === 'cake' || key === 'spoon' ? 0.62 : 0.42;
      SPOT.set(key === 'guitar' ? 0.02 : far, key === 'guitar' ? 0.02 : 0.12, 0.26);
      if (key === 'guitar') SPOT.applyQuaternion(owner.quaternion);
      thing.position.copy(owner.position).add(SPOT);
      thing.position.y += 0.03 * Math.sin(clock * 0.8);
      const spins = key === 'cake' || key === 'guitar' ? 0 : clock * 0.5;
      thing.rotation.set(
        0.15,
        key === 'guitar' ? 0.35 : spins * 0.6,
        key === 'guitar' ? -1.15 : 0.3 * Math.sin(clock * 0.6) + spins * 0.4,
      );
    }
    if (event?.key === 'fire' && seen && Math.random() < seconds * 9)
      this.#puffs.jet(SPOT.set(-0.3, 0.2, -0.45), OUT, 0.35);
  }
  /** A role that says the same as before is the same. */
  #same({ role }: Walker, next: Role): Role {
    if (!role) return next;
    const same =
      role.room === next.room &&
      role.x === next.x &&
      role.pose === next.pose &&
      role.feels === next.feels;
    return same ? role : next;
  }

  #dock(seconds: number): void {
    const { arriving } = this.#look;
    const { arriving: piece } = this.#outside;
    if (!arriving || !piece || this.#docked) return;
    const before = this.#docks;
    this.#docks += seconds;
    const share = Math.min(1, this.#docks / DOCKS);
    const far = 11 * (1 - share) ** 2.2;
    const [x, y] = COMES[arriving];
    piece.position.set(x * far, y * far, 0.4 * far * 0.1);
    piece.rotation.x = 0.12 * (1 - share) ** 2;
    if (Math.floor(before / 1.7) !== Math.floor(this.#docks / 1.7) && share < 0.95) {
      const [cx, cy] = MIDDLE[arriving];
      SPOT.set(cx + piece.position.x - x, cy + piece.position.y - y, 0.9);
      this.#puffs.jet(SPOT, SIDEWAYS.set(-x, -y, 0.3).normalize(), 0.8);
      this.onSound?.('puff');
    }
    if (share >= 1) {
      this.#docked = true;
      piece.position.set(0, 0, 0);
      this.onSound?.('touch');
      setTimeout(() => this.onSound?.('latch'), 700);
      this.onDocked?.();
    }
  }

  #dress(clock: number): void {
    const { broken, guest, people } = this.#look;
    const { windows, beacon, dish, wing, ships } = this.#outside;
    const shut = 1 - soft(this.#open * 1.8);
    for (const lamp of windows) glow(lamp, shut * (people.length > 0 ? 0.9 : 0.25));
    beacon?.set(Math.sin(clock * 2.4) > 0.9 && shut > 0.5 ? 1 : 0);
    // The dome is open to the front as well.
    this.#kit.material('glass').visible = this.#open < 0.5;
    const bent = broken.includes('wing');
    wing.whole.visible = !bent && this.#open < 0.98;
    wing.bent.visible = bent && this.#open < 0.98;
    dish?.hang(broken.includes('antenna') ? 1 : 0);
    ships.crew.visible = people.length > 0;
    ships.guest.visible = guest !== null && this.#look.modules.includes('dock');
    // A small white plume where the air goes out.
    if (broken.includes('leak') && Math.random() < 0.35 && this.#open < 0.4)
      this.#puffs.jet(SPOT.set(5.45, 0.86, 1.0), OUT, 0.3);
    for (const [key, ghost] of this.#ghosts) {
      const now = ghost.mesh.material.uniforms['power']?.value as number;
      const wants =
        !this.plans || this.#open > 0.1 ? 0 : this.chosen === key ? 1 : this.chosen ? 0 : 0.42;
      ghost.set(now + (wants - now) * 0.08, this.chosen === key, clock);
    }
  }

  #frame(seconds: number, width: number, height: number): void {
    const aspect = width / Math.max(1, height);
    const { modules, arriving } = this.#look;
    const plans = this.plans && this.view === 'outside';
    const right = plans ? endOf(['living', 'dock']) : endOf(modules);
    const high = plans || modules.includes('power') || modules.includes('greenhouse') ? 5 : 1.5;
    const low = plans || modules.includes('cupola') ? -2.5 : -1.5;
    const open = this.view === 'inside';
    const { left, bottom } = this.covered;
    // What is free of panels has to hold all of it.
    const wide = Math.max(0.3, (width - left) / width);
    const tall = Math.max(0.3, (height - bottom) / height);
    let fov = 34;
    if (open) {
      const near = this.near;
      const from = -2.6;
      let [x, y, w, h] = [
        (from + right) / 2,
        (high + low) / 2 - 0.1,
        right - from + 0.8,
        high - low + 0.8,
      ];
      if (near && near !== 'power') {
        [x, y] = MIDDLE[near];
        [w, h] = near === 'living' ? [5.2, 2.7] : near === 'greenhouse' ? [3.4, 3.8] : [4.2, 2.7];
      }
      fov = 30;
      const half = Math.tan((fov * Math.PI) / 360);
      const far = Math.max(h / (2 * half * tall), w / (2 * half * aspect * wide));
      WANTS.set(
        x + this.#turned * 2.4 + 0.25 * Math.sin(this.#clock * 0.11),
        y + far * 0.17,
        CUT + far,
      );
      LOOKS.set(x, y, 0);
    } else {
      const middle = (right - 2.2) / 2;
      const size = Math.max(9, right + 5) * (arriving && !this.#docked ? 1.25 : 1);
      const angle = 0.62 + this.#turned + 0.32 * Math.sin(this.#clock * 0.045);
      const half = Math.tan((fov * Math.PI) / 360);
      const far = (size * 0.62) / (half * Math.min(aspect * wide, 1.7) * (plans ? 0.8 : 1));
      WANTS.set(middle + Math.sin(angle) * far, 1.2 + far * 0.26, Math.cos(angle) * far);
      LOOKS.set(middle, (high + low) * (plans ? 0.5 : 0.28), 0);
    }
    const k = this.#settled ? 1 - Math.exp(-seconds * 2.6) : 1;
    this.#settled = true;
    this.#eye.lerp(WANTS, k);
    this.#aim.lerp(LOOKS, k);
    this.#fov += (fov - this.#fov) * k;
    const { camera } = this;
    camera.position.copy(this.#eye);
    camera.lookAt(this.#aim);
    camera.aspect = aspect;
    camera.fov = this.#fov;
    camera.near = 0.3;
    // The picture moves to where no panel is.
    camera.setViewOffset(width, height, -left / 2, bottom / 2, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#sky.shade((right - 2) / 2, 0.8, 0, Math.max(6.5, right * 0.62 + 1));
    for (const mark of this.people) {
      const body = this.#walkers.find(({ body: one }) => one.key === mark.key)?.body.object;
      if (body) project(mark, SPOT.copy(body.position), camera);
    }
    for (const mark of this.places) {
      const [x, y] = MIDDLE[mark.key as RoomKey];
      project(mark, SPOT.set(x, y, 0), camera);
    }
  }

  dispose(): void {
    this.#scene.environment?.dispose();
    this.#scene.traverse((one) => {
      const { geometry } = one as unknown as { geometry?: { dispose(): void } };
      if (one.type !== 'Sprite') geometry?.dispose();
    });
    this.#kit.dispose();
    this.#harbour.dispose();
    this.#rooms.dispose();
    this.#sky.dispose();
    this.#surface.dispose();
    this.#puffs.points.material.dispose();
    for (const ghost of this.#ghosts.values()) ghost.mesh.material.dispose();
  }
}

const UP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);
const OUT = new Vector3(0.1, 0.62, 0.78);
const SPOT = new Vector3();
const SIDEWAYS = new Vector3();
const WANTS = new Vector3();
const LOOKS = new Vector3();
const SIDE = new Quaternion();
const project = (mark: Mark, at: Vector3, camera: PerspectiveCamera) => {
  at.project(camera);
  mark.x = at.x * 0.5 + 0.5;
  mark.y = 0.5 - at.y * 0.5;
};
/** The glass stays, but its shine is not cut with the hull. */
const glow = (lamp: Lamp, power: number) => lamp.set(power * between(0, 0.3, power + 0.01));
const isOf = (one: { parent: unknown }, group: Group): boolean => {
  for (let up: unknown = one; up; up = (up as { parent: unknown }).parent)
    if (up === group) return true;
  return false;
};
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
