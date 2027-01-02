import type { Texture } from 'three';
import type { Planet } from '../../../render/land/Planet.ts';
import type { FilmStage } from '../../mars/films/stage.ts';

/** What the films of the way need. `LandStage` is one, and so is the lab page. */
export interface WayStage extends FilmStage {
  readonly space: { readonly noise: Texture; readonly planet: Planet };
}
