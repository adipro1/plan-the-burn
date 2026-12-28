import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  RGBAFormat,
  RingGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Sphere,
  type Texture,
  Vector3,
  Vector4,
} from 'three';
import { LAND, PLOT_SIZE, POLES } from '../../data/land.ts';
import { loadPicture } from './load.ts';
import { floors } from './Site.ts';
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
      for (const [px, pz, side] of POLES) shine(px + side * 1.5, pz, 9, 74);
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

/** The ground is cut into so many by so many pieces. Those out of sight are not drawn. */
const PIECES = 4;

/** Reads the grid that `land/ground.py` made: places, then slopes. */
function readGrid(buffer: ArrayBuffer): BufferGeometry[] {
  const n = new Uint32Array(buffer, 0, 1)[0] ?? 0;
  const count = n * n;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(buffer, 4, count * 3), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Int8Array(buffer, 4 + count * 12, count * 4), 4, true),
  );
  const lists = Array.from({ length: PIECES * PIECES }, (): number[] => []);
  const heights = geometry.getAttribute('position');
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      const corners = [a, a + 1, a + n, a + n + 1] as const;
      // Ground deep under the sea is never seen.
      if (corners.every((c) => heights.getY(c) < -10)) continue;
      const piece = Math.floor((j * PIECES) / n) * PIECES + Math.floor((i * PIECES) / n);
      lists[piece]?.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }
  const at = new Vector3();
  return lists
    .filter((list) => list.length > 0)
    .map((list) => {
      const piece = new BufferGeometry();
      piece.setAttribute('position', geometry.getAttribute('position'));
      piece.setAttribute('normal', geometry.getAttribute('normal'));
      piece.setIndex(new BufferAttribute(new Uint32Array(list), 1));
      const box = new Box3();
      for (const corner of list) box.expandByPoint(at.fromBufferAttribute(heights, corner));
      piece.boundingBox = box;
      piece.boundingSphere = box.getBoundingSphere(new Sphere());
      return piece;
    });
}

/** Tells the height of the ground at a place, m, from the same grid. */
export function groundHeights(buffer: ArrayBuffer): (x: number, z: number) => number {
  const n = new Uint32Array(buffer, 0, 1)[0] ?? 0;
  const at = new Float32Array(buffer, 4, n * n * 3);
  const xs = Array.from({ length: n }, (_, i) => at[i * 3] ?? 0);
  const zs = Array.from({ length: n }, (_, j) => at[j * n * 3 + 2] ?? 0);
  const find = (list: readonly number[], value: number) => {
    const next = list.findIndex((one) => one > value);
    const i = Math.min(n - 2, Math.max(0, (next < 0 ? n : next) - 1));
    const [a = 0, b = 1] = [list[i], list[i + 1]];
    return [i, Math.min(1, Math.max(0, (value - a) / (b - a)))] as const;
  };
  const y = (a: number, b: number) => at[(b * n + a) * 3 + 1] ?? 0;
  return (x, z) => {
    const [i, s] = find(xs, x);
    const [j, t] = find(zs, z);
    const near = y(i, j) + (y(i + 1, j) - y(i, j)) * s;
    return near + (y(i, j + 1) + (y(i + 1, j + 1) - y(i, j + 1)) * s - near) * t;
  };
}

/** The picture of the island: west and north edge, width and depth, m. Also in `land/ground.py`. */
const ISLAND = [-7050, -5150, 12544, 7840] as const;

/** Close-up pictures that repeat over the ground, and how many metres each covers. */
const TILES = { blades: 5, meadow: 40, stones: 4, tar: 3 } as const;

const m = (value: number) => value.toFixed(3);

const GROUND_HEAD = /* glsl */ `
  uniform sampler2D nearMap;
  uniform sampler2D islandMap;
  uniform sampler2D bladesMap;
  uniform sampler2D meadowMap;
  uniform sampler2D stonesMap;
  uniform sampler2D tarMap;
  uniform vec4 maps;
  uniform vec2 hallShift;
  uniform vec2 officeShift;
  uniform vec4 freePlots;
  // How far a place is from a box, below 0 inside.
  float boxed(vec2 p, vec2 middle, vec2 size) {
    vec2 q = abs(p - middle) - size * 0.5;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  }
  float line(float away, float reach, float soft) { return 1.0 - smoothstep(reach - soft, reach + soft, away); }
  float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // Where the middle of the public road runs. The same curve as ROAD in land/ground.py.
  float roadAt(float a) { return ((((((0.0101) * a + -0.0012) * a + -0.3002) * a + 0.4349) * a + 5.0439) * a + -1.8737) * a + 79.6336; }
  float roadTurn(float a) { return ((((((0.0606) * a + -0.0060) * a + -1.2008) * a + 1.3047) * a + 10.0878) * a + -1.8737) / 100.0; }`;

const GROUND_COLOR = /* glsl */ `
  vec2 spot = onLand.xz;
  vec2 nearPlace = spot / ${m(LAND.near)} + 0.5;
  vec2 farPlace = (spot - maps.xy) / maps.zw;
  // Turned against each other, so that the eye finds no pattern.
  vec2 bladesPlace = mat2(0.921, 0.389, -0.389, 0.921) * spot / ${m(TILES.blades)};
  vec2 meadowPlace = mat2(0.788, -0.616, 0.616, 0.788) * spot / ${m(TILES.meadow)};
  vec2 stonesPlace = mat2(0.966, 0.259, -0.259, 0.966) * spot / ${m(TILES.stones)};
  vec2 tarPlace = spot / ${m(TILES.tar)};
  float eyeAway = distance(onLand, cameraPosition);
  // How much ground one dot of the screen covers.
  float dotSize = max(length(fwidth(spot)) * 0.6, 0.002);
  vec2 rim = min(nearPlace, 1.0 - nearPlace);
  float close = smoothstep(0.0, 0.06, min(rim.x, rim.y));

  // The big pictures give the tint. Only one of them is read, except where they meet.
  vec3 earth = vec3(0.0);
  float grassy = 0.0, clean = 1.0;
  if (close < 1.0) {
    vec4 island = texture2D(islandMap, farPlace);
    earth = island.rgb;
    grassy = smoothstep(0.55, 0.95, island.a);
    earth *= 1.0 + (texture2D(detailMap, spot / 540.0).r - 0.5) * 0.35;
  }
  if (close > 0.0) {
    vec4 near = texture2D(nearMap, nearPlace);
    earth = mix(earth, near.rgb, close);
    grassy = mix(grassy, near.a, close);
    clean = near.a;
  }

  // The first four plots: a mown field with a chalk line while they are empty, then a gravel yard.
  float chalk = 0.0;
  vec2 plotSpot = vec2(abs(spot.x) - 44.0, spot.y > -1.0 ? spot.y - 28.0 : spot.y + 30.0);
  float plotEdge = boxed(plotSpot, vec2(0.0), vec2(${m(PLOT_SIZE[0] - 5)}, ${m(PLOT_SIZE[1] - 5)})) - 1.5;
  if (plotEdge < 4.0) {
    float free = spot.y > -1.0 ? (spot.x < 0.0 ? freePlots.z : freePlots.w) : (spot.x < 0.0 ? freePlots.x : freePlots.y);
    // The neighbours' plots are 2: nothing is marked there and nothing is mown.
    float theirs = clamp(free - 1.0, 0.0, 1.0);
    free = min(free, 1.0) - theirs;
    float mown = smoothstep(-0.12, 0.12, sin(spot.x * 0.6283));
    // Outside the line the turf runs out softly into the meadow.
    float turf = (free + theirs) * (1.0 - smoothstep(0.0, 4.0, plotEdge));
    vec3 lawn = mix(vec3(0.104, 0.134, 0.030), vec3(0.124, 0.154, 0.038), plotEdge < 0.0 ? mix(mown, 0.5, theirs) : 0.5);
    earth = mix(earth, lawn, turf);
    grassy = mix(grassy, 1.0, turf);
    clean = mix(clean, 1.0, turf);
    float yard = (1.0 - free - theirs) * (1.0 - smoothstep(-0.4, 0.4, plotEdge)) * 0.75;
    earth = mix(earth, vec3(0.330, 0.300, 0.235), yard);
    grassy *= 1.0 - yard;
    // Only the corners are marked, and a dash here and there, as surveyors do it.
    vec2 corner = vec2(${m(PLOT_SIZE[0] / 2 - 1)}, ${m(PLOT_SIZE[1] / 2 - 1)}) - abs(plotSpot);
    float along = max(corner.x, corner.y);
    chalk = free * (along < 6.0 || abs(fract(along / 6.0) - 0.5) < 0.12 ? 1.0 : 0.0) * line(abs(plotEdge + 0.35), 0.17, max(dotSize, 0.03)) * min(1.0, 0.34 / dotSize);
  }

  // Roads, yards and floors have exact edges, so their distance is worked out here.
  float tar = 9.0, slab = 9.0, road = 9.0, lane = 9.0;
  vec2 joints = vec2(9.0);
  // The floors go where the hall and the office stand. Their paths are only at their first places.
  vec2 hallSpot = spot - hallShift, officeSpot = spot - officeShift;
  float noPath = min(dot(abs(hallShift), vec2(1.0)), 1.0) * 1e5, noCars = min(dot(abs(officeShift), vec2(1.0)), 1.0) * 1e5;
  float tone = 1.0;
  bool built = abs(spot.x) < 330.0 && spot.y > -170.0 && spot.y < 128.0;
  if (built) {
    float a = spot.x / 100.0;
    float bend = roadTurn(a);
    road = (spot.y - roadAt(a)) / sqrt(1.0 + bend * bend);
    lane = max(abs(spot.x) - 2.9, max(-52.0 - spot.y, spot.y - 80.0));
    float wide = abs(road) - 3.3;
    // The corner where the lane leaves the road is round.
    float blend = max(5.0 - abs(wide - lane), 0.0) / 5.0;
    tar = min(wide, lane) - blend * blend * 1.25;
    tar = min(tar, noCars + min(boxed(spot, vec2(-34.0, 41.5), vec2(27.0, 11.0)), boxed(spot, vec2(-11.0, 40.0), vec2(20.0, 5.6))));
    vec4 floors = vec4(
      boxed(hallSpot, vec2(44.0, -7.0), vec2(26.0, 13.0)),
      boxed(hallSpot, vec2(44.0, -32.0), vec2(27.0, 37.0)),
      boxed(officeSpot, vec2(-52.0, 24.0), vec2(31.0, 17.0)),
      noPath + boxed(spot, vec2(23.0, -7.0), vec2(18.0, 6.0)));
    slab = min(min(floors.x, floors.y), min(floors.z, floors.w));
    // The picture of the ground only knows the dirt of the floors at their first places.
    if (slab < 0.0 && (min(floors.x, floors.y) < 0.0 ? noPath : noCars) > 0.0) clean = 1.0;
    if (slab < 0.0) {
      vec3 grid = floors.x < 0.0 ? vec3(31.0, -13.5, 4.333) : floors.y < 0.0 ? vec3(30.5, -50.5, 4.5)
        : floors.z < 0.0 ? vec3(-67.5, 15.5, 3.1) : vec3(14.0, -10.0, 3.0);
      vec2 cell = ((min(floors.x, floors.y) < 0.0 ? hallSpot : floors.z < 0.0 ? officeSpot : spot) - grid.xy) / grid.z;
      joints = (0.5 - abs(fract(cell) - 0.5)) * grid.z;
      tone = 0.93 + 0.13 * chance(floor(cell) + grid.xy);
    }
  }
  float hard = min(tar, slab);

  if (hard > -0.6) {
    // Grass and stones. Close up each has its own picture, and the taller one covers the other.
    if (hard < 0.0) grassy = 0.0;
    vec4 meadow = texture2D(meadowMap, meadowPlace) * vec4(4.0, 4.0, 4.0, 1.0);
    float detail = 1.0 - smoothstep(140.0, 260.0, eyeAway);
    vec4 blades = vec4(1.0, 1.0, 1.0, 0.35), stones = vec4(1.0, 1.0, 1.0, 0.3);
    if (detail > 0.0) {
      if (grassy > 0.04) blades = mix(blades, texture2D(bladesMap, bladesPlace) * vec4(4.0, 4.0, 4.0, 1.0), detail);
      if (grassy < 0.96) stones = mix(stones, texture2D(stonesMap, stonesPlace) * vec4(4.0, 4.0, 4.0, 1.0), detail);
    }
    float over = smoothstep(0.38, 0.62, grassy + (blades.a - stones.a) * 0.55 + (meadow.a - 0.4) * 0.35);
    float far = smoothstep(15.0, 90.0, eyeAway);
    stones.rgb = max(vec3(0.15), (stones.rgb - 1.0) * 1.7 + 0.96);
    vec3 green = max(vec3(0.1), (blades.rgb - 1.0) * 1.2 + 1.0) * mix(vec3(1.0), meadow.rgb, mix(0.55, 1.0, far)) * season;
    float speck = dot(meadow.rgb, vec3(0.333));
    vec3 loose = stones.rgb * mix(1.0, speck, 0.45) * vec3(0.90, 0.87, 0.82);
    earth *= mix(loose, green, over);
    // Edges lie in the shade of the grass beside them.
    if (built) earth *= mix(0.72, 1.0, smoothstep(0.0, 0.25, hard));
  }

  if (built && hard < 0.3) {
    vec3 grain = texture2D(tarMap, tarPlace).rgb * 4.0;
    float worn = texture2D(tarMap, tarPlace.yx / 8.0).a;
    // Earth and grass creep over the edge, a bit more here and less there.
    float creep = (worn - 0.6) * 0.5 + (grain.r - 1.0) * 0.05;
    float soft = max(dotSize, 0.02);
    vec3 paved;
    if (slab < tar) {
      paved = vec3(0.402, 0.381, 0.332) * tone * mix(vec3(1.0), grain, 0.22) * (0.55 + 0.72 * worn);
      float joint = min(joints.x, joints.y);
      paved *= 1.0 - 0.62 * line(joint, 0.014, soft) * min(1.0, 0.03 / soft);
      paved *= 1.0 - 0.14 * line(joint, 0.16, 0.14);
      // The yellow line in front of the great door.
      float door = abs(boxed(hallSpot, vec2(44.0, -6.5), vec2(21.0, 9.5)));
      paved = mix(paved, vec3(0.62, 0.36, 0.05) * (0.7 + 0.3 * grain.r), line(door, 0.075, soft) * smoothstep(0.42, 0.62, worn) * 0.85);
    } else {
      paved = vec3(0.108, 0.106, 0.101) * grain * (0.42 + 0.95 * worn);
      // Mended places: darker, with a seam of fresh tar around them.
      float mend = min(min(boxed(spot, vec2(0.9, 31.0), vec2(2.3, 6.0)), boxed(spot, vec2(-1.2, -21.0), vec2(2.0, 3.4))), min(boxed(spot, vec2(60.0, 82.3), vec2(9.0, 2.4)), boxed(spot, vec2(-90.0, 85.0), vec2(5.0, 2.6))));
      paved *= 1.0 - 0.30 * line(mend, 0.0, soft) - 0.35 * line(abs(mend), 0.035, soft);
      // Drains beside the lane.
      vec2 drain = abs(vec2(abs(spot.x) - 2.55, mod(spot.y + 5.0, 26.0) - 13.0));
      if (lane < 0.0 && drain.x < 0.24 && drain.y < 0.3)
        paved = vec3(0.05) * mix(0.35 + 0.65 * smoothstep(0.35, 0.6, abs(fract(spot.y * 12.0) - 0.5) * 2.0), 0.75, smoothstep(0.01, 0.04, soft));
      // Paint, rubbed off by the wheels.
      float middle = abs(road), along = mod(spot.x + 3.0, 9.0);
      float paint = line(middle, 0.065, soft) * step(along, 3.0) * step(7.5, abs(spot.x));
      paint = max(paint, line(abs(middle - 2.95), 0.06, soft) * smoothstep(6.4, 6.6, abs(spot.x)));
      paint = max(paint, line(abs(spot.y - 75.2), 0.17, soft) * step(abs(spot.x - 1.42), 1.3));
      vec2 bay = spot - vec2(-34.0, 43.9);
      float bays = line(abs(mod(bay.x + 14.85, 2.7) - 1.35), 0.05, soft) * step(abs(bay.y), 2.45);
      bays = max(bays, line(abs(bay.y + 2.45), 0.05, soft));
      paint = max(paint, bays * step(abs(bay.x), 13.4));
      paved = mix(paved, vec3(0.60, 0.585, 0.53) * (0.65 + 0.35 * grain.g), clamp(paint, 0.0, 1.0) * smoothstep(0.40, 0.60, worn + (grain.g - 1.0) * 0.10) * 0.9);
      // A kerb of concrete along the lane and the car park, not along the public road.
      float kerb = smoothstep(3.6, 4.4, abs(road)) * line(abs(tar + 0.07), 0.07, soft * 0.7) * step(tar - 0.02, slab);
      vec3 stone = vec3(0.36, 0.345, 0.305) * mix(vec3(1.0), grain, 0.25) * (1.0 - 0.5 * line(abs(mod(spot.x + spot.y, 1.0) - 0.5), 0.012, soft) * min(1.0, 0.02 / soft));
      paved = mix(paved, stone, kerb);
      // Dust gathers along the edge of the road.
      paved = mix(paved, vec3(0.215, 0.185, 0.135), smoothstep(-0.7, 0.1, abs(road) - 3.3 + creep) * 0.55 * (1.0 - step(tar + 0.01, abs(road) - 3.3)));
    }
    paved *= mix(1.0, clean, smoothstep(-0.2, -0.6, hard));
    float edge = hard + max(creep, -0.05) * (1.0 - smoothstep(4.0, 9.0, abs(road)) * 0.75);
    earth = mix(earth, paved, 1.0 - smoothstep(-soft, soft, edge));
  }
  earth = mix(earth, vec3(0.62, 0.61, 0.56), chalk * 0.85);
  // Real meadows are less bright green than they are remembered.
  earth = mix(vec3(dot(earth, vec3(0.30, 0.59, 0.11))), earth, 0.88);
  // Wet sand and rock at the water line.
  earth *= mix(0.45, 1.0, smoothstep(0.2, 1.8, onLand.y));
  diffuseColor.rgb = earth * 0.92;
  vec2 stainPlace = spot / ${STAIN_WIDTH.toFixed(1)} + 0.5;
  if (abs(stainPlace.x - 0.5) < 0.498 && abs(stainPlace.y - 0.5) < 0.498) {
    vec3 stain = texture2D(groundLight, stainPlace).rgb;
    openSky = stain.r;
    lampLight = vec2(stain.b * 1.6, stain.g * stain.g * 2.4);
    // The office shines on its own yard, so an empty plot stays dark. Its home is at (-44, 28).
    vec2 away = abs(spot - vec2(-44.0, 28.0));
    if (noCars > 0.0) lampLight *= max(smoothstep(24.0, 34.0, away.x), smoothstep(3.0, 16.0, away.y));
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
    // The smallest cannot be seen from further off.
    float small = exp(-away / 900.0);
    vec2 w3 = small > 0.08 ? (texture2D(detailMap, place.xz / 11.0 + windTime * vec2(0.05, 0.04)).ba - 0.5) * (small - 0.08) : vec2(0.0);
    float gust = texture2D(detailMap, place.xz / 2900.0 + windTime * 0.0006).r;
    float fade = 1.0 / (1.0 + away / 2600.0);
    vec2 slope = (w1 * 0.20 + w2 * 0.20 + w3 * 0.17) * mix(0.55, 1.25, gust) * fade;
    vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
    float facing = max(dot(normal, view), 0.0);
    float mirror = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
    // Rough water never mirrors like glass at low angles.
    mirror = min(mirror, 0.55);
    vec3 bounced = reflect(-view, normal);
    bounced.y = abs(bounced.y) + 0.05;
    vec3 color = skyIn(normalize(bounced)) * mirror;

    // The map knows how shallow the sea is.
    vec2 at = (place.xz - maps.xy) / maps.zw;
    float shallow = 0.0;
    if (at.x > 0.0 && at.y > 0.0 && at.x < 1.0 && at.y < 1.0) shallow = min(texture2D(islandMap, at).a * 2.0, 1.0);
    vec3 light = sunColor * max(sunDirection.y, 0.0) + skyColor;
    vec3 deep = vec3(0.004, 0.019, 0.034), pale = vec3(0.016, 0.085, 0.088);
    color += mix(deep, pale, shallow * shallow) * light / 3.14159 * (1.0 - mirror) * 2.2;

    // Foam where waves meet the rocks, and white caps on the open sea.
    if (shallow > 0.4 || away < 5000.0) {
      float line = texture2D(detailMap, place.xz / 23.0 + windTime * 0.02).r * 0.6 + texture2D(detailMap, place.xz / 7.0).g * 0.4;
      float swell = 0.5 + 0.5 * sin(shallow * 38.0 - windTime * 0.55 + line * 5.0);
      float foam = smoothstep(0.72, 0.97, shallow + (line - 0.5) * 0.35) * (0.35 + 0.65 * swell) * smoothstep(0.40, 0.62, line + shallow * 0.12);
      float caps = smoothstep(0.72, 0.92, w2.x + 0.5 + (gust - 0.5) * 0.5 + (line - 0.5) * 0.25) * exp(-away / 2500.0) * mix(0.18, 0.4, smoothstep(100.0, 500.0, away));
      color = mix(color, light * 0.24, clamp(foam + caps, 0.0, 0.9));
    }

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

/** Starts loading a close-up picture. Until it is there, the ground shows its plain tint. */
function tile(name: string): { value: Texture; ready: Promise<void> } {
  const plain = new DataTexture(new Uint8Array([137, 137, 137, 90]), 1, 1, RGBAFormat);
  plain.colorSpace = SRGBColorSpace;
  plain.needsUpdate = true;
  const uniform = { value: plain as Texture, ready: Promise.resolve() };
  uniform.ready = loadPicture(name, { color: true, repeat: true }).then((picture) => {
    picture.anisotropy = 4;
    uniform.value = picture;
    plain.dispose();
  });
  return uniform;
}

/** The island and the sea around it. `ready` tells when the close-up pictures have arrived. */
export function createGround(pictures: GroundPictures) {
  outdoor.stain.value = groundLight();
  const maps = { value: new Vector4(...ISLAND) };
  const tiles = {
    bladesMap: tile('ground-grass'),
    meadowMap: tile('ground-meadow'),
    stonesMap: tile('ground-gravel'),
    tarMap: tile('ground-asphalt'),
  };
  const ready = Promise.all(Object.values(tiles).map((one) => one.ready)).then(() => undefined);
  const paint = makeOutdoor(new MeshLambertMaterial(), {
    head: GROUND_HEAD,
    color: GROUND_COLOR,
    uniforms: {
      nearMap: { value: pictures.near },
      islandMap: { value: pictures.island },
      maps,
      ...floors,
      ...tiles,
    },
  });
  const land = new Group();
  for (const shape of readGrid(pictures.grid)) {
    const piece = new Mesh(shape, paint);
    piece.receiveShadow = true;
    land.add(piece);
  }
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
        trueSun: outdoor.trueSun,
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
  return { land, sea, lights, ready };
}
