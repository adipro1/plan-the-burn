import { type Color, Vector3 } from 'three';

/**
 * Daylight worked out on the processor with the same air as in `../sunlight.ts`: gas that
 * scatters blue, a little haze, and ozone. The lamps of the scene get their colours from here.
 */
const SURFACE = 6.371;
export const SUN_POWER = 5.2;
const GAS = [5.8 * 0.008, 13.5 * 0.008, 33.1 * 0.008] as const;
const OZONE = [0.65 * 0.012, 1.88 * 0.012, 0.085 * 0.012] as const;
const GAS_HEIGHT = 0.008;
const HAZE = 0.03;
const HAZE_HEIGHT = 0.0014;
const TOP = 0.11;

type Light = [r: number, g: number, b: number];

function airToSun(height: number, scale: number, sunHeight: number): number {
  const x = SURFACE / scale;
  const h = Math.max(height, 0) / scale;
  const c = Math.sqrt(1.5708 * (x + h));
  if (sunHeight >= 0) return (c / ((c - 1) * sunHeight + 1)) * Math.exp(-h);
  const low = Math.sqrt(Math.max(1 - sunHeight * sunHeight, 1e-6)) * (x + h);
  const past = 2 * Math.sqrt(1.5708 * low) * Math.exp(Math.min(x - low, 12));
  return past - (c / (1 - (c - 1) * sunHeight)) * Math.exp(-h);
}

/** The share of sunlight that reaches a height (thousands of km). `sunHeight` is a sine. */
export function sunlightAt(height: number, sunHeight: number): Light {
  const gas = airToSun(height, GAS_HEIGHT, sunHeight);
  const haze = airToSun(height, HAZE_HEIGHT, sunHeight);
  const share = (i: 0 | 1 | 2) =>
    Math.exp(-Math.min((GAS[i] + OZONE[i]) * gas + HAZE * 1.1 * haze, 60));
  return [share(0), share(1), share(2)];
}

/** Light from the sky in one direction. `up` is the sine of its height, `toSun` the cosine to the Sun. */
function skyLight(up: number, toSun: number, sunHeight: number): Light {
  const steps = 12;
  const middle = -SURFACE * up;
  const far = middle + Math.sqrt((SURFACE + TOP) ** 2 - SURFACE ** 2 + middle * middle);
  const stride = far / steps;
  const gasShape = 0.0597 * (1 + toSun * toSun);
  const hazeShape = 0.0455 / Math.max(1.5776 - 1.52 * toSun, 0.01) ** 1.5;
  const thick: Light = [0, 0, 0];
  const added: Light = [0, 0, 0];
  for (let i = 0; i < steps; i++) {
    const t = stride * (i + 0.5);
    const height = Math.sqrt(SURFACE ** 2 + t * t + 2 * SURFACE * t * up) - SURFACE;
    const gas = (Math.exp(-height / GAS_HEIGHT) * stride) / GAS_HEIGHT;
    const haze = (Math.exp(-height / HAZE_HEIGHT) * stride) / HAZE_HEIGHT;
    const sun = sunlightAt(height, sunHeight);
    for (const c of [0, 1, 2] as const) {
      const here = (GAS[c] + OZONE[c]) * gas + HAZE * 1.1 * haze;
      const through = Math.exp(-(thick[c] + here * 0.5)) * sun[c];
      added[c] += through * (GAS[c] * gas * (gasShape + 0.013) + HAZE * haze * hazeShape);
      thick[c] += here;
    }
  }
  return added.map((v) => v * SUN_POWER * Math.PI) as Light;
}

/** What falls on level ground: straight from the Sun, and from the whole sky. */
export function daylight(sunHeight: number, sun: Color, sky: Color): void {
  const straight = sunlightAt(0.0001, sunHeight);
  const risen = Math.min(1, Math.max(0, (sunHeight + 0.01) / 0.03));
  sun.setRGB(straight[0], straight[1], straight[2]).multiplyScalar(SUN_POWER * Math.PI * risen);
  const total: Light = [0, 0, 0];
  let weight = 0;
  const level = Math.sqrt(1 - Math.min(sunHeight * sunHeight, 1));
  for (const up of [0.12, 0.35, 0.65, 0.92]) {
    for (let k = 0; k < 6; k++) {
      const side = Math.sqrt(1 - up * up) * Math.cos((k / 6) * Math.PI * 2);
      const light = skyLight(up, side * level + up * sunHeight, sunHeight);
      for (const c of [0, 1, 2] as const) total[c] += light[c] * up;
      weight += up;
    }
  }
  sky.setRGB(total[0], total[1], total[2]).multiplyScalar(Math.PI / weight);
  // The glow after sunset and the faint light of the night, as in the picture of the sky.
  const between = (low: number, high: number) => {
    const s = Math.min(1, Math.max(0, (sunHeight - low) / (high - low)));
    return s * s * (3 - 2 * s);
  };
  const dusk = between(-0.32, 0.02) * (1 - between(0, 0.25)) * Math.PI;
  const night = (1 - between(-0.1, 0.1)) * Math.PI;
  sky.r += 0.052 * dusk + 0.0075 * night;
  sky.g += 0.066 * dusk + 0.0145 * night;
  sky.b += 0.115 * dusk + 0.032 * night;
  // The Moon takes over once the last sunlight is gone. It is full, and stands over the sea.
  const moon = 1 - between(-0.22, -0.07);
  if (sunHeight < -0.05) sun.setRGB(0.42 * moon, 0.56 * moon, 0.86 * moon);
}

/** Where the Moon stands on every night: in the north-east, so that the sea glitters below it. */
const MOON = new Vector3(0.36, 0.5, -0.79).normalize();

/** What the light on the land comes from while the Sun is at this place. */
export const lightFrom = (sun: Vector3, target: Vector3): Vector3 =>
  target.copy(sun.y < -0.05 ? MOON : sun);

/** Eyes and cameras open up when it gets dark, but never so far that night looks like day. */
export function exposureAt(sunHeight: number): number {
  const day = Math.min(1, Math.max(0, (sunHeight + 0.08) / 0.45));
  return 0.5 + 1.7 * (1 - day) ** 2;
}

/** Direction to the Sun at an hour of the day. It rises over the sea in the east. */
export function sunAt(hour: number, target = new Vector3()): Vector3 {
  const angle = ((hour - 12) / 24) * 2 * Math.PI;
  const tilt = (12 * Math.PI) / 180;
  const latitude = (37 * Math.PI) / 180;
  const east = -Math.sin(angle) * Math.cos(tilt);
  const up =
    Math.sin(latitude) * Math.sin(tilt) + Math.cos(latitude) * Math.cos(tilt) * Math.cos(angle);
  const north =
    Math.cos(latitude) * Math.sin(tilt) - Math.sin(latitude) * Math.cos(tilt) * Math.cos(angle);
  return target.set(east, up, -north).normalize();
}
