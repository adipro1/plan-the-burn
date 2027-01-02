import {
  ACESFilmicToneMapping,
  Box3,
  PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { PARTS } from '../../data/company/parts.ts';
import { HEADLAND } from '../../data/company/buildings.ts';
import { HOME, LAND, OWN_PAD, PAD, PLOTS, TRAINING, placeOf } from '../../data/land.ts';
import { stepOf } from '../../game/company/rocket/agency.ts';
import type { BuiltRocket, RocketReport } from '../../game/company/rocket/hangar.ts';
import { type Place, flightNow, ownNow, snapshots, useLand } from '../../state/landStore.ts';
import { ChipClock, FrameMeter, Governor, STEPS } from './FrameMeter.ts';
import { type Fate, QUIET } from './fate.ts';
import type { CapsuleDesign } from '../../game/company/rocket/capsule.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import type { HallShown } from './HallCraft.ts';
import { Labels } from './Labels.ts';
import type { Livery } from '../rocket/looks.ts';
import type { Own } from './own/Own.ts';
import { IGNITION } from './own/schedule.ts';
import type { OwnPad, PadView, RocketOnLand } from './own/OwnPad.ts';
import type { Later, LaterView, roomFor } from './Later.ts';
import { LaunchView } from './LaunchView.ts';
import type { PhotoOrder } from './Postcard.ts';
import { CALM_MORNING } from './weather.ts';
import type { Growth, Life } from '../../game/company/life.ts';
import type { BuildingKind } from '../../game/company/state.ts';
import { EVERYTHING, type Evening, LifeView, NOTHING, PARTY } from './Life.ts';
import { VIGIL_HOUR, type VigilLook, vigilView } from './Vigil.ts';
import { viewOfAll } from './Placing.ts';
import { Screen } from './Screen.ts';
import type { PlotView, SaleView } from './Site.ts';
import { World } from './World.ts';
import { FENCE, YARD_AT } from './yard/place.ts';
import { exposureAt, sunAt } from './light.ts';
import { outdoor } from './outdoor.ts';
import { Workshop } from '../workshop/Workshop.ts';

interface View {
  readonly look: Vector3;
  far: number;
  /** Turn to the side and height above level ground, rad. */
  turn: number;
  level: number;
  fov: number;
}

const view = (
  look: readonly [number, number, number],
  far: number,
  turn: number,
  level: number,
  fov: number,
): View => ({ look: new Vector3(...look), far, turn, level, fov });

const CENTRE_VIEW = view([TRAINING[0], LAND.level + 3, TRAINING[1]], 84, 0.28, 0.36, 38);
const EMPTY: LaterView = {
  centre: null,
  spinning: false,
  flying: false,
  field: null,
  stones: 0,
  yard: null,
};
/** From the south-east, over the hedge. */
const YARD_VIEW = view([YARD_AT[0], LAND.level + 1, YARD_AT[1] + 1], 62, 0.34, 0.36, 38);
/** `Place` gets this word together with the screen of chapter 4. */
const YARD = 'yard';
const OVERVIEW = view([-6, 20, -62], 300, 0.12, 0.27, 32);
const HALL = view([43, 28.5, -30], 48, -0.24, 0.12, 40);
const OFFICE = view([-51, 27, 22], 40, 0.62, 0.2, 40);
const PAD_VIEW = view([PAD.at[0], 45, PAD.at[1]], 520, 0.12, 0.07, 22);
/** Low over the lawn: the party in front, and the fireworks in the sky over the bay. */
const PARTY_VIEW = view([-12, 40, -30], 190, 0.05, 0.075, 36);
/** A party begins after sunset. A sad evening is paler. */
const EVENING = { win: 19.75, loss: 18.95, night: VIGIL_HOUR } as const;
/** How much darker the picture stays, so that fire and lights can shine. */
const DIM = { win: 0.42, loss: 0.3, night: 0.12 } as const;
const LIMITS = { near: 70, far: 400, turn: 0.95, low: 0.09, high: 1.05, side: 80 };
/** The lowest view that still shows more than grass: near by from the side, far out from above. */
const lowest = (far: number) => {
  const mid = clamp((far - 120) / (OVERVIEW.far - 120), 0, 1);
  const out = clamp((far - OVERVIEW.far) / (LIMITS.far - OVERVIEW.far), 0, 1);
  return LIMITS.low + (OVERVIEW.level - LIMITS.low) * mid ** 2 + 0.6 * out;
};
/** How steep the view is while the player looks for a place for a building. */
const CHOOSING = { level: 0.72, turn: 0.1, fov: 32 } as const;
/** Own rockets go to their pad early in the morning. */
const ROAD_HOUR = 7.6;
/** Whoever flies got up before the Sun, and it is not much later now. */
const MORNING_HOUR = 7.15;
/** How long the camera stays with a building that has just been finished, s. */
const ADMIRE = 4.2;

// Far away, so it is easier to hit than it looks.
const PAD_BOX = box(PAD.at[0], PAD.level, PAD.at[1], 90, 110, 90);

function box(x: number, y: number, z: number, w: number, h: number, d: number): Box3 {
  return new Box3(new Vector3(x - w, y, z - d), new Vector3(x + w, y + h, z + d));
}

/** Seconds of quiet before lift-off while the player decides. */
export const HOLD = -9;
const FADE = 0.45;
/** So long is spent at most on preparing models while the bar is still there, ms. */
const LOADING = 1200;

/** Has every kind of surface that a photo can show. */
const WARM_PHOTO: PhotoOrder = {
  thing: 'bathtub',
  altitude: 500,
  latitude: 20,
  longitude: 0,
  sun: 0.6,
  down: 0,
  fov: 40,
};

/** A room inside of a building. While the player is in it, the land is not drawn. */
export interface Room {
  on: boolean;
  /** The hour that its window or its door shows. */
  setHour(hour: number): void;
  turn(by: number): void;
  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void;
  /**
   * Full of movement, so late pictures are seen at once: more than 3 of 30 already cost sharpness.
   * Without it only the usual picture counts.
   */
  readonly strict?: boolean;
  /** Made for one time only. */
  dispose?(): void;
}

/** Draws the land and the launch, and moves the camera. React only shows what is over it. */
export class LandStage {
  /** The one on the page, for screens that are loaded later and stand on their own. */
  static now: LandStage | null = null;
  readonly #gl: WebGLRenderer;
  readonly #world = new World();
  readonly #launch = new LaunchView(this.#world);
  /** The room for building and testing. While the player is in it, the land is not drawn. */
  readonly workshop = new Workshop();
  /** Whether the player wants to be in the workshop. The picture follows with a short fade. */
  inWorkshop = false;
  /**
   * True while something covers the whole land. The last picture then stays, nothing is drawn and
   * nothing is measured. A flight that is being watched never rests.
   */
  resting = false;
  rest(on: boolean): void {
    this.resting = on;
  }
  /** The neighbour's land that is, or will be, for sale. Null when nothing is shown. */
  showSale(sale: SaleView | null): void {
    this.#sale = sale;
    this.#clearBoxes();
    if (sale) this.#box(sale.plot, 28, 4, 19);
    this.#world.showSale(sale);
  }
  #sale: SaleView | null = null;
  /** Only what the player owns or could buy can be hit. */
  #clearBoxes(): void {
    for (const place of this.#boxes.keys())
      if (
        typeof place === 'number' &&
        place !== this.#sale?.plot &&
        !this.#plots.some(({ plot }) => plot === place)
      )
        this.#boxes.delete(place);
  }
  /** The part of a plot that the pointer can hit. */
  #box(plot: number, wide: number, high: number, deep: number): void {
    const [x, z] = placeOf(plot);
    this.#boxes.set(plot, box(x, this.#heightOf(plot), z, wide, high, deep));
  }

  #heightOf(plot: number): number {
    return plot === HEADLAND ? this.#world.heightAt(...OWN_PAD.at) : this.#world.plotHeight(plot);
  }

  goToWorkshop(on: boolean, room: Room = this.workshop): void {
    this.inWorkshop = on;
    if (on) this.#nextRoom = room;
  }
  /** The room that is drawn while the player is inside, and the one to go to. */
  #room: Room = this.workshop;
  #nextRoom: Room = this.workshop;
  /** A room of a later chapter loads its things here while the land goes on. */
  readonly furnish = async <T>(
    load: (gl: WebGLRenderer, screen: Screen) => Promise<T>,
  ): Promise<T> => {
    await this.whole();
    return load(this.#gl, this.#screen);
  };
  /** Draws something a few times while a page covers everything. The picture behind it comes back. */
  glimpse(draw: (gl: WebGLRenderer, screen: Screen, width: number, height: number) => void): void {
    if (this.#ended || this.#width === 0) return;
    draw(this.#gl, this.#screen, this.#width, this.#height);
    this.#sized = '';
  }
  /** The land itself, for a film that ends on its sea. */
  get world(): World {
    return this.#world;
  }
  /** A film that has the whole picture, over the land and over the last picture of a launch. */
  #guest: Room | null = null;
  /** The guest that is being made ready behind the dark. */
  #coming: object | null = null;
  /**
   * Goes dark, lets a film draw everything once at a small size, and then shows it. The film stays
   * until the way home, so its last picture stands behind the result. Null calls it off.
   */
  async host<T extends Room>(
    ready: (gl: WebGLRenderer, screen: Screen) => Promise<T | null>,
  ): Promise<T | null> {
    const coming = {};
    this.#coming = coming;
    // The picture may be dark already, for the same reason.
    if (!useLand.getState().dark) {
      useLand.setState({ dark: true });
      await new Promise((resolve) => setTimeout(resolve, FADE * 1000));
    }
    let room: T | null = null;
    try {
      this.#screen.resize(this.#gl, 256, 144, 1, 1);
      this.#sized = '';
      if (this.#coming === coming && !this.#ended) room = await ready(this.#gl, this.#screen);
    } finally {
      // Somebody else may have come in the meantime.
      if (this.#coming !== coming || this.#ended) {
        room?.dispose?.();
        room = null;
      } else {
        this.#coming = null;
        if (room) this.#welcome(room);
        useLand.setState({ dark: false });
      }
    }
    return room;
  }
  #welcome(room: Room): void {
    this.#dismiss();
    if (this.#playing) {
      this.#endOwn();
      this.#dressPad();
    }
    this.#guest = room;
    room.on = true;
    this.#labels.hide();
    this.#clearAt = performance.now() + 1000;
    useLand.setState({ mode: 'done', place: null, caption: null });
  }
  #dismiss(): void {
    if (!this.#guest) return;
    this.#guest.on = false;
    this.#guest.dispose?.();
    this.#guest = null;
    this.#world.shadowsNow();
  }
  /** The Earth as it is seen from an orbit, for rooms that lie outside of the air. */
  get space(): Pick<LaunchView, 'planet' | 'noise'> {
    return this.#launch;
  }
  /** Such a room listens to the same canvas until the page goes. */
  readonly lend = (room: { listen(canvas: HTMLCanvasElement, signal: AbortSignal): void }): void =>
    room.listen(this.#gl.domElement, this.#stop.signal);
  readonly #camera = new PerspectiveCamera(32, 1, 2, 700000);
  readonly #now: View = { ...OVERVIEW, look: OVERVIEW.look.clone() };
  /** Where the camera is going. */
  readonly #aim: View = { ...OVERVIEW, look: OVERVIEW.look.clone() };
  readonly #meter = new FrameMeter();
  readonly #chip: ChipClock;
  readonly #screen = new Screen();
  /** The land and the launch are different work, so each finds its own detail. */
  readonly #detail = {
    land: new Governor(),
    launch: new Governor(),
    workshop: Object.assign(new Governor(), { step: STEPS.length - 1 }),
    strict: Object.assign(new Governor(3), { step: STEPS.length - 1 }),
  };
  /** The one that decides about the room that is drawn now. */
  get #ofRoom(): Governor {
    return this.#detail[this.#room.strict ? 'strict' : 'workshop'];
  }
  /** Where the fine shadows are, and how far they reach, m. */
  readonly #shadowAt = new Vector3();
  #shadowReach = 0;
  /** The view of the launch that was drawn last. */
  #shot = -1;
  #sized = '';
  /** The size of the canvas is asked for only when it has changed, because the browser has to work
   * out the whole page for the answer. */
  #resized = true;
  #clearAt = 0;
  readonly #pointer = new Vector2(9, 9);
  readonly #ray = new Raycaster();
  readonly #stop = new AbortController();
  readonly #watch = new ResizeObserver(() => {
    this.#resized = true;
  });
  /** Elements of the page that follow a place in the picture. */
  readonly #labels = new Labels<Place | 'news'>();
  #hour = 9;
  #clock = 0;
  #last = 0;
  #frame = 0;
  #ended = false;
  #pulled = 0;
  #reported = 0;
  #width = 0;
  #height = 0;
  /** What stands where, and the boxes around it that the pointer can hit. */
  #plots: readonly PlotView[] = [];
  readonly #boxes = new Map<Place, Box3>([['pad', PAD_BOX]]);
  /** Pixels on the right and below that panels cover. The view moves to stay in the open part. */
  #covered = { right: 0, below: 0 };
  #shifted = { right: 0, below: 0 };
  onHover: (place: Place | null) => void = () => undefined;
  /** A click on a building or on an empty plot. */
  onPick: (place: Place) => void = (place) => this.visit(place);
  #hovered: Place | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.#gl = new WebGLRenderer({
      canvas,
      // The scene is drawn into a picture of its own, which has smooth edges.
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    this.#chip = new ChipClock(this.#gl.getContext() as WebGL2RenderingContext);
    this.#gl.toneMapping = ACESFilmicToneMapping;
    this.#gl.autoClear = false;
    const info = this.#gl.getContext().getExtension('WEBGL_debug_renderer_info');
    const chip: unknown = info
      ? this.#gl.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)
      : '';
    useLand.setState({ chip: String(chip) });
    this.#listen(canvas);
    LandStage.now = this;
  }

  /**
   * Loads the land and draws what can stand on it once out of sight, so nothing stutters later.
   * Rockets and the workshop follow while the title is there: see `whole`.
   */
  async load(): Promise<void> {
    const gl = this.#gl;
    // The detail that this laptop could draw last time, so it need not be found again.
    const { steps } = useLand.getState();
    if (steps) [this.#detail.land.step, this.#detail.launch.step] = steps;
    await this.#world.load(gl);
    step(0.75);
    await breathe();
    if (this.#ended) return;
    this.#world.setHour(CALM_MORNING.hour);
    this.#world.update(gl, 0, this.#camera.position);
    // Everything that success can bring is drawn once.
    const { life } = this.#world;
    this.#world.showLife(EVERYTHING);
    life?.setMood('waiting');
    life?.setParty('win');
    this.#screen.resize(gl, 256, 144, 1, 1);
    // Every kind of building is drawn once before the first look, so none stutters when it is built.
    const kinds = ['lab', 'hall', 'office', 'tests'] as const;
    this.#world.showPlots(
      [...kinds, null].map((kind, plot) => ({
        plot,
        kind,
        level: kind === null || plot === 3 ? 0 : 1,
        stage: 5,
      })),
    );
    this.#world.showSale({ plot: 0, ready: true }, true);
    this.#world.placing?.warm();
    const { hallCraft } = this.#world;
    hallCraft.warming = true;
    hallCraft.show({
      body: 'small-satellite-light',
      parts: {
        cover: 'insulating-foil',
        ...Object.fromEntries(Object.keys(PARTS).map((key) => [key, key])),
      },
      cargo: true,
    });
    this.#screen.begin(gl, false);
    this.#world.shadowsNow();
    this.#drawLand(0);
    step(0.9);
    await breathe();
    if (this.#ended) return;
    this.#world.placing?.show(null, []);
    hallCraft.warming = false;
    hallCraft.show(null);
    life?.setParty(null);
    life?.clearGuests();
    this.#world.showLife(this.#life);
    this.#world.forget();
    this.#world.showPlots(this.#plots);
    this.#world.showSale(this.#sale);
    this.#resize();
    // So does the small copy of the land for the list of saved games.
    void this.copy(8, 8).catch(() => undefined);
    // Behind the bar nobody minds waiting a little.
    this.#world.prepareFirst(LOADING);
    this.#world.shadowsNow();
    this.#drawLand(0);
    useLand.setState({ loaded: true, progress: 1 });
    this.#last = performance.now();
    this.#clearAt = this.#last + 1000;
    this.#frame = requestAnimationFrame(this.#tick);
    void this.whole().catch((error: unknown) => {
      if (this.#ended) return;
      console.error(error);
      useLand.setState({ failed: true });
    });
  }

  #whole: Promise<void> | null = null;
  /** Until the launch and the workshop are there and have been drawn once. */
  whole(): Promise<void> {
    this.#whole ??= this.#loadRest();
    return this.#whole;
  }

  async #loadRest(): Promise<void> {
    const gl = this.#gl;
    const small = new Screen().hidden(256, 144);
    const launch = this.#launch;
    // One piece in a picture, and then a few pictures of peace.
    let pieces = 0;
    const pause = async () => {
      this.#worked = true;
      step(Math.min(0.98, ++pieces / PIECES));
      // Whoever waits for it gets it as fast as it can be done.
      await breathe(useLand.getState().waits ? 0 : BETWEEN);
    };
    step(0);
    await launch.load(gl, pause);
    const draw = async (space: boolean, what: () => void) => {
      await pause();
      if (this.#ended) return;
      const { toneMappingExposure } = gl;
      const { width, height } = launch.planet;
      [launch.planet.width, launch.planet.height] = [128, 72];
      // It stays off the page, so nothing of it is ever seen.
      small.begin(gl, space);
      what();
      gl.setRenderTarget(null);
      [launch.planet.width, launch.planet.height] = [width, height];
      gl.toneMappingExposure = toneMappingExposure;
      // The land draws its own shadows again.
      this.#world.shadowsNow();
    };
    // The chip puts its programs together beside the pictures, where the browser can do that.
    for (const space of [true, false]) {
      await pause();
      if (this.#ended) return;
      small.begin(gl, space);
      const programs = launch.compile(gl, space);
      gl.setRenderTarget(null);
      await programs;
    }
    for (const shot of launch.shots)
      await draw(shot.place === 'space', () => launch.draw(gl, shot.from + 0.6, 0, 16 / 9));
    for (const space of [false, true])
      await draw(space, () => launch.warm(gl, space ? 'burst' : 'fireball'));
    // The pictures that satellites send home, by day with something in front, and by night.
    await draw(true, () => launch.photograph(gl, WARM_PHOTO, 16 / 9));
    await pause();
    await this.workshop.load(gl, small, pause);
    this.#world.shadowsNow();
    this.#worked = true;
    small.dispose();
    if (!this.#ended) useLand.setState({ whole: true });
  }
  /** Something was prepared in the last picture, which says nothing about the view itself. */
  #worked = false;

  /** The speed of a satellite's round trip needs the flight, so the page asks for it here. */
  get launch(): LaunchView {
    return this.#launch;
  }
  /** The player's launch pad with its rocket, for a film that plays on it. */
  async pad(): Promise<OwnPad | null> {
    return (await this.#loadOwn())?.pad ?? null;
  }

  tag(place: Place, element: HTMLElement | null): void {
    this.#labels.set(place, element);
  }

  dispose(): void {
    if (LandStage.now === this) LandStage.now = null;
    this.#ended = true;
    cancelAnimationFrame(this.#frame);
    this.#stop.abort();
    this.#watch.disconnect();
    this.#screen.dispose();
    this.#gl.dispose();
  }

  /** Flies to a building, or back over the whole land. */
  visit(place: Place | null): void {
    this.#ramp = 0;
    this.#admired = Number.NaN;
    const wanted = place === null ? OVERVIEW : this.#viewOf(place);
    this.#aim.look.copy(wanted.look);
    Object.assign(this.#aim, {
      far: wanted.far,
      turn: wanted.turn,
      level: wanted.level,
      fov: wanted.fov,
    });
    useLand.setState({ place });
  }

  /** From 0 to 1: a flight of the camera begins gently. */
  #ramp = 1;
  /** When the camera flies back from a new building, or NaN. */
  #admired = Number.NaN;

  /** The player moves the view, so the camera stops moving on its own. */
  #take(): void {
    this.#ramp = 1;
    this.#admired = Number.NaN;
  }

  /**
   * Shows the free plots for a new building, seen from high enough to see them all. Null ends it.
   * `fly` is false where the view has to stay as it is.
   */
  choose(kind: BuildingKind | null, plots: readonly number[] = [], fly = true): void {
    const { placing } = this.#world;
    const before = placing?.active ?? false;
    placing?.show(kind, plots);
    if (!kind || !fly) {
      if (before && !kind && useLand.getState().place === null) this.visit(null);
      return;
    }
    const fit = viewOfAll(
      plots.map((plot) => PLOTS[plot] ?? [0, 0]),
      LAND.level,
      [this.#width, this.#height],
      { left: 24, right: 24, top: 80, below: 220 },
      CHOOSING.fov,
      CHOOSING.level,
      CHOOSING.turn,
    );
    useLand.setState({ place: null });
    this.#ramp = 0;
    this.#admired = Number.NaN;
    this.#aim.look.copy(fit.look);
    Object.assign(this.#aim, CHOOSING, { far: fit.far });
  }

  /** A short look at a building that is ready, from near by. Any touch of the view ends it. */
  #admire(plot: number): void {
    const { mode, place, dark } = useLand.getState();
    if (mode !== 'land' || place !== null || dark || this.#room.on || this.inWorkshop) return;
    if (this.#party || this.#morning || this.#world.placing?.active) return;
    const { look, ...rest } = this.#viewOf(plot);
    this.#ramp = 0;
    this.#aim.look.copy(look);
    Object.assign(this.#aim, rest, { far: rest.far * 1.25, level: rest.level + 0.06 });
    this.#admired = this.#clock + ADMIRE;
  }

  /** The camera glides to the land that has just been bought. Any touch of the view ends it. */
  #watchFarewell(plot: number): void {
    const { mode, place, dark } = useLand.getState();
    if (mode !== 'land' || dark || this.#room.on || this.inWorkshop) return;
    if (this.#party || this.#morning) return;
    const { look, ...rest } = this.#viewOf(plot);
    this.#ramp = 0;
    this.#aim.look.copy(look).add(TOWARDS_GATE);
    Object.assign(this.#aim, rest, { far: 72, level: rest.level + 0.04 });
    if (place === null) this.#admired = this.#clock + ADMIRE;
  }

  /** Shows what the player has built. */
  showPlots(plots: readonly PlotView[]): void {
    const ready = this.#another
      ? undefined
      : plots.find(
          ({ plot, level }) =>
            level > 0 && level > (this.#plots.find((one) => one.plot === plot)?.level ?? 99),
        );
    const sale = this.#sale;
    const bought =
      !this.#another &&
      sale?.ready &&
      !calmer() &&
      plots.some(({ plot, kind }) => plot === sale.plot && kind === null);
    this.#plots = plots;
    this.#clearBoxes();
    if (bought) {
      this.#world.sell(sale.plot);
      this.#watchFarewell(sale.plot);
    }
    // The headland is no plot. What stands on it is loaded only when it is needed.
    this.#world.showPlots(plots.filter(({ plot }) => plot !== HEADLAND));
    const pad = plots.find(({ plot, kind }) => plot === HEADLAND && kind === 'pad');
    const stage = pad?.larger ? (pad.step ?? 1) : (pad?.stage ?? 0);
    this.#showPad(pad ? { level: pad.level, stage, larger: pad.larger ?? false } : null);
    for (const { plot, kind, level } of plots) {
      if (plot === HEADLAND) {
        this.#box(plot, OWN_PAD.size[0] / 2, kind ? 14 : 1.5, OWN_PAD.size[1] / 2);
        continue;
      }
      const high =
        kind === null ? 1.5 : level === 0 || level > 1 ? 14 : kind === 'station' ? 18 : 11;
      this.#box(plot, kind === null ? 28 : level > 1 ? 22 : 15, high, kind ? 11 : 19);
    }
    if (ready) this.#admire(ready.plot);
  }

  #own: Own | null = null;
  #ownLoads: Promise<Own | null> | null = null;
  #padView: PadView | null = null;
  #ownRocket: RocketOnLand | null = null;

  /** Fetches the pad and the film of own rockets. Later calls get the same ones. */
  #loadOwn(): Promise<Own | null> {
    this.#ownLoads ??= import('./own/Own.ts')
      .then(async ({ loadOwn }) => {
        await this.whole();
        this.#own = await loadOwn(this.#world, this.#launch);
        this.#dressPad();
        return this.#own;
      })
      .catch((error: unknown) => {
        // Without it the game goes on, and the next try can work.
        console.error(error);
        this.#ownLoads = null;
        return null;
      });
    return this.#ownLoads;
  }

  #showPad(pad: PadView | null): void {
    this.#padView = pad;
    if (pad && !this.#own) void this.#loadOwn();
    else this.#dressPad();
  }

  /** The player's own rocket on its way to the pad, or on it. Null when there is none. */
  showOwnRocket(rocket: RocketOnLand | null): void {
    this.#ownRocket = rocket;
    this.#dressPad();
  }

  #dressPad(): void {
    const own = this.#own;
    if (!own || this.#playing) return;
    own.pad.show(this.#padView);
    this.#clearPlants();
    own.pad.showRocket(this.#padView?.level ? this.#ownRocket : null);
  }

  #later: Later | null = null;
  /** For the lab page of what it adds. */
  get later(): Later | null {
    return this.#later;
  }
  #laterLoads = false;
  #laterView: LaterView | null = null;
  #laterRoom: ReturnType<typeof roomFor> | null = null;
  /** What chapters 3 and 4 add. It is fetched when there is something to show, and drawn once in the dark. */
  showLater(seen: LaterView | null): void {
    this.#laterView = seen;
    if (this.#later) this.#dressLater();
    else if (seen && !this.#laterLoads) {
      this.#laterLoads = true;
      import('./Later.ts')
        .then(async ({ Later, roomFor }) => {
          const later = new Later(this.#world);
          this.#roomFor = roomFor;
          later.prepare = (thing) => this.#gl.compileAsync(thing, this.#camera, this.#world.scene);
          await later.prepare(later.group);
          this.#later = later;
          this.#world.land.add(later.group);
          this.#dressLater();
        })
        .catch((error: unknown) => {
          console.error(error);
          this.#laterLoads = false;
        });
    }
  }
  #roomFor: typeof roomFor | null = null;
  #dressLater(): void {
    const [later, seen] = [this.#later, this.#laterView];
    if (!later) return;
    later.show(seen ?? EMPTY);
    this.#laterRoom = seen ? (this.#roomFor?.(seen) ?? null) : null;
    this.#clearPlants();
    if (seen?.centre != null) {
      const [x, z] = TRAINING;
      this.#boxes.set('centre', box(x, this.#world.heightAt(x, z), z, 56, 12, 38));
    } else this.#boxes.delete('centre');
    if (seen?.yard) {
      const [x, z] = YARD_AT;
      this.#boxes.set(
        YARD,
        box(x, this.#world.heightAt(x, z), z, FENCE.wide / 2, 6, FENCE.deep / 2),
      );
    } else this.#boxes.delete(YARD);
  }
  /** No tree stands on the pad, nor in the training centre. */
  #clearPlants(): void {
    const own = this.#padView && this.#own;
    const pad = own ? (this.#padView?.level === 3 ? own.needsWideRoom : own.needsRoom) : null;
    const later = this.#laterRoom;
    this.#world.makeRoom(
      pad && later ? (x, z, wide) => pad(x, z, wide) || later(x, z, wide) : (pad ?? later),
    );
  }

  /** The film of an own rocket is running, or its last picture stands behind the result. */
  #playing = false;
  /** Views that are still drawn once behind the dark, so that nothing stutters later. */
  #unseen: number[] = [];

  /** Goes to the pad and shows the flight that this report tells about. */
  async playOwn(report: RocketReport, livery: Livery): Promise<void> {
    // The morning of whoever flies was a film of its own, and its last picture still stands.
    const comes = this.#guest !== null;
    if (this.#playing || (!comes && useLand.getState().mode !== 'land')) return;
    if (comes) this.#hold();
    useLand.setState({ dark: true });
    const [own] = await Promise.all([
      this.#loadOwn(),
      new Promise((resolve) => setTimeout(resolve, FADE * 1000)),
    ]);
    if (this.#ended) return;
    if (comes) {
      this.#dismiss();
      useLand.setState({ mode: 'land' });
    }
    if (!own) {
      // Nobody has to miss the result because a file did not arrive.
      useLand.setState({ dark: false, mode: 'done' });
      return;
    }
    // Whoever launches in the evening of a party still flies at the chosen hour.
    this.#hour = report.capsule ? MORNING_HOUR : useLand.getState().hour;
    this.#world.setHour(this.#hour);
    // The film asks at once where the Sun stands, to find the first morning.
    sunAt(this.#hour, outdoor.trueSun.value);
    const { lasts, lossAt, cutoff, opens } = own.film.prepare(report, livery);
    this.#playing = true;
    this.inWorkshop = this.workshop.on = false;
    this.#unseen = own.film.marks();
    this.#goesOn = stepOf(report) !== 'result';
    Object.assign(ownNow, { on: true, seconds: 0, t: -5, altitude: 0, speed: 0, beat: 'count' });
    Object.assign(ownNow, {
      power: 0,
      lasts,
      lossAt,
      cutoff,
      opens,
      lights: IGNITION,
      touches: own.film.touches,
    });
    useLand.setState({ mode: 'launch', place: null, caption: null });
  }

  /** Keeps what the film shows now, so that no black page comes between it and the next one. */
  #hold(): void {
    const guest = this.#guest;
    if (!guest || this.#width === 0) return;
    // Only in the moment of drawing can the picture be read.
    guest.draw(this.#gl, this.#screen, 0, this.#width, this.#height);
    useLand.setState({ held: this.#gl.domElement.toDataURL('image/jpeg', 0.85) });
    const free = useLand.subscribe(({ dark }, before) => {
      if (dark || !before.dark) return;
      free();
      // It fades out first.
      setTimeout(() => useLand.setState({ held: null }), FADE * 1000 + 300);
    });
  }

  /** The way of an own rocket to its pad is what is shown. */
  #onRoad = false;
  /** Shows how the player's rocket is brought to its pad and raised there. */
  async playRoad(plan: RocketPlan, livery: Livery, capsule?: CapsuleDesign): Promise<void> {
    if (this.#playing || useLand.getState().mode !== 'land') return;
    useLand.setState({ dark: true });
    const [own, { ROAD_LASTS }] = await Promise.all([
      this.#loadOwn(),
      import('./own/Road.ts'),
      new Promise((resolve) => setTimeout(resolve, FADE * 1000)),
    ]);
    if (this.#ended) return;
    if (!own) {
      useLand.setState({ dark: false, mode: 'done' });
      return;
    }
    own.pad.show(this.#padView);
    own.road.prepare(plan, livery, capsule);
    // This is how the land finds it afterwards.
    this.#ownRocket = { plan, livery, stage: 'pad', share: 1, ...(capsule && { capsule }) };
    this.#playing = this.#onRoad = true;
    this.inWorkshop = this.workshop.on = false;
    this.#unseen = [ROAD_LASTS - 0.5, ROAD_LASTS * 0.75, 4.5, 0.02];
    Object.assign(ownNow, { on: true, seconds: 0, t: -99, altitude: 0, speed: 0, beat: 'walk' });
    Object.assign(ownNow, { power: 0, lasts: ROAD_LASTS, cutoff: Infinity, touches: Infinity });
    Object.assign(ownNow, { lossAt: Infinity, opens: Infinity });
    useLand.setState({ mode: 'launch', place: null, caption: null });
  }

  /** The firing of the engines on the stand is what is shown. */
  #onStand = false;
  /** Goes to the test stand and shows the last firing of this rocket. */
  async playFiring(rocket: BuiltRocket, livery: Livery): Promise<void> {
    if (this.#playing || useLand.getState().mode !== 'land') return;
    useLand.setState({ dark: true });
    const [own] = await Promise.all([
      this.#loadOwn(),
      new Promise((resolve) => setTimeout(resolve, FADE * 1000)),
    ]);
    if (this.#ended) return;
    own?.pad.show(this.#padView);
    const film = own?.firing.prepare(rocket, livery);
    if (!film) {
      useLand.setState({ dark: false, mode: 'done' });
      return;
    }
    const { beats, lasts, end, at } = film;
    this.#playing = this.#onStand = true;
    this.inWorkshop = this.workshop.on = false;
    this.#unseen = beats.flatMap(({ start, lasts: long }) => [start + long * 0.75, start + 0.02]);
    Object.assign(ownNow, { on: true, seconds: 0, t: -9, altitude: 0, speed: 0, beat: 'watch' });
    Object.assign(ownNow, { power: 0, lasts, cutoff: Infinity, touches: Infinity, lights: 0 });
    Object.assign(ownNow, { lossAt: end === 'exploded' ? at : Infinity, opens: Infinity });
    useLand.setState({ mode: 'launch', place: null, caption: null });
  }

  /** To the moment that decides, or to the end. */
  skipOwn(): void {
    if (this.#onRoad) {
      ownNow.seconds = ownNow.lasts;
      return;
    }
    const film = this.#onStand ? this.#own?.firing : this.#own?.film;
    if (!film || !this.#playing) return;
    this.#cut(() => {
      ownNow.seconds = film.skipTo(ownNow.seconds);
      // What comes next begins behind the same dark.
      if (!this.#goesOn || ownNow.seconds < ownNow.lasts) return false;
      this.#endFilm();
      return true;
    });
  }
  /** The flight goes on after its film, with the way home or beside another craft. */
  #goesOn = false;
  #endFilm(): void {
    useLand.setState({
      mode: 'done',
      launch: this.#meter.result(),
      launchSlow: slowText(this.#meter),
    });
    this.#meter.clear();
  }

  #drawOwn(own: Own, seconds: number): void {
    const { film } = own;
    const { dark, mode } = useLand.getState();
    const gl = this.#gl;
    this.#world.setHour(this.#onRoad ? ROAD_HOUR : this.#hour);
    const warm = this.#unseen.pop();
    const now =
      warm ?? Math.min(ownNow.lasts, ownNow.seconds + (dark || mode !== 'launch' ? 0 : seconds));
    const wide = this.#width / Math.max(this.#height, 1) || 16 / 9;
    if (this.#onRoad) {
      this.#screen.begin(gl, false);
      gl.toneMappingExposure = exposureAt(sunAt(ROAD_HOUR, SUN).y);
      own.road.draw(gl, this.#camera, now, this.#clock, wide);
      ownNow.beat = own.road.key(now);
    } else if (this.#onStand) {
      this.#screen.begin(gl, false);
      own.firing.draw(gl, this.#camera, now, this.#clock, wide);
      const moment = own.firing.moment(now);
      if (warm === undefined && moment)
        Object.assign(ownNow, { t: moment.t, beat: moment.beat.key });
    } else {
      const { beat, t, altitude, speed, state } = film.moment(now);
      this.#screen.begin(gl, beat.space);
      film.draw(gl, this.#camera, now, this.#clock, wide);
      if (warm === undefined) Object.assign(ownNow, { t, altitude, speed, state, beat: beat.key });
    }
    this.#screen.end(gl);
    if (warm !== undefined) {
      if (this.#unseen.length === 0) {
        this.#clearAt = performance.now() + 300;
        useLand.setState({ dark: false });
      }
      return;
    }
    ownNow.seconds = now;
    ownNow.power = this.#onRoad ? 0 : this.#onStand ? own.firing.thrust : film.power;
    if (now >= ownNow.lasts && mode === 'launch') this.#endFilm();
  }

  /** Shows how the agency is doing: what has grown, who works and who comes to a launch. */
  showLife(life: Life): void {
    this.#life = life;
    this.#world.showLife(life);
  }
  /** Puts the satellite that the player works on into the hall. */
  setSeason(day: number): void {
    this.#world.setSeason(day);
  }
  showCraft(craft: HallShown | null): void {
    this.#world.showCraft(craft);
  }
  /** What hangs on the wall: the name of the agency and its patches. */
  showWall(picture: HTMLCanvasElement): void {
    this.#world.life?.setBoard(picture);
  }
  #life: Life = NOTHING;

  /** Another agency comes: nothing of the last one stays, neither its things nor its party. */
  reset(): void {
    this.#another = true;
    if (this.#coming) useLand.setState({ dark: false });
    this.#coming = null;
    this.#dismiss();
    this.#endOwn();
    this.#admired = Number.NaN;
    this.#world.forget();
    this.#party = null;
    this.#morning = false;
    this.#dim = 0;
    const { life } = this.#world;
    life?.setParty(null);
    life?.clearGuests();
    this.showLife(NOTHING);
    this.#hour = useLand.getState().hour;
    useLand.setState({ flightMood: null, news: null });
  }
  #endOwn(): void {
    if (this.#onRoad) this.#own?.road.end();
    else if (this.#onStand) this.#own?.firing.end();
    else if (this.#playing) this.#own?.film.end();
    this.#playing = this.#onRoad = this.#onStand = ownNow.on = false;
  }
  /** What is shown before the next picture belongs to another game, so it is no news. */
  #another = false;
  /** Waits for a small copy of the next picture of the land. */
  #wanted: ((copy: Promise<Uint8ClampedArray<ArrayBuffer>>) => void) | null = null;
  #small = { width: 0, height: 0 };

  /** A small copy of the land as it looks now: four bytes for each dot, the lowest row first. */
  copy(width: number, height: number): Promise<Uint8ClampedArray<ArrayBuffer>> {
    this.#small = { width, height };
    return new Promise((resolve) => {
      this.#wanted = resolve;
    });
  }

  /**
   * Fifteen seconds of joy or sorrow, as soon as the land can be seen. It never holds the player
   * up: every button works, and whoever moves the view keeps it.
   */
  celebrate(kind: 'win' | 'loss', grand = false): void {
    this.#party = { kind, grand, from: Number.NaN };
  }
  #party: {
    readonly kind: Evening;
    readonly grand: boolean;
    from: number;
    readonly mina?: number;
  } | null = null;

  /**
   * The last evening of the story. Everybody stands in front of the first hall and looks up, until
   * null ends it. `mina` is how tall she has become.
   */
  vigil(mina: number | null): void {
    if (mina !== null) this.#party = { kind: 'night', grand: false, from: Number.NaN, mina };
    else if (this.#party?.kind === 'night') {
      this.#party = null;
      this.#morning = true;
      this.#world.life?.setParty(null);
      this.visit(null);
      // The last pictures still hide the land. From the grass up to here it would fly through roofs.
      this.#now.look.copy(this.#aim.look);
      Object.assign(this.#now, { ...this.#aim, look: this.#now.look });
    }
  }
  /** Somebody switches off the lamps, to see better. */
  lampsOut(): void {
    const { life } = this.#world;
    if (life) life.lampsOut = true;
  }
  /** The picture looks higher: over Mina's head, and at last only at the sky. */
  lookUp(where: VigilLook): void {
    if (this.#party?.kind !== 'night') return;
    const { look, rest } = vigilView(where);
    this.#ramp = 0;
    this.#aim.look.set(...look);
    Object.assign(this.#aim, rest);
    const { life } = this.#world;
    if (life) life.moons = where === 'sky';
  }
  /** The next morning comes after the party, through a short night. */
  #morning = false;

  /** The name of a new thing follows its place on the land. */
  tagNews(name: Growth | null, element: HTMLElement | null): void {
    this.#news = name && element ? LifeView.placeOf(name) : null;
    this.#labels.set('news', this.#news ? element : null);
  }
  #news: Vector3 | null = null;

  #celebrating(): void {
    const party = this.#party;
    const { dark, place, flightMood } = useLand.getState();
    this.#world.life?.setMood(flightMood);
    if (!party || dark) return;
    const { life } = this.#world;
    if (Number.isNaN(party.from)) {
      party.from = this.#clock;
      life?.setParty(party.kind, party.grand, party.mina);
      if (party.kind === 'night') {
        const { look, rest } = vigilView('land');
        this.#aim.look.set(...look);
        Object.assign(this.#aim, rest);
        // The page is black for a moment, so nobody sees how the evening came.
        this.#ramp = 1;
        this.#hour = VIGIL_HOUR;
        this.#now.look.copy(this.#aim.look);
        Object.assign(this.#now, { ...this.#aim, look: this.#now.look });
      } else if (place === null) {
        const { look, ...rest } = PARTY_VIEW;
        this.#aim.look.copy(look);
        Object.assign(this.#aim, rest);
      }
      // Whoever comes home from the launch finds the evening. Otherwise the day passes quickly.
      if (this.#fresh) {
        this.#hour = EVENING[party.kind];
        this.#dim = DIM[party.kind];
        this.#now.look.copy(this.#aim.look);
        Object.assign(this.#now, { ...this.#aim, look: this.#now.look });
      }
    } else if (party.kind !== 'night' && this.#clock - party.from > PARTY) {
      this.#party = null;
      this.#morning = true;
      life?.setParty(null);
      useLand.setState({ flightMood: null });
      if (this.#aim.far === PARTY_VIEW.far && place === null) this.visit(null);
    }
  }
  #dim = 0;
  /** The picture has just come back from the launch. */
  #fresh = false;

  /** Moves the hour of the day to where it should be, or past midnight into the next morning. */
  #passTime(seconds: number): void {
    const { hour } = useLand.getState();
    if (this.#party || this.#morning) {
      const wanted = this.#party ? EVENING[this.#party.kind] : hour + 24;
      // It gets late quickly, and the night is short.
      const pace = this.#party ? 6 : 5;
      this.#hour = Math.min(wanted, this.#hour + pace * seconds);
      if (this.#party || this.#hour < wanted) return;
      this.#morning = false;
      this.#hour = hour;
      return;
    }
    this.#hour += (hour - this.#hour) * (1 - Math.exp(-seconds * 6));
    if (Math.abs(hour - this.#hour) < 0.01) this.#hour = hour;
  }

  /** Makes room for a panel on the right side and for a card at the bottom. */
  cover(right: number, below: number): void {
    this.#covered = { right, below };
  }

  /** The plots are listed in the order in which they were bought. */
  #plotAt(place: Place): Pick<PlotView, 'kind' | 'level'> {
    return this.#plots.find(({ plot }) => plot === place) ?? { kind: null, level: 0 };
  }

  /** The hall and the office have views of their own, which move along with them. */
  #viewOf(place: Place): View {
    if (place === 'pad') return PAD_VIEW;
    if (place === 'centre') return CENTRE_VIEW;
    if (place === YARD) return YARD_VIEW;
    const { kind, level } = this.#plotAt(place);
    const [x, z] = placeOf(place);
    const y = this.#heightOf(place);
    if (place === HEADLAND) {
      // With the sea behind it. A rocket that stands there is worth a closer look.
      const own = this.#own?.pad;
      const near = this.#ownRocket !== null;
      return view(
        [x + 1, y + (own && near ? own.heart : 4), z - 2],
        near ? 31 : 70,
        -0.42,
        0.17,
        38,
      );
    }
    if (level > 0 && (kind === 'hall' || kind === 'office')) {
      const own = kind === 'hall' ? HALL : OFFICE;
      const [homeX, homeZ] = PLOTS[HOME[kind]] ?? [0, 0];
      const look = own.look.clone().add(new Vector3(x - homeX, y - LAND.level, z - homeZ));
      if (level < 2) return { ...own, look };
      // The new part stands beside the first one, so the camera steps back until both can be seen.
      const beside = kind === 'hall' ? -7 : 14;
      look.add(new Vector3(beside, level * 1.5, 0));
      return {
        ...own,
        look,
        far: own.far * (kind === 'hall' ? 1.45 : 1.55),
        level: own.level + 0.05,
      };
    }
    if (level > 1) return view([x, y + 7, z], 86, x > 0 ? -0.3 : 0.3, 0.3, 40);
    // The first plots lie open. Trees stand in front of the others, so the view goes over them.
    return view([x, y + 4, z], 78, x > 0 ? -0.3 : 0.3, place < 4 ? 0.32 : 0.62, 40);
  }

  /** Turns the view, for keys and buttons. */
  turn(side: number, up: number, closer = 0): void {
    if (this.#room.on) {
      this.#room.turn(side * 3);
      return;
    }
    if (useLand.getState().mode !== 'land') return;
    const aim = this.#aim;
    const { place } = useLand.getState();
    const base = place === null ? null : this.#viewOf(place);
    this.#take();
    const reach = base ? 0.4 : LIMITS.turn;
    const middle = base?.turn ?? 0;
    aim.turn = clamp(aim.turn + side, middle - reach, middle + reach);
    aim.far = clamp(
      aim.far * Math.exp(closer),
      base ? base.far * 0.7 : LIMITS.near,
      base ? base.far * 1.5 : LIMITS.far,
    );
    aim.level = clamp(aim.level + up, base ? 0.05 : lowest(aim.far), base ? 0.6 : LIMITS.high);
    if (!base && closer > 0) {
      // Whoever goes further away wants to see everything, so the middle comes back too.
      aim.look.lerp(WHOLE, clamp(closer * 2.2, 0, 1) * clamp((aim.far - 120) / 150, 0, 1));
    }
  }

  /** Goes to the pad with a satellite, kg, for an orbit, km, and waits for the player's decision. */
  prepare(
    payload: number,
    altitude: number,
    parts: readonly string[],
    cargo: boolean,
    fate: Fate = QUIET,
    /** Decides the weather and the cameras, 0 to 1. Null is the calm morning of the lesson. */
    seed: number | null = null,
  ): void {
    this.#cut(() => {
      this.#launch.plan(payload, altitude, seed);
      this.#launch.setFate(fate);
      this.#rush = 1;
      for (const key of ['start', 'loss', 'end'] as const) delete snapshots[key];
      this.#launch.launcher.showParts(parts, cargo);
      this.inWorkshop = this.#room.on = false;
      flightNow.t = HOLD;
      useLand.setState({ mode: 'ready', place: null, caption: null });
    });
  }
  /** Only works out a flight that nobody watches, for the pages that tell about it. */
  figure(payload: number, altitude: number): void {
    this.#launch.plan(payload, altitude);
  }
  go(): void {
    this.#meter.clear();
    useLand.setState({ mode: 'launch' });
  }
  /** The player, or the clock, has answered. */
  decide(fate: Fate): void {
    this.#launch.setFate(fate);
    useLand.setState({ asking: false });
  }
  /** 1 while the film runs as fast as planned, near 0 while it waits for an answer. */
  #rush = 1;
  /** Jumps to the end of the flight, but never past a question or the loss of the rocket. */
  skip(): void {
    const { ascent, end, asksAt, lossAt } = this.#launch;
    this.#cut(() => {
      const { t } = flightNow;
      const wanted =
        t < asksAt && asksAt < Infinity
          ? asksAt - 1.2
          : lossAt < Infinity
            ? t < lossAt - 1
              ? lossAt - 1
              : end - 0.2
            : ascent.events.release + 6;
      flightNow.t = Math.min(end - 0.2, Math.max(t, wanted));
    });
  }
  /** Back to the land, or to one place of it. `then` runs while the picture is still dark. */
  home(then?: () => void, first?: Place): void {
    this.#cut(() => {
      if (this.#playing) {
        this.#endOwn();
        this.#dressPad();
        this.#world.shadowsNow();
      }
      this.#dismiss();
      this.#fresh = true;
      this.#morning = false;
      this.#clearAt = performance.now() + 1000;
      this.visit(null);
      if (first !== undefined) {
        const { look, ...rest } = this.#viewOf(first);
        this.#aim.look.copy(look);
        Object.assign(this.#aim, rest);
        this.#admired = this.#clock + ADMIRE * 1.5;
      }
      this.#now.look.copy(this.#aim.look);
      Object.assign(this.#now, { ...this.#aim, look: this.#now.look });
      this.#hour = useLand.getState().hour;
      useLand.setState({ mode: 'land', caption: null });
      then?.();
    });
  }

  /** Changes the scene while the picture is dark. It stays dark for what follows if that says so. */
  #cut(change: () => boolean | undefined | void): void {
    if (useLand.getState().dark) return;
    useLand.setState({ dark: true });
    setTimeout(() => {
      if (this.#ended) return;
      if (change() !== true) useLand.setState({ dark: false });
    }, FADE * 1000);
  }

  #tick = (now: number): void => {
    if (this.#ended) return;
    this.#frame = requestAnimationFrame(this.#tick);
    const ms = now - this.#last;
    this.#last = now;
    this.#another = false;
    // After a pause the flight goes on where it was, instead of jumping.
    const seconds = Math.min(Math.max(ms, 0) / 1000, 0.1);
    const { mode, dark, look, waits } = useLand.getState();
    // Behind the curtain nobody sees the land, and the rest arrives sooner.
    if (waits) {
      this.#clearAt = now + 1000;
      return;
    }
    const land = mode === 'land';
    const own = this.#playing ? this.#own : null;
    // Whoever has asked for a photo or a copy of the land still gets it.
    const asked = this.#wanted !== null || this.#orders.length > 0;
    const rests = this.resting && mode !== 'launch' && !asked;
    if (!rests) this.#clock += seconds;
    if (
      land &&
      (this.inWorkshop !== this.#room.on || (this.inWorkshop && this.#nextRoom !== this.#room))
    )
      this.#cut(() => {
        this.#room.on = false;
        this.#room = this.#nextRoom;
        this.#room.on = this.inWorkshop;
        this.#labels.hide();
        this.#clearAt = now + 1000;
      });
    // Behind the dark something else is being drawn.
    if (this.#coming && dark) return;
    if (this.#guest) {
      const room = this.#room;
      this.#room = this.#guest;
      this.#drawWorkshop(ms, seconds);
      this.#room = room;
      return;
    }
    if (rests) {
      // The first pictures afterwards say nothing about the land itself.
      this.#clearAt = now + 1000;
      // The best moment to prepare what comes next.
      this.#world.prepare(6);
      return;
    }
    if (this.#room.on) {
      this.#drawWorkshop(ms, seconds);
      return;
    }
    // The first pictures after a cut also unpack things, which says nothing about the view itself.
    if (this.#clearAt && now > this.#clearAt) {
      this.#clearAt = 0;
      this.#meter.clear();
    }
    const worked = this.#worked;
    this.#worked = false;
    if (!this.resting && !worked)
      this.#meter.add(
        ms,
        land ? this.#landView() : own ? `own ${ownNow.beat}` : `launch ${String(this.#shot + 1)}`,
      );
    const [least, most] = look === 'smooth' ? [0, 2] : look === 'beautiful' ? [3, 4] : [0, 4];
    if (!worked) this.#detail[land ? 'land' : 'launch'].add(ms, least, most, this.#chip.ms);
    // During the launch the detail changes only where the view changes, so nobody sees it happen.
    const shot = own
      ? this.#onStand
        ? (own.firing.moment(ownNow.seconds)?.index ?? 0)
        : own.film.beatAt(ownNow.seconds)
      : land
        ? -1
        : this.#launch.shots.indexOf(this.#launch.shot(flightNow.t).shot);
    if (land || shot !== this.#shot) this.#resize();
    this.#shot = shot;
    if (this.#orders.length > 0 && !this.#room.on && !own && useLand.getState().whole)
      this.#takePhoto();
    this.#chip.begin();
    if (own) this.#drawOwn(own, seconds);
    else if (land) this.#drawLand(seconds);
    else this.#drawLaunch(mode === 'launch' && !dark ? seconds : 0);
    this.#chip.end();
    this.#world.prepare(land ? 3 : 2);
    this.#report(now, land);
  };

  #drawWorkshop(ms: number, seconds: number): void {
    this.#meter.add(ms, 'workshop');
    this.#ofRoom.add(ms, 1, 4, this.#chip.ms);
    this.#resize();
    this.#room.setHour(useLand.getState().hour);
    this.#chip.begin();
    this.#room.draw(this.#gl, this.#screen, seconds, this.#width, this.#height);
    this.#chip.end();
  }

  /** What the land shows, for the list of slow views. */
  #landView(): string {
    const { place, hour } = useLand.getState();
    const what = place === null ? 'whole land' : (this.#plotAt(place).kind ?? 'plot');
    if (Math.abs(this.#hour - hour) > 0.01) return `${what}, time changes`;
    const moving = Math.abs(this.#now.far - this.#aim.far) > this.#aim.far * 0.01;
    return moving || Math.abs(this.#now.turn - this.#aim.turn) > 0.004
      ? `${what}, camera moves`
      : what;
  }

  #resize(): void {
    if (this.#resized) {
      this.#resized = false;
      const { clientWidth, clientHeight } = this.#gl.domElement;
      this.#width = clientWidth;
      this.#height = clientHeight;
    }
    const [width, height] = [this.#width, this.#height];
    const land = STEPS[this.#detail.land.step] ?? STEPS[2];
    const launch = STEPS[this.#detail.launch.step] ?? STEPS[2];
    const flying = useLand.getState().mode !== 'land';
    const room = STEPS[this.#ofRoom.step] ?? STEPS[2];
    const now = this.#room.on ? room : flying ? launch : land;
    const ratio = window.devicePixelRatio;
    const sized = [width, height, ratio, now.screen, launch.space].join(' ');
    if (sized === this.#sized) return;
    this.#sized = sized;
    const screen = this.#screen;
    screen.resize(this.#gl, width * ratio, height * ratio, now.screen, launch.space);
    const { planet } = this.#launch;
    const [wide, high] = screen.drawn(true);
    planet.width = Math.max(1, Math.round((wide * launch.planet) / launch.space));
    planet.height = Math.max(1, Math.round((high * launch.planet) / launch.space));
    this.#world.setGrass(now.grass);
    const drawn = screen.drawn(false);
    useLand.setState({
      sharpness: drawn[0] / screen.width,
      drawn,
      screen: [screen.width, screen.height],
      steps: [this.#detail.land.step, this.#detail.launch.step],
    });
  }

  /**
   * Puts the fine shadows where the camera looks. They jump from place to place in wide steps,
   * because every jump draws all shadows again.
   */
  #aimShadows(): void {
    const { look, far } = this.#aim;
    const reach = far > 170 ? 105 : far > 85 ? 70 : 42;
    const strayed = Math.hypot(look.x - this.#shadowAt.x, look.z - this.#shadowAt.z);
    if (reach !== this.#shadowReach || strayed > reach * 0.3) {
      this.#shadowReach = reach;
      this.#shadowAt.copy(look);
    }
    this.#world.setShadowPlace(this.#shadowAt, reach);
  }

  #drawLand(seconds: number): void {
    const gl = this.#gl;
    this.#celebrating();
    this.#fresh = false;
    this.#passTime(seconds);
    const now = this.#now;
    const aim = this.#aim;
    if (this.#clock > this.#admired) this.visit(null);
    this.#ramp = Math.min(1, this.#ramp + seconds * 1.1);
    // On the last evening nothing hurries.
    const pace = this.#party?.kind === 'night' ? 1 : 3.2;
    const ease = 1 - Math.exp(-seconds * pace * this.#ramp * this.#ramp);
    now.look.lerp(aim.look, ease);
    now.far += (aim.far - now.far) * ease;
    now.turn += (aim.turn - now.turn) * ease;
    now.level += (aim.level - now.level) * ease;
    now.fov += (aim.fov - now.fov) * ease;
    const camera = this.#camera;
    const flat = Math.cos(now.level) * now.far;
    camera.position
      .set(Math.sin(now.turn) * flat, Math.sin(now.level) * now.far, Math.cos(now.turn) * flat)
      .add(now.look);
    camera.lookAt(now.look);
    camera.aspect = this.#width / Math.max(this.#height, 1) || 16 / 9;
    // A narrow window shows as much of the land from side to side as a wide one.
    camera.fov = now.fov * Math.min(1.5, Math.max(1, 1.6 / camera.aspect));
    const shifted = this.#shifted;
    const shift = 1 - Math.exp(-seconds * 6);
    shifted.right += (this.#covered.right - shifted.right) * shift;
    shifted.below += (this.#covered.below - shifted.below) * shift;
    if (Math.abs(shifted.right) > 0.5 || shifted.below > 0.5)
      camera.setViewOffset(
        this.#width,
        this.#height,
        shifted.right / 2,
        shifted.below / 2,
        this.#width,
        this.#height,
      );
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Eyes and cameras open up when it gets dark.
    const height = sunAt(this.#hour, SUN).y;
    // For a party the evening stays a little darker, so that fire and lights can shine.
    const darker = this.#party ? DIM[this.#party.kind] : this.#morning ? this.#dim : 0;
    this.#dim += (darker - this.#dim) * (seconds > 0 ? 1 - Math.exp(-seconds * 2) : 0);
    gl.toneMappingExposure = exposureAt(height) * (1 - this.#dim);
    this.#world.setHour(this.#hour);
    this.#aimShadows();
    this.#launch.rest(camera);
    const later = this.#later;
    if (later) {
      later.move(seconds, this.#clock);
      if (later.changed) {
        later.changed = false;
        this.#world.shadowsNow();
      }
    }
    const pad = this.#own?.pad;
    if (pad) {
      pad.update(this.#clock, seconds, camera);
      if (pad.changed) {
        pad.changed = false;
        this.#world.shadowsNow();
      }
    }
    this.#point(seconds);
    this.#world.update(
      gl,
      this.#clock,
      camera.position,
      dotOf(camera, this.#screen.drawn(false)[1]),
    );
    this.#screen.begin(gl, false);
    gl.render(this.#world.scene, camera);
    this.#screen.end(gl);
    if (this.#wanted) {
      this.#wanted(this.#screen.copy(gl, this.#small.width, this.#small.height));
      this.#wanted = null;
    }
    this.#follow();
  }

  /** The model of a new building follows the mouse over the ground. */
  #point(seconds: number): void {
    const { placing } = this.#world;
    if (!placing) return;
    let under: Vector3 | null = null;
    if (placing.active && Math.abs(this.#pointer.x) <= 1) {
      this.#ray.setFromCamera(this.#pointer, this.#camera);
      const { origin, direction } = this.#ray.ray;
      const far = (LAND.level - origin.y) / Math.min(direction.y, -0.05);
      if (direction.y < -0.05 && far < 700)
        under = UNDER.copy(origin).addScaledVector(direction, far);
    }
    const over = typeof this.#hovered === 'number' ? this.#hovered : null;
    placing.update(this.#clock, seconds, over, under);
  }

  #drawLaunch(seconds: number): void {
    this.#world.life?.setMood(useLand.getState().flightMood);
    const { ascent, end } = this.#launch;
    this.#world.setHour(this.#launch.day.hour);
    if (seconds > 0) {
      const { asksAt } = this.#launch;
      const { asking } = useLand.getState();
      this.#rush += ((asking ? 0 : 1) - this.#rush) * (1 - Math.exp(-seconds * (asking ? 5 : 2.5)));
      flightNow.pace = this.#launch.pace(flightNow.t) * Math.max(0.04, this.#rush);
      // While the film waits, time creeps on but never reaches what comes after the answer.
      const until = asking ? Math.max(flightNow.t, asksAt + 1) : end;
      const { t: before } = flightNow;
      flightNow.t = Math.min(until, before + seconds * flightNow.pace);
      if (before < asksAt && flightNow.t >= asksAt) {
        flightNow.t = asksAt;
        useLand.setState({ asking: true });
      }
    }
    const { t } = flightNow;
    // Nobody measures anything any more once the rocket is gone.
    const state = this.#launch.state(Math.min(this.#launch.moment(t), this.#launch.lossAt));
    flightNow.altitude = state.altitude;
    // Against the ground at first, and against the stars in orbit, as flight controllers count.
    flightNow.fromOrbit = t > ascent.events.upperIgnition;
    flightNow.speed = flightNow.fromOrbit ? state.orbitalSpeed : state.speed;
    this.#screen.begin(this.#gl, this.#launch.shot(t).shot.place === 'space');
    const { right } = this.#shifted;
    this.#shifted.right += (this.#covered.right - right) * 0.08;
    this.#launch.aside = this.#shifted.right / Math.max(this.#width, 1);
    this.#launch.draw(this.#gl, t, this.#clock, this.#width / Math.max(this.#height, 1) || 16 / 9);
    this.#screen.end(this.#gl);
    this.#snap(t);
    if (t >= end && useLand.getState().mode === 'launch') {
      useLand.setState({
        mode: 'done',
        launch: this.#meter.result(),
        launchSlow: slowText(this.#meter),
      });
      this.#meter.clear();
    }
  }

  /**
   * Takes a picture as a satellite would. It is drawn in the same moment before the usual picture,
   * so nobody sees it on the screen, and it costs no more than one picture.
   */
  photograph(order: PhotoOrder): Promise<HTMLCanvasElement> {
    return new Promise((done) => this.#orders.push({ order, done }));
  }
  readonly #orders: { order: PhotoOrder; done: (picture: HTMLCanvasElement) => void }[] = [];
  #takePhoto(): void {
    const next = this.#orders.shift();
    if (!next) return;
    const gl = this.#gl;
    const { width, height } = this.#screen;
    this.#screen.begin(gl, true);
    this.#launch.photograph(gl, next.order, width / Math.max(height, 1));
    this.#screen.end(gl);
    next.done(this.#copy(1280, 800));
  }

  /** The middle of what has just been drawn. */
  #copy(width: number, height: number): HTMLCanvasElement {
    const { domElement } = this.#gl;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const shape = width / height;
    const high = Math.min(domElement.height, domElement.width / shape);
    const wide = high * shape;
    canvas
      .getContext('2d')
      ?.drawImage(
        domElement,
        (domElement.width - wide) / 2,
        (domElement.height - high) / 2,
        wide,
        high,
        0,
        0,
        width,
        height,
      );
    return canvas;
  }

  /** Takes a picture for the newspaper, right after it was drawn. */
  #snap(t: number): void {
    if (useLand.getState().dark || useLand.getState().mode !== 'launch') return;
    const { lossAt, ascent } = this.#launch;
    const moments = {
      start: [4.6, 8],
      loss: [lossAt + 0.9, lossAt + 3],
      end: [ascent.events.release + 5.5, ascent.events.release + 12],
    } as const;
    for (const key of ['start', 'loss', 'end'] as const) {
      const [from, to] = moments[key];
      if (snapshots[key] || t < from || t > to) continue;
      snapshots[key] = this.#copy(960, 600);
    }
  }

  /** Names of places move along with the picture, without going through React. */
  #follow(): void {
    if (useLand.getState().dark) return;
    this.#labels.update(this.#last, this.#camera, this.#width, this.#height, this.#placeOf);
  }
  /** Each name stands at the front of its own plot, so that it never covers the one behind. */
  readonly #placeOf = (place: Place | 'news'): Vector3 | null => {
    if (place === 'news') return this.#news && SPOT.copy(this.#news);
    if (place === 'pad') return SPOT.set(PAD.at[0], 92, PAD.at[1]);
    // The next neighbour comes only when the last one has left.
    if (this.#world.leaving !== null && place === this.#sale?.plot) return null;
    const area = this.#boxes.get(place);
    return area
      ? area
          .getCenter(SPOT)
          .setY(area.min.y + 2)
          // Land that is for sale is empty and lies behind a building, so its middle is seen better.
          .setZ(place === this.#sale?.plot ? (area.min.z + area.max.z) / 2 - 8 : area.max.z)
      : null;
  };

  #report(now: number, land: boolean): void {
    // During the party the clock in the settings goes along with the sky.
    const clock = this.#party || this.#morning ? Math.round((this.#hour % 24) * 10) / 10 : null;
    if (clock !== useLand.getState().skyHour) useLand.setState({ skyHour: clock });
    if (now - this.#reported < 1000) return;
    this.#reported = now;
    const result = this.#meter.result();
    if (land) {
      if (result) useLand.setState({ land: result, landSlow: slowText(this.#meter) });
      useLand.setState({ chipTime: this.#chip.ms });
      if (this.#meter.count > 1200) this.#meter.clear();
    }
  }

  #pick(): Place | null {
    this.#ray.setFromCamera(this.#pointer, this.#camera);
    for (const [place, area] of this.#boxes) if (this.#ray.ray.intersectsBox(area)) return place;
    return null;
  }

  #listen(canvas: HTMLCanvasElement): void {
    const { signal } = this.#stop;
    this.workshop.listen(canvas, signal);
    this.#watch.observe(canvas);
    const onLand = () => {
      const { mode, loaded } = useLand.getState();
      return mode === 'land' && loaded && !this.#room.on;
    };
    let held = false;
    const hover = (place: Place | null) => {
      if (place === this.#hovered) return;
      this.#hovered = place;
      canvas.style.cursor = place !== null ? 'pointer' : 'grab';
      this.onHover(place);
      this.#labels.refresh();
    };
    canvas.addEventListener(
      'pointerdown',
      (event) => {
        held = true;
        this.#pulled = 0;
        canvas.setPointerCapture(event.pointerId);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      (event) => {
        this.#pointer.set(
          (event.offsetX / this.#width) * 2 - 1,
          1 - (event.offsetY / this.#height) * 2,
        );
        if (!onLand()) return;
        if (!held) {
          hover(this.#pick());
          return;
        }
        this.#pulled += Math.abs(event.movementX) + Math.abs(event.movementY);
        this.turn(-event.movementX * 0.0026, event.movementY * 0.0022);
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      const click = held && this.#pulled < 6;
      held = false;
      if (!click || event.type === 'pointercancel' || !onLand()) return;
      const place = this.#pick();
      if (place !== null && place !== useLand.getState().place) this.onPick(place);
    };
    canvas.addEventListener('pointerup', release, { signal });
    canvas.addEventListener('pointercancel', release, { signal });
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.#pointer.set(9, 9);
        hover(null);
      },
      { signal },
    );
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        if (!onLand()) return;
        const closer = clamp(event.deltaY, -120, 120) * 0.0016;
        // Going closer moves the view towards what the pointer shows.
        if (closer < 0 && useLand.getState().place === null && this.#aim.far > LIMITS.near) {
          this.#ray.setFromCamera(this.#pointer, this.#camera);
          const { origin, direction } = this.#ray.ray;
          const far = (LAND.level - origin.y) / Math.min(direction.y, -0.02);
          SPOT.copy(origin).addScaledVector(direction, Math.min(far, 600));
          this.#aim.look.lerp(SPOT, -closer * 0.9);
          const { side } = LIMITS;
          this.#aim.look.x = clamp(this.#aim.look.x, -side, side);
          this.#aim.look.z = clamp(this.#aim.look.z, -side, side);
          this.#aim.look.y = 22;
        }
        this.turn(0, 0, closer);
      },
      { signal, passive: false },
    );
  }
}

const slowText = (meter: FrameMeter) =>
  meter
    .worst()
    .map(
      ({ view: name, late, longest }) =>
        `${name}: ${String(late)} late, longest ${String(Math.round(longest))} ms`,
    );
/** So long nothing is prepared after each piece, ms. The title stays smooth meanwhile. */
const BETWEEN = 120;
/** About so many pieces follow the land. */
const PIECES = 60;
/** Gives the page time to draw. */
const breathe = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const step = (progress: number) => useLand.setState({ progress });
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
/** How wide one dot of the picture is one metre away from the camera, m. */
export const dotOf = (camera: PerspectiveCamera, height: number) =>
  (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(height, 1);
const SPOT = new Vector3();
/** From the middle of a plot to where everybody leaves it. */
const TOWARDS_GATE = new Vector3(0, -3, 6);
/** Whether the player has asked the computer for less movement. */
const calmer = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const UNDER = new Vector3();
/** The middle of the land as a view from above sees it. */
const WHOLE = new Vector3(-2, 20, -34);
const SUN = new Vector3();
