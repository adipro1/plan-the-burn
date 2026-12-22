/** The height over which air thins out to about a third, km. */
export const AIR = 8;

export const SKY_VERTEX = /* glsl */ `
  uniform mat3 view;
  uniform vec2 lens;
  varying vec3 ray;
  void main() {
    ray = view * vec3(position.xy * lens, -1.0);
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }`;

/**
 * The sky, the sea and the clouds from any height between the ground and space. For every
 * point of the picture it measures how much air lies in that direction, so the sky darkens
 * and the horizon bends by themselves as the rocket climbs. Lengths are in km.
 */
export const SKY_FRAGMENT = /* glsl */ `
  uniform float height;
  uniform float time;
  uniform float travelled;
  uniform vec3 sun;
  varying vec3 ray;

  const float EARTH = 6371.0;
  const float AIR = 8.0;
  const float CLOUDS = 2.6;
  /** Air towards the horizon, compared with straight up. */
  const float SLANT = 38.0;
  /** How strongly air scatters red, green and blue, per km. */
  const vec3 SCATTER = vec3(0.0062, 0.0142, 0.0331);

  float hash(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1130));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x * 1.7);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float layers(vec2 p) {
    float sum = 0.0;
    float size = 0.5;
    for (int i = 0; i < 6; i++) {
      sum += size * noise(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
      size *= 0.5;
    }
    return sum;
  }

  /** Distance to a shell this far below the eye, or -1. */
  float reach(float below, float slope) {
    float b = (EARTH + height) * slope;
    float c = 2.0 * (EARTH + height) * below - below * below;
    float inside = b * b - c;
    if (inside < 0.0) return -1.0;
    // From below, a shell is only seen where the ground is not in the way.
    if (below < 0.0) return b > 0.0 ? -b + sqrt(inside) : -1.0;
    return b < 0.0 ? c / (-b + sqrt(inside)) : -1.0;
  }

  /** Average thickness of the air between two heights. */
  float airBetween(float low, float high) {
    float gap = max(high - low, 0.001);
    return AIR * (exp(-low / AIR) - exp(-high / AIR)) / gap;
  }

  void main() {
    vec3 d = normalize(ray);
    float slope = d.y;
    float ground = reach(height, slope);
    float here = exp(-height / AIR);
    float towards = max(dot(d, sun), 0.0);

    // How much air this line of sight passes through.
    float air;
    if (ground > 0.0) {
      air = ground * airBetween(0.0, height);
    } else {
      float slant = AIR / (abs(slope) + 1.0 / SLANT * exp(-abs(slope) * 12.0));
      if (slope >= 0.0) {
        air = slant * here;
      } else {
        float b = (EARTH + height) * slope;
        float lowest = height - b * b / (2.0 * (EARTH + height));
        air = 2.0 * AIR * SLANT * exp(-max(lowest, 0.0) / AIR) - slant * here;
      }
    }
    vec3 through = exp(-SCATTER * air);
    // A low sun: warm near the horizon on its side, clean light higher up.
    float low = exp(-height / 14.0);
    vec3 sunlight = mix(vec3(1.0, 0.97, 0.93), vec3(1.0, 0.78, 0.58), low * (0.35 + 0.65 * towards));
    vec3 color = (1.0 - through) * sunlight * mix(0.55, 0.75, towards);

    vec3 behind = vec3(0.0);
    if (ground > 0.0) {
      vec2 place = d.xz * ground + vec2(travelled, 0.0);
      // The coast runs past the pad, with sea beyond it.
      float coast = place.x * 0.25 - place.y * 0.6 - 1.2 + (layers(place * 0.35) - 0.5) * 3.0;
      coast += (layers(place * 0.012 + 5.0) - 0.42) * 0.9 * length(place);
      float sea = smoothstep(-0.05, 0.05, coast);
      float grain = layers(place * 6.0);
      vec3 land = mix(vec3(0.05, 0.062, 0.035), vec3(0.15, 0.13, 0.085), grain);
      vec3 water = vec3(0.004, 0.018, 0.042);
      vec3 bounce = reflect(d, vec3(0.0, 1.0, 0.0));
      water += vec3(1.0, 0.75, 0.5) * pow(max(dot(bounce, sun), 0.0), 60.0) * 0.3;
      behind = mix(land, water, sea);
    } else {
      // The Sun itself, and stars once the sky is dark enough.
      behind += vec3(1.0, 0.9, 0.75) * (smoothstep(0.9994, 0.9998, towards) * 6.0 + pow(towards, 600.0) * 0.7);
    }

    float layer = reach(height - CLOUDS, slope);
    if (layer > 0.0 && layer < 1600.0) {
      vec2 place = d.xz * layer + vec2(travelled, 0.0);
      float shape = layers(place * 0.045 + 3.1);
      shape = mix(shape, layers(place * 0.3), 0.32);
      float cloud = smoothstep(0.47, 0.72, shape);
      cloud *= 1.0 - smoothstep(500.0, 1600.0, layer);
      vec3 white = mix(vec3(0.5, 0.52, 0.58), vec3(1.0, 0.93, 0.86), smoothstep(0.45, 0.85, shape));
      behind = mix(behind, white * 0.85, cloud * 0.9);
      color *= mix(1.0, 0.65, cloud * step(height, CLOUDS) * 0.3);
    }
    color += behind * through;

    // Flying through the cloud layer.
    float fog = exp(-pow((height - CLOUDS) / 0.55, 2.0));
    color = mix(color, vec3(0.82, 0.8, 0.8), fog * 0.85);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;
