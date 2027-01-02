import { type PerspectiveCamera, Vector3 } from 'three';
import { mix, smooth } from '../../mars/voyage/Reel.ts';
import { aim } from './WayFilm.ts';

/** How a camera moves through a view: from one place to another, all in m. */
type Spot = readonly [x: number, y: number, z: number];
export interface Path {
  readonly eye: readonly [from: Spot, to: Spot];
  readonly look: readonly [from: Spot, to: Spot];
  readonly fov: readonly [from: number, to: number];
}
const EYE = new Vector3();
const LOOK = new Vector3();
const UP = new Vector3(0, 1, 0);
const between = (into: Vector3, [a, b]: readonly [Spot, Spot], s: number) =>
  into.set(mix(a[0], b[0], s), mix(a[1], b[1], s), mix(a[2], b[2], s));

/** `nods` moves what it looks at up and down, m, for a knock. */
export function follow(camera: PerspectiveCamera, path: Path, share: number, nods = 0): void {
  // Nearly even, and soft at both ends, so that no view begins or ends with a jerk.
  const s = mix(share, smooth(0, 1, share), 0.7);
  between(EYE, path.eye, s);
  between(LOOK, path.look, s);
  LOOK.y += nods;
  aim(camera, EYE, LOOK, UP, mix(path.fov[0], path.fov[1], s));
}
