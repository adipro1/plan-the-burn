import type { WebGLRenderer } from 'three';
import type { Room } from '../../render/land/LandStage.ts';
import type { Screen } from '../../render/land/Screen.ts';
import type { Space } from '../../render/land/own/orbital/StationRoom.ts';

/** What the scenes in orbit need. `LandStage` is one, and so is the lab page. */
export interface OrbitStage {
  readonly space: Space;
  host<T extends Room>(
    ready: (gl: WebGLRenderer, screen: Screen) => Promise<T | null>,
  ): Promise<T | null>;
}
