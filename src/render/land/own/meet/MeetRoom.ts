import {
  BoxGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  NormalBlending,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  AdditiveBlending,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import {
  type MeetFlight,
  type MeetPlan,
  type Section,
  THINK,
} from '../../../../game/company/rocket/meet.ts';
import { dipAt, sunAhead } from '../../../../sim/meeting.ts';
import { meetText } from '../../../../text/meet.ts';
import { loadSatellite, openWings } from '../../../craft/Satellite.ts';
import type { Room } from '../../LandStage.ts';
import type { Planet } from '../../Planet.ts';
import type { Screen } from '../../Screen.ts';
import { SUN_POWER, sunlightAt } from '../../light.ts';
import {
  type Craft,
  buildCarrier,
  buildCatcher,
  buildEyeBarrel,
  buildEyeBody,
  buildEyeFront,
  buildJunk,
  buildLost,
  buildStation,
  buildSupply,
  buildTug,
} from './craft.ts';
import { Flame, Net, Puffs, spaceMirror } from './effects.ts';
import { type Lamp, MeetKit } from './kit.ts';
import { type Eye, type Stand, look, secondsOf } from './shots.ts';

/** What the launch has already loaded, and what this scene uses again. */
export interface Space {
  readonly planet: Planet;
  readonly noise: Texture;
}
interface Listener {
  /** The film has reached a part. */
  onSection: (key: string) => void;
  /** It stands still at a call until the flight goes on. */
  onAsk: () => void;
  onEnd: () => void;
  /** Something can be heard: a puff, a latch, a lamp. */
  onSound: (what: 'puff' | 'touch' | 'latch' | 'light' | 'lamps' | 'bump' | 'net') => void;
}
/** Read by the page for every picture, never through React. */
export interface MeetNow {
  section: string;
  /** m between the two, and m/s towards each other. */
  distance: number;
  speed: number;
  gas: number;
  battery: number;
  /** The camera of the craft is on. */
  aims: boolean;
  /** Half the size of the other port in that picture, in shares of its height. */
  ring: number;
  /** Where the other craft is on the page, 0 to 1, and if it is so far away that it needs a mark. */
  markX: number;
  /** The middle of what the camera sees, from the upper edge. It moves up while a card is open. */
  middle: number;
  markY: number;
  marked: boolean;
  /** They hang together. */
  joined: boolean;
  /** Nobody is near any more, so distance and speed say nothing. */
  alone: boolean;
}

/** The Sun stands a little to the side of the way, so that every craft has a light and a dark side. */
const ASIDE = 0.36;
/** The place below at the moment of contact: the Adriatic, with all of Italy and its lights. */
const BELOW: Readonly<Record<string, { latitude: number; longitude: number }>> = {
  rescue: { latitude: 24, longitude: -76 },
  junk: { latitude: 36, longitude: 14 },
  telescope: { latitude: 27, longitude: 38 },
  station: { latitude: 41, longitude: 4 },
  dock: { latitude: 43, longitude: 10 },
};
const X = new Vector3(1, 0, 0);
const soft = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
const between = (low: number, high: number, x: number) => soft((x - low) / (high - low));

/** The meeting of two craft in orbit. It plays what was calculated and stops for every call. */
export class MeetRoom implements Room {
  on = false;
  /** The last picture of the docking: the player's own station with its lights on. */
  picture: HTMLCanvasElement | null = null;
  readonly camera = new PerspectiveCamera(40, 1.8, 0.05, 900);
  readonly now: MeetNow = {
    section: '',
    distance: 0,
    speed: 0,
    gas: 1,
    battery: 1,
    aims: false,
    ring: 0,
    markX: 0.5,
    middle: 0.5,
    markY: 0.5,
    marked: false,
    joined: false,
    alone: false,
  };
  #tells: Partial<Listener> = {};
  #covered = 0;
  #lifted = 0;

  readonly #space: Space;
  readonly #plan: MeetPlan;
  readonly #scene = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  /** By night the Moon stands behind both, so that nobody loses sight of their edges. */
  readonly #moon = new DirectionalLight(0x9fc0ff, 0);
  #dusk = 0;
  readonly #near = new PointLight(0xffe0b0, 0, 14, 1.6);
  /** Both craft once they hang together, turning around the place where they touch. */
  readonly #pair = new Group();
  readonly #kit: MeetKit;
  readonly #chaser: Craft;
  readonly #target: Craft;
  /** The pieces that were there before, with the target. */
  readonly #turning = new Group();
  readonly #reach: number;
  readonly #puffs = new Puffs();
  readonly #flame = new Flame();
  readonly #net: Net | null;
  readonly #cord: Mesh;
  readonly #chip: Mesh;
  readonly #blobs = new Group();
  readonly #flare: Sprite;
  /** The Sun itself inside its glare. */
  readonly #core: Sprite;
  readonly #glint: Sprite;
  readonly #streak: readonly Sprite[];
  #flight: MeetFlight;
  #index = 0;
  /** Seconds in this part of the film, and of the flight. */
  #film = 0;
  #t = 0;
  #clock = 0;
  #asked = -1;
  #ended = false;
  #begun = false;
  #open = 0;
  readonly #lit = { left: 0, right: 0, red: 0 };
  readonly #sounded = new Set<string>();
  readonly #eye: Eye = {
    x: 0,
    y: 0,
    z: 0,
    lookX: 1,
    lookY: 0,
    lookZ: 0,
    fov: 40,
    aims: false,
  };
  /** How far the place where they touch lies beside the way. */
  readonly #aside = new Vector3();
  /** The first contact, for the ground below. */
  readonly #contactAt = { t: 0 };

  private constructor(space: Space, plan: MeetPlan, flight: MeetFlight, kit: MeetKit, craft: Pair) {
    this.#space = space;
    this.#plan = plan;
    this.#flight = flight;
    this.#kit = kit;
    this.#chaser = craft.chaser;
    this.#target = craft.target;
    this.#reach = craft.reach;
    const scene = this.#scene;
    this.#turning.add(craft.target.object);
    if (craft.before) this.#turning.add(craft.before);
    this.#pair.add(this.#turning, craft.chaser.object);
    scene.add(this.#pair, this.#sun, this.#sun.target, this.#sky, this.#moon, this.#near);
    this.#moon.position.set(0.35, 0.75, -1);
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.6;
    this.#net = flight.tool === 'net' ? new Net(craft.target.size * 0.62) : null;
    this.#cord = new Mesh(new BoxGeometry(1, 0.012, 0.012), kit.material('craft paint'));
    paintWhite(this.#cord);
    this.#cord.visible = false;
    if (this.#net) this.#pair.add(this.#net.mesh);
    this.#pair.add(this.#cord);
    // What breaks off: a bent plate, or paint in round drops.
    this.#chip = new Mesh(new BoxGeometry(0.62, 0.025, 0.4), kit.material('silver foil'));
    paintWhite(this.#chip);
    for (let i = 0; i < 16; i++) {
      const r = 0.04 + 0.13 * Math.abs(Math.sin(i * 7.3));
      const drop = new Mesh(new SphereGeometry(r, 18, 12), kit.material('craft paint'));
      paintWhite(drop);
      drop.position.set(Math.sin(i * 3.1) * 0.9, Math.sin(i * 5.7) * 0.6, Math.cos(i * 4.3) * 0.7);
      this.#blobs.add(drop);
    }
    this.#blobs.visible = this.#chip.visible = false;
    this.#flame.mesh.position.x = craft.chaser.engine ?? -1;
    craft.chaser.object.add(this.#flame.mesh);
    const shine = (color: number, over = false) =>
      new Sprite(
        new SpriteMaterial({
          map: kit.halo,
          color,
          blending: AdditiveBlending,
          transparent: true,
          depthWrite: false,
          depthTest: !over,
          toneMapped: false,
        }),
      );
    this.#flare = shine(0xfff3dc, true);
    this.#flare.renderOrder = 20;
    this.#core = shine(0xffffff, true);
    this.#core.material.blending = NormalBlending;
    this.#core.renderOrder = 21;
    this.#glint = shine(0xffffff);
    this.#streak = Array.from({ length: 26 }, (_, i) => shine(i < 4 ? 0xfff2d8 : 0xff9a4a));
    for (const one of this.#streak) one.visible = false;
    scene.add(
      this.#chip,
      this.#blobs,
      this.#puffs.points,
      this.#flare,
      this.#core,
      this.#glint,
      ...this.#streak,
    );
  }

  /** Builds the two craft while something else is shown, and lets the chip prepare its programs. */
  static async make(
    gl: WebGLRenderer,
    screen: Screen,
    space: Space,
    flight: MeetFlight,
  ): Promise<MeetRoom> {
    const [satellites] = await Promise.all([
      loadSatellite(),
      document.fonts.load("800 60px 'Archivo'"),
    ]);
    const { plan } = flight;
    const kit = new MeetKit(satellites.folds, meetText.painted);
    await pause();
    const before = plan.kind === 'telescope' && plan.leg === 3 ? buildEyeBody(kit) : null;
    await pause();
    const make = (): Craft => {
      if (plan.kind === 'rescue') return buildLost(kit, satellites);
      if (plan.junk) return buildJunk(kit, plan.junk);
      if (plan.kind === 'telescope')
        return plan.leg === 3 ? buildEyeBarrel(kit) : buildEyeBody(kit);
      return buildStation(kit);
    };
    const target = make();
    await pause();
    const come = (): Craft => {
      if (plan.kind === 'rescue') return buildTug(kit);
      if (plan.junk) return buildCatcher(kit, flight.tool === 'net' ? 'net' : 'arm');
      if (plan.kind === 'dock') return buildSupply(kit);
      if (plan.kind === 'station') return buildCarrier(kit, 1.05);
      if (plan.leg === 1) return buildCarrier(kit, 0.9);
      return plan.leg === 2 ? buildEyeBarrel(kit) : buildEyeFront(kit);
    };
    const chaser = come();
    await pause();
    let { reach } = target;
    let first: Group | null = null;
    if (before) {
      // The second piece already hangs on the first one, with its back to us.
      first = before.object;
      first.position.x = target.reach + before.reach;
      openWings(before.wings, () => 1);
      reach = 1.27;
    }
    const room = new MeetRoom(space, plan, flight, kit, { chaser, target, reach, before: first });
    room.#scene.environment = spaceMirror(gl, space.noise);
    room.#warm(gl);
    screen.begin(gl, true);
    const programs = gl.compileAsync(room.#scene, room.camera);
    gl.setRenderTarget(null);
    await programs;
    return room;
  }

  /** Draws everything once behind the dark, so that nothing stutters later. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    this.#warm(gl);
    screen.begin(gl, true);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, this.camera);
    gl.setRenderTarget(null);
    this.#rest();
  }

  /** Shows everything at once that can ever be seen. */
  #warm(gl: WebGLRenderer): void {
    this.camera.position.set(-14, 6, 14);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    for (const craft of [this.#chaser, this.#target])
      for (const lamp of Object.values(craft.lamps)) lamp.set(1);
    for (const one of [
      this.#cord,
      this.#chip,
      this.#blobs,
      this.#flare,
      this.#core,
      ...this.#streak,
    ])
      one.visible = true;
    this.#net?.fold(1.5);
    this.#flame.set(1, 0);
    this.#near.intensity = this.#moon.intensity = 1;
    this.#puffs.jet(new Vector3(), X, 1);
    this.#puffs.update(0.01, 100);
    gl.shadowMap.needsUpdate = true;
  }
  #rest(): void {
    this.#flame.set(0, 0);
    this.#puffs.clear();
    for (const one of [
      this.#cord,
      this.#chip,
      this.#blobs,
      this.#flare,
      this.#core,
      ...this.#streak,
    ])
      one.visible = false;
  }

  /** Who wants to know what happens. Nobody again without anything. */
  listen(tells: Partial<Listener> = {}): void {
    this.#tells = tells;
    // Whoever listens late still hears where the film is.
    const { section } = this.now;
    if (section !== '' && section !== 'ask') tells.onSection?.(section);
    if (this.#asked === this.#index && this.#waits) tells.onAsk?.();
  }
  /** So many pixels at the lower edge lie under a card. The picture moves up. */
  cover(pixels: number): void {
    this.#covered = pixels;
  }
  setHour(): void {
    // Up here the Sun follows from the flight.
  }
  turn(): void {
    // The film chooses its own views.
  }

  /** The flight goes on with what the player has said. */
  fly(flight: MeetFlight): void {
    this.#flight = flight;
  }
  /** Begins with the part after so many answers. */
  startAfter(answers: number): void {
    const { sections } = this.#flight;
    let left = answers;
    const at = sections.findIndex(({ key }) => key === 'ask' && left-- === 1);
    this.#enter(answers === 0 ? 0 : Math.min(at + 1, sections.length - 1));
  }

  /** For pictures: stands still in a part, at a share of it. */
  showAt(key: string, share: number, which: number, step: (seconds: number) => void): boolean {
    const { sections } = this.#flight;
    const found = sections.map((one, i) => [one, i] as const).filter(([one]) => one.key === key);
    const [section, index] = found[which] ?? [];
    if (!section || index === undefined) return false;
    this.#begun = true;
    this.now.joined = sections
      .slice(0, index)
      .some((one) => one.key === 'held' || one.key === 'crooked');
    Object.assign(this.#lit, { left: 0, right: 0, red: 0 });
    this.#puffs.clear();
    this.#enter(index);
    // It runs up to that moment, so that everything that moves is where it would be.
    const long = key === 'ask' ? 8 : this.#secondsOf(section);
    const last = Math.min(1.5, share * long);
    this.#film = share * long - last;
    this.#t = section.from + (this.#film / long) * (section.to - section.from);
    for (let left = last; left > 0.05; left -= 0.1) step(0.1);
    return true;
  }

  /** To the next call, or to the end. */
  skip(): void {
    const { sections } = this.#flight;
    const now = sections[this.#index];
    if (now?.key === 'ask') return;
    const next = sections.findIndex(({ key }, i) => i > this.#index && key === 'ask');
    this.#enter(next < 0 ? sections.length - 1 : next);
    if (next < 0) this.#film = 1e6;
  }

  #enter(index: number): void {
    const { sections } = this.#flight;
    const section = sections[index];
    if (!section) return;
    // Whoever jumps past the contact finds the two together.
    if (sections.some(({ key }, i) => i < index && (key === 'held' || key === 'crooked')))
      this.now.joined = true;
    this.#index = index;
    this.#film = 0;
    this.#t = section.from;
    this.now.section = section.key;
    this.#sounded.clear();
    if (section.key !== 'ask') this.#tells.onSection?.(section.key);
  }

  /** Whether the way, seen from here, still waits for the player. */
  get #waits(): boolean {
    const { sections, next } = this.#flight;
    return next !== null && this.#index === sections.length - 1;
  }

  #once(what: string): boolean {
    if (this.#sounded.has(what)) return false;
    this.#sounded.add(what);
    return true;
  }

  #step(seconds: number): Section | null {
    if (!this.#begun) {
      this.#begun = true;
      if (this.now.section === '') this.#enter(0);
    }
    const { sections } = this.#flight;
    const section = sections[this.#index];
    if (!section) return null;
    this.#film += seconds;
    const before = this.#t;
    if (section.key === 'ask') {
      if (this.#waits) {
        // Time runs ever slower while somebody thinks, and never past the moment that counts.
        this.#t = section.from + THINK * (1 - Math.exp(-this.#film / 6));
        if (this.#asked !== this.#index) {
          this.#asked = this.#index;
          this.#tells.onAsk?.();
        }
      } else {
        this.#t = Math.min(section.to, this.#t + seconds * 2.4);
        if (this.#t >= section.to) this.#enter(this.#index + 1);
      }
    } else {
      const real = section.to - section.from;
      const long = this.#secondsOf(section);
      this.#t = section.from + real * Math.min(1, this.#film / long);
      if (this.#film >= long) {
        if (this.#index < sections.length - 1) this.#enter(this.#index + 1);
        else if (!this.#ended) {
          this.#ended = true;
          this.#tells.onEnd?.();
        }
      }
    }
    this.#fire(before, this.#t);
    return sections[this.#index] ?? null;
  }

  #secondsOf({ key, from, to }: Section): number {
    return Math.max(0.1, secondsOf(key, this.#plan.kind, to - from, this.#net !== null));
  }

  /** Puffs of gas for every change of speed that was calculated. */
  #fire(from: number, to: number): void {
    if (to <= from) return;
    const { arcs } = this.#flight.track;
    const { jets, object } = this.#chaser;
    for (const { at, push } of arcs) {
      if (at <= from || at > to) continue;
      // CW: x up, y ahead, z to the side. Here: x ahead, y up, z to the side.
      WAY.set(push.y, push.x, push.z);
      const strong = WAY.length();
      if (strong < 0.004) continue;
      WAY.multiplyScalar(-1 / strong).applyQuaternion(object.quaternion);
      const sound = strong > 0.02;
      for (const jet of jets) {
        SPOT.set(...jet).applyMatrix4(object.matrixWorld);
        this.#puffs.jet(SPOT, WAY, Math.min(1, 0.25 + strong * 3));
      }
      if (sound) this.#tells.onSound?.('puff');
    }
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#clock += seconds;
    const section = this.#step(seconds);
    if (!section) return;
    const share =
      section.key === 'ask'
        ? 1 - Math.exp(-this.#film / 14)
        : Math.min(1, this.#film / this.#secondsOf(section));
    const stand = this.#place(section, share, seconds);
    this.#light();
    const lift = ((this.#covered / Math.max(1, height)) * 1000) / 2;
    this.#lifted += (lift - this.#lifted) * (1 - Math.exp(-seconds * 4));
    this.#aim(section, share, stand, width / Math.max(1, height));
    this.#dress(section, share, stand);
    this.#tell(section, share, stand);

    const { camera } = this;
    const [, high] = screen.drawn(true);
    this.#puffs.light = 0.12 + 0.88 * this.#day;
    this.#puffs.update(seconds, high);
    const exposure = gl.toneMappingExposure;
    gl.toneMappingExposure = this.#exposure();
    screen.begin(gl, true);
    const { planet } = this.#space;
    const { altitude, track } = this.#flight;
    const place = BELOW[this.#plan.kind] ?? BELOW['dock'];
    const stars = planet.stars;
    planet.stars = 0.35 + 0.65 * (1 - this.#day);
    planet.moon = 1 - 0.75 * this.#dusk;
    planet.draw(gl, camera, altitude, track.n * (this.#t - this.#contact()), SUN, place);
    planet.stars = stars;
    planet.moon = 0;
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#scene, camera);
    screen.end(gl);
    gl.toneMappingExposure = exposure;
    if (this.#ended && section.key === 'lamps' && !this.picture)
      this.picture = copyOf(gl.domElement);
  }

  /** The moment for which the ground below was chosen. */
  #contact(): number {
    const { sections } = this.#flight;
    const known = sections.find(({ key }) => key === 'evening' || key === 'last');
    // The ground must not jump when the time of the contact becomes known.
    if (this.#contactAt.t === 0) this.#contactAt.t = known?.to ?? 1300;
    return this.#contactAt.t;
  }

  #sunNow(): number {
    return sunAhead(this.#flight.sun, this.#flight.track.n, this.#t);
  }
  /** 1 in full sunlight, 0 in the shadow of the Earth. */
  #day = 1;

  #light(): void {
    const { altitude } = this.#flight;
    const angle = (this.#sunNow() * Math.PI) / 180;
    SUN.set(Math.cos(angle) * Math.cos(ASIDE), Math.sin(angle) * Math.cos(ASIDE), Math.sin(ASIDE));
    const dip = Math.sin((dipAt(altitude) * Math.PI) / 180);
    this.#day = between(-dip - 0.035, -dip + 0.03, SUN.y);
    const straight = sunlightAt(altitude / 1000, SUN.y);
    this.#sun.color.setRGB(...straight).multiplyScalar(SUN_POWER * Math.PI * 0.56);
    // The Earth sends light up from below as long as the Sun stands over it.
    const shine = between(-0.3, 0.7, SUN.y);
    this.#sky.color.setRGB(0.11 - 0.03 * shine, 0.14 - 0.02 * shine, 0.21 - 0.01 * shine);
    this.#sky.groundColor.setRGB(0.55, 0.8, 1.15).multiplyScalar(0.035 + 2.2 * shine);
    // Only the seconds before the lamps of the station are really dark.
    const { section } = this.now;
    const waits = section === 'evening' || (section === 'lamps' && this.#film < 2.2) ? 1 : 0;
    this.#dusk += (waits - this.#dusk) * 0.03;
    const moon = (1 - this.#day) * (1 - 0.9 * this.#dusk);
    this.#moon.intensity = 2.6 * moon;
    this.#sky.color.multiplyScalar(1 + 1.1 * moon);
    this.#sky.groundColor.multiplyScalar(1 + 2.4 * moon);
    // The eye may open on the night side. The Moon shows what everybody has waited for.
    if (section === 'eye' || section === 'half-eye')
      this.#sky.color.multiplyScalar(1 + 6 * (1 - between(-0.3, 0.1, SUN.y)));
    this.#scene.environmentIntensity = 0.03 + 0.97 * between(-0.35, 0.55, SUN.y);
  }

  #exposure(): number {
    const height = between(-0.42, 0.05, SUN.y);
    return 1.75 + (0.66 - 1.75) * height;
  }

  /** Puts both craft where the calculation says. */
  #place(section: Section, share: number, seconds: number): Stand {
    const { track, turns } = this.#flight;
    const chaser = this.#chaser;
    const { object } = chaser;
    const { place } = track.at(this.#t);
    const { kind } = this.#plan;
    const { key } = section;
    const port = -this.#reach;
    // The turning of the other craft, end over end.
    let turn = turns[0];
    for (const one of turns) if (one.at <= this.#t) turn = one;
    const angle = turn ? turn.angle + turn.rate * (this.#t - turn.at) : 0;
    const around = (angle * Math.PI) / 180;
    this.#turning.rotation.set(0, 0, 0);
    if (this.#flight.plan.spin > 0) this.#turning.rotation.z = around;
    else this.#turning.rotation.y = around;
    const { joined } = this.now;
    // Everybody shakes a little while the thrusters pull at a hinge.
    const shakes =
      key === 'try-shake' ? Math.sin(this.#clock * 38) * 0.014 * soft(3 - share * 3) : 0;
    if (shakes) this.#turning.rotation.z += shakes;

    // Whoever grabs something crooked has to lean in the same way, and grabs the nearer end.
    const upright = this.#flight.plan.spin > 0;
    let lean = Math.atan2(Math.sin(around), Math.cos(around));
    if (Math.abs(lean) > Math.PI / 2) lean -= Math.sign(lean) * Math.PI;
    const follows =
      this.#net !== null
        ? 0
        : joined || key === 'held' || key === 'crooked'
          ? 1
          : key === 'last'
            ? soft(share * 1.25)
            : key === 'missed'
              ? 1 - soft(share * 2)
              : 0;
    lean *= follows;
    const axis = upright ? FORWARD : UP;
    object.position.set(port - chaser.reach + place.y, place.x, place.z).applyAxisAngle(axis, lean);
    object.rotation.set(0, 0, 0);
    if (this.#releases) object.position.x = port + place.y;
    // Nothing that flies free stands quite still.
    if (!joined) {
      const c = this.#clock;
      object.rotation.set(
        0.012 * Math.sin(c * 0.31),
        0.01 * Math.sin(c * 0.23 + 1),
        0.009 * Math.sin(c * 0.27 + 2),
      );
      if (!this.#releases) this.#stray(section, share, place.y);
    }
    if (key === 'stuck') object.rotation.y -= 0.05 * share;
    if (key === 'hit') {
      const hit = between(0.3, 0.36, share);
      object.rotation.x += hit * Math.exp(-(share - 0.3) * 4) * Math.sin(this.#film * 5) * 0.16;
    }
    if (key === 'missed' && !this.#net) {
      const wild = Math.exp(-this.#film * 0.55);
      object.rotation.z += 0.09 * wild * Math.sin(this.#film * 2.1);
      object.rotation.y += 0.07 * wild * Math.sin(this.#film * 1.6);
    }
    const crooked = this.#crooked;
    if (joined && crooked && !this.#net) {
      object.rotation.z = 0.07;
      object.rotation.y = -0.05;
      object.position.y += 0.05;
    }
    if (upright) object.rotation.z += lean;
    else object.rotation.y += lean;
    SPOT.set(port, 0, 0).applyAxisAngle(axis, lean);
    const touches = SPOT.x;
    this.#aside.set(0, SPOT.y, SPOT.z);

    // Together they turn as one.
    this.#pair.position.set(0, 0, 0);
    this.#pair.rotation.set(0, 0, 0);
    if (key === 'lift' || key === 'pull') {
      // First straight, then the engine.
      const back = 1 - soft(share / 0.16);
      this.#aside.multiplyScalar(back);
      if (upright) this.#pair.rotation.z = -lean * (1 - back);
      else this.#pair.rotation.y = -lean * (1 - back);
    }
    if (key === 'pull') {
      // To slow down, the engine has to look ahead.
      const half = Math.PI * soft(share / 0.34);
      this.#pair.position.set(port, 0, 0);
      this.#pair.rotation.y -= half;
      SPOT.set(-port, 0, 0).applyAxisAngle(UP, -half);
      this.#pair.position.add(SPOT);
    }
    if (chaser.engine !== undefined) {
      const burn =
        key === 'lift'
          ? between(0.18, 0.24, share)
          : key === 'pull'
            ? between(0.38, 0.42, share)
            : 0;
      const flicker = 0.92 + 0.08 * Math.sin(this.#clock * 31) * Math.sin(this.#clock * 47);
      this.#flame.mesh.scale.set(3.2, 0.62, 0.62);
      this.#flame.set(burn * flicker, this.#clock);
    }
    this.#throw(section, share, touches, seconds);
    this.#pair.updateMatrixWorld(true);

    // The cover and the arm.
    this.#moveParts(section, share, place.y, seconds);
    const nose = object.position.x + chaser.reach;
    return {
      x: object.position.x,
      y: object.position.y,
      z: object.position.z,
      there: this.#plan.leg === 3 ? 1.1 : 0,
      port: touches,
      here: chaser.size,
      other: this.#plan.leg === 3 ? 2.5 : this.#target.size,
      nose,
      kind,
      net: this.#net !== null,
    };
  }

  /** The small error to the side that the thrusters fight, down to the one that is left at the end. */
  #stray({ key }: Section, share: number, y: number): void {
    const { tool, offset } = this.#flight;
    const last = key === 'last' ? soft(share * 1.2) : 0;
    const wide = Math.min(0.24, 0.05 + Math.abs(y) * 0.03) * (1 - last);
    const left = last * Math.min(1.6, offset) * (tool === 'port' ? 0.1 : 0.12);
    const c = this.#clock;
    this.#chaser.object.position.y += wide * Math.sin(c * 0.43 + 1) - left * 0.8;
    this.#chaser.object.position.z += wide * Math.sin(c * 0.34) + left * 0.6;
  }

  get #releases(): boolean {
    const { kind, leg } = this.#plan;
    return kind === 'station' || (kind === 'telescope' && leg === 1);
  }
  /** It hangs on, but not as it should. */
  get #crooked(): boolean {
    return this.#flight.sections.some(({ key }, i) => key === 'crooked' && i <= this.#index);
  }

  #moveParts({ key }: Section, share: number, y: number, seconds: number): void {
    const { grip, open } = this.#chaser;
    const { tool, sections } = this.#flight;
    const { joined } = this.now;
    if (grip) {
      const near = tool === 'arm' ? 1.0 : 0.5;
      const missed = key === 'missed' ? 1 - between(0, 0.3, share) : 0;
      grip(joined ? 1 : Math.max(missed, 0.75 * (1 - between(0.1, near, Math.abs(y)))));
    }
    if (tool === 'arm' && open)
      open(joined ? 1 : 0.18 + 0.82 * (1 - between(1.2, HOLD_AT, Math.abs(y))));
    if (this.#plan.leg === 3 && open) {
      // Stuck, it stands open by the width of a hand.
      const said = sections.slice(0, this.#index + 1).map((one) => one.key);
      const freed = key === 'eye' || (said.includes('eye') && this.#index === sections.length - 1);
      const begun = said.includes('joined') || said.some((one) => one.startsWith('try-'));
      const asks = joined && (key === 'ask' || begun);
      const aim = freed ? between(0.12, 0.6, share) : key === 'half-eye' ? 0.24 : asks ? 0.13 : 0;
      this.#open += (aim - this.#open) * (1 - Math.exp(-seconds * 6));
      const shakes = key === 'try-shake' ? 0.02 * Math.sin(this.#clock * 30) : 0;
      open(this.#open + shakes);
    }
    if (this.#releases) this.#moveWings(key, share);
    else if (this.#target.wings.length) openWings(this.#target.wings, () => 1);
  }

  #moveWings(key: string, share: number): void {
    const { sections } = this.#flight;
    const at = sections.findIndex((one) => one.key === 'unfold');
    const reached = at >= 0 && this.#index >= at;
    const out = !reached ? 0 : key === 'unfold' ? share : 1;
    const free = key === 'unfolded' ? between(0.05, 0.6, share) : 0;
    const shakes =
      key === 'try-shake'
        ? 0.03 * Math.sin(this.#clock * 27)
        : key === 'try-spin'
          ? 0.05 * soft(share * 2)
          : 0;
    openWings(this.#target.wings, (hinge, wing) => {
      const count = this.#target.wings[wing]?.length ?? 1;
      const mine = out * (count + 0.6) - hinge * 0.9;
      if (wing === 0) return mine;
      // The second one gives up after its first hinge.
      const stuck = hinge === 0 ? Math.min(0.34, mine * 0.5) : 0.03;
      return Math.max(stuck + shakes, free * (count + 0.6) - hinge * 0.9);
    });
  }

  /** The net, and what flies around when something breaks. */
  #throw({ key }: Section, share: number, touches: number, seconds: number): void {
    const { object } = this.#chaser;
    const net = this.#net;
    if (net) {
      const { mesh } = net;
      const mouth = object.position.x + this.#chaser.reach;
      if (this.now.joined) {
        net.fold(2);
        mesh.position.set(0, 0, 0);
        mesh.rotation.x += seconds * 0.05;
      } else if (key === 'last') {
        // It flies in the last seconds before the contact.
        const fly = between(0.3, 1, share);
        net.fold(share < 0.3 ? 0 : 0.06 + between(0.3, 0.6, share) + between(0.86, 1, share) * 0.9);
        mesh.position.set(mouth + (0 - mouth) * fly, 0, 0);
        if (share > 0.3 && this.#once('net')) {
          this.#tells.onSound?.('net');
          this.#puffs.jet(SPOT.set(mouth, 0, 0), X, 1);
        }
      } else if (key === 'missed') {
        // Past it, and on into the dark.
        net.fold(1 - 0.4 * share);
        mesh.position.set(0.4 + share * 9, 0.5 + share * 2.4, -0.6 - share * 3);
        mesh.rotation.y = share * 0.9;
      } else net.fold(0);
      const pulls = mesh.visible && key !== 'missed' && !this.now.aims;
      this.#cord.visible = pulls;
      if (pulls) {
        const to = this.now.joined ? touches * 0.95 : mesh.position.x - 0.2;
        this.#cord.scale.x = Math.max(0.01, to - mouth + 0.3);
        this.#cord.position.set((to + mouth - 0.3) / 2, 0, 0);
      }
    }
    const paint = this.#plan.junk === 'paint';
    const { sections } = this.#flight;
    const broke = sections.find((one) => one.key === 'breaks');
    const flies = broke !== undefined && this.#t >= broke.from + 1.2 && this.#t < broke.from + 60;
    const thing = paint ? this.#blobs : this.#chip;
    thing.visible = flies;
    if (!flies || !broke) return;
    const age = this.#t - broke.from - 1.2;
    const hits = sections.some((one) => one.key === 'hit');
    const way = age * 1.15;
    const near = between(8, 20, way);
    // It hits a wing, or goes past over it. Until it is near, both ways look the same.
    const [y, z] = hits ? [0.02, 1.35] : [1.25, 1.1];
    thing.position.set(-this.#reach * 0.4 - way, near * y + 0.25 * soft(way / 4), near * z + 0.2);
    thing.rotation.set(age * 0.9, age * 0.5, age * 1.3);
    const hitAt = object.position.x - 0.45;
    if (hits && thing.position.x < hitAt) {
      // After the knock it goes off to the side.
      const past = hitAt - thing.position.x;
      thing.position.x = hitAt - past * 0.3;
      thing.position.y += past * 0.8;
      if (key === 'hit' && this.#once('hit')) {
        this.#tells.onSound?.('bump');
        this.#puffs.sparks(thing.position, 26, 2.2);
      }
    }
  }

  #aim(section: Section, share: number, stand: Stand, aspect: number): void {
    const { camera } = this;
    const eye = this.#eye;
    const { next, sections } = this.#flight;
    const asks =
      section.key === 'ask' ? (this.#waits ? (next?.key ?? null) : this.#askedKey(sections)) : null;
    look(eye, section.key, asks, share, stand);
    const c = this.#clock;
    const sway = eye.aims ? 0.002 : 0.012;
    camera.position.set(
      eye.x + sway * Math.sin(c * 0.5),
      eye.y + sway * Math.sin(c * 0.37 + 1) + this.#aside.y * 0.8,
      eye.z + sway * Math.sin(c * 0.43 + 2) + this.#aside.z * 0.8,
    );
    camera.lookAt(eye.lookX, eye.lookY + this.#aside.y, eye.lookZ + this.#aside.z);
    camera.fov = eye.fov * Math.min(1.35, Math.max(1, 1.6 / aspect));
    camera.aspect = aspect;
    camera.near = 0.06;
    camera.far = 900;
    if (this.#lifted > 0.5)
      camera.setViewOffset(1000 * aspect, 1000, 0, this.#lifted, 1000 * aspect, 1000);
    else if (camera.view) camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The craft itself is not in its own picture.
    this.#chaser.object.visible = !eye.aims;

    const { shadow, target } = this.#sun;
    const near = eye.aims || section.key === 'far' ? stand.there : stand.port;
    const r = Math.max(4, Math.min(9, stand.here + stand.other));
    target.position.set(this.now.joined ? stand.port : near, 0, 0);
    if (!eye.aims && (section.key === 'glide' || stand.port - stand.nose > 9))
      target.position.set(eye.x < stand.port - 9 ? stand.x : stand.there, 0, 0);
    target.updateMatrixWorld();
    this.#sun.position.copy(target.position).addScaledVector(SUN, 30);
    const box = shadow.camera;
    box.left = box.bottom = -r;
    box.right = box.top = r;
    box.near = 1;
    box.far = 60;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = r * 0.0022;
    shadow.bias = -0.0003;
    // Below the horizon there is no Sun that could throw a shadow or a light.
    this.#sun.intensity = this.#day;

    // The Sun in the lens.
    camera.getWorldDirection(WAY);
    const into = Math.max(0, WAY.dot(SUN)) ** 6 * this.#day;
    this.#flare.visible = this.#core.visible = into > 0.02;
    if (this.#flare.visible) {
      this.#flare.position.copy(camera.position).addScaledVector(SUN, 20);
      this.#flare.scale.setScalar(eye.aims ? 95 : 16);
      this.#flare.material.opacity = into * (eye.aims ? 1 : 0.5);
      this.#core.position.copy(this.#flare.position);
      this.#core.scale.setScalar(5);
      this.#core.material.opacity = Math.min(1, into * 14);
    }
    // Far away it is a point of light, as every craft is in the sky.
    const far = camera.position.distanceTo(ORIGIN);
    this.#glint.visible = far > 45 && this.#day > 0.05;
    if (this.#glint.visible) {
      this.#glint.position.set(0, 0, 0);
      this.#glint.scale.setScalar(far * 0.028);
      this.#glint.material.opacity = 0.75 * this.#day * between(45, 120, far);
    }
  }

  /** The call that belongs to this pause, after it has been answered. */
  #askedKey(sections: readonly Section[]): string | null {
    const before = sections[this.#index - 1]?.key ?? 'far';
    return ASKED[before] ?? null;
  }

  /** Lamps, latches and the light over the night side. */
  #dress({ key }: Section, share: number, stand: Stand): void {
    const { lamps } = this.#chaser;
    const other = this.#target.lamps;
    const night = 1 - this.#day;
    set(lamps['lamp'], 0.25 + 0.75 * night);
    set(other['blink'], Math.sin(this.#clock * 3.3) > 0.82 ? 1 : 0);
    set(other['beacon'], Math.sin(this.#clock * 2.4) > 0.9 ? 1 : 0);

    // They touch, the hooks close, and then one lamp after the other turns green.
    if ((key === 'held' || key === 'crooked') && !this.now.joined) {
      this.now.joined = true;
      this.#tells.onSound?.('touch');
      this.#puffs.sparks(SPOT.set(stand.port, 0.2, 0.4), 6, 0.5);
    }
    const lit = this.#lit;
    if (key === 'held' || key === 'crooked') {
      const s = this.#film;
      const calm = this.#plan.kind === 'dock' ? 1.35 : 1;
      if (s > 1.1 * calm && this.#once('latch')) this.#tells.onSound?.('latch');
      if (s > 2.1 * calm && this.#once('one')) {
        this.#tells.onSound?.('light');
        lit.left = 1;
      }
      if (s > 3.2 * calm && this.#once('two')) {
        if (key === 'held') {
          this.#tells.onSound?.('light');
          lit.right = 1;
        } else {
          this.#tells.onSound?.('bump');
          lit.red = 1;
        }
      }
    } else if (this.now.joined && this.#film < 0.1) {
      lit.left = 1;
      if (this.#crooked) lit.red = 1;
      else lit.right = 1;
    }
    // One pair says it. A second one beside it would only make four.
    const pair = other['left'] ? other : lamps;
    set(pair['left'], lit.left);
    set(pair['right'], lit.right);
    set(pair['red'], lit.red * (Math.sin(this.#clock * 6) > -0.2 ? 1 : 0.15));

    // The station: dark until the night has come and somebody is there.
    const wakes = this.#plan.kind === 'dock' && key === 'lamps' ? this.#film : 0;
    const flicker = (from: number) =>
      wakes < from ? 0 : wakes < from + 0.35 ? (Math.sin((wakes - from) * 60) > 0 ? 0.8 : 0.1) : 1;
    const ended = this.#releases && (key === 'unfolded' || key === 'half');
    const panes =
      this.#plan.kind === 'station' && ended ? 0.7 * soft(share * 1.6 - 0.8) : flicker(1);
    set(other['panes'], panes);
    set(other['flood'], flicker(2.2));
    if (wakes > 1 && this.#once('panes')) this.#tells.onSound?.('lamps');
    if (wakes > 2.2 && this.#once('flood')) this.#tells.onSound?.('lamps');
    this.#near.position.set(-this.#reach - 0.35, 1.7, 1.5);
    const helps = this.now.joined ? 0 : night * 2.2 * between(14, 5, stand.port - stand.nose);
    this.#near.intensity = flicker(2.2) * 26 + helps;

    this.#burnUp(key, share);
  }

  /** What is pulled down glows in the air, far below, and leaves a trail. */
  #burnUp(key: string, share: number): void {
    const done = this.#flight.end;
    const falls = key === 'pull' && share > 0.7 && done !== null && (done.height ?? 999) < 100;
    this.#pair.visible = !(key === 'pull' && share > 0.7 && done !== null && falls);
    if (!falls) {
      if (this.#streak[0]?.visible) for (const one of this.#streak) one.visible = false;
      return;
    }
    const s = (share - 0.7) / 0.3;
    const power = between(0, 0.25, s) * (1 - between(0.8, 1, s));
    const { camera } = this;
    for (const [i, one] of this.#streak.entries()) {
      one.visible = power > 0.01;
      const back = (i / this.#streak.length) ** 1.3;
      // Some way in front of the camera, over the Earth, falling away from it.
      SPOT.set(-0.52 + 0.95 * s - back * 0.62, 0.02 - 0.3 * s + back * 0.17, -3)
        .multiplyScalar(26)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      one.position.copy(SPOT);
      const crumbs = i % 5 === 4 ? Math.sin(i * 9.1) * 1.1 : 0;
      one.position.y += crumbs * s;
      const size = i < 4 ? 7.5 - i * 1.2 : 3.4 * (1 - back) + 0.3;
      one.scale.setScalar(size * (0.9 + 0.1 * Math.sin(this.#clock * 40 + i)));
      one.material.opacity = power * (i < 4 ? 1 : 0.75 * (1 - back) ** 1.4);
    }
  }

  /** What the page writes over the picture. */
  #tell(section: Section, share: number, stand: Stand): void {
    const { now, camera } = this;
    const { sections, track } = this.#flight;
    const { place, speed } = track.at(this.#t);
    now.distance = now.joined ? 0 : Math.hypot(place.x, place.y, place.z);
    now.speed = now.joined ? 0 : Math.hypot(speed.x, speed.y, speed.z);
    const before = sections[this.#index - 1];
    now.gas = (before?.gas ?? 1) + (section.gas - (before?.gas ?? 1)) * share;
    now.battery = (before?.battery ?? 1) + (section.battery - (before?.battery ?? 1)) * share;
    now.aims = this.#eye.aims;
    now.middle = 0.5 - this.#lifted / 1000;
    const wings = sections.findIndex(({ key }) => key === 'unfold');
    now.alone = this.#releases && wings >= 0 && this.#index >= wings;
    const far = stand.port - stand.nose;
    now.marked =
      far > 45 &&
      this.#eye.x < stand.x + 15 &&
      !this.#releases &&
      !this.#eye.aims &&
      this.#eye.lookX > stand.x + 20;
    if (now.marked || now.aims) {
      const gap = Math.max(0.05, -this.#reach - camera.position.x);
      SPOT.set(now.aims ? -this.#reach : 0, 0, 0).project(camera);
      now.markX = SPOT.x * 0.5 + 0.5;
      now.markY = 0.5 - SPOT.y * 0.5;
      now.ring = PORT_SIZE / gap / Math.tan((camera.fov * Math.PI) / 360) / 2;
    }
  }

  dispose(): void {
    this.#scene.environment?.dispose();
    this.#scene.traverse((one) => {
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
    this.#kit.dispose();
    this.#puffs.points.geometry.dispose();
    for (const { material } of [
      this.#puffs.points,
      this.#flame.mesh,
      this.#flare,
      this.#core,
      this.#glint,
    ])
      material.dispose();
    for (const { material } of this.#streak) material.dispose();
    this.#net?.mesh.material.dispose();
    this.#sun.dispose();
  }
}

interface Pair {
  readonly chaser: Craft;
  readonly target: Craft;
  readonly before: Group | null;
  readonly reach: number;
}
/** What was asked after each part, so that the view stays while an answer takes effect. */
const ASKED: Readonly<Record<string, string>> = {
  far: 'pace',
  glide: 'sun',
  stuck: 'stuck',
  spins: 'spins',
  breaks: 'breaks',
  silence: 'silence',
  close: 'grab',
  back: 'grab',
  round: 'grab',
  missed: 'again',
  unfold: 'wing',
  stays: 'loosen',
};
const HOLD_AT = 5;
/** Half the width of a port, m. */
const PORT_SIZE = 0.46;
const ORIGIN = new Vector3();
const UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, 1);
const SUN = new Vector3();
const WAY = new Vector3();
const SPOT = new Vector3();

function paintWhite(mesh: Mesh): void {
  const { geometry } = mesh;
  const count = geometry.getAttribute('position').count;
  const white = new Float32Array(count * 3).fill(0.95);
  geometry.setAttribute('color', geometry.getAttribute('position').clone().copyArray(white));
}

/** What stands on the canvas, taken right after it was drawn. */
function copyOf(from: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(1600, from.width);
  canvas.height = Math.round((canvas.width * from.height) / from.width);
  canvas.getContext('2d')?.drawImage(from, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const set = (lamp: Lamp | undefined, power: number) => lamp?.set(power);

const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
