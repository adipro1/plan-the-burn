import {
  type BufferGeometry,
  DirectionalLight,
  Group,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EARTH } from '../../../../data/bodies.ts';
import { BOAT } from '../../../../game/company/rocket/home.ts';
import type { CapsuleDesign } from '../../../../game/company/rocket/capsule.ts';
import type { CrewChoice, CrewPlan } from '../../../../game/company/rocket/crewFlight.ts';
import { type EscapeFlight, escapeAt } from '../../../../sim/escape.ts';
import { homeAt } from '../../../../sim/reentry.ts';
import { type Astronaut, buildAstronaut } from '../../../moon/person.ts';
import { Yard } from '../../../moon/craft.ts';
import { RocketKit } from '../../../rocket/buildRocket.ts';
import { LOOKS, type Livery } from '../../../rocket/looks.ts';
import { Flame } from '../../Flame.ts';
import type { Room } from '../../LandStage.ts';
import type { LaunchView } from '../../LaunchView.ts';
import { type Puff, Puffs } from '../../Puffs.ts';
import type { Screen } from '../../Screen.ts';
import type { World } from '../../World.ts';
import { SUN_POWER, exposureAt, sunAt, sunlightAt } from '../../light.ts';
import { outdoor } from '../../outdoor.ts';
import { Cabin, type CabinTrouble, type CabinWords } from '../home/Cabin.ts';
import { Canopy } from '../home/Canopy.ts';
import { Pieces } from '../home/Pieces.ts';
import { SeaPlace, createBags } from '../home/Places.ts';
import { Plasma } from '../home/Plasma.ts';
import { Splash } from '../home/Splash.ts';
import type { OwnPad } from '../OwnPad.ts';
import { STAND } from '../Pad.ts';
import { type CrewCapsule, TOWER_FIRE, buildCrewCapsule } from './Capsule.ts';
import {
  type Crowd,
  ParadePlace,
  STREET,
  TOWN,
  TownPlace,
  type Porthole,
  bridgeKit,
  buildPorthole,
  cageKit,
  meadowCrowd,
} from './Sets.ts';
import { NightBeach } from './Night.ts';
import { buildRing, ringHigh } from './OnTop.ts';
import { THINGS } from './things.ts';
import {
  type CrewBeat,
  type CrewFilm,
  crewBeatAt,
  crewFilm,
  morningFilm,
  testFilm,
} from './schedule.ts';

/** Open water with nothing but the horizon behind it, m. */
const SEA = new Vector3(3500, 0, -4600);
/** The hours on the clock of the island: before the launch, at the splash, and on the way home. */
const HOURS = { dawn: 6.55, land: 7.35, parade: 10.4, shore: 18.35, night: 22.5 } as const;
/** The island, from which the map of the Earth is counted, degrees east. */
const ISLAND = -25.1;
/** W/m² that count as full fire in the picture. */
const FIERCE = 7e5;
const PUFFS = 90;
/** From the pad the escape rocket pulls it out over the sea. */
const AWAY = new Vector3(0.5, 0, -0.866);
/** m. Below this the land is drawn, and above it the Earth. */
const LOW = 7000;
/** The place behind the crowd on the grass over the beach, m. */
const BEACH = [160, -122] as const;

/** Who and what the films are about. */
export interface CrewCast {
  readonly design: CapsuleDesign;
  /** Nobody for the dummy. */
  readonly crew: readonly string[];
  readonly livery: Livery;
  readonly words: CabinWords;
}

/** What the page reads while a film runs. */
export interface CrewNow {
  beat: CrewBeat;
  /** km */
  altitude: number;
  /** g */
  push: number;
  /** W/m² */
  heat: number;
  worn: number;
  /** m/s */
  speed: number;
  /** Seconds of the film. */
  seconds: number;
  /** 0 to 1 over the view. */
  share: number;
  /** How strongly an engine burns, 0 to 1. */
  engine: number;
}

/**
 * A flight with people, as one film that waits for the player: the morning at the pad, the days in
 * orbit, the way home and the way through the crowd. It also shows the escape rocket, when it is
 * tried and when it is needed.
 */
export class CrewScene implements Room {
  #on = false;
  get on(): boolean {
    return this.#on;
  }
  set on(on: boolean) {
    if (this.#on && !on) this.#leave();
    this.#on = on;
  }
  readonly now: CrewNow = {
    beat: 'dawn',
    altitude: 0,
    push: 0,
    heat: 0,
    worn: 0,
    speed: 0,
    seconds: 0,
    share: 0,
    engine: 0,
  };
  /** Called once when the film needs an answer, and once when it is over. */
  onAsk: () => void = () => undefined;
  onEnd: () => void = () => undefined;
  readonly #world: World;
  readonly #launch: LaunchView;
  readonly #pad: OwnPad;
  readonly #cast: CrewCast;
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.1, 700000);
  readonly #front = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #blaze = new PointLight(0xffffff, 0, 0, 1.6);
  readonly #sunHere = new Vector3();
  readonly #craft: CrewCapsule;
  /** Between the rocket and the capsule. */
  readonly #ring: Group;
  readonly #body = new Group();
  readonly #plasma: Plasma;
  readonly #flame: Flame;
  /** The four fires of the escape rocket, drawn as two. */
  readonly #pulls: readonly Flame[];
  readonly #cabin: Cabin;
  readonly #porthole: Porthole;
  readonly #thing: Group;
  readonly #main: Canopy;
  readonly #spare: Canopy;
  readonly #seaPlace = new SeaPlace();
  readonly #bags: Mesh;
  readonly #puffs: Puffs;
  readonly #splash: Splash;
  readonly #pieces = new Pieces();
  readonly #pool: Puff[];
  readonly #list: Puff[] = [];
  readonly #flyers: readonly Astronaut[];
  readonly #people = new Group();
  readonly #cage: Mesh;
  readonly #bridge: Mesh;
  readonly #beach: Crowd;
  readonly #town: TownPlace;
  readonly #parade: ParadePlace;
  /** Only for those who come back from the Moon. */
  #night: NightBeach | null = null;
  /** So many of them stayed there. */
  #left = 0;
  /** What the large screen in the town shows. */
  readonly #live = new WebGLRenderTarget(720, 405, { type: HalfFloatType, samples: 4 });
  /** How much larger it is than the small one that came home first. */
  readonly #k: number;
  #film: CrewFilm | null = null;
  #plan: CrewPlan | null = null;
  #test = false;
  /** The angle on the map at the start of the burn, rad from the island. */
  #from = 0;
  #seconds = 0;
  #clock = 0;
  #asked = false;
  #ended = false;
  /** The film stands still while somebody looks at one moment of it. */
  frozen = false;

  private constructor(
    world: World,
    launch: LaunchView,
    pad: OwnPad,
    kit: RocketKit,
    cast: CrewCast,
  ) {
    const { smokePictures, noise, mirror } = launch;
    if (!smokePictures) throw new Error('The land is not loaded yet.');
    const { design, crew, livery, words } = cast;
    [this.#world, this.#launch, this.#pad, this.#cast] = [world, launch, pad, cast];
    const yard = new Yard(kit.surface, livery);
    const orange = new Yard(kit.surface, livery, {
      lining: { ...LOOKS.lining, color: LOOKS.lining.color.clone().setRGB(0.76, 0.2, 0.045) },
    });
    this.#craft = buildCrewCapsule(yard, design);
    const { size, body, service, tower, low } = this.#craft;
    this.#k = Math.max(size.r / 0.58, size.lid);
    this.#ring = buildRing(yard, size, low, pad.topWide);
    this.#plasma = new Plasma(noise, size.r);
    this.#flame = new Flame(noise, 0.17 * size.r, true, 1.6);
    this.#flame.mesh.position.y = -low;
    service.add(this.#flame.mesh);
    this.#pulls = [-1, 1].map((side) => {
      const one = new Flame(noise, 0.17 * size.r, false, 2.4);
      one.mesh.position.set(side * size.r * 0.42, size.lid + TOWER_FIRE * size.r + 0.05, 0);
      one.mesh.rotation.z = side * 0.42;
      if (design.escape) tower.add(one.mesh);
      return one;
    });
    this.#body.add(body);
    const [first = ''] = crew;
    const own = THINGS[first];
    this.#cabin = new Cabin(
      kit.surface,
      livery,
      noise,
      mirror,
      words,
      own ? { thing: own, who: first, friends: crew.slice(1) } : null,
      true,
    );
    this.#porthole = buildPorthole(yard, orange, crew);
    this.#thing = own ? yard.make(own, 0.004) : new Group();
    this.#thing.scale.setScalar(1.15);
    this.#porthole.group.add(this.#thing);
    this.#main = new Canopy(4.1 * (design.seats === 1 ? 1.35 : 1.8), livery.accent);
    this.#spare = new Canopy(2.75 * (design.seats === 1 ? 1.5 : 2), 0xd8502a);
    this.#bags = createBags();
    this.#bags.scale.setScalar(this.#k);
    this.#body.add(this.#bags);
    this.#puffs = new Puffs(PUFFS, smokePictures, { sun: world.sunColor, sky: world.skyColor });
    this.#splash = new Splash(noise, { sun: world.sunColor, sky: world.skyColor });
    this.#pool = Array.from({ length: PUFFS }, (_, i) => ({
      x: 0,
      y: 0,
      z: 0,
      size: 1,
      turn: i * 2.4,
      cell: i % 4,
      cover: 0,
      heat: 0,
      soot: 0,
      first: (i * 0.618) % 1,
    }));
    this.#flyers = Array.from({ length: Math.max(1, crew.length) }, (_, i) =>
      buildAstronaut(orange, i === 0, 'launch', crew[i]),
    );
    this.#people.add(...this.#flyers.map(({ object }) => object));
    this.#cage = cageKit().mesh('crew cage');
    this.#bridge = bridgeKit(this.#reach).mesh('crew bridge');
    const height = world.heightAt;
    this.#beach = meadowCrowd(height, BEACH, [pad.middle.x, pad.middle.z]);
    this.#town = new TownPlace(this.#live.texture);
    this.#parade = new ParadePlace(height);
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.4;
    this.#front.add(
      this.#sun,
      this.#sun.target,
      this.#sky,
      this.#blaze,
      this.#plasma.mesh,
      this.#pieces.mesh,
      this.#porthole.group,
    );
  }

  /** From the edge of the tower to the hatch, m. */
  get #reach(): number {
    const { tower } = this.#pad.size;
    return STAND.x - this.#craft.size.r * 0.86 - (tower.x + tower.wide / 2);
  }

  /**
   * Makes everything while something else is shown. The graphics chip gets its programs now, so that
   * it can prepare them beside its other work.
   */
  static async make(
    gl: WebGLRenderer,
    screen: Screen,
    world: World,
    launch: LaunchView,
    pad: OwnPad,
    cast: CrewCast,
  ): Promise<CrewScene> {
    const kit = await RocketKit.load();
    await pause();
    const scene = new CrewScene(world, launch, pad, kit, cast);
    await pause();
    const camera = scene.#camera;
    const front = scene.#front;
    front.environment = launch.mirror;
    front.add(scene.#body);
    const all: Promise<unknown>[] = [];
    screen.begin(gl, true);
    all.push(gl.compileAsync(front, camera), gl.compileAsync(scene.#cabin.scene, camera));
    screen.begin(gl, false);
    const things = new Group();
    things.add(...scene.#things);
    all.push(gl.compileAsync(things, camera, world.scene));
    gl.setRenderTarget(null);
    await Promise.all(all);
    scene.#body.removeFromParent();
    things.clear();
    return scene;
  }

  /** Everything that stands on the land while the film is there. */
  get #things(): Object3D[] {
    return [
      this.#body,
      this.#puffs.mesh,
      this.#splash.mesh,
      this.#main.group,
      this.#spare.group,
      this.#seaPlace.group,
      this.#people,
      this.#cage,
      this.#bridge,
      this.#ring,
      this.#beach.people.group,
      this.#town.group,
      this.#town.crowd.people.group,
      this.#parade.group,
      this.#parade.crowd.people.group,
      ...(this.#night ? [this.#night.group] : []),
    ];
  }

  /** Draws every view of the film that comes once behind the dark, so nothing stutters later. */
  async rehearse(gl: WebGLRenderer, screen: Screen): Promise<void> {
    const film = this.#film;
    if (!film) return;
    const { frozen } = this;
    const [seconds, plan] = [this.#seconds, this.#plan];
    const seen = new Set<string>();
    const go = async ({ beats }: CrewFilm) => {
      for (const { key, start, lasts } of beats) {
        if (seen.has(key)) continue;
        seen.add(key);
        for (const share of [0.45, 0.7]) {
          // The page keeps moving between two of them, and no frame has to draw both.
          await nextFrame();
          this.#seconds = start + lasts * share;
          this.#paint(gl, screen, 16 / 9);
        }
      }
    };
    await go(film);
    if (film.asks < Infinity && plan)
      // What the calls can lead to: well, badly, and with no shield left.
      for (const [change, choices] of [
        [{}, ['', '']],
        [{ shield: 0.12 }, ['', '']],
        [{ tied: true }, ['', '']],
      ] as const) {
        this.#film = crewFilm({ ...plan, tries: [0.01, 0.01], ...change }, choices);
        this.#aimHome();
        await go(this.#film);
      }
    this.#film = film;
    this.#aimHome();
    this.#seconds = seconds;
    this.frozen = frozen;
    this.#leave();
  }

  /** The morning of the launch. */
  startMorning(): void {
    this.#begin(morningFilm(this.#cast.crew.length), null, false);
  }
  /** The escape rocket is tried from the pad, with nobody in it. */
  startTest(away: EscapeFlight): void {
    this.#begin(testFilm(away), null, true);
  }
  /** The flight. With calls that were made before, it goes on after the last one. */
  start(plan: CrewPlan, choices: readonly CrewChoice[] = []): void {
    this.#begin(crewFilm(plan, choices), plan, false);
    const key = choices.length > 1 ? 'burn' : choices.length === 1 ? 'after' : null;
    const beat = this.#film?.beats.find((one) => one.key === key);
    if (beat) this.#seconds = beat.start;
  }
  /** The way home of another flight, which has its own rules, and the night after it. */
  startHome(film: CrewFilm, left = 0): void {
    this.#left = left;
    if (!this.#night && film.beats.some(({ key }) => key === 'beach'))
      this.#night = new NightBeach(this.#world.heightAt);
    this.#begin(film, null, false);
  }
  #begin(film: CrewFilm, plan: CrewPlan | null, test: boolean): void {
    this.#film = film;
    this.#plan = plan;
    this.#test = test;
    this.#seconds = 0;
    this.#asked = this.#ended = false;
    this.#covered = this.#lifted = 0;
    this.#aimHome();
    const [first] = film.beats;
    // Until the first picture stands, nobody should see or hear the end of the last film.
    Object.assign(this.now, { beat: first?.key, push: 0, heat: 0, worn: 0, seconds: 0, share: 0 });
  }
  /** The player has decided, and the film goes on. */
  choose(choices: readonly CrewChoice[]): void {
    if (!this.#plan) return;
    this.#film = crewFilm(this.#plan, choices);
    this.#aimHome();
    this.#asked = false;
  }
  /** The boat waits where the flight ends, so the burn begins that much earlier. */
  #aimHome(): void {
    const boat = ((BOAT.longitude - ISLAND) * Math.PI) / 180;
    const level = Math.cos((BOAT.latitude * Math.PI) / 180);
    this.#from = boat * level - (this.#film?.home?.downrange ?? 3.4);
  }

  get film(): CrewFilm | null {
    return this.#film;
  }

  /** So many pixels at the lower edge lie under a card. The picture moves up. */
  cover(pixels: number): void {
    this.#covered = pixels;
  }
  #covered = 0;
  /** Thousandths of the height of the picture. */
  #lifted = 0;

  /** To the next view that somebody waits for: a question, or the last one. */
  skip(): void {
    const film = this.#film;
    if (!film) return;
    if (film.asks < Infinity) this.#seconds = film.asks;
    else {
      const last = film.beats.at(-1);
      if (last) this.#seconds = this.#seconds >= last.start ? film.lasts : last.start;
    }
  }

  /** One moment of the film, for looking at it. */
  show(seconds: number): void {
    this.#seconds = seconds;
    this.frozen = true;
  }

  setHour(): void {
    // This film has hours of its own.
  }
  turn(): void {
    // The cameras know where to look.
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    const film = this.#film;
    if (!film) return;
    this.#clock += seconds;
    if (!this.frozen) this.#seconds = Math.min(film.lasts, film.asks, this.#seconds + seconds);
    const lift = Math.min(700, (this.#covered / Math.max(1, height)) * 1000) / 2;
    this.#lifted += (lift - this.#lifted) * (1 - Math.exp(-seconds * 4));
    this.#paint(gl, screen, width / Math.max(1, height) || 16 / 9);
    if (this.#seconds >= film.asks && !this.#asked) {
      this.#asked = true;
      this.onAsk();
    } else if (this.#seconds >= film.lasts && !this.#ended && film.asks === Infinity) {
      this.#ended = true;
      this.onEnd();
    }
  }

  dispose(): void {
    this.#leave();
    this.#night?.dispose();
    this.#live.dispose();
    this.#people.traverse(
      (one) => one instanceof Mesh && (one.geometry as BufferGeometry).dispose(),
    );
  }

  /** The land gets everything back. */
  #leave(): void {
    for (const thing of this.#things) thing.removeFromParent();
    this.#undress();
    this.#world.scene.fog = null;
    this.#world.showCrowds(true);
    this.#world.shadowsNow();
    this.#pad.arm = 0;
    this.#pad.changed = true;
    outdoor.fireColor.value.setRGB(0, 0, 0);
  }

  /** The rocket on the pad wears the capsule instead of its nose. */
  #dress(): void {
    const { rocket } = this.#pad;
    if (!rocket) return;
    for (const key of ['fairing-a', 'fairing-b', 'nose', 'load', 'capsule']) {
      const piece = rocket.pieces.get(key);
      if (piece) piece.group.visible = false;
    }
    rocket.visible = !this.#test;
  }
  #undress(): void {
    this.#pad.rocket?.traverse((part) => (part.visible = true));
    this.#pad.crewTop?.set(-1, 0, 0);
  }
  /** Where the origin of the capsule is while it stands on its rocket, m. */
  #topOf(target: Vector3): Vector3 {
    const { foot, rocket } = this.#pad;
    target.copy(foot);
    if (this.#test || !rocket) target.y += 0.1;
    else {
      const piece = rocket.pieces.get('fairing-a') ?? rocket.pieces.get('nose');
      target.y += piece?.home.y ?? rocket.height * 0.8;
    }
    return target;
  }
  /** From the foot of the ring to the rim of the shield. */
  get #ringHigh(): number {
    return ringHigh(this.#craft);
  }

  #paint(gl: WebGLRenderer, screen: Screen, aspect: number): void {
    const film = this.#film;
    if (!film) return;
    const { beat, share, t } = crewBeatAt(film, this.#seconds);
    const { key } = beat;
    const now = this.now;
    const time = this.#clock;
    const { home, away } = film;
    Object.assign(now, { beat: key, share, seconds: this.#seconds, engine: 0, heat: 0, push: 0 });
    now.altitude = ORBITS.has(key) ? 200 : 0;
    now.speed = ORBITS.has(key) ? 7780 : 0;
    if (home && t >= 0 && HOMEWARD.has(key)) {
      const state = homeAt(home, t);
      const over = t - home.time;
      const lost = key === 'gone' && over > 0;
      now.altitude = Math.max(0, state.altitude);
      now.push = lost ? 0 : over > 0 ? 1 : state.push;
      now.heat = lost ? 0 : state.heat;
      now.worn = state.worn;
      now.speed = state.speed * 1000;
    } else if (away && !LANDED.has(key)) {
      const state = escapeAt(away, t);
      now.altitude = Math.max(0, state.y / 1000);
      now.push = state.push;
      now.speed = Math.hypot(state.vx, state.vy);
      now.engine = state.phase === 'pull' && t > 0 ? 1 : 0;
    }
    if (key === 'burn') now.engine = smooth(0.04, 0.12, share) * (1 - smooth(0.86, 0.92, share));
    const camera = this.#camera;
    camera.aspect = aspect;
    if (this.#lifted > 0.5)
      camera.setViewOffset(1000 * aspect, 1000, 0, this.#lifted, 1000 * aspect, 1000);
    else if (camera.view) camera.clearViewOffset();
    const inside = INSIDE.has(key);
    const space =
      SPACE.has(key) || (AWAY_BEATS.has(key) && !this.#test && now.altitude * 1000 > LOW);
    if (key === 'town' && !this.#seenLive) this.#showLive(gl);
    screen.begin(gl, space || inside);
    gl.toneMappingExposure = 1;
    if (inside) this.#paintCabin(gl, key, share, time);
    else if (space) this.#paintSpace(gl, key, share, t, time);
    else this.#paintLand(gl, camera, key, share, t, time);
    screen.end(gl);
  }

  /** The picture for the large screen: what a camera at the pad sees at this moment. */
  #seenLive = false;
  #showLive(gl: WebGLRenderer): void {
    this.#seenLive = true;
    const camera = new PerspectiveCamera(40, 720 / 405, 0.1, 700000);
    gl.setRenderTarget(this.#live);
    gl.clear();
    this.#paintLand(gl, camera, 'wave', 0.86, 0, this.#clock);
  }

  #paintCabin(gl: WebGLRenderer, key: CrewBeat, share: number, time: number): void {
    const camera = this.#camera;
    const { push, heat, worn } = this.now;
    const fire = Math.min(1, (heat / FIERCE) ** 0.85);
    const trouble =
      key === 'trouble' ? ((this.#plan?.trouble ?? null) as CabinTrouble | null) : null;
    this.#cabin.set(
      {
        push: key === 'window' ? push : 0,
        heat: fire,
        worn: key === 'window' ? worn : 0,
        time,
        share: key === 'trouble' ? 0.2 + 0.1 * share : share,
        loose: key === 'quiet' ? Math.max(0.001, share) : 0,
        trouble,
      },
      camera,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    gl.render(this.#cabin.scene, camera);
  }

  #paintSpace(gl: WebGLRenderer, key: CrewBeat, share: number, t: number, time: number): void {
    const film = this.#film;
    if (!film) return;
    const { home, away } = film;
    const camera = this.#camera;
    const { fresh, burnt, service, tower, wings } = this.#craft;
    const at = home && t >= 0 && HOMEWARD.has(key) ? homeAt(home, t) : null;
    const fled = away ? escapeAt(away, t) : null;
    const altitude = at?.altitude ?? (fled ? fled.y / 1000 : 200);
    const { push } = this.now;
    const dive = at?.dive ?? 0;
    const fire = Math.min(1, (this.now.heat / FIERCE) ** 0.85);
    const over = home ? t - home.time : 0;
    const looks = key === 'earth';
    if (this.#body.parent !== this.#front) this.#front.add(this.#body);
    this.#body.visible = !looks;
    this.#porthole.group.visible = looks;
    this.#body.position.set(0, 0, 0);
    // The shield, or the engine below it, looks where it is going.
    this.#body.rotation.set(0, 0, Math.PI / 2 - dive);
    this.#body.quaternion.setFromEuler(this.#body.rotation);
    this.#bags.visible = false;
    const scorched = key === 'silence' || key === 'gone';
    fresh.visible = !scorched;
    burnt.visible = scorched && !(key === 'gone' && over > 0.4);
    const apart = key === 'apart' ? Math.max(0, share * 4.4 - 0.9) : 0;
    service.visible = key === 'round' || key === 'days' || key === 'burn' || key === 'apart';
    wings.visible = true;
    service.position.y = -0.5 * apart - 0.07 * apart * apart;
    service.rotation.set(0.02 * apart, 0.09 * apart, 0.035 * apart);
    this.#flame.set({ power: key === 'burn' ? this.now.engine : 0, thin: 1, time });
    tower.visible = false;
    if (fled) this.#flee(film.away, key, t, time, 1);
    this.#puffs.mesh.visible = false;
    if (key === 'pulled') {
      if (this.#puffs.mesh.parent !== this.#front) this.#front.add(this.#puffs.mesh);
      this.#boom(t);
    }
    const rattle = Math.min(1, push / 9) * (key === 'silence' ? 1 : 0.6);
    if (!fled) {
      this.#body.rotation.x = 0.03 * rattle * Math.sin(time * 17);
      this.#body.rotation.z += 0.025 * rattle * Math.sin(time * 13.3);
    }
    const lost = key === 'gone' ? Math.max(0, over) : 0;
    const glow = lost > 0 ? fire * Math.exp(-lost * 0.42) * (1 + 0.5 * Math.exp(-lost * 5)) : fire;
    this.#plasma.set(
      Math.min(1.25, glow),
      time,
      0.7 * Math.min(1, lost * 2.2) * Math.exp(-lost * 0.5),
      Math.exp(-lost * 3),
    );
    this.#pieces.set(lost, time);
    this.#pieces.mesh.rotation.copy(this.#body.rotation);
    this.#plasma.mesh.rotation.copy(this.#body.rotation);

    look(camera, key, share, time, push, this.#k);
    // Where the Sun stands: by the clock on the island, and around the bend of the Earth.
    const angle = at
      ? this.#from + at.downrange
      : fled
        ? 0.02
        : this.#from + PLACES_SEEN[key as 'round'];
    const sun = this.#sunHere;
    if (looks) sun.set(0.55 - 0.1 * share, 0.62, -0.55).normalize();
    else if (key === 'days') {
      // Sixteen mornings a day, and two of them in this view.
      const turn = 0.5 - share * 5.4;
      sun.set(Math.cos(turn), Math.sin(turn), 0.32).normalize();
    } else if (key === 'round' || key === 'burn' || key === 'apart') {
      // The last minute of the night: the Sun is under the edge of the Earth, which is far below them.
      const rise = -0.21 + (key === 'round' ? 0 : key === 'burn' ? 0.03 + 0.04 * share : 0.1);
      const [x, z] = DAWNS[key];
      sun.set(x, 0, z).normalize().multiplyScalar(Math.cos(rise)).setY(Math.sin(rise));
    } else {
      const hour = fled ? HOURS.land + 1 : HOURS.land - ((home?.time ?? 0) - t) / 3600;
      sunAt(((hour % 24) + 24) % 24, sun).applyAxisAngle(SOUTH, angle);
    }
    camera.near = 0.05;
    camera.far = 4000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    outdoor.clouds.value = 0;
    // By night the eye gets used to the dark, and so does the camera.
    const night = 1 - smooth(-0.32, 0.05, sun.y);
    // Fire is so bright that everything else gets darker beside it.
    gl.toneMappingExposure = (1 + 1.5 * night) * (1 - 0.62 * Math.min(1, glow * 1.3));
    // Nobody can look at the day side without the cameras closing a little.
    if (looks) gl.toneMappingExposure = 0.62;
    this.#launch.planet.draw(gl, camera, altitude, angle + (key === 'days' ? share * 1.6 : 0), sun);
    gl.toneMappingExposure = 1;

    this.#sun.color
      .setRGB(...sunlightAt(altitude / 1000, sun.y))
      .multiplyScalar(SUN_POWER * Math.PI);
    // By night the Moon and the lamps of the cities have to be enough.
    const day = Math.max(0, sun.y);
    this.#sky.color.setRGB(0.05 + 0.34 * night, 0.07 + 0.42 * night, 0.1 + 0.6 * night);
    this.#sky.groundColor
      .setRGB(0.55, 0.8, 1.15)
      .multiplyScalar(2.4 * Math.max(day, 0.08) * (1 - night) + 0.1 * night);
    this.#front.environment = this.#launch.mirror;
    this.#front.environmentIntensity = looks ? 0.18 : 0.1 + 0.9 * (1 - night);
    if (looks) {
      // Only the light of the Earth falls in, and a little on the rim from the Sun.
      this.#sky.color.setRGB(0.05, 0.07, 0.1);
      this.#sky.groundColor.setRGB(0.05, 0.07, 0.11);
      this.#sun.color.multiplyScalar(0.12);
      this.#blaze.color.setRGB(0.45, 0.72, 1);
      this.#blaze.intensity = 1.1;
      this.#blaze.position.set(0, 0.05, -0.75).applyQuaternion(camera.quaternion);
      this.#porthole.group.position.set(0, 0, -1.12).applyQuaternion(camera.quaternion);
      this.#porthole.group.quaternion.copy(camera.quaternion);
      this.#porthole.look(time, share);
      this.#thing.position.set(
        0.3 - 0.16 * share,
        -0.1 + 0.04 * Math.sin(time * 0.5),
        0.34 + 0.02 * Math.sin(time * 0.7),
      );
      this.#thing.rotation.set(0.3 + time * 0.21, time * 0.34, 0.5 + 0.2 * Math.sin(time * 0.3));
    } else if (this.now.engine > 0) {
      this.#blaze.color.setRGB(0.55, 0.7, 1);
      this.#blaze.intensity = 1.2 * this.now.engine * this.#k;
      this.#blaze.position.set(1.6, -0.4, 0.9).multiplyScalar(this.#k);
    } else {
      this.#blaze.color.setRGB(1, 0.42 + 0.2 * fire, 0.16 + 0.2 * fire);
      this.#blaze.intensity = 9 * this.#k * glow * (0.9 + 0.1 * Math.sin(time * 37));
      this.#blaze.position.set(0.95, -0.95, 0).multiplyScalar(this.#k).applyAxisAngle(SOUTH, -dive);
    }
    const { shadow, target } = this.#sun;
    const wide = looks ? 1.3 : 2.6 * this.#k;
    target.position.set(0, 0, 0);
    this.#sun.position.copy(sun).multiplyScalar(12);
    target.updateMatrixWorld();
    shadow.camera.left = shadow.camera.bottom = -wide;
    shadow.camera.right = shadow.camera.top = wide;
    shadow.camera.near = 1;
    shadow.camera.far = 24;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = 0.004;
    shadow.bias = -0.0004;
    gl.shadowMap.needsUpdate = true;
    if (this.#puffs.mesh.visible) this.#puffs.draw(this.#list, camera);
    gl.clearDepth();
    gl.render(this.#front, camera);
  }

  /**
   * The capsule on its way from a rocket that broke, or from the pad. `thin` is 1 where there is no
   * air. The way is +x in space, and out to the sea over the land.
   */
  #flee(away: EscapeFlight | null, key: CrewBeat, t: number, time: number, thin: number): void {
    if (!away) return;
    const { fresh, burnt, service, tower } = this.#craft;
    [fresh.visible, burnt.visible, service.visible] = [true, false, false];
    this.#bags.visible = false;
    const { free } = away;
    const pulls = escapeAt(away, t).phase === 'pull' && t > 0;
    const has = free > 0 && this.#cast.design.escape;
    // The nose looks along the pull, and the shield comes down first after that.
    const level = 1.2 + (Math.PI / 2 - 1.2) * smooth(free * 0.7, free + 1.5, t);
    const tumble = has ? 0 : 0.8 * Math.exp(-Math.max(0, t) * 0.3) * Math.sin(time * 0.9);
    const lean = level + tumble;
    if (thin === 1 && key !== 'cloth') NOSE.set(Math.cos(lean), Math.sin(lean), 0);
    else NOSE.copy(AWAY).multiplyScalar(Math.cos(lean)).setY(Math.sin(lean));
    if (t <= 0 && key === 'tower') NOSE.set(0, 1, 0);
    this.#body.quaternion.setFromUnitVectors(UP, NOSE.normalize());
    tower.visible = has && t < free + 6;
    const gone = Math.max(0, t - free);
    tower.position.set(0.9 * gone, 7 * gone - 0.4 * gone * gone, 0);
    tower.rotation.set(0, 0, -0.35 * gone);
    const power = pulls ? 0.9 + 0.1 * Math.sin(time * 51) : 0;
    for (const one of this.#pulls) one.set({ power, thin: thin * 0.55, time });
    // The rocket on top also lights when the tower leaves.
    if (gone > 0 && gone < 0.7) for (const one of this.#pulls) one.set({ power: 0.4, thin, time });
  }

  #paintLand(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    key: CrewBeat,
    share: number,
    t: number,
    time: number,
  ): void {
    const film = this.#film;
    if (!film) return;
    const world = this.#world;
    const { scene } = world;
    if (this.#body.parent !== scene) scene.add(...this.#things);
    for (const thing of this.#things) thing.visible = false;
    this.#puffs.mesh.visible = false;
    let hour: number = HOURS.land;
    let exposure = 0;
    let reach = 24;
    outdoor.fireColor.value.setRGB(0, 0, 0);
    if (MORNING.has(key) || key === 'tower') {
      hour = HOURS.dawn + (this.#test ? 1.2 : 0.35 * (this.#seconds / Math.max(1, film.lasts)));
      this.#stand(key, share, time, camera);
      reach = key === 'dawn' ? 34 : key === 'town' ? 40 : 26;
    } else if (key === 'hush' || key === 'shore') {
      hour = key === 'shore' ? HOURS.shore : HOURS.land + 0.15;
      this.#wait(key, share, camera);
      reach = 40;
    } else if (key === 'beach' && this.#night) {
      hour = HOURS.night;
      const night = this.#night;
      night.group.visible = this.#people.visible = true;
      if (this.#pad.rocket) this.#pad.rocket.visible = false;
      // The faces in the suits are those who came back.
      const back = this.#cast.crew.length - this.#left;
      this.#flyers.forEach(({ object }, i) => (object.visible = i < back));
      night.show(this.#flyers.slice(0, back), share, time);
      night.look(camera, share);
      DECK.copy(night.middle);
      reach = 26;
    } else if (key === 'parade') {
      hour = HOURS.parade;
      this.#cheer(share, time, camera);
      reach = 20;
    } else {
      exposure = 0.6;
      reach = this.#down(key, share, t, time, camera);
      if (this.#test) hour = HOURS.dawn + 1.2;
    }
    camera.near = 0.3;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#launch.rest(camera);
    outdoor.clouds.value = 0;
    this.#puffs.lightAbove.copy(world.sunColor);
    if (this.#puffs.mesh.visible) this.#puffs.draw(this.#list, camera);
    world.openRoads(false);
    world.showCrowds(false);
    world.setHour(hour);
    world.setShadowPlace(DECK, reach, false);
    world.redrawShadows();
    world.update(gl, time, camera.position);
    this.#pad.update(time, 0.016, camera);
    gl.toneMappingExposure = exposure || exposureAt(sunAt(hour, this.#sunHere).y);
    // The street of the parade looks away from the pad, so nothing there has to be drawn.
    const { group } = this.#pad;
    const { visible } = group;
    if (key === 'parade') {
      group.visible = false;
      world.bare(true);
    }
    gl.render(scene, camera);
    if (key === 'parade') world.bare(false);
    group.visible = visible;
  }

  /** The capsule on its rocket, or alone on the table of the pad. */
  #mount(): void {
    const { fresh, burnt, service, wings, tower } = this.#craft;
    [fresh.visible, burnt.visible, service.visible] = [true, false, true];
    [wings.visible, tower.visible] = [false, true];
    tower.position.set(0, 0, 0);
    tower.rotation.set(0, 0, 0);
    service.position.set(0, 0, 0);
    service.rotation.set(0, 0, 0);
    this.#bags.visible = false;
    for (const flame of [this.#flame, ...this.#pulls]) flame.set({ power: 0, thin: 0, time: 0 });
    this.#dress();
    this.#body.visible = this.#ring.visible = true;
    this.#topOf(this.#ring.position);
    this.#body.position.copy(this.#ring.position);
    this.#body.position.y += this.#ringHigh;
    // The hatch looks at the tower.
    this.#body.rotation.set(0, Math.PI * 0.75, 0);
  }

  /** The morning at the pad, over the beach and in the town. */
  #stand(key: CrewBeat, share: number, time: number, camera: PerspectiveCamera): void {
    const pad = this.#pad;
    const { x, y, z } = pad.middle;
    const s = smooth(0, 1, share);
    const { size } = this.#craft;
    this.#mount();
    const top = this.#body.position.y;
    const flyers = this.#flyers;
    const some = flyers.length;
    this.#bridge.visible = key !== 'town' && key !== 'dawn' && key !== 'tower';
    const floor = top - 0.12;
    const edge = x + pad.size.tower.x + pad.size.tower.wide / 2;
    this.#bridge.position.set(edge, floor, z + STAND.z);
    pad.arm = key === 'hatch' || key === 'lift' ? 1 : 0;
    this.#cage.visible = this.#bridge.visible;
    const shaft = y + pad.size.deck;
    this.#cage.position.set(
      x + pad.size.tower.x,
      shaft,
      z + STAND.z + pad.size.tower.wide / 2 + 0.86,
    );
    DECK.set(x + STAND.x, y + 6, z + 4);
    if (key === 'dawn') {
      this.#beach.people.group.visible = true;
      this.#beach.act('stand', 'point', 'film', 'talk', 'stand', 'wave');
      const [bx, bz] = BEACH;
      const ground = this.#world.heightAt(bx, bz);
      EYE.set(bx - 1.6 + 1.8 * s, ground + mix(1.6, 2.3, s), bz + mix(0.8, 0.2, s));
      LOOK.set(x + 1, y + mix(13, 15.5, s), z);
      DECK.set(bx - 4, ground, bz - 10);
      put(camera, mix(40, 36, s), 0, 0);
      return;
    }
    if (key === 'tower') {
      EYE.set(x + 11 - 1.5 * s, y + 2.1, z + 15 - 2 * s);
      LOOK.set(x + STAND.x, top + 1.5, z + STAND.z);
      put(camera, 40, 0, 0);
      return;
    }
    if (key === 'town') {
      const town = this.#town;
      town.group.visible = town.crowd.people.group.visible = true;
      town.crowd.act('stand', 'film', 'point', 'stand', 'talk', 'wave');
      const [tx, ty, tz] = TOWN;
      EYE.set(tx + mix(-2.6, 1.4, s), ty + mix(1.75, 2.3, s), tz + mix(8.6, 6.6, s));
      LOOK.set(tx + mix(0.6, 0, s), ty + 4.6, tz - 21);
      DECK.set(tx, ty, tz - 8);
      put(camera, 42, 0, 0);
      return;
    }
    this.#people.visible = true;
    const line = x + STAND.x - 1.2;
    if (key === 'walk') {
      const ahead = z + 17.5 - share * 7;
      for (const [i, one] of flyers.entries()) {
        const aside = (i - (some - 1) / 2) * 1.15;
        one.object.position.set(line + aside, y + 0.02, ahead + (i === 0 ? -0.5 : 0.35 * i));
        one.object.rotation.set(0, Math.PI / 2, 0);
        one.walk(share * 5.2 + i * 0.37, 0.72);
        one.wear('arm');
        one.face(i === 1 ? 'amazed' : 'happy', time, 0, 0.25);
        // One look at each other, or back at everybody who waits.
        const turns = smooth(0.42 + i * 0.06, 0.52 + i * 0.06, share);
        one.glance((i === 0 ? -1.15 : 0.95) * turns * (1 - smooth(0.76, 0.86, share)));
      }
      // Behind them, with all of them in the lower third until the cut, and the rocket over them.
      EYE.set(line + (some > 1 ? 1.5 : 1.25) - 0.25 * s, y + 1.1, ahead + mix(4.7, 5.3, s));
      LOOK.copy(EYE).add(OFF.set(some > 1 ? -0.09 : -0.05, 0.315, -1));
      put(camera, 64, 0.0009, time);
      return;
    }
    if (key === 'wave') {
      const turned = smooth(0, 0.16, share);
      for (const [i, one] of flyers.entries()) {
        const aside = (i - (some - 1) / 2) * 1.15;
        one.object.position.set(line + aside, y + 0.02, z + 10.4 + (i === 0 ? 0.4 : 0));
        one.object.rotation.set(0, Math.PI / 2 - Math.PI * turned, 0);
        one.stand(time + i * 3);
        one.wear('arm');
        one.face('glad', time, 0.2, 0);
        if (this.#cast.crew.length > 0)
          one.wave(
            smooth(0.2 + i * 0.07, 0.36 + i * 0.07, share) * (1 - smooth(0.86, 0.97, share)),
            time + i,
          );
      }
      EYE.set(line + mix(1.3, 0.8, s), y + mix(0.95, 1.2, s), z + mix(14.4, 13.7, s));
      LOOK.set(line + 0.5, y + mix(2.9, 2.35, s), z);
      put(camera, 54, 0.0006, time);
      return;
    }
    if (key === 'lift') {
      const rise = mix(floor - shaft - 11, floor - shaft - 1.6, share);
      this.#cage.position.y = shaft + rise;
      const { x: cx, y: cy, z: cz } = this.#cage.position;
      for (const [i, one] of flyers.entries()) {
        one.object.position.set(
          cx + (i - (some - 1) / 2) * 0.55,
          cy,
          cz + (i === 0 ? 0.15 : -0.25),
        );
        // They look out over the sea, and then up to where they are going.
        one.object.rotation.set(0, mix(-2.25, -1.75, s) + (i - (some - 1) / 2) * 0.3, 0);
        one.stand(time + i * 3, 0.5 * Math.sin(share * 3));
        one.wear('arm');
        one.face(i === 1 ? 'worried' : share > 0.55 ? 'glad' : 'amazed', time, 0.3, 0.2);
      }
      EYE.set(cx - mix(2.5, 1.8, s), cy + mix(2.3, 1.7, s), cz + mix(5.2, 4.3, s));
      LOOK.set(cx + 0.75, cy + 1.2, cz);
      DECK.set(cx, cy, cz);
      put(camera, 46, 0.0012, time);
      return;
    }
    // At the hatch: one look back, and then inside.
    for (const [i, one] of flyers.entries()) {
      const place = edge + this.#reach - 0.62 - i * 0.8;
      const back = smooth(0.12, 0.3, share) * (1 - smooth(0.72, 0.9, share));
      one.object.position.set(
        place + 0.2 * smooth(0.8, 1, share),
        floor,
        z + STAND.z + (i % 2 ? 0.25 : -0.05),
      );
      one.object.rotation.set(0, -back * (2.1 + i * 0.25), 0);
      one.stand(time + i * 2);
      one.wear('on');
      if (this.#cast.crew.length > 0 && i === 0)
        one.salute(smooth(0.36, 0.46, share) * (1 - smooth(0.62, 0.72, share)));
    }
    EYE.set(edge + mix(-1.6, -1.1, s), floor + mix(2.3, 2.05, s), z + STAND.z + mix(4.1, 3.4, s));
    LOOK.set(edge + this.#reach + size.r * 0.2, floor + 1.05, z + STAND.z - 0.6);
    DECK.set(x + STAND.x, floor, z + STAND.z);
    put(camera, 48, 0.0008, time);
  }

  /** Those who wait for a voice, and those who wait for nobody any more. */
  #wait(key: 'hush' | 'shore', share: number, camera: PerspectiveCamera): void {
    const s = smooth(0, 1, share);
    this.#beach.people.group.visible = true;
    const [bx, bz] = BEACH;
    const ground = this.#world.heightAt(bx, bz);
    DECK.set(bx - 4, ground, bz - 10);
    const { x, z } = this.#pad.middle;
    if (key === 'hush') {
      this.#mount();
      this.#body.visible = this.#ring.visible = false;
      this.#beach.act('stand', 'mourn', 'stand', 'stand');
      // Among them, with the empty pad and a lot of sky in front. Nobody waves, and nobody films.
      EYE.set(bx - 0.9 + 0.7 * s, ground + 1.62, bz + mix(1.1, 0.5, s));
      LOOK.set(x - 10, ground + mix(11, 19, s), z);
      put(camera, mix(33, 30, s), 0, 0);
      return;
    }
    this.#mount();
    this.#body.visible = this.#ring.visible = false;
    if (this.#pad.rocket) this.#pad.rocket.visible = false;
    this.#beach.act('mourn', 'stand', 'mourn');
    EYE.set(bx + 1.5, ground + mix(2.2, 5.6, s), bz + mix(2.6, 6.4, s));
    // The pad is empty, and the sea behind it is quiet.
    LOOK.set(x - 6, ground + mix(9, 7, s), z);
    put(camera, 40, 0, 0);
  }

  /** Through the crowd, on a truck that somebody has put flowers on. */
  #cheer(share: number, time: number, camera: PerspectiveCamera): void {
    const parade = this.#parade;
    const s = smooth(0, 1, share);
    const z = mix(STREET.from, STREET.to, share * 0.92);
    const y = this.#world.heightAt(STREET.x, z) + 0.06;
    parade.group.visible = parade.crowd.people.group.visible = true;
    parade.truck.position.set(STREET.x, y + 0.015 * Math.sin(time * 9), z);
    this.#people.visible = true;
    const some = this.#flyers.length;
    const dummy = this.#cast.crew.length === 0;
    for (const [i, one] of this.#flyers.entries()) {
      one.object.position.set(
        STREET.x + (i - (some - 1) / 2) * 0.72,
        parade.truck.position.y + 1.14,
        z + 0.15 + (i % 2) * 0.35,
      );
      one.object.rotation.set(
        0,
        Math.PI / 2 + (dummy ? 0 : 0.5 * Math.sin(time * 0.7 + i * 1.8)),
        0,
      );
      one.firm(true);
      one.stand(dummy ? 0 : time + i * 2);
      one.wear('arm');
      one.face('glad', time, 0.6 * Math.sin(time * 0.8 + i), 0);
      if (!dummy) one.wave(1, time * 0.92 + i * 1.3);
    }
    parade.crowd.act('jump', 'wave', 'dance', 'film', 'jump', 'wave');
    this.#parade.rain(PLACE.set(STREET.x, y, z - 2.5), time);
    EYE.set(STREET.x + mix(1.7, -1.1, s), y + mix(1.9, 2.75, s), z - mix(7.2, 3.9, s));
    LOOK.set(STREET.x, y + mix(2, 2.45, s), z);
    DECK.set(STREET.x, y, z - 3);
    put(camera, 42, 0.0007, time);
  }

  /** Through the air, into the water, and to the boat. Returns how far the shadows reach, m. */
  #down(key: CrewBeat, share: number, t: number, time: number, camera: PerspectiveCamera): number {
    const film = this.#film;
    if (!film) return 24;
    const { home, away } = film;
    const { fresh, burnt, service, tower, size } = this.#craft;
    const down = home ? homeAt(home, t) : null;
    const fled = away ? escapeAt(away, t) : null;
    const lasts = home?.time ?? away?.time ?? 0;
    const over = t - lasts;
    const wet = over > 0;
    const cloth = down?.cloth ?? fled?.cloth ?? 0;
    const altitude = down ? down.altitude * 1000 : (fled?.y ?? 0);
    const rough = this.#plan?.sea === 'rough' ? 1 : 0;
    this.#body.visible = true;
    [fresh.visible, burnt.visible] = [!home, Boolean(home)];
    [service.visible, tower.visible] = [false, false];
    if (this.#test) this.#dress();
    // Where it is. The wind has carried it to its place, so it comes from the other side.
    const place = PLACE.copy(SEA_AT);
    const at = this.#body.position;
    if (this.#test && away) {
      place
        .copy(this.#pad.foot)
        .setY(0)
        .addScaledVector(AWAY, away.samples.at(-1)?.x ?? 0);
      at.copy(this.#pad.foot)
        .setY(0)
        .addScaledVector(AWAY, fled?.x ?? 0);
    } else {
      at.copy(place);
      if (home && down) at.x += (down.downrange - home.downrange) * EARTH.radius * 1000;
      if (away && fled) at.x += fled.x - (away.samples.at(-1)?.x ?? 0);
    }
    at.y += altitude;
    // The rules let it start at sea level, and the table of the pad stands higher.
    if (this.#test && away)
      at.y +=
        (this.#pad.foot.y + 0.1 + this.#ringHigh - (away.samples[0]?.y ?? 0)) *
        Math.max(0, 1 - Math.max(0, t) / away.time);
    const hard = Math.min(1, (home?.touchdown ?? away?.touchdown ?? 8) / 18);
    const sway = 0.06 * Math.sin(time * 1.15) + 0.03 * Math.sin(time * 2.3);
    this.#body.rotation.set(0.05 * Math.sin(time * 1.4), 0.35 + 0.1 * Math.sin(time * 0.3), sway);
    const k = this.#k;
    if (key === 'pulled' || key === 'turned' || key === 'far') {
      this.#flee(away, key, t, time, 0);
      this.#boom(t);
      const s = smooth(0, 1, share);
      if (key === 'pulled') {
        const watched = this.#test && t < CUTS;
        if (watched) {
          // From the ground, where the noise arrives. Whoever holds the camera zooms after it.
          const { x, y, z } = this.#pad.middle;
          EYE.set(x + 34, y + 2.4, z + 44);
          LOOK.copy(at);
          LOOK.y = at.y + 1.5 * k;
          const fov = (2 * Math.atan(9.5 / EYE.distanceTo(at)) * 180) / Math.PI;
          put(
            camera,
            mix(26, Math.min(26, Math.max(3.4, fov)), smooth(0.4, 1.8, t)),
            0.004 * Math.exp(-t * 0.9) + 0.0006,
            time,
          );
          DECK.copy(this.#pad.foot);
          return 40;
        }
        // Ahead of it, looking back: the capsule comes towards us, and what it flees from is behind.
        const far = this.#test ? mix(7.4, 6.4, s) : mix(6.6, 5.2, s);
        EYE.copy(at)
          .addScaledVector(NOSE, (this.#test ? 3.6 : mix(3.4, 5.8, s)) * k)
          .add(OFF.set(-1.6 * k, 0, this.#test ? 0 : far * k));
        // In the test the pad and the coast lie behind it.
        if (this.#test) EYE.addScaledVector(AWAY, far * k);
        LOOK.copy(at).addScaledVector(NOSE, (this.#test ? 0.9 : 0.1) * k);
        put(camera, 50, 0.005 * Math.exp(-share * 1.4), time);
        DECK.copy(at);
        return 14;
      }
      EYE.copy(at).add(OFF.set(-7.5 * k + 3 * s, 0.6 * k + 1.5 * s, mix(12, 7.4, s) * k));
      LOOK.copy(at).add(OFF.set(0, 1.2 * k, 0));
      put(camera, 46, 0.001, time);
      DECK.copy(at);
      return 14;
    }
    if (wet) {
      // It dives, comes up again and rocks on the waves.
      const dives = (0.8 + 1.7 * hard) * Math.exp(-over * 1.5) * Math.sin(Math.min(over * 3.4, 9));
      const waves = (0.06 + 0.14 * rough) * Math.sin(time * 1.3);
      at.y = place.y - 0.16 * k - dives + waves * Math.min(1, over);
      const lies = smooth(0.1, 1.4, over) * (1 - 0.6 * smooth(2.2, 4, over));
      this.#body.rotation.set(
        0.07 * (1 + rough) * Math.sin(time * 1.1) + 0.1 * lies,
        0.5,
        0.06 * (1 + rough) * Math.sin(time * 0.93) + (0.45 + 0.5 * hard) * lies,
      );
    }
    const bags = this.#test ? 0 : smooth(2.4, 3.1, over);
    this.#bags.visible = bags > 0;
    this.#bags.scale.setScalar(k * (0.2 + 0.8 * bags));
    this.#bags.position.y = size.lid * 0.9 * (1 - (0.2 + 0.8 * bags)) + 0.02;
    this.#hang(t, over, cloth, time);

    const people = !this.#test && key !== 'cloth';
    this.#seaPlace.group.visible = people;
    this.#seaPlace.group.position.copy(SEA_AT);
    const shaken = this.#film?.end?.outcome === 'lost';
    const joy = shaken ? 0 : smooth(1.6, 2.4, over);
    const near =
      key === 'boat' ? 0.55 + 0.38 * smooth(0, 1, share) : key === 'splash' ? 0.35 * share : 0;
    this.#seaPlace.update(over, near, joy, rough, time, people);

    this.#spray(place, over, hard);
    const s = smooth(0, 1, share);
    const swell = 0.09 * Math.sin(time * 1.2);
    if (key === 'cloth') {
      LOOK.copy(at).add(OFF.set(0, mix(5.4, 6, s) * (k / 1.5), 0));
      EYE.copy(at).add(OFF.set(-11, mix(-1.6, -3.4, s), mix(17, 21, s)).multiplyScalar(k / 1.45));
      put(camera, 48, 0.004 * Math.exp(-share * 6) + 0.0006, time);
    } else if (key === 'under') {
      // Over its roof down to the water, where the boat is.
      LOOK.copy(at).add(OFF.set(2.8, -15, -5));
      EYE.copy(at).add(
        OFF.set(mix(-7.6, -7, s), mix(10.6, 10, s), mix(9.6, 9, s)).multiplyScalar(k / 1.4),
      );
      put(camera, 46, 0, 0);
    } else if (key === 'splash') {
      EYE.set(place.x - mix(13, 9, s), place.y + 1.9 + swell, place.z + mix(17.5, 11.4, s));
      const after = wet ? Math.min(1, over / 1.2) : 0;
      const rise = Math.max(1.8, 0.5 * (at.y - place.y) + 2);
      LOOK.set(mix(at.x, place.x + 1, after), place.y + mix(rise, 1.5, after), place.z - after);
      put(camera, 42, 0, 0);
    } else {
      EYE.set(place.x - mix(6.6, 5.4, s), place.y + 1.9 + swell, place.z + mix(7.8, 7, s));
      LOOK.set(place.x + 2.5, place.y + 1.15, place.z - 1.6);
      put(camera, 44, 0, 0);
    }
    const flat = altitude < 200;
    DECK.copy(flat ? place : at);
    return flat ? 24 : 14;
  }

  /** The parachutes: the one that stays tied up and is cut loose, and the one that opens. */
  #hang(t: number, over: number, cloth: number, time: number): void {
    const film = this.#film;
    if (!film) return;
    const [main, spare] = [this.#main, this.#spare];
    const events = film.home?.events ?? [];
    const moment = (kind: string) => events.find((one) => one.kind === kind)?.t ?? Infinity;
    const out = film.away ? film.away.opens : moment('parachute');
    const [cut, next] = [moment('cut'), moment('spare')];
    const at = this.#body.position;
    main.group.visible = t > out && t < cut + 6;
    spare.group.visible = t > next;
    const lean = 0.09 * Math.sin(time * 1.05);
    for (const { group } of [main, spare]) {
      group.position.copy(at);
      // From the lid, wherever the capsule leans.
      OFF.set(0, this.#craft.size.lid - 0.04, 0).applyQuaternion(this.#body.quaternion);
      group.position.add(OFF);
      group.rotation.set(0.05 * Math.sin(time * 1.3), 0.12 * Math.sin(time * 0.4), lean);
      group.scale.set(1, 1, 1);
      if (over <= 0) continue;
      // The cloth sinks down beside it and spreads out.
      const fallen = Math.min(1, over / 2.8) ** 1.5;
      group.scale.set(1 + 0.1 * fallen, 1 - 0.97 * fallen, 1 + 0.1 * fallen);
      group.position.x += -9 * fallen * fallen;
      group.position.z += -6 * fallen * fallen;
      group.position.y -= (group.position.y - PLACE.y - 0.2) * fallen;
    }
    const tied = next < Infinity || (this.#plan?.tied && !this.#plan.design.spare);
    if (main.group.visible) {
      const loose = Math.max(0, t - cut);
      const begins = smooth(0, 1.1, t - out);
      main.set(tied ? 0.12 : cloth, tied ? begins : 0, 0, time);
      main.group.scale.multiplyScalar(0.25 + 0.75 * smooth(0, 0.7, t - out));
      if (loose > 0) {
        // Without the capsule it stays behind.
        main.group.position.y += 16 * loose + 2 * loose * loose;
        main.group.position.x -= 2.6 * loose;
        main.group.rotation.z += 0.5 * loose;
      }
    }
    if (spare.group.visible) {
      spare.set(cloth, 0, 0, time);
      spare.group.scale.multiplyScalar(0.3 + 0.7 * smooth(0, 0.6, t - next));
    }
  }

  /** Water that jumps up. */
  #spray(place: Vector3, over: number, hard: number): void {
    this.#splash.mesh.visible = over > 0;
    this.#splash.mesh.position.copy(place);
    this.#splash.set(over, (1 + 0.75 * hard) * 1.35);
    const list = this.#list;
    list.length = 0;
    if (over > 0 && over < 3.2)
      for (let i = 0; i < PUFFS; i++) {
        const puff = this.#pool[i];
        if (!puff) break;
        const a = i * 2.399;
        // Another step than the angle has, or they stand in a spiral.
        const own = (i * 0.7549) % 1;
        list.push(puff);
        puff.turn = a + over * (own - 0.5);
        const up = (3 + 8 * own * own) * (0.62 + 0.9 * hard);
        const out = 0.9 + (0.8 + 2.8 * (1 - own)) * over * (0.8 + 0.7 * hard);
        puff.x = place.x + Math.sin(a) * out;
        puff.z = place.z + Math.cos(a) * out;
        puff.y = place.y + up * over - 4.9 * over * over;
        puff.size = 0.14 + 0.55 * over * (0.5 + own);
        puff.cover =
          0.2 *
          Math.min(1, over * 14) *
          Math.max(0, 1 - over / (1.1 + 1.2 * own)) *
          (puff.y > place.y - 0.4 ? 1 : 0);
        puff.soot = puff.heat = 0;
      }
    this.#puffs.mesh.visible = list.length > 0;
    this.#puffs.setFloor(place.y - 0.05, 0.3);
    this.#puffs.fireColor.setRGB(0, 0, 0);
  }

  /** The cloud that a rocket leaves, or the smoke of the escape rocket over the pad. */
  #boom(t: number): void {
    const list = this.#list;
    list.length = 0;
    const away = this.#film?.away;
    if (!away) return;
    const at = this.#body.position;
    const test = this.#test;
    const since = Math.max(0, t);
    const first = away.samples[0];
    for (let i = 0; i < PUFFS; i++) {
      const puff = this.#pool[i];
      if (!puff) break;
      const own = (i * 0.7549) % 1;
      const other = (i * 0.5698) % 1;
      const a = i * 2.399;
      if (test || i % 2 === 0) {
        // The trail of the escape rocket, as long as it burned.
        const born = Math.max(0, Math.min(since, 2.7) - 1.3 * own * own - 0.03);
        const age = since - born;
        if (since <= 0) continue;
        const then = escapeAt(away, born);
        const out = (0.4 + 2.2 * other) * Math.min(1.6, age + 0.15);
        list.push(puff);
        const [dx, dz] = test ? [AWAY.x, AWAY.z] : [1, 0];
        const now = escapeAt(away, t);
        puff.x = at.x + (then.x - now.x) * dx + Math.sin(a) * out;
        puff.z = at.z + (then.x - now.x) * dz + Math.cos(a) * out;
        puff.y = at.y + then.y - now.y - 1.5 - 3 * other * Math.min(1, age);
        puff.size = 0.8 + 2.4 * Math.min(2.2, age);
        puff.cover = 0.55 * Math.exp(-age * 0.42);
        puff.heat = 0.8 * Math.exp(-age * 7);
        puff.soot = 0.12;
      } else {
        // What is left of the rocket falls behind, and grows.
        const now = escapeAt(away, t);
        const grow = 1 - Math.exp(-(since + 0.35) * 1.5);
        const out = (2 + 15 * other) * grow;
        const level = Math.asin(own * 2 - 1);
        list.push(puff);
        // The air stops the pieces soon, and the capsule flies on.
        const drift = 2 * (1 - Math.exp(-since / 2));
        const back = (first?.vx ?? 0) * drift;
        const rise = (first?.vy ?? 0) * drift;
        puff.x = at.x + ((first?.x ?? 0) + back - now.x) + Math.sin(a) * Math.cos(level) * out;
        puff.y = at.y + ((first?.y ?? 0) + rise - now.y) - 30 + Math.sin(level) * out;
        puff.z = at.z + Math.cos(a) * Math.cos(level) * out;
        puff.size = 3 + 11 * grow * (0.6 + own);
        puff.cover = 0.75 * Math.exp(-since * 0.22);
        puff.heat = 2 * Math.exp(-since * (0.8 + own));
        puff.soot = 0.7;
      }
    }
    this.#puffs.mesh.visible = list.length > 0;
    this.#puffs.setFloor(test ? this.#pad.middle.y : -1e6, 1);
    this.#puffs.fireColor.setRGB(1.6, 0.7, 0.24);
  }
}

const MORNING: ReadonlySet<CrewBeat> = new Set(['dawn', 'walk', 'wave', 'lift', 'hatch', 'town']);
/** Seconds after the alarm at which the test is seen from the capsule instead of from the ground. */
const CUTS = 1.5;
/** Seen from inside of the capsule. */
const INSIDE: ReadonlySet<CrewBeat> = new Set(['quiet', 'trouble', 'after', 'waits', 'window']);
/** Views in which the Earth is a ball below. */
const SPACE: ReadonlySet<CrewBeat> = new Set([
  'earth',
  'days',
  'round',
  'burn',
  'apart',
  'glow',
  'silence',
  'gone',
  'high',
]);
const ORBITS: ReadonlySet<CrewBeat> = new Set([
  'quiet',
  'earth',
  'days',
  'trouble',
  'after',
  'waits',
  'round',
]);
const HOMEWARD: ReadonlySet<CrewBeat> = new Set([
  'burn',
  'apart',
  'glow',
  'window',
  'silence',
  'gone',
  'cloth',
  'under',
  'splash',
  'boat',
]);
const AWAY_BEATS: ReadonlySet<CrewBeat> = new Set(['pulled', 'turned', 'far', 'high']);
const LANDED: ReadonlySet<CrewBeat> = new Set(['hush', 'shore', 'boat', 'parade']);
/** How far around the Earth each view is taken, rad from the place of the burn. */
const PLACES_SEEN = { round: 0, days: 1.2, earth: 0.35 } as const;

/** Where the edge of the Earth glows, seen from the camera: behind the craft and beside it. */
const DAWNS = {
  round: [0.55, -0.84],
  burn: [-0.93, -0.36],
  apart: [0.45, -0.9],
} as const;

/** The next frame, or a moment later when nobody looks at the page. */
const nextFrame = () =>
  new Promise<void>((resolve) => {
    const late = setTimeout(resolve, 60);
    requestAnimationFrame(() => {
      clearTimeout(late);
      setTimeout(resolve, 0);
    });
  });
const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
const UP = new Vector3(0, 1, 0);
const SOUTH = new Vector3(0, 0, 1);
/** The sea bends down with the Earth, so its water lies a little lower out there. */
const SEA_AT = new Vector3(SEA.x, -(SEA.x ** 2 + SEA.z ** 2) / (2 * 6371000), SEA.z);
const DECK = new Vector3();
const PLACE = new Vector3();
const NOSE = new Vector3();
const EYE = new Vector3();
const LOOK = new Vector3();
const OFF = new Vector3();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const mix = (a: number, b: number, s: number) => a + (b - a) * s;

function put(camera: PerspectiveCamera, fov: number, shake: number, time: number): void {
  camera.position.copy(EYE);
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.fov = fov;
  if (shake <= 0) return;
  camera.rotateX(shake * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(shake * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

/** Around the capsule: how far, turned from the south towards the east, and raised, rad. */
function around(far: number, turn: number, level: number): void {
  EYE.set(
    Math.sin(turn) * Math.cos(level) * far,
    Math.sin(level) * far,
    Math.cos(turn) * Math.cos(level) * far,
  );
}

/** The cameras up there. The flight goes towards +x. `k` is how large the capsule is. */
function look(
  camera: PerspectiveCamera,
  key: CrewBeat,
  share: number,
  time: number,
  push: number,
  k: number,
): void {
  const s = smooth(0, 1, share);
  LOOK.set(0, 0, 0);
  switch (key) {
    case 'earth':
      // Straight out of the window, over the bend of the Earth.
      EYE.set(0, 0, 0);
      LOOK.set(mix(-0.25, 0.1, s), mix(-0.36, -0.3, s), -1);
      put(camera, 44, 0, 0);
      return;
    case 'days':
      around(mix(9.5, 7.6, s) * k * 0.72, mix(-0.5, 0.35, s), 0.24);
      put(camera, 40, 0, 0);
      return;
    case 'round':
      around(mix(4.9, 4.2, s) * k, -0.95 + 0.012 * Math.sin(time * 0.2), 0.3);
      LOOK.set(0.35 * k, -0.5 * k, 0);
      put(camera, 40, 0, 0);
      return;
    case 'burn':
      around(mix(4.1, 4.7, s) * k, mix(0.72, 0.5, s), mix(0.16, 0.22, s));
      LOOK.set(0.9 * k, -0.05, 0);
      put(camera, 42, 0.0012, time);
      return;
    case 'apart':
      around(mix(4.6, 5.4, s) * k, mix(-0.25, 0.12, s), 0.2);
      LOOK.set(mix(0.4, 1.1, s) * k, 0, 0);
      put(camera, 42, 0, 0);
      return;
    case 'glow':
      // The Sun comes up ahead, and the air begins to shine.
      around(mix(4.4, 3.7, s) * k, mix(-0.95, -0.6, s), mix(0.2, 0.1, s));
      LOOK.set(0.35 * k, 0.05, 0);
      put(camera, 42, 0.0004 + 0.001 * push, time);
      return;
    case 'silence':
      around(mix(6.8, 6, s) * k, mix(0.28, 0.5, s), mix(0.1, 0.2, s));
      LOOK.set(-1.4 * k, 0.35 * k, 0);
      put(camera, 44, 0.0009 * push, time);
      return;
    case 'gone':
      around(mix(6.5, 19, s ** 1.4) * k, mix(0.45, 0.62, s), mix(0.16, 0.1, s));
      LOOK.set(mix(-1.2, -6, s) * k, 0.5 * k, 0);
      put(camera, 44, 0.006 * Math.exp(-share * 5), time);
      return;
    default:
      around(mix(5.6, 7.4, s) * k, mix(-0.7, -0.4, s), mix(0.05, 0.2, s));
      LOOK.set(0, 0.8 * k, 0);
      put(camera, 42, key === 'pulled' ? 0.003 : 0.0004, time);
  }
}
