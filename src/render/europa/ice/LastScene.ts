import { Vector3, type WebGLRenderer } from 'three';
import { type LastDive, PLACES } from '../../../game/company/europa/tour.ts';
import type { Screen } from '../../land/Screen.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import type { WayKit } from '../way/WayFilm.ts';
import { IceFilm, type View, blend } from './IceFilm.ts';
import { RadarPicture } from './RadarPicture.ts';
import { EUROPA, HEIGHTS, flyby, jupiterOver, passAt, through } from './flyby.ts';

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
const [FALLS, LOWEST] = [6, 7.5];
/** Pictures that the radar draws in a second, as a share of the height of the screen. */
const SCROLL = 0.27;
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
  #before = { clock: 0, t: 0 };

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
        ['turns', 3],
        ['surface', 4.5],
        ...(last.broke
          ? ([
              ['ice', 5],
              ['dark', 3.2],
              ['again', 5],
            ] as const)
          : ([['ice', 9]] as const)),
        ['bottom', 5],
        ['water', 5.5],
        ['spot', 3.6],
        ['on', 6.5],
        ['end', 5],
      ),
    );
  }

  #second(beat: LastBeat): number {
    return this.reel.find(beat)?.start ?? Infinity;
  }
  /** How deep it sees at this second. It gets slower the deeper it is, as echoes get weaker. */
  #front(seconds: number): number {
    const ice = this.#second('ice');
    const [bottom, water, spot] = [
      this.#second('bottom'),
      this.#second('water'),
      this.#second('spot'),
    ];
    if (seconds < ice) return 0.13 * smooth(this.#second('surface'), ice, seconds);
    if (seconds < bottom) {
      let s = (seconds - ice) / (bottom - ice);
      if (this.#last.broke) {
        // While it is dark, nothing goes on.
        const [dark, again] = [this.#second('dark'), this.#second('again')];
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
        : through(
            [
              { at: FALLS, t: -70, fast: 23 },
              { at: FALLS + LOWEST, t: -3, fast: 5.5 },
            ],
            seconds,
          );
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
    const common = { x: state.x, y: state.y, below: 1, ship: true } as const;
    if (covered < 1) {
      const passed = reel.clock - this.#before.clock;
      const fast = passed > 0 && passed < 0.2 ? Math.abs(t - this.#before.t) / passed : 0;
      this.#before.clock = reel.clock;
      this.#before.t = t;
      ice.set('runs', (fast * 4.5) / 110);
      ice.set('near', 1);
      this.show(gl, screen, {
        ...common,
        lean: over,
        view:
          beat === 'falls'
            ? blend(VIEWS.falls, VIEWS.near, smooth(0, 1, share))
            : blend(VIEWS.over, VIEWS.overEnd, smooth(FALLS, turns + 2.4, seconds)),
        power: 2.05,
        shake: now.close,
      });
    }
    if (covered > 0) {
      const spot = this.#second('spot');
      const scroll = (seconds - turns) * SCROLL;
      const { aspect } = this.camera;
      const since = seconds - spot;
      this.#picture.draw(gl, {
        aspect,
        scroll,
        // The first echo comes in on the right.
        start: aspect + 0.9 * SCROLL,
        front: now.front,
        sharp:
          this.#last.broke && seconds < this.#second('again')
            ? Math.min(1, this.#last.sharp / BROKEN)
            : this.#last.sharp,
        cover: covered,
        // For a second it is there. Then the picture moves on.
        spot:
          smooth(0.7, 1.15, since) *
          (1 - 0.9 * smooth(2.3, 3.5, since)) *
          (1 - smooth(5, 8, since)),
        spotAt: aspect * 0.64 + (spot + 1.4 - turns) * SCROLL,
      });
      if (covered >= 1) this.#above(gl, now.dark);
    }
    if (now.dark) {
      // The lamps of a control room, and nothing on the screen.
      gl.setClearAlpha(1);
      gl.clear();
    }
    screen.end(gl);
  }

  /** The ship itself, small over the picture, where its echo is the newest. */
  #above(gl: WebGLRenderer, dark: boolean): void {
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
    gl.clearDepth();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    ship.root.position.y = 0;
  }
}
