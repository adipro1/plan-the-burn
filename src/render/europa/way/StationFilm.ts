import type { Texture, WebGLRenderer } from 'three';
import type { ModuleKey } from '../../../data/company/orbital.ts';
import { meetText } from '../../../text/meet.ts';
import { loadSatellite } from '../../craft/Satellite.ts';
import type { Planet } from '../../land/Planet.ts';
import type { Screen } from '../../land/Screen.ts';
import { Puffs, spaceMirror } from '../../land/own/meet/effects.ts';
import { MeetKit } from '../../land/own/meet/kit.ts';
import { OrbitSky } from '../../land/own/orbital/OrbitSky.ts';
import { type Outside, buildOutside } from '../../land/own/orbital/Outside.ts';
import { PORTS } from '../../land/own/orbital/layout.ts';
import type { Shot } from '../../mars/voyage/Reel.ts';
import type { ShipOptions } from '../ship/model.ts';
import { WayFilm, type WayKit, wayKit } from './WayFilm.ts';

export interface StationKit extends WayKit {
  readonly station: MeetKit;
  readonly modules: readonly ModuleKey[];
  readonly mirror: Texture;
}
export async function stationKit(
  modules: readonly ModuleKey[],
  ...from: Parameters<typeof wayKit>
): Promise<StationKit> {
  const [kit, { folds }] = await Promise.all([wayKit(...from), loadSatellite()]);
  const [gl, { noise }] = from;
  const station = new MeetKit(folds, meetText.painted);
  return { ...kit, modules, station, mirror: spaceMirror(gl, noise) };
}

/** km over the ground, and what lies below: the Mediterranean in the morning. */
export const HIGH = 410;
const BELOW = { latitude: 38, longitude: 4 };

/** Everything that happens beside the own station, over the turning Earth. */
export abstract class StationFilm<Key extends string> extends WayFilm<Key, Shot<Key>> {
  protected readonly sky: OrbitSky;
  protected readonly station: Outside;
  protected readonly puffs = new Puffs();
  readonly #planet: Planet;

  protected constructor(kit: StationKit, options: ShipOptions) {
    super(kit, options);
    this.#planet = kit.planet;
    this.own(kit.station);
    this.scene.environment = this.own(kit.mirror);
    // The orbit has its own Sun, with sunrise and the light of the Earth.
    this.scene.remove(this.sun, this.sun.target, this.light);
    this.sky = this.own(new OrbitSky(this.scene, kit.station.halo, HIGH));
    this.station = buildOutside(kit.station, kit.modules, null, kit.livery.accent);
    const { ships, wing, windows } = this.station;
    ships.crew.position.x = PORTS.crew;
    ships.guest.visible = wing.bent.visible = false;
    for (const lamp of windows) lamp.set(0.9);
    this.scene.add(this.station.object, this.puffs.points);
    this.own(this.puffs.points.geometry);
    this.own(this.puffs.points.material);
  }

  /** The Earth and everything in front of it. The camera is set already. */
  protected show(
    gl: WebGLRenderer,
    screen: Screen,
    seconds: number,
    { sun, shade }: { sun: number; shade: readonly [x: number, y: number, z: number, r: number] },
  ): void {
    const { sky, reel } = this;
    sky.set(sun);
    sky.shade(...shade);
    this.puffs.light = 0.15 + 0.85 * sky.day;
    this.puffs.update(seconds, screen.drawn(true)[1]);
    this.station.beacon?.set(Math.sin(reel.clock * 2.4) > 0.9 ? 1 : 0);
    gl.toneMappingExposure = sky.exposure;
    screen.begin(gl, true);
    sky.drawPlanet(gl, this.#planet, this.camera, reel.clock * 0.0042, BELOW);
    gl.clearDepth();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, this.camera);
    screen.end(gl);
  }
}
