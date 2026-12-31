import type { Texture, WebGLRenderer } from 'three';
import type { DriveState } from '../../../game/company/mars/drive.ts';
import { LandStage } from '../../land/LandStage.ts';
import type { Screen } from '../../land/Screen.ts';
import type { Livery } from '../../rocket/looks.ts';
import { DriveScene, knownPhoto } from './DriveScene.ts';

interface Album {
  readonly space: { readonly noise: Texture };
  furnish<T>(load: (gl: WebGLRenderer, screen: Screen) => Promise<T>): Promise<T>;
}
let queue: Promise<unknown> = Promise.resolve();

/**
 * The picture that one order brought home, as the address of a small file. The scene on the screen
 * makes it. Without one, a scene is made for as long as it takes. Null when there is nothing to draw
 * with. Pictures are made one after the other and once only, so an album may ask for all of them.
 */
export function takePhoto(
  state: DriveState,
  leg: number,
  livery: Livery,
  stage: Album | null = LandStage.now,
): Promise<string | null> {
  const make = async (): Promise<string | null> => {
    const known = knownPhoto(state, leg);
    if (known && !DriveScene.live) return known;
    if (!stage || !state.legs[leg]) return (await known) ?? null;
    return stage.furnish(async (gl) => {
      const live = DriveScene.live;
      const here = live?.knows(state, leg) ? live : null;
      const scene = here ?? (await DriveScene.make(gl, stage.space.noise, livery, state));
      try {
        const photo = scene.photo(leg);
        void scene.develop(gl).catch(console.error);
        return await photo;
      } finally {
        if (!here) scene.dispose();
      }
    });
  };
  const photo = queue.then(make).catch((error: unknown) => {
    console.error(error);
    return null;
  });
  queue = photo;
  return photo;
}
