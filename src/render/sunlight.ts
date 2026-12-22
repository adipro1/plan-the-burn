import { Vector3 } from 'three';

/** From Earth to the Sun. The craft flies towards the day, and the far side of its orbit is night. */
export const SUN = new Vector3(-0.8, 0.42, -0.12).normalize();

/**
 * Sunlight and air, written once for everything that is drawn. Lengths are in scene units.
 *
 * Air is thin gas that scatters blue light more than red, plus a little haze near the ground
 * and ozone that takes out orange. That alone gives the blue line above the horizon, the red
 * band where the Sun sets and the pale veil over distant ground; nothing is painted on.
 */
export const SUNLIGHT = /* glsl */ `
  const float SURFACE = 6.371;
  const float SUN_POWER = 5.2;
  // How much light each layer scatters or swallows over its own thickness.
  const vec3 GAS = vec3(5.8, 13.5, 33.1) * 0.008;
  const float GAS_HEIGHT = 0.008;
  const float HAZE = 0.03;
  const float HAZE_HEIGHT = 0.0014;
  const vec3 OZONE = vec3(0.65, 1.88, 0.085) * 0.012;

  // How much air lies between a point and the Sun, in layers straight up. After C. Schueler.
  float airToSun(float height, float scale, float sunHeight) {
    float x = SURFACE / scale;
    float h = max(height, 0.0) / scale;
    float c = sqrt(1.5708 * (x + h));
    if (sunHeight >= 0.0) return c / ((c - 1.0) * sunHeight + 1.0) * exp(-h);
    float low = sqrt(max(1.0 - sunHeight * sunHeight, 1e-6)) * (x + h);
    float past = 2.0 * sqrt(1.5708 * low) * exp(min(x - low, 12.0));
    return past - c / (1.0 - (c - 1.0) * sunHeight) * exp(-h);
  }

  // The share of sunlight that reaches a point.
  vec3 sunlightAt(float height, float sunHeight) {
    float gas = airToSun(height, GAS_HEIGHT, sunHeight);
    float haze = airToSun(height, HAZE_HEIGHT, sunHeight);
    return exp(-min((GAS + OZONE) * gas + HAZE * 1.1 * haze, 60.0));
  }

  // Light that the air adds along a line of sight, and what is left of the light behind it.
  void addAir(vec3 from, vec3 ray, float near, float far, vec3 sun, out vec3 added, out vec3 left) {
    float stride = (far - near) / float(STEPS);
    float toSun = dot(ray, sun);
    float gasShape = 0.0597 * (1.0 + toSun * toSun);
    float hazeShape = 0.0455 / pow(max(1.5776 - 1.52 * toSun, 0.01), 1.5);
    vec3 thick = vec3(0.0);
    added = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 place = from + ray * (near + stride * (float(i) + 0.5));
      float size = length(place);
      float height = size - SURFACE;
      float gas = exp(-max(height, 0.0) / GAS_HEIGHT) * stride / GAS_HEIGHT;
      float haze = exp(-max(height, 0.0) / HAZE_HEIGHT) * stride / HAZE_HEIGHT;
      vec3 here = (GAS + OZONE) * gas + HAZE * 1.1 * haze;
      vec3 through = exp(-(thick + here * 0.5)) * sunlightAt(height, dot(place / size, sun));
      // The second part stands for light that is scattered more than once.
      added += through * (GAS * gas * (gasShape + 0.013) + HAZE * haze * hazeShape);
      thick += here;
    }
    added *= SUN_POWER * 3.1416;
    left = exp(-thick);
  }`;
