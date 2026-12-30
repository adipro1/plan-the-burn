import {
  ACESFilmicToneMapping,
  BackSide,
  Box3,
  CircleGeometry,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Spherical,
  Vector3,
  WebGLRenderer,
} from 'three';
import '../../ui/styles.css';
import { loadPicture } from '../land/load.ts';
import { type Detail, RocketKit, type RocketModel } from './buildRocket.ts';
import type { RocketDesign } from './design.ts';
import { ENGINES, type EngineKey } from './engines.ts';
import type { Livery } from './looks.ts';

/**
 * A page for looking at the rocket parts in the light of the workshop. Drag to turn, wheel to come
 * closer. The address chooses what stands there:
 *   ?show=engines | kerosene | small ... or the name of a rocket below
 *   &explode=0..1 &turn= &tilt= &far= &at= (height it looks at) &detail=flight
 */
const LIVERIES = {
  white: { hull: 'white', accent: 0xffb71b, stripes: 'bands', name: 'Mission Horizon' },
  night: { hull: 'night', accent: 0xffb71b, stripes: 'long', name: 'Mission Horizon' },
  steel: { hull: 'steel', accent: 0xe2502f, stripes: 'bands', name: 'Mission Horizon' },
  check: { hull: 'white', accent: 0x2f7fd0, stripes: 'check', name: 'Mission Horizon' },
} as const satisfies Record<string, Livery>;

const ROCKETS: Readonly<Record<string, RocketDesign>> = {
  first: {
    stages: [
      { diameter: 1.2, length: 6.5, engine: 'kerosene', count: 1 },
      { diameter: 1.2, length: 2.2, engine: 'small', count: 1 },
    ],
    nose: { kind: 'cone' },
    fins: 'fixed',
    livery: LIVERIES.white,
  },
  middle: {
    stages: [
      { diameter: 1.8, length: 10, engine: 'kerosene', count: 9 },
      { diameter: 1.8, length: 3, engine: 'vacuum', count: 1 },
    ],
    nose: { kind: 'fairing', diameter: 2.2, load: true },
    fins: 'steering',
    livery: LIVERIES.check,
    frost: 1,
  },
  heavy: {
    stages: [
      { diameter: 2.6, length: 12, engine: 'main', count: 3 },
      { diameter: 1.8, length: 4, engine: 'vacuum', count: 1 },
    ],
    boosters: { count: 2 },
    nose: { kind: 'fairing', diameter: 2.6, load: true },
    fins: 'none',
    livery: LIVERIES.night,
  },
  tall: {
    stages: [
      { diameter: 1.8, length: 8, engine: 'methane', count: 3 },
      { diameter: 1.8, length: 3.6, engine: 'kerosene', count: 2 },
      { diameter: 1.2, length: 1.4, engine: 'small', count: 4 },
    ],
    nose: { kind: 'round' },
    fins: 'both',
    livery: { hull: 'white', accent: 0x43d692, stripes: 'long', name: 'Nordlicht' },
    frost: 0.8,
    soot: 0.5,
  },
  capsule: {
    stages: [
      { diameter: 2.6, length: 9, engine: 'methane', count: 9 },
      { diameter: 2.6, length: 3.4, engine: 'vacuum', count: 1 },
    ],
    boosters: { count: 4, length: 6 },
    nose: { kind: 'capsule' },
    fins: 'none',
    livery: LIVERIES.steel,
    soot: 0.8,
  },
};

const wish = new URLSearchParams(location.search);
const number = (name: string, normal: number) => Number(wish.get(name) ?? normal);

const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
gl.setPixelRatio(number('sharp', Math.min(2, devicePixelRatio)));
gl.toneMapping = ACESFilmicToneMapping;
gl.shadowMap.enabled = true;
gl.shadowMap.type = PCFShadowMap;
document.body.append(gl.domElement);
const scene = new Scene();
scene.background = new Color(0x0e1828);
const camera = new PerspectiveCamera(30, 1, 0.05, 300);
const eye = new Spherical(8, 1.4, 0.5);
const target = new Vector3();

/** The same light as in the workshop's room, from its picture. */
async function light(): Promise<void> {
  const picture = await loadPicture('workshop-light', { color: true, flip: true });
  picture.mapping = EquirectangularReflectionMapping;
  const around = new Scene();
  around.add(
    new Mesh(
      new SphereGeometry(10, 48, 32),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { picture: { value: picture } },
        vertexShader:
          'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform sampler2D picture;
          varying vec3 d;
          void main() {
            vec3 n = normalize(d);
            vec2 at = vec2(atan(n.x, -n.z) * 0.15915494 + 0.5, asin(clamp(n.y, -1.0, 1.0)) * 0.31830989 + 0.5);
            vec3 light = textureLod(picture, at, 0.0).rgb;
            float bright = max(light.r, max(light.g, light.b));
            gl_FragColor = vec4(light * (1.25 + 7.0 * smoothstep(0.85, 1.0, bright)), 1.0);
          }`,
      }),
    ),
  );
  const maker = new PMREMGenerator(gl);
  scene.environment = maker.fromScene(around, 0, 0.1, 100, { size: 256 }).texture;
  scene.environmentIntensity = 0.95;
  const day = new DirectionalLight(0xcfe4ff, 1.5);
  day.position.set(7, 4.5, -7);
  scene.add(key, key.target, day, new HemisphereLight(0xdcebff, 0x3c4d66, 0.75));
}
const key = new DirectionalLight(0xfff3e4, 2.5);

function floor(size: number): void {
  const ground = new Mesh(
    new CircleGeometry(size * 6, 64).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ color: 0x2b3a50, roughness: 0.5 }),
  );
  const ring = new Mesh(
    new RingGeometry(size * 0.98, size, 128).rotateX(-Math.PI / 2).translate(0, 0.004, 0),
    new MeshStandardMaterial({ color: 0xc9d2de, roughness: 0.6 }),
  );
  ground.receiveShadow = ring.receiveShadow = true;
  scene.add(ground, ring);
}

function show(thing: Group): void {
  scene.add(thing);
  thing.updateMatrixWorld(true);
  const box = new Box3().setFromObject(thing);
  const size = box.getSize(new Vector3());
  const reach = Math.max(size.y, size.x, size.z) * 0.6 + 0.5;
  key.position.set(-0.45, 0.85, 0.7).multiplyScalar(reach * 2.2);
  key.position.y += size.y / 2;
  key.target.position.set(0, size.y / 2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = reach * 0.003;
  Object.assign(key.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 0.1,
    far: reach * 6,
  });
  floor(Math.max(size.x, size.z) * 0.8 + 0.4);
  target.set(number('x', 0), number('at', size.y / 2), 0);
  eye.set(number('far', Math.max(size.y * 2.3, size.x * 1.6)), 0, number('turn', 0.5));
  eye.phi = Math.PI / 2 - number('tilt', 0.12);
}

function draw(): void {
  const { innerWidth: w, innerHeight: h } = window;
  gl.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camera.position.setFromSpherical(eye).add(target);
  camera.lookAt(target);
  gl.render(scene, camera);
}

const kit = await RocketKit.load();
await document.fonts.load("800 60px 'Archivo'");
await light();
const what = wish.get('show') ?? 'first';
const detail: Detail = wish.get('detail') === 'flight' ? 'flight' : 'workshop';
const livery = LIVERIES[(wish.get('livery') ?? 'white') as keyof typeof LIVERIES];
const engines = Object.keys(ENGINES).filter((one) => what === 'engines' || what === one);
const start = performance.now();
let model: RocketModel | null = null;
if (engines.length) {
  const row = new Group();
  let x = 0;
  for (const name of engines as EngineKey[]) {
    const { exit, height } = ENGINES[name];
    const wide = Math.max(exit, height * 0.22) + 0.12;
    x += wide;
    const mesh = new Mesh(kit.engine(name, livery, detail), kit.surface);
    mesh.position.set(x, height + 0.03, 0);
    mesh.rotation.y = number('spin', 0);
    mesh.castShadow = mesh.receiveShadow = true;
    row.add(mesh);
    x += wide;
  }
  row.children.forEach((one) => (one.position.x -= x / 2));
  show(row);
} else {
  const design = ROCKETS[what] ?? (ROCKETS['first'] as RocketDesign);
  model = kit.build(wish.has('livery') ? { ...design, livery } : design, detail);
  model.explode(number('explode', 0));
  show(model);
}
const took = performance.now() - start;
// A change of one stage only makes that stage anew.
const change = performance.now();
if (model) {
  const design = ROCKETS[what] ?? (ROCKETS['first'] as RocketDesign);
  const stages = design.stages.map((one, i) => (i ? one : { ...one, length: one.length + 0.5 }));
  kit.build({ ...design, stages }, detail).dispose();
}
const changed = performance.now() - change;
draw();
const { triangles, calls } = gl.info.render;
const sizes: Record<string, number> = {};
scene.traverse((one) => {
  if (one instanceof Mesh && one.material === kit.surface)
    sizes[`${one.parent?.name || 'engine'} ${String(one.id)}`] =
      ((one.geometry.getIndex()?.count ?? 0) / 3) * (one instanceof InstancedMesh ? one.count : 1);
});
Object.assign(window, {
  lab: { took, changed, triangles, calls, height: model?.height, sizes },
});
document.body.dataset['ready'] = 'yes';

let held = false;
addEventListener('pointerdown', () => (held = true));
addEventListener('pointerup', () => (held = false));
addEventListener('pointermove', (event) => {
  if (!held) return;
  eye.theta -= event.movementX * 0.006;
  eye.phi = Math.min(2.4, Math.max(0.1, eye.phi - event.movementY * 0.005));
  if (event.shiftKey) target.y += event.movementY * eye.radius * 0.002;
  draw();
});
addEventListener('wheel', (event) => {
  eye.radius *= Math.exp(event.deltaY * 0.001);
  draw();
});
addEventListener('resize', draw);
