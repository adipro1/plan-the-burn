import { Vector3 } from 'three';
import { createRegolith } from '../moon/regolith.ts';

/** Sun, shadows and pattern of this ground. Apart from those of the Moon. */
export const ground = createRegolith();

export const air = {
  /** How bright the Sun is here: not half of what the Earth gets. */
  power: { value: 9 },
  /** m of the eye over the ground. */
  high: { value: 0 },
  /** How much of the ground is dark sand. */
  sand: { value: 0 },
  noise: { value: null as unknown },
  way: { value: new Vector3() },
};

/** m in which the dusty air gets thinner by a factor of 2.7. */
export const FADES = 11100;
/** How much light the dust swallows straight up. A clear day. */
const THICK = 0.6;

/**
 * The sky of Mars: dust, not gas. It is the colour of the ground, and around the Sun it is blue,
 * because fine dust throws only that light straight ahead.
 */
export const AIR = /* glsl */ `
  uniform float airHigh;
  uniform float airPower;
  // What the dust looks like in this direction.
  vec3 dustAt(vec3 ray, vec3 sun) {
    float c = dot(ray, sun);
    vec3 color = mix(vec3(0.66, 0.40, 0.225), vec3(0.82, 0.55, 0.345), 0.5 + 0.5 * c);
    color += vec3(0.40, 0.52, 0.72) * (0.55 * exp((c - 1.0) * 26.0) + 1.1 * exp((c - 1.0) * 160.0));
    return color * airPower * 0.088 * smoothstep(-0.12, 0.3, sun.y);
  }
  // How much of it lies between the eye and something that is so far away, m.
  float dustTo(float far, float rise) {
    float mean = exp(-max(airHigh, 0.0) / ${FADES.toFixed(1)});
    float climbs = far * rise / ${FADES.toFixed(1)};
    float along = abs(climbs) < 0.01 ? 1.0 : (1.0 - exp(-climbs)) / climbs;
    return 1.0 - exp(-far * mean * along * ${(THICK / FADES).toExponential(4)} * 1.25);
  }`;
export const airUniforms = { airHigh: air.high, airPower: air.power };
export const SKY_THICK = THICK;
