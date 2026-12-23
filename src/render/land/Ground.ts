import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  RGBAFormat,
  RingGeometry,
  ShaderMaterial,
  type Texture,
  Vector4,
} from 'three';
import { LAND, POLES } from '../../data/land.ts';
import { SKY_LOOKUP, STAIN_WIDTH, makeOutdoor, outdoor } from './outdoor.ts';

const STAIN = 256;

/** Where buildings hide the sky from the ground, and where the lamps shine at night. */
function groundLight(): DataTexture {
  const data = new Uint8Array(STAIN * STAIN * 4);
  const boxes = [
    [LAND.hall[0], LAND.hall[1], 11, 15, 8.6],
    [LAND.office[0] + 0.7, LAND.office[1], 9.6, 5, 5.5],
  ] as const;
  for (let j = 0; j < STAIN; j++) {
    for (let i = 0; i < STAIN; i++) {
      const x = ((i + 0.5) / STAIN - 0.5) * STAIN_WIDTH;
      const z = ((j + 0.5) / STAIN - 0.5) * STAIN_WIDTH;
      let open = 1;
      for (const [cx, cz, w, d, h] of boxes) {
        const away = Math.hypot(
          Math.max(Math.abs(x - cx) - w, 0),
          Math.max(Math.abs(z - cz) - d, 0),
        );
        open *= 1 - 0.55 * Math.exp((-away / h) * 1.9);
      }
      let lamps = 0;
      const shine = (px: number, pz: number, high: number, power: number) => {
        const far2 = (x - px) ** 2 + (z - pz) ** 2 + high * high;
        lamps += (power * high ** 2) / far2 ** 2;
      };
      for (const [px, pz, side] of POLES) shine(px + side * 1.5, pz, 7, 46);
      for (const dx of [-8.5, 0, 8.5]) shine(LAND.hall[0] + dx, LAND.hall[1] + 16.2, 8, 40);
      shine(LAND.office[0] - 4.4, LAND.office[1] + 5.8, 3.5, 10);
      shine(LAND.office[0] + 4, LAND.office[1] + 5.8, 3.5, 10);
      // Light that falls out through the great door.
      const out = z - (LAND.hall[1] + 15);
      const wide = 6 + Math.max(out, 0) * 0.55;
      const spill =
        out > -1
          ? Math.exp(-Math.max(out, 0) / 7) *
            Math.min(1, Math.max(0, wide - Math.abs(x - LAND.hall[0])) / 3)
          : 0;
      const k = (j * STAIN + i) * 4;
      data[k] = open * 255;
      data[k + 1] = Math.min(255, Math.sqrt(lamps) * 255);
      data[k + 2] = spill * 255;
      data[k + 3] = 255;
    }
  }
  const texture = new DataTexture(data, STAIN, STAIN, RGBAFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Reads the grid that `land/ground.py` made: places, then slopes. */
function readGrid(buffer: ArrayBuffer): BufferGeometry {
  const n = new Uint32Array(buffer, 0, 1)[0] ?? 0;
  const count = n * n;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(buffer, 4, count * 3), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Int8Array(buffer, 4 + count * 12, count * 4), 4, true),
  );
  const index = new Uint32Array((n - 1) * (n - 1) * 6);
  let k = 0;
  const heights = geometry.getAttribute('position');
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      const corners = [a, a + 1, a + n, a + n + 1] as const;
      // Ground deep under the sea is never seen.
      if (corners.every((c) => heights.getY(c) < -10)) continue;
      index.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], k);
      k += 6;
    }
  }
  geometry.setIndex(new BufferAttribute(index.slice(0, k), 1));
  geometry.computeBoundingSphere();
  return geometry;
}

const GROUND_HEAD = /* glsl */ `
  uniform sampler2D nearMap;
  uniform sampler2D islandMap;
  uniform vec4 maps;`;

const GROUND_COLOR = /* glsl */ `
  vec2 nearPlace = onLand.xz / ${LAND.near.toFixed(1)} + 0.5;
  vec2 farPlace = (onLand.xz - maps.xy) / maps.z + 0.5;
  vec4 island = texture2D(islandMap, farPlace);
  float eyeAway = distance(onLand, cameraPosition);
  vec2 rim = min(nearPlace, 1.0 - nearPlace);
  float close = smoothstep(0.0, 0.06, min(rim.x, rim.y));
  float grassy = smoothstep(0.55, 0.95, island.a);
  vec3 earth = island.rgb;
  if (close > 0.0) {
    vec4 near = texture2D(nearMap, nearPlace);
    earth = mix(earth, near.rgb, close);
    grassy = mix(grassy, near.a, close);
  }
  // Fine structure that the big pictures are too coarse for.
  float clear = exp(-eyeAway / 420.0);
  vec4 fine = texture2D(detailMap, onLand.xz / 7.3);
  vec4 wide = texture2D(detailMap, onLand.xz / 61.0);
  vec4 broad = texture2D(detailMap, onLand.xz / 540.0);
  earth *= 1.0 + (mix(fine.g, fine.r, grassy) - 0.5) * mix(0.35, 1.05, grassy) * clear;
  earth *= 1.0 + (wide.r - 0.5) * 0.45 * grassy;
  earth *= 1.0 + (broad.r - 0.5) * 0.5 * (1.0 - close);
  // Wet sand and rock at the water line.
  earth *= mix(0.45, 1.0, smoothstep(0.2, 1.8, onLand.y));
  diffuseColor.rgb = earth * 0.92;
  vec2 stainPlace = onLand.xz / ${STAIN_WIDTH.toFixed(1)} + 0.5;
  if (abs(stainPlace.x - 0.5) < 0.498 && abs(stainPlace.y - 0.5) < 0.498) {
    vec3 stain = texture2D(groundLight, stainPlace).rgb;
    openSky = stain.r;
    lampLight = vec2(stain.b * 1.6, stain.g * stain.g * 2.4);
  }`;

const SEA_FRAGMENT = /* glsl */ `
  ${SKY_LOOKUP}
  uniform sampler2D detailMap;
  uniform sampler2D islandMap;
  uniform vec4 maps;
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  uniform float windTime;
  uniform float hazeAmount;
  varying vec3 place;
  void main() {
    vec3 toEye = cameraPosition - place;
    float away = length(toEye);
    vec3 view = toEye / away;
    // Waves of three sizes. Far away they are smaller than a pixel and only roughen the water.
    vec2 w1 = texture2D(detailMap, place.xz / 190.0 + windTime * vec2(0.012, 0.007)).ba - 0.5;
    vec2 w2 = texture2D(detailMap, place.xz / 47.0 - windTime * vec2(0.021, -0.013)).ba - 0.5;
    vec2 w3 = texture2D(detailMap, place.xz / 11.0 + windTime * vec2(0.05, 0.04)).ba - 0.5;
    float gust = texture2D(detailMap, place.xz / 2900.0 + windTime * 0.0006).r;
    float fade = 1.0 / (1.0 + away / 2600.0);
    vec2 slope = (w1 * 0.20 + w2 * 0.20 + w3 * 0.16 * exp(-away / 900.0)) * mix(0.55, 1.25, gust) * fade;
    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    float facing = max(dot(normal, view), 0.0);
    float mirror = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
    // Rough water never mirrors like glass at low angles.
    mirror = min(mirror, 0.55);
    vec3 bounced = reflect(-view, normal);
    bounced.y = abs(bounced.y) + 0.05;
    vec3 color = skyIn(normalize(bounced)) * mirror;

    // The map knows how shallow the sea is.
    vec2 at = (place.xz - maps.xy) / maps.z + 0.5;
    float shallow = 0.0;
    if (at.x > 0.0 && at.y > 0.0 && at.x < 1.0 && at.y < 1.0) shallow = min(texture2D(islandMap, at).a * 2.0, 1.0);
    vec3 light = sunColor * max(sunDirection.y, 0.0) + skyColor;
    vec3 deep = vec3(0.004, 0.019, 0.034), pale = vec3(0.016, 0.085, 0.088);
    color += mix(deep, pale, shallow * shallow) * light / 3.14159 * (1.0 - mirror) * 2.2;

    // Foam where waves meet the rocks.
    float line = texture2D(detailMap, place.xz / 23.0 + windTime * 0.02).r * 0.6 + texture2D(detailMap, place.xz / 7.0).g * 0.4;
    float swell = 0.5 + 0.5 * sin(shallow * 38.0 - windTime * 0.55 + line * 5.0);
    float foam = smoothstep(0.72, 0.97, shallow + (line - 0.5) * 0.35) * (0.35 + 0.65 * swell) * smoothstep(0.40, 0.62, line + shallow * 0.12);
    float caps = smoothstep(0.71, 0.80, w2.x + 0.5 + (gust - 0.5) * 0.5) * exp(-away / 2500.0) * 0.25;
    color = mix(color, light * 0.24, clamp(foam + caps, 0.0, 0.9));

    // The Sun on the waves.
    vec3 between = normalize(sunDirection + view);
    float rough = mix(0.0045, 0.022, 1.0 - fade) * mix(0.7, 1.5, gust);
    float c = max(dot(normal, between), 0.0);
    float tan2 = (1.0 - c * c) / max(c * c, 1e-3);
    float glint = exp(-tan2 / rough) / (12.566 * rough) * (0.02 + 0.98 * pow(1.0 - max(dot(view, between), 0.0), 5.0));
    color += sunColor * min(glint / max(facing, 0.12), 3.0) * 0.45 * smoothstep(0.0, 0.05, sunDirection.y);

    float low = exp(-max(cameraPosition.y, 0.0) / 2600.0);
    float veil = 1.0 - exp(-away * hazeAmount * (0.35 + 0.65 * low));
    color = mix(color, skyIn(normalize(vec3(-toEye.x, 0.02 * away, -toEye.z))), veil);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface GroundPictures {
  readonly near: Texture;
  readonly island: Texture;
  readonly grid: ArrayBuffer;
}

/** The sea out to the horizon as seen from 20 km up. It bends down as the Earth does. */
function seaDisc(): BufferGeometry {
  const disc = new RingGeometry(0.01, 1, 96, 40).rotateX(-Math.PI / 2);
  const at = disc.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const r = Math.hypot(at.getX(i), at.getZ(i));
    const far = 600000 * r ** 2.2;
    at.setXYZ(i, (at.getX(i) / r) * far, (-far * far) / (2 * 6371000), (at.getZ(i) / r) * far);
  }
  disc.computeBoundingSphere();
  return disc;
}

/** The island and the sea around it. */
export function createGround(pictures: GroundPictures) {
  outdoor.stain.value = groundLight();
  const maps = { value: new Vector4(...LAND.farAt, LAND.far, 0) };
  const land = new Mesh(
    readGrid(pictures.grid),
    makeOutdoor(new MeshLambertMaterial(), {
      head: GROUND_HEAD,
      color: GROUND_COLOR,
      uniforms: {
        nearMap: { value: pictures.near },
        islandMap: { value: pictures.island },
        maps,
      },
    }),
  );
  land.receiveShadow = true;
  for (const picture of [pictures.near, pictures.island]) {
    picture.minFilter = LinearMipmapLinearFilter;
    picture.anisotropy = 4;
  }
  const lights = { sunColor: { value: null as unknown }, skyColor: { value: null as unknown } };
  const sea = new Mesh(
    seaDisc(),
    new ShaderMaterial({
      uniforms: {
        skyMap: outdoor.sky,
        detailMap: outdoor.detail,
        sunDirection: outdoor.sun,
        windTime: outdoor.time,
        hazeAmount: outdoor.haze,
        islandMap: { value: pictures.island },
        maps,
        ...lights,
      },
      vertexShader: /* glsl */ `
        varying vec3 place;
        void main() {
          place = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: SEA_FRAGMENT,
    }),
  );
  sea.renderOrder = -1;
  return { land, sea, lights };
}
