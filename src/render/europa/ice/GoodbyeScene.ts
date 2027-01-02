import {
  CustomBlending,
  Mesh,
  OneFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type WebGLRenderer,
  ZeroFactor,
} from 'three';
import type { LastHand } from '../../../game/company/europa/tour.ts';
import type { Screen } from '../../land/Screen.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import type { WayKit } from '../way/WayFilm.ts';
import { Desk } from './Desk.ts';
import { IceFilm, type View, blend } from './IceFilm.ts';
import { GANYMEDE, type Pass, passAt } from './flyby.ts';

export type GoodbyeBeat =
  'sent' | 'hears' | 'grows' | 'mina' | 'button' | 'falls' | 'flash' | 'stops' | 'silence';
export interface GoodbyeNow {
  beat: GoodbyeBeat;
  /** 0 to 1: how far down the button is. */
  pressed: number;
  /** 1 as long as the signal is heard. */
  signal: number;
}

/** Low over the place where it comes down. */
const SUN = new Vector3(-0.22, -0.01, 0.975).normalize();
/** It comes in at a slant and its lowest point lies deep under the ground. */
const FALL: Pass = {
  mu: GANYMEDE.mu,
  radius: GANYMEDE.radius,
  low: GANYMEDE.radius * 0.62,
  before: 5.2,
  after: 5.2,
  burns: 1,
};
const heightAt = (t: number): number => {
  const { x, y } = passAt(FALL, t);
  return Math.hypot(x, y) - GANYMEDE.radius;
};
/** Second at which it touches the ground. */
const DOWN = (() => {
  let [a, b] = [-4000, 0];
  for (let i = 0; i < 50; i++) {
    const c = (a + b) / 2;
    if (heightAt(c) > 0) a = c;
    else b = c;
  }
  return a;
})();
const PRESSES = 3;

/** Seconds in which the player's hand comes to the button. */
const REACHES = 0.28;
/** The far picture stands still for a moment before the light, in seconds. */
const ARRIVES = 1.1;

const VIEWS = {
  sent: { yaw: -58, horizon: -1.5, fov: 36, far: 46, x: 0.14, y: 0.12 },
  sentEnd: { yaw: -68, horizon: -1.5, fov: 34, far: 40, x: 0.08, y: 0.14 },
  grows: { yaw: 4, horizon: 0.72, fov: 34, far: 66, x: -0.42, y: -0.3 },
  growsEnd: { yaw: 8, horizon: 0.56, fov: 38, far: 74, x: -0.3, y: -0.14 },
  falls: { yaw: 6, horizon: 0.6, fov: 48, far: 52, x: -0.1, y: 0.02 },
  fallsEnd: { yaw: 14, horizon: 0.74, fov: 52, far: 150, x: 0, y: 0.04 },
  away: { yaw: 0, horizon: 0.7, fov: 27, far: 50, x: 0, y: 0 },
} satisfies Record<string, View>;

export class GoodbyeScene extends IceFilm<GoodbyeBeat> {
  readonly now: GoodbyeNow = { beat: 'sent', pressed: 0, signal: 1 };
  readonly #desk: Desk;
  readonly #flash: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #mine: boolean;
  #pressedAt: number;

  constructor(kit: WayKit, hand: LastHand, words: string) {
    super(kit, {
      moon: 'ganymede',
      ground: 'grooves',
      radius: GANYMEDE.radius,
      sun: SUN,
      jupiter: new Vector3(0.72, 0.16, -0.68).normalize(),
      // 69,911 km at 1,070,400 km.
      wide: 0.0653,
    });
    this.ice.place(0.5, 2.1, 0.3);
    this.#mine = hand === 'me';
    this.#desk = this.own(new Desk(this.scene.environment!, words, !this.#mine));
    const shots = line<GoodbyeBeat>(
      ['sent', 5.5],
      ['hears', 4],
      ['grows', 7],
      // First her face, which the page draws over the dark.
      ...(this.#mine ? [] : [['mina', 3.2] as const]),
      ['button', 6],
      ['falls', 5.5],
      ['flash', 3.6],
      ['stops', 4.5],
      ['silence', 5],
    );
    const start = shots.find(({ key }) => key === 'button')?.start ?? 0;
    this.#pressedAt = start + PRESSES;
    // Your own finger decides when. Mina decides by herself.
    this.reel.set(shots, this.#mine ? this.#pressedAt : Infinity);
    this.#flash = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        uniforms: { light: { value: 0 } },
        vertexShader:
          'varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform float light;
          varying vec2 at;
          void main() {
            float r = length(at);
            float glow = exp(-r * r * 90.0) * 1.5 + 0.16 * exp(-r * 7.0) * smoothstep(1.0, 0.5, r);
            gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * glow * light, 0.0);
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    );
    this.#flash.frustumCulled = false;
    this.#flash.visible = false;
    this.scene.add(this.#flash);
    this.ship.turnWings(0.4);
  }

  /** The player has pressed it. */
  press(): void {
    if (this.reel.seconds < this.#pressedAt) return;
    this.reel.set(this.reel.shots);
  }

  #view(beat: GoodbyeBeat, share: number): void {
    const { view } = this.sight;
    if (beat === 'sent') blend(view, VIEWS.sent, VIEWS.sentEnd, share * 0.55);
    else if (beat === 'hears') blend(view, VIEWS.sent, VIEWS.sentEnd, 0.55 + share * 0.45);
    else if (beat === 'grows') blend(view, VIEWS.grows, VIEWS.growsEnd, smooth(0, 1, share));
    else blend(view, VIEWS.falls, VIEWS.fallsEnd, share * share);
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { now, reel, camera } = this;
    const { shot, share } = reel.now();
    const beat = shot.key;
    const { seconds, clock } = reel;
    const flash = reel.find('flash')?.start ?? 0;
    now.beat = beat;
    // The player's hand has to reach it first.
    const down = this.#pressedAt + (this.#mine ? REACHES : 0);
    now.pressed = smooth(down, down + 0.16, seconds);
    now.signal = seconds < flash + ARRIVES ? 1 : 0;
    this.#flash.visible = false;
    screen.begin(gl, true);
    if (beat === 'mina') {
      gl.setClearAlpha(1);
      gl.clear();
      screen.end(gl);
      return;
    }
    if (beat === 'button') {
      const stays = seconds - (this.#pressedAt - PRESSES);
      // The player's own hand comes only when it is called. A child takes a breath first.
      const near = this.#mine
        ? smooth(0, REACHES, seconds - this.#pressedAt)
        : smooth(0.5, PRESSES - 0.2, stays);
      this.#desk.draw(gl, camera.aspect, share, near, now.pressed, clock);
      screen.end(gl);
      return;
    }
    if (beat === 'silence' || beat === 'stops' || beat === 'flash') {
      this.#far(gl, screen, seconds - flash);
      screen.end(gl);
      return;
    }
    let t = mix(-5200, -4700, share);
    if (beat === 'hears') t = mix(-4700, -4300, share);
    else if (beat === 'grows') t = DOWN + mix(-2100, -520, share ** 0.85);
    else if (beat === 'falls') t = DOWN - 150 * (1 - share) ** 1.35 - 3;
    const { x, y, vx, vy } = passAt(FALL, t);
    const high = Math.hypot(x, y) - GANYMEDE.radius;
    this.ice.set('near', 1 - smooth(500, 1900, high));
    this.ice.set('runs', beat === 'falls' ? 0.12 : 0);
    const over = -Math.atan2(x, y);
    const flies = Math.atan2(vy, vx);
    const { sight } = this;
    const home = beat === 'sent' || beat === 'hears';
    sight.x = x;
    sight.y = y;
    sight.lean = mix(flies, mix(over, flies, 0.5), 1 - smooth(100, 900, high));
    sight.home = home;
    this.#view(beat, share);
    sight.below = home ? 0.2 : smooth(6000, 200, high);
    sight.power = mix(2.5, 1.5, smooth(200, 3500, high));
    sight.ship = true;
    this.show(gl, screen);
    screen.end(gl);
  }

  /** From far away: the moon, one small light where the day ends, and then only the moon. */
  #far(gl: WebGLRenderer, screen: Screen, since: number): void {
    const { camera } = this;
    const away = 11500 + since * 40;
    this.ice.set('near', 0);
    this.ice.set('runs', 0);
    const { sight } = this;
    sight.x = -away * 0.86;
    sight.y = away * 0.51;
    sight.lean = 0;
    sight.home = sight.ship = false;
    blend(sight.view, VIEWS.away, VIEWS.away, 0);
    sight.below = 0;
    sight.power = 1.35;
    this.show(gl, screen);
    const after = since - ARRIVES;
    const light = after < 0 ? 0 : Math.exp(-after * 1.3) * smooth(0, 0.07, after);
    if (light < 0.004) return;
    // Right where it came down, in the last light of the day there.
    const one = this.#flash;
    const ground = passAt(FALL, DOWN);
    PLACE.set(ground.x + away * 0.86, ground.y - away * 0.51, 0)
      .normalize()
      .multiplyScalar(100);
    one.position.copy(PLACE);
    one.quaternion.copy(camera.quaternion);
    one.scale.setScalar(8 + 1.5 * after);
    const uniform = one.material.uniforms['light'];
    if (uniform) uniform.value = light;
    one.visible = true;
    this.ship.root.visible = false;
    gl.render(this.scene, camera);
    one.visible = false;
  }
}
const PLACE = new Vector3();
