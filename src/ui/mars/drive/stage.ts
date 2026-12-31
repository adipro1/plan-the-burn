import type { Texture, WebGLRenderer } from 'three';
import type { Room } from '../../../render/land/LandStage.ts';
import type { Screen } from '../../../render/land/Screen.ts';

/** What the drive needs of a stage. `LandStage` is one, and so is the lab page. */
export interface DriveStage {
  readonly space: { readonly noise: Texture };
  host<T extends Room>(
    ready: (gl: WebGLRenderer, screen: Screen) => Promise<T | null>,
  ): Promise<T | null>;
  furnish<T>(load: (gl: WebGLRenderer, screen: Screen) => Promise<T>): Promise<T>;
}
