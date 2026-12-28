import { loadSatellite } from '../../craft/Satellite.ts';
import type { LaunchView } from '../LaunchView.ts';
import type { World } from '../World.ts';
import { Film } from './Film.ts';
import { Firing } from './Firing.ts';
import { OwnPad } from './OwnPad.ts';
import { needsRoom, needsWideRoom } from './Pad.ts';
import { Road } from './Road.ts';

/**
 * Everything of an own rocket that is drawn on the land. It is loaded only when the first launch pad
 * is begun, so that nobody in chapter 1 waits for it.
 */
export interface Own {
  readonly pad: OwnPad;
  readonly film: Film;
  readonly road: Road;
  readonly firing: Firing;
  readonly needsRoom: typeof needsRoom;
  /** The same for the largest pad. */
  readonly needsWideRoom: typeof needsRoom;
}

export async function loadOwn(world: World, launch: LaunchView): Promise<Own> {
  const { smokePictures } = launch;
  if (!smokePictures) throw new Error('The land is not loaded yet.');
  const light = { sun: world.sunColor, sky: world.skyColor };
  const [pad, satellites] = await Promise.all([
    OwnPad.load(world.heightAt, smokePictures, light),
    loadSatellite(),
  ]);
  world.land.add(pad.group);
  const film = new Film(world, launch, pad, smokePictures, satellites);
  return {
    pad,
    film,
    road: new Road(world, launch, pad),
    firing: new Firing(world, launch, pad, smokePictures),
    needsRoom,
    needsWideRoom,
  };
}
