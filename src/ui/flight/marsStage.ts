import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import { ChipClock, FrameMeter, Governor, STEPS } from '../../render/land/FrameMeter.ts';
import { Screen } from '../../render/land/Screen.ts';
import { MarsScene } from '../../render/mars/MarsScene.ts';
import { createNoise } from '../../render/noise.ts';
import { liveryOf } from '../../render/rocket/livery.ts';

/** Draws the landing on a page of its own, as sharp as this laptop can do it without stuttering. */
export class MarsStage {
  readonly scene: MarsScene;
  readonly gl: WebGLRenderer;
  readonly screen: Screen;
  readonly meter = new FrameMeter();
  readonly #chip: ChipClock;
  readonly #governor = new Governor(3);
  #last = 0;

  private constructor(gl: WebGLRenderer, screen: Screen, scene: MarsScene) {
    this.gl = gl;
    this.screen = screen;
    this.scene = scene;
    this.#chip = new ChipClock(gl.getContext() as WebGL2RenderingContext);
    this.#governor.step = 3;
    window.addEventListener('resize', () => this.#fit());
  }

  static async open(canvas: HTMLCanvasElement): Promise<MarsStage> {
    const gl = new WebGLRenderer({
      canvas,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    gl.toneMapping = ACESFilmicToneMapping;
    gl.autoClear = false;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    gl.info.autoReset = false;
    const screen = new Screen();
    const scene = await MarsScene.make(gl, createNoise(), liveryOf({ name: 'Mission Horizon' }));
    const stage = new MarsStage(gl, screen, scene);
    stage.#fit();
    scene.rehearse(gl, screen);
    return stage;
  }

  #fit(): void {
    const { clientWidth, clientHeight } = this.gl.domElement;
    const sharp = devicePixelRatio;
    const { screen: share, space } = STEPS[this.#governor.step] ?? STEPS[2];
    this.screen.resize(this.gl, clientWidth * sharp, clientHeight * sharp, share, space);
  }

  /** One picture. */
  paint(seconds: number): void {
    const { clientWidth, clientHeight } = this.gl.domElement;
    this.gl.info.reset();
    this.scene.draw(this.gl, this.screen, seconds, clientWidth, clientHeight);
  }

  run(): void {
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      const ms = now - this.#last;
      this.#last = now;
      if (this.scene.frozen || document.hidden) return;
      this.meter.add(ms, this.scene.now.beat);
      if (ms < 1000 && this.#governor.add(ms, 0, STEPS.length - 1, this.#chip.ms)) this.#fit();
      this.#chip.begin();
      this.paint(Math.min(0.1, ms / 1000));
      this.#chip.end();
    };
    requestAnimationFrame(tick);
  }

  /** For a report: what was measured, and on what. */
  numbers(): string[] {
    const { width, height } = this.screen;
    const context = this.gl.getContext();
    const info = context.getExtension('WEBGL_debug_renderer_info');
    const chip: unknown = info ? context.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    const { average = 0, slowest = 0 } = this.meter.result() ?? {};
    return [
      'Mars landing trial',
      `Pictures a second: ${average.toFixed(1)}, slowest ${slowest.toFixed(1)}`,
      `Detail: step ${String(this.#governor.step + 1)} of ${String(STEPS.length)}`,
      `Screen: ${String(width)} x ${String(height)}`,
      `Graphics chip: ${String(chip)}, ${this.#chip.ms.toFixed(1)} ms a picture`,
      ...this.meter
        .worst()
        .map(
          ({ view, late, longest }) =>
            `${view}: ${String(late)} late, longest ${String(Math.round(longest))} ms`,
        ),
    ];
  }
}
