import {
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  type MeshStandardMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  SpotLight,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { ModuleKey } from '../../../../data/company/orbital.ts';
import {
  type SectionKey,
  type WalkFlight,
  type WalkSection,
  SITES,
  isDark,
  orbitOf,
} from '../../../../game/company/orbital/spacewalk.ts';
import { dipAt } from '../../../../sim/meeting.ts';
import { meetText } from '../../../../text/meet.ts';
import { loadSatellite, openWings } from '../../../craft/Satellite.ts';
import type { Livery } from '../../../rocket/looks.ts';
import { loadSheets, rocketSurface } from '../../../rocket/surface.ts';
import type { Room } from '../../LandStage.ts';
import type { Screen } from '../../Screen.ts';
import { buildEyeBarrel, buildEyeBody } from '../meet/craft.ts';
import { Puffs, spaceMirror } from '../meet/effects.ts';
import { AMBER, Build, type Lamp, MeetKit, SLATE, WHITE } from '../meet/kit.ts';
import { OrbitSky, soft } from './OrbitSky.ts';
import { type Outside, buildOutside } from './Outside.ts';
import { Spacewalker, type SuitPose } from './Spacewalker.ts';
import type { Space } from './StationRoom.ts';
import { buildThing } from './Things.ts';
import { PORTS } from './layout.ts';
import { HATCH, WAYS, type Way, along, secondsOf } from './walkPlan.ts';
import { flatten } from './weld.ts';

/** Read by the page for every picture, never through React. */
export interface WalkNow {
  section: SectionKey | '';
  /** Shares of a full suit. */
  air: number;
  battery: number;
  done: number;
  minutes: number;
  /** Until the Sun goes down or comes up, min. */
  sun: number;
  dark: boolean;
}
interface Listener {
  onSection: (key: SectionKey) => void;
  onAsk: () => void;
  onEnd: () => void;
  onSound: (what: 'latch' | 'grab' | 'slip' | 'turn' | 'hiss' | 'done' | 'puff') => void;
}

const LINKS = 30;
const POSES: Partial<Record<SectionKey, SuitPose>> = {
  hatch: 'hold',
  out: 'climb',
  back: 'climb',
  further: 'climb',
  slip: 'drift',
  missed: 'drift',
  reeled: 'drift',
  fetched: 'float',
  jerk: 'hold',
  thrown: 'drift',
  caught: 'hold',
  work: 'work',
  bolt: 'pull',
  loose: 'work',
  stuck: 'pull',
  cut: 'tape',
  tape: 'tape',
  night: 'hold',
  done: 'wave',
  snag: 'pull',
  inside: 'hold',
  thin: 'pull',
};
const BELOW = { latitude: 38, longitude: -2 };

/** Somebody outside, above the turning Earth. It plays what was calculated and stops for calls. */
export class WalkRoom implements Room {
  on = false;
  readonly camera = new PerspectiveCamera(42, 1.8, 0.1, 900);
  readonly now: WalkNow = {
    section: '',
    air: 1,
    battery: 1,
    done: 0,
    minutes: 0,
    sun: 0,
    dark: false,
  };
  #tells: Partial<Listener> = {};
  #covered = 0;
  #lifted = 0;

  readonly #space: Space;
  readonly #scene = new Scene();
  readonly #kit: MeetKit;
  readonly #sky: OrbitSky;
  readonly #outside: Outside;
  readonly #surface: MeshStandardMaterial;
  readonly #suit: Spacewalker;
  readonly #way: Way;
  readonly #lamp = new SpotLight(0xffe9c4, 0, 9, 0.52, 0.6, 1.4);
  readonly #near: Lamp;
  readonly #hatch: Lamp;
  readonly #door = new Group();
  readonly #bag: Group;
  readonly #arm = new Group();
  readonly #rope: InstancedMesh;
  readonly #puffs = new Puffs();
  #flight: WalkFlight;
  #index = 0;
  #film = 0;
  #t = 0;
  #clock = 0;
  #asked = -1;
  #ended = false;
  /** m away from the hull, and how it got there. */
  #away = 0;
  #settled = false;
  #sounded = '';
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  readonly #body = new Vector3();
  readonly #out = new Vector3();
  readonly #head = new Vector3();
  readonly #turn = new Quaternion();

  private constructor(
    space: Space,
    kit: MeetKit,
    surface: MeshStandardMaterial,
    flight: WalkFlight,
    modules: readonly ModuleKey[],
    livery: Livery,
  ) {
    this.#space = space;
    this.#kit = kit;
    this.#surface = surface;
    this.#flight = flight;
    const { kind } = flight.plan;
    this.#way = WAYS[kind];
    const scene = this.#scene;
    this.#outside = buildOutside(kit, modules, null, livery.accent);
    scene.add(this.#outside.object);
    const { ships, wing, dish } = this.#outside;
    ships.crew.position.x = PORTS.crew;
    ships.guest.visible = false;
    wing.whole.visible = kind !== 'wing';
    wing.bent.visible = kind === 'wing';
    dish?.hang(kind === 'antenna' ? 1 : 0);
    if (kind === 'telescope') scene.add(buildEye(kit));
    this.#sky = new OrbitSky(scene, kit.halo, flight.plan.altitude);
    this.#suit = new Spacewalker(surface, livery);
    scene.add(this.#suit.object);
    this.#near = kit.lamp(0xffe9c4);
    this.#hatch = kit.lamp(0xffc98a);
    scene.add(this.#buildHatch());
    const lamps = new Group();
    for (const z of [-0.13, 0.13])
      this.#near.put(lamps, new SphereGeometry(0.024, 12, 8), [0.1, 0.29, z], 0.3);
    this.#suit.helmet?.add(lamps, this.#lamp, this.#lamp.target);
    this.#lamp.position.set(0.12, 0.3, 0);
    this.#lamp.target.position.set(2, -0.35, 0);
    this.#bag = buildThing('toolbag', kit.material('craft paint'));
    scene.add(this.#bag, this.#puffs.points);
    const b = new Build();
    b.bar('craft paint', [0, 0, 0], [1, 0, 0], 0.055, 0.045, WHITE, 14);
    b.ball('craft paint', 0.08, [0, 0, 0], SLATE);
    this.#arm.add(b.done(kit), b.done(kit));
    this.#arm.visible = false;
    scene.add(this.#arm);
    this.#rope = new InstancedMesh(
      new CylinderGeometry(0.011, 0.011, 1, 6).rotateX(Math.PI / 2),
      kit.material('craft paint').clone(),
      LINKS + 4,
    );
    const cord = this.#rope.material as MeshStandardMaterial;
    cord.vertexColors = false;
    cord.color.set(0xf2c12e);
    this.#rope.instanceMatrix.setUsage(DynamicDrawUsage);
    this.#rope.frustumCulled = false;
    this.#rope.castShadow = true;
    scene.add(this.#rope);
  }

  static async make(
    gl: WebGLRenderer,
    screen: Screen,
    space: Space,
    flight: WalkFlight,
    modules: readonly ModuleKey[],
    livery: Livery,
  ): Promise<WalkRoom> {
    const [satellites, sheets] = await Promise.all([
      loadSatellite(),
      loadSheets(),
      document.fonts.load("800 60px 'Archivo'"),
    ]);
    await pause();
    const kit = new MeetKit(satellites.folds, meetText.painted);
    const room = new WalkRoom(space, kit, rocketSurface(sheets), flight, modules, livery);
    await pause();
    room.#scene.environment = spaceMirror(gl, space.noise);
    room.#sky.set(0.8);
    screen.begin(gl, true);
    const programs = gl.compileAsync(room.#scene, room.camera);
    gl.setRenderTarget(null);
    await programs;
    return room;
  }
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    this.#arm.visible = this.#bag.visible = true;
    this.#puffs.jet(this.#body, UP, 1);
    this.#puffs.update(0.01, 100);
    screen.begin(gl, true);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, this.camera);
    gl.setRenderTarget(null);
    this.#puffs.clear();
    this.#arm.visible = false;
  }

  /** The round door in the side of the knot, with light behind it. */
  #buildHatch(): Group {
    const group = new Group();
    const [x, y, z] = HATCH;
    group.position.set(x, y, z);
    const b = new Build();
    b.put(new Matrix4().makeRotationY(-Math.PI / 2), () => {
      b.ring('steel', 0.46, 0.05, 0.02, 0xffffff, 40);
      b.ring('craft paint', 0.52, 0.03, 0, AMBER, 40);
      b.turned(
        'craft paint',
        [
          [-0.3, 0.44],
          [0.02, 0.44],
        ],
        SLATE,
        40,
      );
    });
    // Rails from the hatch to everywhere.
    b.rail([-0.62, -0.3, -0.05], [-0.62, 0.3, -0.05], [0, 0, 0.12]);
    b.rail([0.62, -0.3, -0.05], [0.62, 0.3, -0.05], [0, 0, 0.12]);
    group.add(flatten(b.done(this.#kit)));
    this.#hatch.put(group, new SphereGeometry(0.4, 24, 12).scale(1.08, 1.08, 0.05), [0, 0, 0], 1.5);
    const d = new Build();
    d.put(new Matrix4().makeRotationY(-Math.PI / 2), () => {
      d.turned(
        'craft paint',
        [
          [0, 0],
          [0, 0.45],
          [0.06, 0.45],
          [0.1, 0.36],
          [0.1, 0],
        ],
        WHITE,
        40,
      );
      d.ring('steel', 0.2, 0.016, 0.12, 0xffffff, 24);
    });
    d.bar('steel', [-0.2, 0, 0.12], [0.2, 0, 0.12], 0.014);
    const leaf = d.done(this.#kit);
    leaf.position.x = 0.46;
    this.#door.position.x = -0.46;
    this.#door.add(leaf);
    group.add(this.#door);
    return group;
  }

  listen(tells: Partial<Listener> = {}): void {
    this.#tells = tells;
    const { section } = this.now;
    if (section !== '' && section !== 'ask') tells.onSection?.(section);
    if (this.#asked === this.#index && this.#waits) tells.onAsk?.();
  }
  cover(pixels: number): void {
    this.#covered = pixels;
  }
  setHour(): void {
    // The Sun follows from the plan.
  }
  turn(): void {
    // The film chooses its own views.
  }
  /** It goes on with what the player has said. */
  fly(flight: WalkFlight): void {
    this.#flight = flight;
  }
  /** Whoever went without a line gets the hooks only when somebody has caught them. */
  get #hold(): WalkFlight['hold'] {
    const { hold, sections } = this.#flight;
    if (hold !== 'hooks') return hold;
    for (let i = this.#index; i < sections.length; i++) {
      const key = sections[i]?.key;
      if (key === 'thrown' || key === 'caught') return 'free';
    }
    return hold;
  }
  startAfter(answers: number): void {
    const { sections } = this.#flight;
    let left = answers;
    const at = sections.findIndex(({ key }) => key === 'ask' && left-- === 1);
    this.#enter(answers === 0 ? 0 : Math.min(at + 1, sections.length - 1));
  }
  skip(): void {
    const { sections } = this.#flight;
    if (sections[this.#index]?.key === 'ask') return;
    const next = sections.findIndex(({ key }, i) => i > this.#index && key === 'ask');
    this.#enter(next < 0 ? sections.length - 1 : next);
    this.#settled = false;
    if (next < 0) this.#film = 1e6;
  }
  /** For pictures: goes to a part, at a share of it. */
  showAt(key: SectionKey, share: number, which: number, step: (seconds: number) => void): boolean {
    const found = this.#flight.sections
      .map((one, i) => [one, i] as const)
      .filter(([one]) => one.key === key);
    const [section, index] = found[which] ?? [];
    if (!section || index === undefined) return false;
    this.#enter(index);
    this.#settled = false;
    const long = key === 'ask' ? 6 : secondsOf(key, section.to - section.from);
    const last = Math.min(1.2, share * long);
    this.#film = share * long - last;
    for (let left = last; left > 0.05; left -= 0.15) step(0.15);
    return true;
  }

  #enter(index: number): void {
    const section = this.#flight.sections[index];
    if (!section) return;
    this.#index = index;
    this.#film = 0;
    this.#t = section.from;
    this.now.section = section.key;
    this.#sounded = '';
    if (section.key !== 'ask') this.#tells.onSection?.(section.key);
  }
  get #waits(): boolean {
    const { sections, next } = this.#flight;
    return next !== null && this.#index === sections.length - 1;
  }

  #step(seconds: number): WalkSection | null {
    if (this.now.section === '') this.#enter(0);
    const { sections } = this.#flight;
    const section = sections[this.#index];
    if (!section) return null;
    this.#film += seconds;
    if (section.key === 'ask') {
      if (this.#waits) {
        this.#t = section.from + 0.5 * (1 - Math.exp(-this.#film / 6));
        if (this.#asked !== this.#index) {
          this.#asked = this.#index;
          this.#tells.onAsk?.();
        }
      } else if (this.#film > 0.4) this.#enter(this.#index + 1);
    } else {
      const long = secondsOf(section.key, section.to - section.from);
      this.#t = section.from + (section.to - section.from) * Math.min(1, this.#film / long);
      if (this.#film >= long) {
        if (this.#index < sections.length - 1) this.#enter(this.#index + 1);
        else if (!this.#ended) {
          this.#ended = true;
          this.#tells.onEnd?.();
        }
      }
    }
    return sections[this.#index] ?? null;
  }

  #once(what: Parameters<Listener['onSound']>[0]): void {
    if (this.#sounded === what) return;
    this.#sounded = what;
    this.#tells.onSound?.(what);
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.#clock += seconds;
    const section = this.#step(seconds);
    if (!section) return;
    const long = secondsOf(section.key, section.to - section.from);
    const share =
      section.key === 'ask' ? 1 - Math.exp(-this.#film / 9) : Math.min(1, this.#film / long);
    this.#tell(section, share);
    const { plan } = this.#flight;
    const { round } = orbitOf(plan.altitude);
    const dip = (dipAt(plan.altitude) * Math.PI) / 180;
    this.#sky.set(-dip - ((this.#t - plan.sunset) / round) * Math.PI * 2);
    this.#place(section, share, seconds);
    this.#dress(section, share);
    this.#lifted +=
      (this.#covered / Math.max(1, height) / 2 - this.#lifted) * (1 - Math.exp(-seconds * 4));
    this.#aim(section, share, seconds, width / Math.max(1, height));
    const { camera } = this;
    const [, high] = screen.drawn(true);
    this.#puffs.light = 0.12 + 0.88 * this.#sky.day;
    this.#puffs.update(seconds, high);
    const before = gl.toneMappingExposure;
    gl.toneMappingExposure = this.#sky.exposure;
    screen.begin(gl, true);
    // Half an hour of work is over in seconds, but the ground may go by at a speed that can be seen.
    const ground = ((this.#t * 0.3) / round) * Math.PI * 2 + this.#clock * 0.004;
    this.#sky.drawPlanet(gl, this.#space.planet, camera, ground, BELOW);
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#scene, camera);
    screen.end(gl);
    gl.toneMappingExposure = before;
  }

  /** What was asked last, or the part before a question. */
  #before(): SectionKey {
    const { sections } = this.#flight;
    for (let i = this.#index; i >= 0; i--) {
      const key = sections[i]?.key;
      if (key && key !== 'ask') return key;
    }
    return 'hatch';
  }

  #place({ key, start, end }: WalkSection, share: number, seconds: number): void {
    const suit = this.#suit;
    const place = start.place + (end.place - start.place) * (key === 'fetched' ? 0 : soft(share));
    along(this.#way, place, this.#body, this.#out, this.#head);
    const base = this.#before();
    const lost = this.#hold === 'free' && (base === 'slip' || base === 'missed');
    // How far the body is from where the hands should be.
    let away = 0;
    if (key === 'slip') away = 0.15 + (this.#hold === 'line' ? 2 : 1.1) * share;
    else if (key === 'jerk') away = 0.55 * (1 - soft(share * 1.6));
    else if (key === 'reeled') away = 2.15 * (1 - soft(share)) + 0.05;
    else if (key === 'missed') away = 3.2 + 3 * share;
    else if (key === 'thrown' || key === 'caught') away = 3.3 * (1 - soft(share * 1.1));
    else if (key === 'fetched') away = 6.2 + 1.5 * share;
    else if (key === 'ask' && lost) away = base === 'missed' ? 6 + share : 1.3 + 2 * share;
    this.#away += (away - this.#away) * (1 - Math.exp(-seconds * (this.#settled ? 5 : 1e3)));
    const { object } = suit;
    // Work with long arms: the body stays behind.
    const far = this.#away;
    object.position
      .copy(this.#body)
      .addScaledVector(this.#out, far + 0.02 * Math.sin(this.#clock * 0.6));
    object.position.y += 0.06 * far;
    if (key === 'hatch') object.position.z -= 0.75 * (1 - soft(share * 1.4 - 0.35));
    if (key === 'inside' || key === 'thin') object.position.z -= 0.9 * soft(share * 1.8);
    object.visible = !((key === 'inside' || key === 'thin') && share > 0.55);
    // It looks at the hull. Whoever drifts away turns slowly.
    X.copy(this.#out).negate();
    Z.crossVectors(X, this.#head).normalize();
    Y.crossVectors(Z, X);
    this.#turn.setFromRotationMatrix(BASIS.makeBasis(X, Y, Z));
    if (far > 0.3) {
      TURN.setFromAxisAngle(SLANT, Math.min(1.6, far * 0.32));
      this.#turn.multiply(TURN);
    }
    const k = this.#settled ? 1 - Math.exp(-seconds * 4) : 1;
    object.quaternion.slerp(this.#turn, k);
    let pose = POSES[key] ?? 'hold';
    if (key === 'ask') {
      pose = lost ? 'drift' : base === 'cut' ? 'tape' : base === 'bolt' ? 'pull' : 'hold';
      suit.looks = lost ? 0 : 0.55 * soft(share * 3);
    } else suit.looks = 0;
    if (key === 'done' && share < 0.35) pose = 'work';
    suit.pose = pose;
    suit.update(seconds, this.#clock);
    object.updateMatrixWorld(true);
    this.#ropes(far);

    // The tools: on the belt, or on their own way around the Earth.
    const thrown = this.#flight.sections.findIndex(
      (one) => one.key === 'thrown' || one.key === 'missed',
    );
    const gone =
      thrown >= 0 && this.#index >= thrown && this.#flight.sections[thrown - 1]?.key === 'ask';
    if (gone && key === 'thrown') {
      this.#bag.position.copy(object.position).addScaledVector(this.#out, 0.5 + share * 9);
      this.#bag.rotation.set(share * 7, share * 5, 0);
      this.#bag.visible = true;
    } else {
      this.#bag.visible = !gone;
      SPOT.set(0.02, -0.34, 0.42).applyQuaternion(object.quaternion);
      this.#bag.position.copy(object.position).add(SPOT);
      this.#bag.quaternion.copy(object.quaternion);
    }
    this.#bag.visible &&= object.visible;
    this.#swing(key, share);
    const { ships } = this.#outside;
    const comes = key === 'fetched' ? soft(share * 1.5) : 0;
    ships.crew.position.set(PORTS.crew, 0, 0);
    ships.crew.rotation.set(0, 0, 0);
    if (comes > 0) {
      SPOT.copy(object.position).addScaledVector(this.#out, -0.2);
      SPOT.x -= 1.9;
      ships.crew.position.lerp(SPOT, comes);
      ships.crew.position.x -= 3.5 * Math.sin(comes * Math.PI);
      ships.crew.position.z += 2.5 * Math.sin(comes * Math.PI);
    }
  }

  /** The crane arm: two pipes from the living module to a hand. */
  #swing(key: SectionKey, share: number): void {
    const [upper, lower] = this.#arm.children;
    this.#arm.visible = key === 'caught' || (key === 'missed' && this.#hold === 'free');
    if (!this.#arm.visible || !upper || !lower) return;
    const reach = key === 'caught' ? soft(share * 3) : 0.75 * Math.sin(share * Math.PI);
    ROOT.set(4.0, 1.2, 0.3);
    HAND.copy(this.#suit.object.position).addScaledVector(this.#out, -0.35);
    HAND.lerpVectors(FOLDED, HAND, reach);
    const gap = Math.min(7.6, ROOT.distanceTo(HAND));
    const rise = Math.sqrt(Math.max(0.05, 3.9 ** 2 - (gap / 2) ** 2));
    SPOT.lerpVectors(ROOT, HAND, 0.5);
    SPOT.y += rise;
    for (const [piece, a, b] of [
      [upper, ROOT, SPOT],
      [lower, SPOT, HAND],
    ] as const) {
      piece.position.copy(a);
      Y.subVectors(b, a);
      piece.scale.set(Y.length(), 1, 1);
      piece.quaternion.setFromUnitVectors(EAST, Y.normalize());
    }
  }

  /** The long line back to the hatch, or two short ones to the rail. */
  #ropes(far: number): void {
    const hold = this.#hold;
    const rope = this.#rope;
    const { object } = this.#suit;
    WAIST.set(-0.02, -0.16, 0.2).applyQuaternion(object.quaternion).add(object.position);
    let count = 0;
    const link = (a: Vector3, b: Vector3) => {
      SPOT.addVectors(a, b).multiplyScalar(0.5);
      Y.subVectors(b, a);
      const long = Y.length();
      if (long < 1e-4) return;
      TURN.setFromUnitVectors(AHEAD, Y.multiplyScalar(1 / long));
      rope.setMatrixAt(count++, BASIS.compose(SPOT, TURN, SCALE.set(1, 1, long * 1.04)));
    };
    const begun = this.#index > 1 || this.now.section !== 'ask';
    if (hold === 'line' && begun) {
      ROOT.set(HATCH[0] + 0.55, HATCH[1] + 0.3, HATCH[2] + 0.12);
      const straight = ROOT.distanceTo(WAIST);
      // Slack makes a slow curve. A line that pulls is straight.
      const slack = Math.max(0, 0.62 - far * 0.4) * Math.min(1, straight / 2);
      FROM.copy(ROOT);
      for (let i = 1; i <= LINKS; i++) {
        const s = i / LINKS;
        const bow = Math.sin(s * Math.PI) * slack;
        TO.lerpVectors(ROOT, WAIST, s);
        TO.x += bow * 0.35 * Math.sin(s * 7 + this.#clock * 0.4);
        TO.y += bow * (0.5 + 0.12 * Math.sin(this.#clock * 0.7 + s * 5));
        TO.z += bow * 0.9;
        link(FROM, TO);
        FROM.copy(TO);
      }
    }
    if (hold === 'hooks' && begun && far < 1.2)
      for (const side of [-0.3, 0.32]) {
        FROM.copy(this.#body)
          .addScaledVector(this.#out, -0.42)
          .addScaledVector(this.#head, side + 0.05 * Math.sin(this.#clock + side * 9));
        TO.lerpVectors(FROM, WAIST, 0.5).addScaledVector(this.#out, 0.1);
        link(FROM, TO);
        link(TO, WAIST);
      }
    rope.count = count;
    rope.visible = count > 0 && object.visible;
    rope.instanceMatrix.needsUpdate = true;
  }

  #dress({ key, start, end }: WalkSection, share: number): void {
    const { plan } = this.#flight;
    const { dish, wing, windows, beacon } = this.#outside;
    const night = 1 - this.#sky.day;
    for (const lamp of windows) lamp.set(0.9);
    beacon?.set(Math.sin(this.#clock * 2.4) > 0.9 ? 1 : 0);
    this.#near.set(0.15 + 0.85 * night);
    this.#lamp.intensity = 34 * night;
    const open =
      key === 'hatch'
        ? soft(share * 1.8)
        : key === 'inside' || key === 'thin'
          ? 1 - soft(share * 2.2 - 0.9)
          : 1;
    this.#door.rotation.y = -2.15 * open;
    this.#hatch.set(open);
    const done = start.done + (end.done - start.done) * share;
    if (plan.kind === 'antenna') dish?.hang(1 - soft(done));
    if (plan.kind === 'wing') {
      const straight = done > 0.995;
      wing.whole.visible = straight;
      wing.bent.visible = !straight;
    }
    const random = Math.random();
    if (plan.kind === 'leak' && random < 0.4 * (1 - done)) {
      const [x, y, z] = this.#way.aim;
      this.#puffs.jet(SPOT.set(x, y, z), this.#out, 0.35);
    }
    const cut = this.#flight.sections.findIndex((one) => one.key === 'cut');
    const taped = this.#flight.sections.findIndex((one) => one.key === 'tape');
    if (cut >= 0 && this.#index >= cut && (taped < 0 || this.#index < taped) && random < 0.5) {
      const glove = this.#suit.gloves[0];
      if (glove && this.#suit.object.visible) {
        glove.localToWorld(SPOT.set(0.03, -0.3, 0));
        this.#puffs.jet(SPOT, Y.copy(this.#out).addScaledVector(this.#head, 0.6).normalize(), 0.22);
      }
    }
    if (key === 'hatch' && share > 0.05) this.#once('latch');
    if (key === 'slip') this.#once('slip');
    if (key === 'jerk' || key === 'caught') this.#once('grab');
    if (key === 'loose' && share > 0.4) this.#once('turn');
    if (key === 'cut') this.#once('hiss');
    if (key === 'done' && share > 0.3) this.#once('done');
    if ((key === 'inside' || key === 'thin') && share > 0.8) this.#once('latch');
  }

  /** Where the camera stands: near by for a question, far away for the night. */
  #aim({ key }: WalkSection, share: number, seconds: number, aspect: number): void {
    const { camera } = this;
    const { position } = this.#suit.object;
    const base = this.#before();
    const [ex, ey, ez] = this.#way.eye;
    const c = this.#clock;
    let fov = 42;
    let quick = 1.7;
    const beside = (size: number, turn = 0, lift = 0) => {
      const [s, k] = [Math.sin(turn), Math.cos(turn)];
      WANTS.set(ex * k + ez * s, ey + lift, ez * k - ex * s)
        .multiplyScalar(size)
        .add(position);
      AT.copy(position).addScaledVector(this.#out, -0.2);
    };
    const drifts = key === 'ask' && (base === 'slip' || base === 'missed') && this.#hold === 'free';
    // The open lid hangs on one side. From there nobody would be seen.
    if (key === 'ask' && base === 'hatch' && this.#flight.plan.kind === 'leak') {
      WANTS.set(HATCH[0] - 1.7, HATCH[1] + 1.2, HATCH[2] + 2.9);
      AT.copy(position);
    } else if (key === 'hatch') {
      WANTS.set(HATCH[0] - 1.9 + share * 0.5, HATCH[1] + 1.35, HATCH[2] + 3.6 - share * 0.5);
      AT.set(HATCH[0], HATCH[1] + 0.05, HATCH[2] + 0.3);
    } else if (key === 'inside' || key === 'thin') {
      WANTS.set(
        HATCH[0] - 2.2 - share * 1.5,
        HATCH[1] + 1.7 + share * 0.8,
        HATCH[2] + 4.2 + share * 3,
      );
      AT.set(HATCH[0], HATCH[1] + 0.1, HATCH[2]);
    } else if (
      drifts ||
      key === 'missed' ||
      key === 'thrown' ||
      key === 'caught' ||
      key === 'slip' ||
      key === 'reeled'
    ) {
      // From the rail: somebody gets smaller in front of the whole Earth.
      const { x, y } = this.#out;
      if (y > 0.7 || x < -0.5) {
        WANTS.set(x < -0.5 ? 0.9 : 1.5, 1.7, x < -0.5 ? 2.9 : -2.7);
        // At the wing the mast would stand in the way.
        if (this.#flight.plan.kind === 'wing') WANTS.set(-2.4, 1.7, 2.6);
        WANTS.multiplyScalar(1.05 + 0.12 * this.#away).add(position);
      } else {
        WANTS.copy(this.#body).addScaledVector(this.#out, 0.6).addScaledVector(this.#head, 0.9);
        WANTS.x -= 2.5;
        WANTS.y += 1.5;
      }
      AT.copy(position);
      quick = 2.6;
      fov = 46;
    } else if (key === 'fetched') {
      WANTS.copy(position);
      WANTS.x += 3.4;
      WANTS.y += 2.2;
      WANTS.z += 6.5;
      AT.copy(position);
      AT.x -= 1.4;
    } else if (key === 'night') {
      beside(1.9 + 0.5 * share, 0.5 - share * 0.4, 0.6);
      quick = 0.9;
    } else if (key === 'done') {
      beside(0.95 + share * 0.75, this.#way.round * (1.3 + share * 0.5), 0.2);
      quick = 1.1;
    } else if (key === 'ask') {
      const glove = base === 'cut';
      beside(glove ? 0.62 : 0.78, this.#way.round * (glove ? 0.6 : 1), 0.1);
      fov = 38;
    } else if (key === 'cut' || key === 'tape' || key === 'bolt') {
      beside(0.68, this.#way.round * 0.6, 0);
      fov = 38;
    } else if (key === 'out' || key === 'back' || key === 'further' || key === 'snag') {
      beside(1.32, key === 'back' ? 0.4 : -0.15 + share * 0.2, 0.1);
      quick = 1.3;
    } else beside(1.02, 0.18 * Math.sin(c * 0.16), 0);
    const k = this.#settled ? 1 - Math.exp(-seconds * quick) : 1;
    this.#settled = true;
    this.#eye.lerp(WANTS, k);
    this.#look.lerp(AT, this.#settled ? Math.min(1, k * 1.6) : 1);
    camera.position.copy(this.#eye);
    camera.position.x += 0.02 * Math.sin(c * 0.5);
    camera.position.y += 0.02 * Math.sin(c * 0.37 + 1);
    camera.lookAt(this.#look);
    camera.fov += (fov * Math.min(1.3, Math.max(1, 1.6 / aspect)) - camera.fov) * k;
    camera.aspect = aspect;
    camera.near = 0.12;
    camera.setViewOffset(1000 * aspect, 1000, 0, this.#lifted * 1000, 1000 * aspect, 1000);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#sky.shade(this.#look.x, this.#look.y, this.#look.z - 0.6, key === 'fetched' ? 9 : 5.5);
  }

  #tell({ key, start, end }: WalkSection, share: number): void {
    const { now } = this;
    const { plan } = this.#flight;
    const at = key === 'ask' ? 0 : share;
    now.air = start.air + (end.air - start.air) * at;
    now.battery = start.battery + (end.battery - start.battery) * at;
    now.done = start.done + (end.done - start.done) * at;
    now.minutes = this.#t;
    now.dark = isDark(plan, this.#t);
    const { round, night } = orbitOf(plan.altitude);
    const since = (((this.#t - plan.sunset) % round) + round) % round;
    now.sun = now.dark ? night - since : round - since;
  }

  /** m from the hatch, for the page. */
  get metres(): number {
    const { start } = this.#flight.sections[this.#index] ?? {};
    return Math.round((start?.place ?? 0) * SITES[this.#flight.plan.kind].way);
  }

  dispose(): void {
    this.#scene.environment?.dispose();
    this.#scene.traverse((one) => {
      const { geometry } = one as unknown as { geometry?: { dispose(): void } };
      if (one.type !== 'Sprite') geometry?.dispose();
    });
    this.#kit.dispose();
    this.#suit.dispose();
    this.#surface.dispose();
    this.#sky.dispose();
    this.#puffs.points.material.dispose();
    (this.#rope.material as MeshStandardMaterial).dispose();
    this.#rope.dispose();
    this.#lamp.dispose();
  }
}

/** The telescope of chapter 2, held by a frame above the living module. */
function buildEye(kit: MeetKit): Group {
  const eye = new Group();
  const body = buildEyeBody(kit);
  openWings(body.wings, () => 1);
  const barrel = buildEyeBarrel(kit);
  barrel.object.position.x = -(body.reach + barrel.reach);
  eye.add(body.object, barrel.object);
  const b = new Build();
  for (const x of [-1.2, 0.35])
    for (const z of [-0.3, 0.3]) b.bar('steel', [x, -0.75, z], [x * 0.8, -1.95, z * 0.6], 0.03);
  eye.add(b.done(kit));
  eye.position.set(5.6, 3.1, 0);
  return flatten(wrapped(eye));
}
const wrapped = (one: Group): Group => {
  const group = new Group();
  group.add(one);
  return group;
};

const UP = new Vector3(0, 1, 0);
const EAST = new Vector3(1, 0, 0);
const AHEAD = new Vector3(0, 0, 1);
const SLANT = new Vector3(0.4, 0.3, 0.86).normalize();
const FOLDED = new Vector3(5.2, 1.9, 0.6);
const X = new Vector3();
const Y = new Vector3();
const Z = new Vector3();
const SPOT = new Vector3();
const ROOT = new Vector3();
const HAND = new Vector3();
const WAIST = new Vector3();
const FROM = new Vector3();
const TO = new Vector3();
const WANTS = new Vector3();
const AT = new Vector3();
const SCALE = new Vector3();
const TURN = new Quaternion();
const BASIS = new Matrix4();
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
