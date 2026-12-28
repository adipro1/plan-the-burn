import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  MeshLambertMaterial,
  OneFactor,
  Quaternion,
  RGBADepthPacking,
  Sphere,
  type Texture,
  Vector3,
  ZeroFactor,
} from 'three';
import { PLOTS, PLOT_SIZE } from '../../data/land.ts';
import { createRandom } from '../../sim/rng.ts';
import { PATHS } from './LifeProps.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';

/** Numbers of `land/trees.py`: how the pictures of the plants lie on their sheet. */
const AROUND = 12;
const TILE = 224;
const SHEET = [2688, 4928] as const;
/** Middle, half a picture, half of the width that the plant needs, half its height; left and top on the sheet, size of a picture there. */
const KINDS = [
  [3.9, 4.7, 4.5, 4.6, 0, 0, TILE],
  [4.5, 5.0, 4.4, 4.9, 0, TILE * 4, TILE],
  [4.0, 5.4, 5.2, 4.6, 0, TILE * 8, TILE],
  [5.6, 6.0, 3.3, 5.95, 0, TILE * 12, TILE],
  [5.7, 6.1, 4.2, 6.05, 0, TILE * 16, TILE],
  [0.765, 1.65, 1.6, 1.1, 0, TILE * 20, TILE / 2],
  [0.7425, 1.65, 1.6, 1.1, SHEET[0] / 2, TILE * 20, TILE / 2],
] as const;
const GRASS = 7;

const number = (value: number) => value.toFixed(4);

/** Turns the card of a plant towards `eye` and works out which pictures to show. */
const PLACE_CARD = /* glsl */ `
  attribute vec3 plant;
  varying vec3 onPlant;
  flat varying vec3 eyeAt;
  flat varying vec3 plantTone;
  flat varying vec4 plantFrame;
  flat varying vec3 plantSheet;
  flat varying vec4 plantView;
  const vec4 FRAMES[${String(KINDS.length)}] = vec4[](${KINDS.map((k) => `vec4(${k.slice(0, 4).map(number).join(',')})`).join(',')});
  const vec3 SHEETS[${String(KINDS.length)}] = vec3[](${KINDS.map((k) => `vec3(${k.slice(4).map(number).join(',')})`).join(',')});
  vec3 cardRight, cardUp, cardTo;
  vec3 placeCard(vec3 to, float grow, float far) {
    int kind = int(plant.x + 0.5);
    plantFrame = FRAMES[kind];
    plantSheet = SHEETS[kind];
    plantTone = vec3(1.0 + 0.24 * plant.y, 1.0 + 0.04 * plant.y, 1.0 - 0.12 * plant.y) * plant.z;
    cardTo = to;
    cardRight = normalize(cross(vec3(0.0, 1.0, 0.0), to) + vec3(1e-5, 0.0, 0.0));
    cardUp = cross(to, cardRight);
    float flat_ = length(to.xz);
    float high = flat_ * plantFrame.w + abs(to.y) * plantFrame.z;
    // Which of the ${String(AROUND)} directions around the plant, and which of the 4 heights.
    float around = fract(atan(-to.z, to.x) / 6.2831853) * ${number(AROUND)};
    float rise = degrees(asin(clamp(to.y, -1.0, 1.0)));
    float row = rise < 20.0 ? max(rise - 4.0, 0.0) / 16.0 : rise < 38.0 ? 1.0 + (rise - 20.0) / 18.0 : 2.0 + min((rise - 38.0) / 22.0, 0.9999);
    // Near by the pictures flow into each other. Far away nobody sees the change, so nearly every
    // plant shows only one of them, which is a quarter of the work.
    float soft = mix(0.38, 0.06, smoothstep(50.0, 170.0, far));
    plantView = vec4(floor(around), smoothstep(0.5 - soft, 0.5 + soft, fract(around)), floor(row), smoothstep(0.5 - soft, 0.5 + soft, fract(row)));
    return vec3(0.0, plantFrame.x, 0.0) + (cardRight * position.x * plantFrame.z + cardUp * position.y * high) * grow;
  }
  #define PLANT_TURN mat3(instanceMatrix)
  float plantSize2() { return dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz); }`;

const LOOK_CARD = /* glsl */ `
  uniform sampler2D plantMap;
  uniform sampler2D plantColors;
  varying vec3 onPlant;
  flat varying vec3 eyeAt;
  flat varying vec3 plantTone;
  flat varying vec4 plantFrame;
  flat varying vec3 plantSheet;
  flat varying vec4 plantView;
  const float RISE[4] = float[](0.0698132, 0.3490659, 0.6632251, 1.0471976);
  void plantAxes(float column, float row, out vec3 right, out vec3 up, out vec3 to) {
    float a = column / ${number(AROUND)} * 6.2831853, e = RISE[int(row)];
    right = vec3(-sin(a), 0.0, -cos(a));
    to = vec3(cos(e) * cos(a), sin(e), -cos(e) * sin(a));
    up = cross(to, right);
  }
  vec2 plantUv(vec2 at, float column, float row) {
    vec2 inside = clamp(vec2(0.5 + 0.5 * at.x, 0.5 - 0.5 * at.y), 0.004, 0.996);
    return (plantSheet.xy + (vec2(column, row) + inside) * plantSheet.z) / vec2(${number(SHEET[0])}, ${number(SHEET[1])});
  }`;

/**
 * Mixes the pictures from the nearest directions. Each knows how far its leaves lie in front of
 * the middle, so the pictures are bent to fit each other, and the plant turns as a solid thing.
 */
const READ_CARD = /* glsl */ `
  vec3 plantNormal = vec3(0.0);
  float plantOpen = 0.0;
  {
    vec3 middle = onPlant - vec3(0.0, plantFrame.x, 0.0);
    vec3 ray = normalize(onPlant - eyeAt);
    vec3 stepX = dFdx(onPlant), stepY = dFdy(onPlant);
    float inUv = 0.5 * plantSheet.z / plantFrame.y;
    vec2 perSheet = 0.8 * inUv / vec2(${number(SHEET[0])}, ${number(SHEET[1])});
    float texels = max(length(stepX), length(stepY)) * inUv;
    vec4 paint = vec4(0.0);
    for (int i = 0; i < 4; i++) {
      float side = float(i & 1), above = float(i >> 1);
      float share = mix(1.0 - plantView.y, plantView.y, side) * mix(1.0 - plantView.w, plantView.w, above);
      if (share < 0.02) continue;
      float column = mod(plantView.x + side, ${number(AROUND)}), row = min(plantView.z + above, 3.0);
      vec3 right, up, to;
      plantAxes(column, row, right, up, to);
      vec2 gx = vec2(dot(right, stepX), -dot(up, stepX)) * perSheet, gy = vec2(dot(right, stepY), -dot(up, stepY)) * perSheet;
      float faced = min(dot(to, ray), -0.3), front = dot(to, middle);
      vec3 hit = middle - ray * front / faced;
      vec2 uv = plantUv(vec2(dot(right, hit), dot(up, hit)) / plantFrame.y, column, row);
      // The depth of the leaves only moves something where they are larger than a few dots.
      if (texels < 1.3) {
      float deep = (textureGrad(plantColors, uv, gx, gy).a * 2.0 - 1.0) * plantFrame.y;
      hit = middle + ray * (deep - front) / faced;
      uv = plantUv(vec2(dot(right, hit), dot(up, hit)) / plantFrame.y, column, row);
      }
      vec4 shape = textureGrad(plantMap, uv, gx, gy);
      vec3 tone = textureGrad(plantColors, uv, gx, gy).rgb;
      float weight = share * shape.a;
      paint += vec4(tone * tone, 1.0) * weight;
      vec2 lean = shape.rb * 2.0 - 1.0;
      plantNormal += vec3(lean, sqrt(max(1.0 - dot(lean, lean), 0.0))) * weight;
      plantOpen += shape.g * shape.g * 1.5 * weight;
    }
    float cover = paint.a;
    if (cover < 0.03) discard;
    paint.rgb /= cover;
    plantOpen /= cover;
    // Up close the pictures get coarse: small leaves of a finer pattern break up the soft spots.
    float close = clamp(1.0 - texels * 1.6, 0.0, 1.0);
    if (close > 0.0) {
      vec2 fine = vec2(dot(onPlant, normalize(vec3(stepX))), onPlant.y);
      float leaf = texture2D(detailMap, fine * 0.55).g + texture2D(detailMap, fine * 1.35 + 0.3).r - 1.0;
      cover += leaf * 0.5 * close;
      plantOpen *= 1.0 + leaf * 0.9 * close;
    }
    // Small copies of the pictures lose leaves. This keeps far plants as full as near ones.
    float cut = mix(0.40, 0.24, clamp(texels * 0.35, 0.0, 1.0));
    diffuseColor.a = clamp((cover - cut) / max(fwidth(cover), 0.08) + 0.5, 0.0, 1.0);
    // Far away one pixel holds many leaves, so the edge of a crown is truly half see-through.
    diffuseColor.a = mix(diffuseColor.a, clamp(cover * 1.5 - 0.12, 0.0, 1.0), clamp(texels * 0.7 - 0.3, 0.0, 1.0));
    if (diffuseColor.a < 0.1) discard;
    diffuseColor.rgb = paint.rgb * plantTone;
    openSky = clamp(0.2 + plantOpen, 0.0, 1.1);
    // Lamps on low posts light the lowest branches most.
    lampLight *= plantOpen * exp(-0.3 * max(onPlant.y - 1.0, 0.0)) * 0.6;
    plantNormal = normalize(plantNormal.x * plantRight + plantNormal.y * plantUp + plantNormal.z * plantTo);
  }`;

const SWAY = /* glsl */ `
  {
    vec2 root = instanceMatrix[3].xz;
    float gusts = sin(windTime * 1.1 + root.x * 0.05 + root.y * 0.03) + 0.5 * sin(windTime * 2.7 + root.x * 0.21 + transformed.x);
    transformed.xz += vec2(gusts, gusts * 0.4) * max(transformed.y, 0.0) * 0.008;
  }`;

function cards(sheet: Texture, colors: Texture): MeshLambertMaterial {
  const uniforms = { plantMap: { value: sheet }, plantColors: { value: colors } };
  const material = makeOutdoor(
    new MeshLambertMaterial({
      side: DoubleSide,
      // Leaves cover a part of each pixel. The cover must not end up in the picture, where that
      // place tells how much a spot glows.
      alphaToCoverage: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: ZeroFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    }),
    {
      onGround: true,
      uniforms,
      vertexHead: `${PLACE_CARD}
        flat varying vec3 plantRight; flat varying vec3 plantUp; flat varying vec3 plantTo;`,
      vertex: `
        eyeAt = (cameraPosition - instanceMatrix[3].xyz) * PLANT_TURN / plantSize2();
        transformed = placeCard(normalize(eyeAt - vec3(0.0, FRAMES[int(plant.x + 0.5)].x, 0.0)), 1.04, length(eyeAt) * sqrt(plantSize2()));
        onPlant = transformed;
        mat3 plantToView = mat3(viewMatrix) * PLANT_TURN / sqrt(plantSize2());
        plantRight = plantToView * cardRight; plantUp = plantToView * cardUp; plantTo = plantToView * cardTo;
        ${SWAY}`,
      head: `${LOOK_CARD}
        flat varying vec3 plantRight; flat varying vec3 plantUp; flat varying vec3 plantTo;`,
      color: READ_CARD,
      shade: /* glsl */ `
        #if NUM_DIR_LIGHTS > 0
          vec3 toSun = directionalLights[0].direction;
          // Leaves shade each other, and let some light through when the Sun is behind them.
          reflectedLight.directDiffuse *= mix(0.22, 1.2, smoothstep(0.1, 0.85, plantOpen));
          float behind = max(dot(normalize(vViewPosition), -toSun), 0.0);
          float through = clamp(0.35 - dot(normal, toSun), 0.0, 1.0) * (0.10 + 0.40 * behind * behind);
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
            if (through > 0.0 && dot(normal, toSun) <= 0.0) through *= landShadow();
          #endif
          reflectedLight.directDiffuse += BRDF_Lambert(diffuseColor.rgb * vec3(1.15, 1.1, 0.6)) * directLight.color * through * openSky;
        #endif`,
    },
  );
  material.defines = { PLAIN_SHADOW: '' };
  const compile = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, gl) => {
    compile(shader, gl);
    // A plant asks for shadows in front of its own card, or it would lie in its own shadow.
    shader.vertexShader = shader.vertexShader
      .replace('varying vec3 onLand;', 'varying vec3 onLand; uniform vec3 sunDirection;')
      .replace(
        '#include <shadowmap_vertex>',
        /* glsl */ `#ifdef USE_SHADOWMAP
          {
            float size = sqrt(plantSize2());
            vec3 heart = instanceMatrix[3].xyz + vec3(0.0, plantFrame.x * size, 0.0);
            worldPosition.xyz += sunDirection * (plantFrame.z * 0.8 * size - dot(worldPosition.xyz - heart, sunDirection));
          }
        #endif
        #include <shadowmap_vertex>`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = plantNormal;',
    );
  };
  return material;
}

/** Draws plants into the shadow picture: cards that face the Sun. */
function shadows(sheet: Texture): MeshDepthMaterial {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      plantMap: { value: sheet },
      sunDirection: outdoor.sun,
    });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `uniform vec3 sunDirection;\n${PLACE_CARD}\nvoid main() {`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed = placeCard(normalize(sunDirection * PLANT_TURN), 1.0, 1000.0);
        eyeAt = cardTo;
        onPlant = transformed;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `${LOOK_CARD.replace('uniform sampler2D plantColors;', '')}\nvoid main() {`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec3 right, up, to;
        float column = mod(plantView.x + step(0.5, plantView.y), ${number(AROUND)}), row = plantView.z + step(0.5, plantView.w);
        plantAxes(column, row, right, up, to);
        vec3 middle = onPlant - vec3(0.0, plantFrame.x, 0.0);
        // Along the light, onto the plane of the picture.
        vec3 hit = middle - eyeAt * dot(to, middle) / max(dot(to, eyeAt), 0.3);
        if (texture2D(plantMap, plantUv(vec2(dot(right, hit), dot(up, hit)) / plantFrame.y, column, row)).a < 0.33) discard;`,
      );
  };
  return material;
}

/** A patch of thin, bent blades. Some are dry, some carry seeds. */
function tuft(): BufferGeometry {
  const random = createRandom(12);
  const places: number[] = [];
  const colors: number[] = [];
  const roots: number[] = [];
  for (let k = 0; k < 18; k++) {
    const a = random() * Math.PI * 2;
    const far = Math.sqrt(random()) * 0.55;
    const x = Math.cos(a) * far;
    const z = Math.sin(a) * far;
    const turn = random() * Math.PI * 2;
    const high = 0.14 + 0.36 * random() * random() * (1.3 - far);
    const lean = 0.06 + 0.2 * random();
    const wide = 0.007 + 0.005 * random();
    const dx = Math.cos(turn);
    const dz = Math.sin(turn);
    const dry = random() < 0.22 ? 1 : 0;
    const tone = 0.8 + 0.4 * random();
    // Root left, root right, tip.
    places.push(x - dz * wide, -0.05, z + dx * wide, x + dz * wide, -0.05, z - dx * wide);
    places.push(x + dx * lean, high, z + dz * lean);
    for (const light of [0.42, 0.42, 1.25])
      colors.push(
        tone * light * (dry ? 0.2 : 0.098),
        tone * light * (dry ? 0.178 : 0.148),
        tone * light * (dry ? 0.085 : 0.034),
      );
    for (let j = 0; j < 3; j++) roots.push(x, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('root', new BufferAttribute(new Float32Array(roots), 2));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(places.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3),
  );
  return geometry;
}

function meadow(): MeshLambertMaterial {
  const material = makeOutdoor(new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), {
    onGround: true,
    vertexHead: 'attribute vec2 root;',
    // Far blades get wider, so that they do not flicker, and shorter, until they are gone.
    vertex: /* glsl */ `
      {
        vec3 at = instanceMatrix[3].xyz;
        float far = distance(cameraPosition, at);
        transformed.xz = root + (transformed.xz - root) * clamp(far / 16.0, 1.0, 4.0);
        float gusts = sin(windTime * 1.6 + at.x * 0.16 + at.z * 0.09) + 0.5 * sin(windTime * 3.9 + at.x * 0.7 + root.x * 5.0);
        transformed.xz += vec2(gusts, gusts * 0.4) * max(transformed.y, 0.0) * 0.11;
        transformed *= 1.0 - smoothstep(75.0, 135.0, far);
      }`,
    color: 'diffuseColor.rgb *= season;',
    // Blades stand close together: all are lit like the ground they grow on.
    shade: 'reflectedLight.directDiffuse *= 0.95;',
  });
  const compile = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, gl) => {
    compile(shader, gl);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);',
    );
  };
  return material;
}

/** Side of a patch of the meadow, m, and how far blades of grass can be seen at all. */
const PATCH = 32;
const GRASS_SEEN = 135;

/** The tufts of the meadow in square patches. Those too far off to be seen cost nothing at all. */
export class Meadow {
  readonly group = new Group();
  readonly #patches: { mesh: InstancedMesh; all: number; x: number; z: number }[] = [];
  #share = 1;

  constructor(patches: readonly InstancedMesh[]) {
    for (const mesh of patches) {
      const { center } = mesh.boundingSphere ?? new Sphere();
      this.#patches.push({ mesh, all: mesh.count, x: center.x, z: center.z });
      this.group.add(mesh);
    }
  }

  /** Draws only a share of the tufts, for slower graphics chips. */
  share(share: number): void {
    this.#share = share;
  }

  update(eye: Vector3, floor: number): void {
    const high = eye.y - floor;
    for (const { mesh, all, x, z } of this.#patches) {
      const far = Math.hypot(x - eye.x, z - eye.z, high) - PATCH * 0.7;
      mesh.visible = far < GRASS_SEEN;
      // Blades shrink with the distance, so there also need to be fewer of them.
      const seen = far < 60 ? 1 : 1 - (0.6 * (far - 60)) / (GRASS_SEEN - 60);
      if (mesh.visible) mesh.count = Math.round(all * this.#share * seen);
    }
  }
}

/** Plants that stand near each other are drawn together, and left out together when out of sight. */
const FIELD = 420;

/**
 * Every tree, bush and tuft of grass, from the list that `land/trees.py` wrote. Each plant is one
 * card that shows pictures of a finely modelled plant, taken from all sides.
 */
export function createPlants(
  list: ArrayBuffer,
  sheet: Texture,
  colors: Texture,
): { plants: InstancedMesh[]; meadow: Meadow } {
  const data = new Float32Array(list);
  sheet.anisotropy = colors.anisotropy = 1;
  const material = cards(sheet, colors);
  const depth = shadows(sheet);
  const fields = new Map<string, number[]>();
  const grass: number[] = [];
  for (let i = 0; i < data.length; i += 6) {
    if (data[i + 5] === GRASS) {
      const [x, z] = [data[i] ?? 0, data[i + 2] ?? 0];
      // Nothing grows through a way of gravel.
      if (!PATHS.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 && Math.abs(z - pz) < d / 2))
        grass.push(i);
      continue;
    }
    // No tree stands where a building could stand.
    const [x, z] = [data[i] ?? 0, data[i + 2] ?? 0];
    const [wide, deep] = PLOT_SIZE;
    if (PLOTS.some(([px, pz]) => Math.abs(x - px) < wide / 2 && Math.abs(z - pz) < deep / 2))
      continue;
    const name = [x, z].map((v) => Math.round(v / FIELD)).join(' ');
    const field = fields.get(name);
    if (field) field.push(i);
    else fields.set(name, [i]);
  }
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const place = new Vector3();
  const scale = new Vector3();
  const put = (mesh: InstancedMesh, k: number, i: number) => {
    place.set(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
    turn.setFromAxisAngle(up, data[i + 4] ?? 0);
    mesh.setMatrixAt(k, matrix.compose(place, turn, scale.setScalar(data[i + 3] ?? 1)));
  };
  const random = createRandom(9);
  const meshes: InstancedMesh[] = [];
  for (const rows of fields.values()) {
    const card = new BufferGeometry();
    card.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3),
    );
    card.setAttribute(
      'normal',
      new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3),
    );
    card.setIndex([0, 1, 2, 0, 2, 3]);
    const own = new Float32Array(rows.length * 3);
    const mesh = new InstancedMesh(card, material, rows.length);
    const around = new Sphere().makeEmpty();
    // The camera mostly looks north. The southern plants are drawn first and hide the others, whose
    // hidden leaves then cost nothing.
    rows.sort((a, b) => (data[b + 2] ?? 0) - (data[a + 2] ?? 0));
    mesh.renderOrder = 1 - (data[(rows[0] ?? 0) + 2] ?? 0) / 100000;
    rows.forEach((i, k) => {
      put(mesh, k, i);
      around.expandByPoint(place);
      // Its kind, how yellow it is and how bright.
      own.set([data[i + 5] ?? 0, random() + random() - 1, 0.95 + 0.4 * random()], k * 3);
    });
    card.setAttribute('plant', new InstancedBufferAttribute(own, 3));
    around.radius += 20;
    mesh.boundingSphere = around;
    mesh.customDepthMaterial = depth;
    mesh.castShadow = mesh.receiveShadow = true;
    meshes.push(mesh);
  }
  // In random order, so that any share of the grass is spread evenly.
  for (const [k, row] of grass.entries()) {
    const other = Math.floor(random() * grass.length);
    grass[k] = grass[other] ?? row;
    grass[other] = row;
  }
  const patches = new Map<string, number[]>();
  for (const i of grass) {
    const name = [data[i] ?? 0, data[i + 2] ?? 0].map((v) => Math.floor(v / PATCH)).join(' ');
    const patch = patches.get(name);
    if (patch) patch.push(i);
    else patches.set(name, [i]);
  }
  const [shape, green] = [tuft(), meadow()];
  const meadows = [...patches.values()].map((rows) => {
    const mesh = new InstancedMesh(shape, green, rows.length);
    const around = new Sphere().makeEmpty();
    rows.forEach((i, k) => {
      put(mesh, k, i);
      around.expandByPoint(place);
    });
    around.radius += 1;
    mesh.boundingSphere = around;
    mesh.receiveShadow = true;
    return mesh;
  });
  return { plants: meshes, meadow: new Meadow(meadows) };
}
