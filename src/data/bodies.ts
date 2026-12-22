/** Physical constants. Kilometres, kilograms and seconds everywhere, unless a name says otherwise. */

export type BodyId = 'earth' | 'moon';

export interface Body {
  readonly id: BodyId;
  /** Gravitational parameter, km³/s². */
  readonly mu: number;
  /** km */
  readonly radius: number;
  /** A flight ends when the craft sinks to this height above the surface, km. */
  readonly endAltitude: number;
}

export const EARTH: Body = {
  id: 'earth',
  mu: 398600.4418,
  radius: 6378.137,
  endAltitude: 100,
};

export const MOON: Body = {
  id: 'moon',
  mu: 4902.8,
  radius: 1737.4,
  endAltitude: 0,
};

export const BODIES: Readonly<Record<BodyId, Body>> = { earth: EARTH, moon: MOON };

/** Distance between the centres of Earth and Moon, km. */
export const MOON_DISTANCE = 384400;
/** One trip of the Moon around Earth, s. */
export const MOON_PERIOD = 27.321661 * 86400;
/** Inside this distance from the Moon only the Moon pulls, km. */
export const MOON_SPHERE = MOON_DISTANCE * (MOON.mu / EARTH.mu) ** (2 / 5);

/** Standard gravity, m/s². Turns an engine's specific impulse into exhaust speed. */
export const STANDARD_GRAVITY = 9.80665;
