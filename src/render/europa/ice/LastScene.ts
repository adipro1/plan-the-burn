import { Vector2, Vector3, type WebGLRenderer } from 'three';
import { type LastDive, PLACES } from '../../../game/company/europa/tour.ts';
import type { Screen } from '../../land/Screen.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import type { WayKit } from '../way/WayFilm.ts';
import { IceFilm, type View, blend } from './IceFilm.ts';
import { RadarPicture } from './RadarPicture.ts';
import { EUROPA, HEIGHTS, flyby, jupiterOver, passAt, through, type Knot } from './flyby.ts';

export type LastBeat =
  | 'falls'
  | 'lowest'
  | 'turns'
  | 'surface'
  | 'ice'
  | 'dark'
  | 'again'
  | 'bottom'
  | 'water'
  | 'spot'
  | 'on'
  | 'end';
export interface LastNow {
  beat: LastBeat;
  height: number;
  speed: number;
  close: number;
  /** How deep the radar sees by now, as a share of the ice. */
  front: number;
  /** The power is gone. */
  dark: boolean;
}

const SUN = new Vector3(-0.3, 0.2, 0.93).normalize();
const [FALLS, LOWEST] = [5.5, 6.5];
/** Pictures that the radar draws in a second, as a share of the height of the screen. */
const SCROLL = 0.27;
/**
 * Seconds of the view that the film is about: it is there, it is gone again, and then two seconds
 * in which nothing happens and nothing is heard.
 */
const SPOT = 5.8;
const [COMES, GOES, GONE] = [0.5, 3, 3.7];
/** What a failure leaves over, as the rules of the last dive have it. */
const BROKEN = 0.35;

const VIEWS = {
  falls: { yaw: 14, horizon: 0.32, fov: 48, far: 48, x: -0.28, y: 0.12 },
  near: { yaw: -8, horizon: 0.42, fov: 58, far: 42, x: 0.2, y: 0.14 },
  over: { yaw: -20, horizon: 0.86, fov: 62, far: 38, x: 0.1, y: 0.05 },
  overEnd: { yaw: 8, horizon: 1.15, fov: 56, far: 36, x: 0.2, y: 0.16 },
} satisfies Record<string, View>;
/** From the side, small at the right over the picture: here the newest echo comes from. */
const BESIDE = { x: -52, y: -27.5, far: 150, fov: 27 } as const;

export class LastScene extends IceFilm<LastBeat> {
  readonly now: LastNow = {
    beat: 'falls',
    height: 0,
    speed: 0,
    close: 0,
    front: 0,
    dark: false,
  };
  readonly #last: LastDive;
  readonly #pass = flyby(HEIGHTS.last);
  readonly #picture: RadarPicture;
  readonly #before = { clock: 0, t: 0 };
  readonly #knots: readonly Knot[] = [
    { at: FALLS, t: -70, fast: 23 },
    { at: FALLS + LOWEST, t: -3, fast: 5.5 },
  ];
  /** The second at which each view begins. */
  readonly #starts = new Map<LastBeat, number>();
  readonly #drawn = {
    aspect: 1,
    scroll: 0,
    start: 0,
    front: 0,
    sharp: 1,
    cover: 0,
    spot: 0,
    spotAt: new Vector2(0.6, 0.86),
    hush: 0,
  };

  constructor(kit: WayKit, last: LastDive) {
    const up = Math.max(-0.2, Math.min(0.2, jupiterOver(last.place) * 0.4));
    super(kit, {
      moon: 'europa',
      ground: PLACES[last.place].kind,
      radius: EUROPA.radius,
      sun: SUN,
      jupiter: new Vector3(Math.cos(up), Math.sin(up), -0.12).normalize(),
      wide: 0.1044,
    });
    this.#last = last;
    this.ice.from.set(70, PLACES[last.place].kind === 'crack' ? 76 : 60);
    this.#picture = this.own(new RadarPicture(kit.noise));
    this.ship.turnWings(0.5);
    this.reel.set(
      line<LastBeat>(
        ['falls', FALLS],
        ['lowest', LOWEST],
        ['turns', 2.6],
        ['surface', 3.5],
        ...(last.broke
          ? ([
              ['ice', 4],
              ['dark', 2.8],
              ['again', 4.2],
            ] as const)
          : ([['ice', 6.4]] as const)),
        ['bottom', 4.2],
        ['water', 5],
        ['spot', SPOT],
        ['on', 5.6],
        ['end', 4.6],
      ),
    );
    for (const { key, start } of this.reel.shots) this.#starts.set(key, start);
  }

  #second(beat: LastBeat): number {
    return this.#starts.get(beat) ?? Infinity;
  }
  /** How deep it sees at this second. It gets slower the deeper it is, as echoes get weaker. */
  #front(seconds: number): number {
    const ice = this.#second('ice');
    const bottom = this.#second('bottom');
    const water = this.#second('water');
    const spot = this.#second('spot');
    if (seconds < ice) return 0.13 * smooth(this.#second('surface'), ice, seconds);
    if (seconds < bottom) {
      let s = (seconds - ice) / (bottom - ice);
      if (this.#last.broke) {
        // While it is dark, nothing goes on.
        const dark = this.#second('dark');
        const again = this.#second('again');
        const whole = bottom - again + dark - ice;
        s = (Math.min(seconds, dark) - ice + Math.max(0, seconds - again)) / whole;
      }
      return 0.13 + 0.85 * (1 - (1 - s) ** 1.45);
    }
    if (seconds < water) return mix(0.98, 1.07, smooth(bottom, bottom + 2.2, seconds));
    return mix(1.07, 1.8, smooth(water, spot - 0.6, seconds));
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { now, reel, ice } = this;
    const { shot, share } = reel.now();
    const beat = shot.key;
    const { seconds } = reel;
    const t =
      seconds < FALLS
        ? -520 * Math.exp((Math.log(70 / 520) * seconds) / FALLS)
        : through(this.#knots, seconds);
    const state = passAt(this.#pass, t);
    const high = Math.hypot(state.x, state.y) - EUROPA.radius;
    const turns = this.#second('turns');
    const covered = smooth(turns + 0.3, turns + 2.4, seconds);
    now.beat = beat;
    now.height = high;
    now.speed = Math.hypot(state.vx, state.vy);
    now.close = Math.exp(-((t / 45) ** 2));
    now.front = this.#front(seconds);
    now.dark = beat === 'dark';
    screen.begin(gl, true);
    const over = -Math.atan2(state.x, state.y);
    if (covered < 1) {
      const passed = reel.clock - this.#before.clock;
      const fast = passed > 0 && passed < 0.2 ? Math.abs(t - this.#before.t) / passed : 0;
      this.#before.clock = reel.clock;
      this.#before.t = t;
      ice.set('runs', (fast * 4.5) / 110);
      ice.set('near', 1);
      const { sight } = this;
      sight.x = state.x;
      sight.y = state.y;
      sight.lean = over;
      sight.below = 1;
      sight.power = 2.05;
      sight.shake = now.close;
      if (beat === 'falls') blend(sight.view, VIEWS.falls, VIEWS.near, smooth(0, 1, share));
      else blend(sight.view, VIEWS.over, VIEWS.overEnd, smooth(FALLS, turns + 2.4, seconds));
      this.show(gl, screen);
    }
    if (covered > 0) {
      const spot = this.#second('spot');
      const scroll = (seconds - turns) * SCROLL;
      const { aspect } = this.camera;
      const since = seconds - spot;
      const one = this.#drawn;
      one.aspect = aspect;
      one.scroll = scroll;
      // The first echo comes in on the right.
      one.start = aspect + 0.9 * SCROLL;
      one.front = now.front;
      one.sharp =
        this.#last.broke && seconds < this.#second('again')
          ? Math.min(1, this.#last.sharp / BROKEN)
          : this.#last.sharp;
      one.cover = covered;
      // First the ice grows quiet. What is there then drifts slowly against the stream.
      one.hush = smooth(-1.8, 0.1, since) * (1 - smooth(SPOT + 0.4, SPOT + 3.2, since));
      one.spot = smooth(COMES, COMES + 0.5, since) * (1 - smooth(GOES, GONE, since));
      one.spotAt.set(0.57 + 0.009 * since, 0.865 - 0.002 * since);
      this.#picture.draw(gl, one);
      if (covered >= 1) this.#above(gl, now.dark, one.hush);
    }
    if (now.dark) {
      // The lamps of a control room, and nothing on the screen.
      gl.setClearAlpha(1);
      gl.clear();
    }
    screen.end(gl);
  }

  /** The ship itself, small over the picture, where its echo is the newest. */
  #above(gl: WebGLRenderer, dark: boolean, hush: number): void {
    if (dark) return;
    const { camera, ship, reel } = this;
    const x = BESIDE.x * (camera.aspect / 1.7778);
    camera.position.set(x, BESIDE.y, BESIDE.far);
    camera.up.set(0, 1, 0);
    camera.lookAt(x, BESIDE.y, 0);
    camera.fov = BESIDE.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    ship.root.quaternion.identity();
    ship.root.position.y = 0.6 * Math.sin(reel.clock * 0.5);
    gl.toneMappingExposure = 0.66 * (1 - 0.8 * hush);
    gl.clearDepth();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    ship.root.position.y = 0;
  }
}
