import { SUNLIGHT } from './sunlight.ts';

/** Height of the drawn air, scene units. Above it there is too little to see. */
export const AIR_TOP = 0.11;

export const GROUND_VERTEX = /* glsl */ `
  varying vec2 mapPlace;
  varying vec3 place;
  varying vec3 east;
  varying vec3 north;
  void main() {
    mapPlace = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    place = world.xyz;
    vec3 up = normalize(position);
    vec3 e = normalize(vec3(up.z, 0.0, -up.x) + vec3(1e-6, 0.0, 0.0));
    east = mat3(modelMatrix) * e;
    north = mat3(modelMatrix) * cross(up, e);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

export const GROUND_FRAGMENT = /* glsl */ `
  #define STEPS 7
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D cloudMap;
  uniform sampler2D europeMap;
  uniform sampler2D atlanticMap;
  uniform sampler2D stormMap;
  uniform sampler2D noiseMap;
  uniform float loaded;
  uniform float sharp;
  uniform float cloudDrift;
  uniform vec3 sun;
  varying vec2 mapPlace;
  varying vec3 place;
  varying vec3 east;
  varying vec3 north;
  ${SUNLIGHT}

  // West, south, and the size to the east and north, degrees.
  const vec4 EUROPE = vec4(-12.0, 44.0, 52.0, 28.0);
  const vec4 STORM = vec4(13.5, 49.0, 24.0, 13.0);
  const vec4 ATLANTIC = vec4(-16.0, 47.4, 12.8, 10.0);

  // Cloud cover, 0 to 1. The satellite picture says where, the noise gives it a crisp, torn edge.
  float cover(vec2 at, float fine) {
    float map = texture2D(cloudMap, at).r;
    float cells = texture2D(noiseMap, at * vec2(46.0, 23.0)).r * 0.6
      + mix(0.5, texture2D(noiseMap, at * vec2(190.0, 95.0) + 0.37).g, 0.35 + 0.65 * fine) * 0.4;
    float grain = texture2D(noiseMap, at * vec2(760.0, 380.0)).b;
    float wisps = texture2D(noiseMap, at * vec2(17.0, 11.0) + cells * 0.045).a;
    float shape = (cells - 0.5) * 0.7 + (wisps - 0.5) * 0.45 + (grain - 0.5) * 0.34 * fine;
    float thick = map + shape * smoothstep(0.02, 0.25, map) * (1.15 - 0.5 * map);
    return 0.35 * smoothstep(0.10, 0.45, thick) + 0.65 * smoothstep(0.34, 0.80, thick);
  }

  // The same without the fine detail, for soft shadows.
  float shade(vec2 at) {
    float map = texture2D(cloudMap, at).r;
    float cells = texture2D(noiseMap, at * vec2(46.0, 23.0)).r;
    float thick = map + (cells - 0.5) * 0.5 * smoothstep(0.02, 0.25, map) * (1.15 - 0.5 * map);
    return 0.35 * smoothstep(0.10, 0.45, thick) + 0.65 * smoothstep(0.34, 0.80, thick);
  }

  void main() {
    vec3 up = normalize(place);
    vec3 toEye = cameraPosition - place;
    float away = length(toEye);
    vec3 view = toEye / away;
    float height = dot(up, sun);
    float facing = max(dot(up, view), 0.0);

    vec2 degrees = vec2(mapPlace.x * 360.0 - 180.0, mapPlace.y * 180.0 - 90.0);
    vec3 ground = texture2D(dayMap, mapPlace).rgb;
    vec2 e = (degrees - EUROPE.xy) / EUROPE.zw;
    vec2 edge = min(e, 1.0 - e);
    float near = smoothstep(0.0, 0.08, min(edge.x, edge.y)) * sharp;
    if (near > 0.0) ground = mix(ground, texture2D(europeMap, e).rgb, near);

    float water = smoothstep(0.0, 0.03, ground.b - ground.r * 1.05) * (1.0 - smoothstep(0.12, 0.25, ground.r));
    // The map paints the sea floor. From space the open sea is a dark, even blue.
    // Bright deserts would burn out next to dark sea.
    ground *= 0.92 / (1.0 + 0.75 * dot(ground, vec3(0.333)));
    ground = mix(ground * 1.12, vec3(0.009, 0.026, 0.058) + ground * 0.12, water * 0.9);

    // Clouds float 6 km up, so they shift against the ground and throw a shadow.
    vec2 cloudPlace = mapPlace + vec2(cloudDrift, 0.0);
    float fine = 1.0 - smoothstep(1.5, 9.0, away);
    vec2 metres = 1.0 / vec2(40.03 * max(cos(radians(degrees.y)), 0.05), 20.015);
    vec2 slant = vec2(dot(view, east), dot(view, north)) / max(facing, 0.2) * 0.006 * metres;
    vec2 lean = vec2(dot(sun, east), dot(sun, north)) / max(height, 0.16) * 0.006 * metres;
    float cloud = cover(cloudPlace + slant, fine) * loaded;
    // Where the Sun does not shine, shadows and relief cannot be seen, so they cost nothing there.
    float shadow = 0.0, towards = cloud;
    if (height > -0.09) {
      shadow = shade(cloudPlace + lean) * loaded;
      // Light from the side: the flank that faces the Sun is brighter.
      towards = cover(cloudPlace + slant + normalize(lean + 1e-9) * mix(0.0016, 0.0004, fine) * vec2(0.5, 1.0), fine);
    }
    float relief = clamp(0.5 + (cloud - towards) * 0.9, 0.0, 1.0);

    // The Sun is a disc and the air bends its light, so it fades out softly and red.
    vec3 light = sunlightAt(0.001, height) * (max(height, 0.0) + 0.03 * smoothstep(-0.05, 0.06, height)) * SUN_POWER;
    // The sky lights the ground too, and goes on for a while after sunset.
    vec3 skylight = vec3(0.10, 0.17, 0.30) * SUN_POWER * 0.42 * smoothstep(-0.14, 0.35, height);
    vec3 color = ground * (light * (1.0 - shadow * 0.65) + skylight);

    // The Sun mirrored in the sea: a wide, broken glint, and a stronger one at low angles.
    vec3 between = normalize(sun + view);
    float ripple = texture2D(noiseMap, mapPlace * vec2(300.0, 150.0)).g;
    float smoothSea = max(dot(up, between), 0.0);
    float glint = exp((smoothSea - 1.0) * mix(90.0, 190.0, ripple)) * 0.55 + exp((smoothSea - 1.0) * 900.0) * 1.2;
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(view, between), 0.0), 5.0);
    color += light * glint * fresnel * water * (1.0 - shadow) * 1.9;

    vec3 top = vec3(0.62, 0.625, 0.63) * (light * mix(0.42, 1.12, relief) + skylight * 1.1);
    color = mix(color, top, cloud * 0.95);

    // A storm from another photo, over the ground that lies below the burn.
    vec2 s = (degrees - STORM.xy) / STORM.zw;
    if (sharp > 0.0 && s.x > 0.0 && s.y > 0.0 && s.x < 1.0 && s.y < 1.0) {
      float storm = texture2D(stormMap, s).r;
      vec2 sunwards = lean * vec2(360.0, 180.0) / STORM.zw;
      float under = texture2D(stormMap, s + sunwards).r;
      float bank = texture2D(stormMap, s + sunwards * 4.0, 3.0).r;
      color *= 1.0 - 0.5 * smoothstep(0.1, 0.6, under) * sharp;
      vec3 lit = vec3(0.4) * (light * mix(0.12, 1.15, storm * storm) * (1.0 + (storm - under) * 1.4 + (storm - bank) * 0.9) + skylight);
      color = mix(color, max(lit, 0.0), smoothstep(0.08, 0.75, storm) * 0.94 * sharp);
    }

    // The photo of real clouds off Ireland, where the first flight begins.
    vec2 a = (degrees - ATLANTIC.xy) / ATLANTIC.zw;
    if (sharp > 0.0 && a.x > 0.0 && a.y > 0.0 && a.x < 1.0 && a.y < 1.0) {
      vec4 photo = texture2D(atlanticMap, a);
      color = mix(color, photo.rgb * photo.rgb * 0.25 + photo.rgb * 0.75 * (light + skylight) * 1.15, photo.a * sharp);
    }

    float dark = 1.0 - smoothstep(-0.16, 0.02, height);
    if (dark > 0.0) {
      float cities = texture2D(nightMap, mapPlace).r * loaded;
      // Big cities break up into streets and quarters instead of one white patch.
      float streets = texture2D(noiseMap, mapPlace * vec2(900.0, 450.0)).g * 0.6 + texture2D(noiseMap, mapPlace * vec2(2300.0, 1150.0)).r * 0.6;
      float lamps = cities * cities * mix(1.0, 0.5 + 1.1 * smoothstep(0.42, 0.85, streets), smoothstep(0.1, 0.4, cities) * (1.0 - smoothstep(0.6, 0.95, cities)));
      color += vec3(1.0, 0.62, 0.30) * min(lamps, 0.8) * dark * 2.6 * (1.0 - cloud * 0.75);
    }
    // Starlight and the glow of the air keep the night side from being a hole.
    color += (ground * 0.3 + cloud * 0.10 + vec3(0.012, 0.02, 0.034)) * 0.12;

    // Where the line of sight enters the air.
    vec3 ray = -view;
    float middle = dot(-cameraPosition, ray);
    float shell = SURFACE + ${AIR_TOP};
    float inside = shell * shell - (dot(cameraPosition, cameraPosition) - middle * middle);
    float start = max(middle - sqrt(max(inside, 0.0)), 0.0);
    vec3 added, left;
    addAir(cameraPosition, ray, start, away, sun, added, left);
    gl_FragColor = vec4(color * mix(left, vec3(1.0), 0.18) + added * 0.8, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export const AIR_VERTEX = /* glsl */ `
  varying vec3 place;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    place = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/** The air beside the planet, seen edge on. */
export const AIR_FRAGMENT = /* glsl */ `
  #define STEPS 14
  uniform vec3 sun;
  varying vec3 place;
  ${SUNLIGHT}
  void main() {
    vec3 ray = normalize(place - cameraPosition);
    float middle = dot(-cameraPosition, ray);
    float closest = dot(cameraPosition, cameraPosition) - middle * middle;
    float shell = SURFACE + ${AIR_TOP};
    float half_ = sqrt(max(shell * shell - closest, 0.0));
    // The ground covers everything behind it, but nobody who looks up sees ground.
    float floor_ = middle > 0.0 ? SURFACE * SURFACE - closest : -1.0;
    float far = floor_ > 0.0 ? middle - sqrt(floor_) : middle + half_;
    float near = max(middle - half_, 0.0);
    vec3 added, left;
    addAir(cameraPosition, ray, near, max(far, near), sun, added, left);
    // The faint green glow that the air has at night, about 95 km up.
    float low = sqrt(max(closest, 0.0)) - SURFACE;
    added += vec3(0.10, 0.20, 0.13) * 0.035 * exp(-pow((low - 0.09) / 0.008, 2.0));
    float soft = smoothstep(0.0, 0.012, SURFACE + ${AIR_TOP} - sqrt(max(closest, 0.0)));
    gl_FragColor = vec4(added * soft, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
