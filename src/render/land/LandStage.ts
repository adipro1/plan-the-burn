import {
  ACESFilmicToneMapping,
  Box3,
  PerspectiveCamera,
  Raycaster,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { LAND, PAD } from '../../data/land.ts';
import { type Place, flightNow, useLand } from '../../state/landStore.ts';
import { ChipClock, FrameMeter, Governor, STEPS } from './FrameMeter.ts';
import { LAUNCH_HOUR, LaunchView } from './LaunchView.ts';
import { Screen } from './Screen.ts';
import { World } from './World.ts';
import { sunAt } from './light.ts';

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

const OVERVIEW = view([-6, 20, -62], 300, 0.12, 0.27, 32);
const VIEWS: Record<Place, View> = {
  hall: view([43, 28.5, -30], 48, -0.24, 0.12, 40),
  office: view([-51, 27, 22], 40, 0.62, 0.2, 40),
  pad: view([PAD.at[0], 45, PAD.at[1]], 520, 0.12, 0.07, 22),
};
const LIMITS = { near: 70, far: 380, turn: 0.95, low: 0.09, high: 0.85, side: 80 };

const BOXES: readonly (readonly [Place, Box3])[] = [
  ['hall', box(LAND.hall[0], LAND.level, LAND.hall[1], 12, 11, 16)],
  ['office', box(LAND.office[0], LAND.level, LAND.office[1], 11, 9, 7)],
  // Far away, so it is easier to hit than it looks.
  ['pad', box(PAD.at[0], PAD.level, PAD.at[1], 90, 110, 90)],
];

function box(x: number, y: number, z: number, w: number, h: number, d: number): Box3 {
  return new Box3(new Vector3(x - w, y, z - d), new Vector3(x + w, y + h, z + d));
}

/** Seconds of quiet before lift-off while the player decides. */
export const HOLD = -9;
const FADE = 0.45;

/** Draws the land and the launch, and moves the camera. React only shows what is over it. */
export class LandStage {
  readonly #gl: WebGLRenderer;
  readonly #world = new World();
  readonly #launch = new LaunchView(this.#world);
  readonly #camera = new PerspectiveCamera(32, 1, 2, 700000);
  readonly #now: View = { ...OVERVIEW, look: OVERVIEW.look.clone() };
  /** Where the camera is going. */
  readonly #aim: View = { ...OVERVIEW, look: OVERVIEW.look.clone() };
  readonly #meter = new FrameMeter();
  readonly #chip: ChipClock;
  readonly #screen = new Screen();
  /** The land and the launch are different work, so each finds its own detail. */
  readonly #detail = { land: new Governor(), launch: new Governor() };
  /** Where the fine shadows are, and how far they reach, m. */
  readonly #shadowAt = new Vector3();
  #shadowReach = 0;
  /** The view of the launch that was drawn last. */
  #shot = -1;
  #sized = '';
  #clearAt = 0;
  readonly #pointer = new Vector2(9, 9);
  readonly #ray = new Raycaster();
  readonly #stop = new AbortController();
  /** Elements of the page that follow a place in the picture. */
  readonly #tags = new Map<Place, HTMLElement>();
  #hour = 9;
  #clock = 0;
  #last = 0;
  #frame = 0;
  #ended = false;
  #pulled = 0;
  #reported = 0;
  #width = 0;
  #height = 0;
  onHover: (place: Place | null) => void = () => undefined;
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
  }

  /** Loads everything and draws each view once out of sight, so nothing stutters later. */
  async load(): Promise<void> {
    const gl = this.#gl;
    await this.#world.load(gl);
    step(0.45);
    this.#world.setHour(LAUNCH_HOUR);
    this.#world.update(gl, 0, 100);
    await this.#launch.load(gl);
    step(0.7);
    const { shots } = this.#launch;
    this.#screen.resize(gl, 256, 144, 1, 1);
    this.#launch.planet.width = 128;
    this.#launch.planet.height = 72;
    for (const [i, shot] of shots.entries()) {
      if (this.#ended) return;
      this.#screen.begin(gl, shot.place === 'space');
      this.#launch.draw(gl, shot.from + 0.6, 0, 16 / 9);
      this.#screen.end(gl);
      step(0.7 + (0.28 * (i + 1)) / shots.length);
      // The page gets time to draw its bar.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    this.#resize();
    this.#drawLand(0);
    useLand.setState({ loaded: true, progress: 1 });
    this.#last = performance.now();
    this.#clearAt = this.#last + 1000;
    this.#frame = requestAnimationFrame(this.#tick);
  }

  /** The speed of a satellite's round trip needs the flight, so the page asks for it here. */
  get launch(): LaunchView {
    return this.#launch;
  }

  tag(place: Place, element: HTMLElement | null): void {
    if (element) this.#tags.set(place, element);
    else this.#tags.delete(place);
  }

  dispose(): void {
    this.#ended = true;
    cancelAnimationFrame(this.#frame);
    this.#stop.abort();
    this.#screen.dispose();
    this.#gl.dispose();
  }

  /** Flies to a building, or back over the whole land. */
  visit(place: Place | null): void {
    const wanted = place ? VIEWS[place] : OVERVIEW;
    this.#aim.look.copy(wanted.look);
    Object.assign(this.#aim, {
      far: wanted.far,
      turn: wanted.turn,
      level: wanted.level,
      fov: wanted.fov,
    });
    useLand.setState({ place });
  }

  /** Turns the view, for keys and buttons. */
  turn(side: number, up: number, closer = 0): void {
    if (useLand.getState().mode !== 'land') return;
    const aim = this.#aim;
    const { place } = useLand.getState();
    const base = place ? VIEWS[place] : null;
    const reach = base ? 0.4 : LIMITS.turn;
    const middle = base?.turn ?? 0;
    aim.turn = clamp(aim.turn + side, middle - reach, middle + reach);
    aim.level = clamp(aim.level + up, base ? 0.05 : LIMITS.low, base ? 0.5 : LIMITS.high);
    aim.far = clamp(
      aim.far * Math.exp(closer),
      base ? base.far * 0.7 : LIMITS.near,
      base ? base.far * 1.5 : LIMITS.far,
    );
  }

  /** Goes to the pad and waits there for the player's decision. */
  prepare(): void {
    this.#cut(() => {
      flightNow.t = HOLD;
      useLand.setState({ mode: 'ready', place: null, caption: null });
    });
  }
  go(): void {
    this.#meter.clear();
    useLand.setState({ mode: 'launch' });
  }
  /** Jumps to the end of the flight. */
  skip(): void {
    const { ascent, end } = this.#launch;
    this.#cut(() => {
      flightNow.t = Math.min(end - 1, Math.max(flightNow.t, ascent.events.release + 6));
    });
  }
  home(): void {
    this.#cut(() => {
      this.#clearAt = performance.now() + 1000;
      this.visit(null);
      this.#now.look.copy(this.#aim.look);
      Object.assign(this.#now, { ...this.#aim, look: this.#now.look });
      this.#hour = useLand.getState().hour;
      useLand.setState({ mode: 'land', caption: null });
    });
  }

  /** Changes the scene while the picture is dark. */
  #cut(change: () => void): void {
    if (useLand.getState().dark) return;
    useLand.setState({ dark: true });
    setTimeout(() => {
      if (this.#ended) return;
      change();
      useLand.setState({ dark: false });
    }, FADE * 1000);
  }

  #tick = (now: number): void => {
    if (this.#ended) return;
    this.#frame = requestAnimationFrame(this.#tick);
    const ms = now - this.#last;
    this.#last = now;
    // After a pause the flight goes on where it was, instead of jumping.
    const seconds = Math.min(Math.max(ms, 0) / 1000, 0.1);
    this.#clock += seconds;
    const { mode, dark, look } = useLand.getState();
    const land = mode === 'land';
    // The first pictures after a cut also unpack things, which says nothing about the view itself.
    if (this.#clearAt && now > this.#clearAt) {
      this.#clearAt = 0;
      this.#meter.clear();
    }
    this.#meter.add(ms, land ? this.#landView() : `launch ${String(this.#shot + 1)}`);
    const [lowest, highest] = look === 'smooth' ? [0, 2] : look === 'beautiful' ? [3, 4] : [0, 4];
    this.#detail[land ? 'land' : 'launch'].add(ms, lowest, highest, this.#chip.ms);
    // During the launch the detail changes only where the view changes, so nobody sees it happen.
    const shot = land ? -1 : this.#launch.shots.indexOf(this.#launch.shot(flightNow.t).shot);
    if (land || shot !== this.#shot) this.#resize();
    this.#shot = shot;
    this.#chip.begin();
    if (land) this.#drawLand(seconds);
    else this.#drawLaunch(mode === 'launch' && !dark ? seconds : 0);
    this.#chip.end();
    this.#report(now, land);
  };

  /** What the land shows, for the list of slow views. */
  #landView(): string {
    const { place, hour } = useLand.getState();
    const what = place ?? 'whole land';
    if (Math.abs(this.#hour - hour) > 0.01) return `${what}, time changes`;
    const moving = Math.abs(this.#now.far - this.#aim.far) > this.#aim.far * 0.01;
    return moving || Math.abs(this.#now.turn - this.#aim.turn) > 0.004
      ? `${what}, camera moves`
      : what;
  }

  #resize(): void {
    const { clientWidth, clientHeight } = this.#gl.domElement;
    const land = STEPS[this.#detail.land.step] ?? STEPS[2];
    const launch = STEPS[this.#detail.launch.step] ?? STEPS[2];
    const flying = useLand.getState().mode !== 'land';
    const now = flying ? launch : land;
    const ratio = window.devicePixelRatio;
    const sized = [clientWidth, clientHeight, ratio, now.screen, launch.space].join(' ');
    if (sized === this.#sized) return;
    this.#sized = sized;
    this.#width = clientWidth;
    this.#height = clientHeight;
    const screen = this.#screen;
    screen.resize(this.#gl, clientWidth * ratio, clientHeight * ratio, now.screen, launch.space);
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
    const wanted = useLand.getState().hour;
    this.#hour += (wanted - this.#hour) * (1 - Math.exp(-seconds * 6));
    if (Math.abs(wanted - this.#hour) < 0.01) this.#hour = wanted;
    const now = this.#now;
    const aim = this.#aim;
    const ease = 1 - Math.exp(-seconds * 3.2);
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
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Eyes and cameras open up when it gets dark.
    const height = sunAt(this.#hour, SUN).y;
    const day = clamp((height + 0.08) / 0.45, 0, 1);
    gl.toneMappingExposure = 0.5 + 1.8 * (1 - day) ** 2;
    this.#world.setHour(this.#hour);
    this.#aimShadows();
    this.#launch.rest(camera);
    this.#world.update(gl, this.#clock, camera.position.y);
    this.#screen.begin(gl, false);
    gl.render(this.#world.scene, camera);
    this.#screen.end(gl);
    this.#follow();
  }

  #drawLaunch(seconds: number): void {
    const { ascent, end } = this.#launch;
    this.#world.setHour(LAUNCH_HOUR);
    if (seconds > 0) {
      flightNow.pace = this.#launch.pace(flightNow.t);
      flightNow.t = Math.min(end, flightNow.t + seconds * flightNow.pace);
    }
    const { t } = flightNow;
    const state = this.#launch.state(t);
    flightNow.altitude = state.altitude;
    // Against the ground at first, and against the stars in orbit, as flight controllers count.
    flightNow.fromOrbit = t > ascent.events.upperIgnition;
    flightNow.speed = flightNow.fromOrbit ? state.orbitalSpeed : state.speed;
    this.#screen.begin(this.#gl, this.#launch.shot(t).shot.place === 'space');
    this.#launch.draw(this.#gl, t, this.#clock, this.#width / Math.max(this.#height, 1) || 16 / 9);
    this.#screen.end(this.#gl);
    if (t >= end && useLand.getState().mode === 'launch') {
      useLand.setState({
        mode: 'done',
        launch: this.#meter.result(),
        launchSlow: slowText(this.#meter),
      });
      this.#meter.clear();
    }
  }

  /** Names of places move along with the picture, without going through React. */
  #follow(): void {
    for (const [place, element] of this.#tags) {
      const [, area] = BOXES.find(([name]) => name === place) ?? [];
      if (!area) continue;
      area.getCenter(SPOT).setY(place === 'pad' ? 92 : area.max.y + 2);
      SPOT.project(this.#camera);
      const seen = SPOT.z < 1 && Math.abs(SPOT.x) < 0.97 && Math.abs(SPOT.y) < 0.95;
      element.style.visibility = seen ? 'visible' : 'hidden';
      element.style.transform = `translate(${((SPOT.x + 1) / 2) * this.#width}px, ${((1 - SPOT.y) / 2) * this.#height}px)`;
    }
  }

  #report(now: number, land: boolean): void {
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
    for (const [place, area] of BOXES) if (this.#ray.ray.intersectsBox(area)) return place;
    return null;
  }

  #listen(canvas: HTMLCanvasElement): void {
    const { signal } = this.#stop;
    let held = false;
    const hover = (place: Place | null) => {
      if (place === this.#hovered) return;
      this.#hovered = place;
      canvas.style.cursor = place ? 'pointer' : 'grab';
      this.onHover(place);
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
      if (place && place !== useLand.getState().place) this.visit(place);
    };
    canvas.addEventListener('pointerup', release, { signal });
    canvas.addEventListener('pointercancel', release, { signal });
    canvas.addEventListener('pointerleave', () => hover(null), { signal });
    canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        if (!onLand()) return;
        const closer = clamp(event.deltaY, -120, 120) * 0.0016;
        // Going closer moves the view towards what the pointer shows.
        if (closer < 0 && !useLand.getState().place && this.#aim.far > LIMITS.near) {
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
const step = (progress: number) => useLand.setState({ progress });
const onLand = () => useLand.getState().mode === 'land' && useLand.getState().loaded;
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));
const SPOT = new Vector3();
const SUN = new Vector3();
