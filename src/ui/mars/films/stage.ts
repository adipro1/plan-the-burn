import type { Texture, WebGLRenderer } from 'three';
import type { Room } from '../../../render/land/LandStage.ts';
import type { Screen } from '../../../render/land/Screen.ts';

/** What the films of Mars need. `LandStage` is one, and so is the lab page. */
export interface FilmStage {
  readonly space: { readonly noise: Texture };
  host<T extends Room>(
    ready: (gl: WebGLRenderer, screen: Screen) => Promise<T | null>,
  ): Promise<T | null>;
}
