import { Vector3, type WebGLRenderer } from 'three';
import type { Screen } from '../../land/Screen.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { type StationKit, StationFilm } from './StationFilm.ts';
import { type Path, follow } from './shots.ts';

/** The two halves come together in the morning light, and the second wing sticks halfway. */
export type MeetBeat = 'dawn' | 'near' | 'contact' | 'first' | 'second' | 'stuck';
export interface MeetNow {
  beat: MeetBeat;
  /** m between the two halves. */
  gap: number;
  /** Whether a wing moves now, 0 to 1. */
  moves: number;
  jams: boolean;
}
const SHOTS = line<MeetBeat>(
  ['dawn', 5.6],
  ['near', 5.4],
  ['contact', 3.8],
  ['first', 5],
  ['second', 3.4],
  ['stuck', 3.4],
);
/** Where the second wing stops. */
export const STUCK = 0.5;
/** For each view: the way of the camera, and the ball that gets fine shadows. */
const VIEWS: Readonly<
  Record<MeetBeat, Path & { readonly shade: readonly [number, number, number, number] }>
> = {
  dawn: {
    eye: [
      [-35, 7.5, 27],
      [-29, 5.5, 24],
    ],
    look: [
      [14, -1.5, -4],
      [12, -1, -3],
    ],
    fov: [44, 42],
    shade: [8, 0, 0, 30],
  },
  near: {
    eye: [
      [-9.5, 7.5, 12.5],
      [-11, 6.2, 9.5],
    ],
    look: [
      [3, -0.6, 0],
      [-1.5, -0.3, 0],
    ],
    fov: [46, 42],
    shade: [2, 0, 0, 14],
  },
  contact: {
    eye: [
      [-7.6, 3.5, 3.9],
      [-7, 3.2, 3.3],
    ],
    look: [
      [-2.5, 0.1, 0],
      [-2.7, 0.1, 0],
    ],
    fov: [42, 40],
    shade: [-3, 0, 0, 5.5],
  },
  first: {
    eye: [
      [15, 6.5, 15],
      [19, 8, 19],
    ],
    look: [
      [-1.5, 0, 5],
      [-2.5, -0.5, 6.5],
    ],
    fov: [44, 46],
    shade: [-2, 0, 6, 20],
  },
  second: {
    eye: [
      [12, 7.2, -18],
      [10.4, 5.8, -16.5],
    ],
    look: [
      [-1.5, 0.2, -5],
      [-1, 0.4, -5.6],
    ],
    fov: [46, 44],
    shade: [-2, 0, -6, 18],
  },
  stuck: {
    eye: [
      [6.8, 3.9, -12.6],
      [5.8, 3.3, -11.8],
    ],
    look: [
      [-0.3, 0.9, -7.2],
      [-0.3, 0.9, -7.4],
    ],
    fov: [42, 38],
    shade: [-1, 0, -7, 12],
  },
};

export class MeetScene extends StationFilm<MeetBeat> {
  readonly now: MeetNow = { beat: 'dawn', gap: 30, moves: 0, jams: false };
  #puffed = 0;

  constructor(kit: StationKit) {
    super(kit, { tank: true, wing: 0, antenna: false });
    this.station.object.position.set(20, 7, -46);
    this.station.object.rotation.y = 0.35;
    this.reel.set(SHOTS);
  }

  protected paint(gl: WebGLRenderer, screen: Screen, seconds: number): void {
    const { shot, share, since } = this.reel.now();
    const beat = shot.key;
    const { ship, reel } = this;
    let gap = 0;
    if (beat === 'dawn') gap = mix(34, 21, share);
    if (beat === 'near') gap = mix(9, 1.5, smooth(-0.3, 1, share));
    if (beat === 'contact') gap = 0.85 * (1 - smooth(0, 1.5, since));
    // The tank waits, and the ship comes to it.
    ship.root.position.set(gap, 0, 0);
    ship.tank?.position.set(-gap, 0, 0);
    const late = beat === 'second' || beat === 'stuck';
    ship.setFirst(beat === 'first' ? smooth(0.04, 0.82, share) : late ? 1 : 0);
    const opens = smooth(0.05, 0.86, share);
    ship.setWing(beat === 'second' ? opens * STUCK : beat === 'stuck' ? STUCK : 0);
    // It hits the end of its way and swings a little, as a long thing does.
    const jammed = beat === 'second' ? (share - 0.86) * shot.lasts : since + 0.48;
    const jams = late && jammed > 0;
    const swings = jams ? 0.02 * Math.exp(-jammed * 1.5) * Math.sin(jammed * 11) : 0;
    const knock =
      beat === 'contact' && since > 1.5
        ? 0.03 * Math.exp(-(since - 1.5) * 4) * Math.sin(since * 21)
        : 0;
    ship.shake(swings);
    ship.update(reel.clock);
    const moves =
      (beat === 'first' && share > 0.04 && share < 0.82) || (beat === 'second' && share < 0.86);
    Object.assign(this.now, { beat, gap, jams, moves: moves ? 1 : 0 });
    this.#puff(gap, beat, seconds);
    const view = VIEWS[beat];
    follow(this.camera, view, share, knock + swings);
    // The Sun rises while the two meet.
    const sun = mix(-0.375, 0.34, Math.min(1, reel.seconds / reel.lasts) ** 0.6);
    this.show(gl, screen, seconds, { sun, shade: view.shade });
  }

  /** Cold gas from the corners, which brakes the ship in front of the tank. */
  #puff(gap: number, beat: MeetBeat, seconds: number): void {
    this.#puffed -= seconds;
    if (this.#puffed > 0 || seconds === 0 || (beat !== 'dawn' && beat !== 'near')) return;
    this.#puffed = beat === 'near' ? 1.1 : 1.9;
    for (const y of [-1, 1])
      for (const z of [-1, 1]) this.puffs.jet(FROM.set(gap - 2.55, y, z), BACK, 0.9);
  }
}
const FROM = new Vector3();
const BACK = new Vector3(-1, 0, 0);
