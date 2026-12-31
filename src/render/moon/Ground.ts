import {
  BufferAttribute,
  BufferGeometry,
  DepthTexture,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type MeshLambertMaterial,
  NearestFilter,
  OrthographicCamera,
  type PerspectiveCamera,
  Quaternion,
  type Scene,
  UnsignedIntType,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '../../sim/rng.ts';
import { REACH, type Regolith, moonSurface, regolith } from './regolith.ts';

/** What a ground has to know about itself. Heights and lengths in m. */
export interface Land {
  /** Stones on 100 m². */
  readonly place: { readonly stones: number };
  /** Details smaller than `fine` are left out. */
  heightAt(x: number, z: number, fine: number): number;
  normalAt(x: number, z: number, fine: number): readonly [number, number, number];
}

/** Rings around the lander, each a little larger than the one before, out to the horizon. */
const AROUND = 176;
const FIRST = 0.42;
const GROWS = 1.0405;
const RINGS = Math.ceil(Math.log(250000 / FIRST) / Math.log(GROWS));
const SECTORS = 16;
/** The rings around the lander are always drawn, and the wide ones only where the camera looks. */
const NEAR_RINGS = Math.ceil(Math.log(40 / FIRST) / Math.log(GROWS));
const CORNERS = 1 + RINGS * AROUND;
/** The ground itself throws its shadow only into its own pictures. Cameras for those see this layer. */
export const THROWS = 3;
const SHADE = 2048;

/** The stones: how many of each kind, how far out they lie, and their sizes, m. */
const STONES = [
  { count: 850, detail: 0, from: 1.1, to: 17, small: 0.02, large: 0.09 },
  { count: 130, detail: 2, from: 2.6, to: 40, small: 0.1, large: 0.75 },
  { count: 250, detail: 1, from: 30, to: 330, small: 0.35, large: 2.6 },
] as const;

/** So far around the craft lies no stone, m. */
const CLEAN = 7;

const WAY = new Vector3();
const PUT = new Matrix4();
/** Where along a sector the camera asks whether it sees it, m. */
const LOOKS = [38, 90, 400, 200000] as const;

/** One stone: a ball that was cut and hit until it had sides. */
function stone(detail: number, seed: number): BufferGeometry {
  const random = createRandom(seed);
  const shape = mergeVertices(
    new IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'),
  );
  const cuts = Array.from({ length: 9 }, () => {
    const way = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    return { way, at: 0.6 + 0.3 * random() };
  });
  const place = shape.getAttribute('position');
  const p = new Vector3();
  for (let i = 0; i < place.count; i++) {
    p.fromBufferAttribute(place, i);
    p.multiplyScalar(0.93 + 0.14 * random());
    for (const { way, at } of cuts) {
      const over = p.dot(way) - at;
      if (over > 0) p.addScaledVector(way, -over * 0.86);
    }
    place.setXYZ(i, p.x, p.y * 0.72, p.z * 0.9);
  }
  // Broken stone has sides, but the edges between them are worn.
  shape.computeVertexNormals();
  const cut = shape.toNonIndexed();
  const flat = cut.clone();
  flat.computeVertexNormals();
  const [soft, hard] = [cut.getAttribute('normal'), flat.getAttribute('normal')];
  const n = new Vector3();
  for (let i = 0; i < soft.count; i++) {
    n.fromBufferAttribute(soft, i).multiplyScalar(0.4);
    p.fromBufferAttribute(hard, i);
    n.add(p).normalize();
    soft.setXYZ(i, n.x, n.y, n.z);
  }
  return cut;
}

/** Where a corner of the mesh is in its list. */
const spot = (j: number, i: number) =>
  j < 0 ? 0 : (1 + Math.min(RINGS - 1, j) * AROUND + ((i + AROUND) % AROUND)) * 3;

interface Copy {
  readonly group: Group;
  readonly place: BufferAttribute;
  readonly normal: BufferAttribute;
  readonly sectors: readonly Mesh<BufferGeometry>[];
  readonly stones: readonly InstancedMesh[];
  centre: { x: number; z: number };
  land: Land | null;
  /** Where the stone lies that can also lie under a foot. */
  readonly first: Matrix4;
}

/**
 * The ground from the lander to the horizon. There are two copies: while one is on the screen, the
 * other can be made for the next place, in small steps.
 */
export class Ground {
  readonly group = new Group();
  readonly #copies: readonly [Copy, Copy];
  #shown = 0;
  readonly #targets: readonly WebGLRenderTarget[];
  readonly #cameras = REACH.map(() => new OrthographicCamera());
  readonly #plain = new MeshBasicMaterial({ colorWrite: false });
  #work: Generator<void, void> | null = null;
  readonly #materials: readonly [MeshLambertMaterial, MeshLambertMaterial];

  readonly #marks: Regolith;

  constructor(surface: (rock: boolean) => MeshLambertMaterial = moonSurface, marks = regolith) {
    this.#marks = marks;
    this.#materials = [surface(false), surface(true)];
    const shapes = STONES.map(({ detail }, i) => stone(detail, 11 + i * 5));
    const index = this.#index();
    this.#copies = [this.#copy(index, shapes), this.#copy(index, shapes)];
    this.#copies[1].group.visible = false;
    this.group.add(this.#copies[0].group, this.#copies[1].group);
    this.#targets = REACH.map((_, i) => {
      const depth = new DepthTexture(SHADE, SHADE, UnsignedIntType);
      depth.compareFunction = LessEqualCompare;
      depth.minFilter = depth.magFilter = LinearFilter;
      const target = new WebGLRenderTarget(SHADE, SHADE, {
        depthTexture: depth,
        minFilter: NearestFilter,
        magFilter: NearestFilter,
      });
      const shade = this.#marks.shades[i];
      if (shade) shade.value = depth;
      return target;
    });
  }

  #index(): BufferAttribute[] {
    const wide = AROUND / SECTORS;
    // The last one is the middle, all around.
    return Array.from({ length: SECTORS + 1 }, (_, s) => {
      const list: number[] = [];
      const middle = s === SECTORS;
      for (let j = middle ? 0 : NEAR_RINGS; j < (middle ? NEAR_RINGS : RINGS); j++)
        for (let k = 0; k < (middle ? AROUND : wide); k++) {
          const i = middle ? k : s * wide + k;
          const next = (i + 1) % AROUND;
          const a = 1 + j * AROUND + i;
          const b = 1 + j * AROUND + next;
          if (j === 0) list.push(0, a, b);
          if (j + 1 < RINGS) list.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
        }
      return new BufferAttribute(Uint32Array.from(list), 1);
    });
  }

  #copy(index: readonly BufferAttribute[], shapes: readonly BufferGeometry[]): Copy {
    const place = new BufferAttribute(new Float32Array(CORNERS * 3), 3);
    const normal = new BufferAttribute(new Float32Array(CORNERS * 3), 3);
    place.usage = normal.usage = DynamicDrawUsage;
    const group = new Group();
    const sectors = index.map((list) => {
      const shape = new BufferGeometry();
      shape.setAttribute('position', place);
      shape.setAttribute('normal', normal);
      shape.setIndex(list);
      const mesh = new Mesh(shape, this.#materials[0]);
      mesh.receiveShadow = true;
      mesh.layers.enable(THROWS);
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    });
    const stones = STONES.map(({ count }, i) => {
      const mesh = new InstancedMesh(shapes[i], this.#materials[1], count);
      mesh.receiveShadow = true;
      // Only the near ones are so small that they need the finest shadow.
      mesh.castShadow = i === 1;
      if (i > 0) mesh.layers.enable(THROWS);
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    });
    return {
      group,
      place,
      normal,
      sectors,
      stones,
      centre: { x: 0, z: 0 },
      land: null,
      first: new Matrix4(),
    };
  }

  /** Begins to make the ground around another place. `step` goes on with it. */
  prepare(land: Land, centre: { x: number; z: number }, foot: number): void {
    const copy = this.#copies[1 - this.#shown];
    if (!copy) return;
    copy.land = land;
    copy.centre = centre;
    this.#work = this.#make(copy, land, centre, foot);
  }
  /** Works for some milliseconds. True when nothing is left to do. */
  step(most: number): boolean {
    const until = performance.now() + most;
    while (this.#work) {
      if (this.#work.next().done) this.#work = null;
      if (performance.now() > until) break;
    }
    return this.#work === null;
  }

  /** The ground that was prepared takes the place of the other one. */
  show(): void {
    this.step(Infinity);
    this.#shown = 1 - this.#shown;
    this.#copies.forEach((copy, i) => {
      copy.group.visible = i === this.#shown;
    });
    const { centre } = this.#now;
    this.#marks.moved.value.set(centre.x, 0, centre.z);
  }
  /** Puts a stone of this size under a foot, or takes it away again with 0. Nothing else changes. */
  foot(size: number): void {
    const { stones, first } = this.#now;
    const mesh = stones[1];
    if (!mesh) return;
    PUT.copy(first);
    if (size > 0) {
      PUT.makeScale(size * 0.8, size * 0.92, size * 0.8);
      PUT.setPosition(0.95, size * 0.28, 0.95);
    }
    mesh.setMatrixAt(0, PUT);
    mesh.instanceMatrix.needsUpdate = true;
  }
  /** Leaves out the wide ground that this camera cannot see. */
  look(camera: PerspectiveCamera): void {
    const { sectors } = this.#now;
    camera.getWorldDirection(WAY);
    // The lower corners of a picture from above look back past the camera.
    const steep = WAY.y < -0.5;
    const flat = Math.hypot(WAY.x, WAY.z) || 1;
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const most = Math.cos(Math.min(3.1, half / Math.max(0.5, flat) + 0.2));
    for (let s = 0; s < SECTORS; s++) {
      const mesh = sectors[s];
      if (!mesh) continue;
      let seen = steep;
      for (let k = 0; !seen && k <= 4; k++) {
        const a = ((s + k / 4) / SECTORS) * 2 * Math.PI;
        for (const r of LOOKS) {
          const x = Math.cos(a) * r - camera.position.x;
          const z = -Math.sin(a) * r - camera.position.z;
          if ((x * WAY.x + z * WAY.z) / (flat * (Math.hypot(x, z) || 1)) > most) seen = true;
        }
      }
      mesh.visible = seen;
    }
  }
  get #now(): Copy {
    return this.#copies[this.#shown === 0 ? 0 : 1];
  }
  /** Height of the ground that is on the screen, where the lander stands at 0. */
  heightAt(x: number, z: number): number {
    const { land, centre } = this.#now;
    if (!land) return 0;
    return land.heightAt(centre.x + x, centre.z + z, 0.2) - land.heightAt(centre.x, centre.z, 0.2);
  }
  normalAt(x: number, z: number): readonly [number, number, number] {
    const { land, centre } = this.#now;
    return land ? land.normalAt(centre.x + x, centre.z + z, 0.4) : [0, 1, 0];
  }

  *#make(copy: Copy, land: Land, centre: { x: number; z: number }, foot: number) {
    const place = copy.place.array as Float32Array;
    const normal = copy.normal.array as Float32Array;
    const level = land.heightAt(centre.x, centre.z, 0.2);
    place.fill(0);
    let r = FIRST;
    for (let j = 0; j < RINGS; j++, r *= GROWS) {
      // Details finer than the mesh can show would only flicker.
      const fine = Math.max(0.1, r * 0.031);
      for (let i = 0; i < AROUND; i++) {
        const a = (i / AROUND) * 2 * Math.PI;
        const [x, z] = [Math.cos(a) * r, -Math.sin(a) * r];
        const at = (1 + j * AROUND + i) * 3;
        place[at] = x;
        place[at + 1] = land.heightAt(centre.x + x, centre.z + z, fine) - level;
        place[at + 2] = z;
        if (i % 24 === 23) yield;
      }
    }
    // How every corner leans, from its neighbours on the ring and on the rings beside it.
    normal.set([0, 1, 0]);
    for (let j = 0; j < RINGS; j++) {
      for (let i = 0; i < AROUND; i++) {
        const [a, b, c, d] = [spot(j, i - 1), spot(j, i + 1), spot(j - 1, i), spot(j + 1, i)];
        const at = (k: number, n: number) => place[k + n] ?? 0;
        const [ux, uy, uz] = [at(b, 0) - at(a, 0), at(b, 1) - at(a, 1), at(b, 2) - at(a, 2)];
        const [vx, vy, vz] = [at(d, 0) - at(c, 0), at(d, 1) - at(c, 1), at(d, 2) - at(c, 2)];
        const [nx, ny, nz] = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux];
        const long = Math.hypot(nx, ny, nz) || 1;
        const s = ny < 0 ? -1 : 1;
        const k = spot(j, i);
        normal[k] = (nx * s) / long;
        normal[k + 1] = (ny * s) / long;
        normal[k + 2] = (nz * s) / long;
      }
      yield;
    }
    copy.place.needsUpdate = copy.normal.needsUpdate = true;
    yield* this.#throwStones(copy, land, centre, level, foot);
  }

  *#throwStones(
    copy: Copy,
    land: Land,
    centre: { x: number; z: number },
    level: number,
    foot: number,
  ) {
    const random = createRandom(Math.round(centre.x * 3 + 77));
    const move = new Matrix4();
    const turn = new Quaternion();
    const [at, size, axis] = [new Vector3(), new Vector3(), new Vector3()];
    for (const [n, kind] of STONES.entries()) {
      const mesh = copy.stones[n];
      if (!mesh) continue;
      const share = Math.min(1, land.place.stones / 17) ** 0.6;
      for (let i = 0; i < kind.count; i++) {
        // Most lie near by, where they can be seen.
        let far = kind.from + (kind.to - kind.from) * random() ** (n === 2 ? 1.1 : 0.85);
        const a = random() * 6.2832;
        let wide = kind.small + (kind.large - kind.small) * random() ** (n === 0 ? 2 : 5);
        // The engine has blown the place clean. Only grains are left there.
        if (n === 0 && far < CLEAN) wide = Math.min(wide, 0.028);
        else if (far < CLEAN + wide) far = CLEAN + wide + random() * 6;
        const [x, z] = [Math.cos(a) * far, Math.sin(a) * far];
        const here = random() < share || n === 0;
        const y = here ? land.heightAt(centre.x + x, centre.z + z, 0.2) - level : -900;
        at.set(x, y + wide * (0.32 - 0.36 * random()), z);
        axis.set(random() - 0.5, 1 + random(), random() - 0.5).normalize();
        turn.setFromAxisAngle(axis, random() * 6.2832);
        size.set(wide, wide * (0.6 + 0.5 * random()), wide * (0.7 + 0.5 * random()));
        if (i === 0 && n === 1 && foot > 0) {
          // The one under a foot.
          at.set(0.95, foot * 0.28, 0.95);
          size.set(foot * 0.8, foot * 0.92, foot * 0.8);
        }
        mesh.setMatrixAt(i, move.compose(at, turn, size));
        if (i === 0 && n === 1) copy.first.copy(move);
        if (i % 40 === 39) yield;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Draws the shadows of hills and stones once. They stay as long as the Sun does. */
  shade(gl: WebGLRenderer, scene: Scene, which: readonly number[] = [0, 1, 2]): void {
    const sun = this.#marks.sun.value;
    const before = gl.getRenderTarget();
    const fresh = gl.shadowMap.needsUpdate;
    gl.shadowMap.needsUpdate = false;
    const material = scene.overrideMaterial;
    const { sectors } = this.#now;
    for (const one of sectors) one.visible = true;
    const ranges = sectors.map(({ geometry }) => geometry.drawRange.count);
    const towards = Math.atan2(-sun.z, sun.x);
    scene.overrideMaterial = this.#plain;
    REACH.forEach((reach, i) => {
      const [camera, target] = [this.#cameras[i], this.#targets[i]];
      if (!camera || !target || !which.includes(i)) return;
      // Stones that are smaller than a dot of this shadow cost a lot and throw none.
      this.#now.stones.forEach((one, kind) => (one.visible = kind > i));
      const wide = reach * 1.02;
      camera.left = camera.bottom = -wide;
      camera.right = camera.top = wide;
      const long = reach * 1.6 + 4000;
      camera.near = 0;
      camera.far = long * 2;
      camera.position.copy(sun).multiplyScalar(long);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);
      camera.layers.set(THROWS);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      // What lies far aside of the way to the Sun throws nothing into this picture.
      const rings = Math.ceil(Math.log((reach * 2.2) / FIRST) / Math.log(GROWS));
      for (let s = 0; s < SECTORS; s++) {
        const { drawRange } = sectors[s]?.geometry ?? {};
        const aside = Math.cos(((s + 0.5) / SECTORS) * 2 * Math.PI - towards);
        if (!drawRange || !Number.isFinite(rings) || aside > 0.75) continue;
        const wanted = Math.max(0, rings - NEAR_RINGS) * (AROUND / SECTORS) * 6;
        drawRange.count = Math.min(ranges[s] ?? Infinity, wanted);
      }
      gl.setRenderTarget(target);
      gl.clear();
      gl.render(scene, camera);
      sectors.forEach(({ geometry }, s) => (geometry.drawRange.count = ranges[s] ?? Infinity));
      this.#marks.toShade.value[i]
        ?.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse);
      this.#marks.dots.value.setComponent(i, (2 * wide) / SHADE);
    });
    for (const one of this.#now.stones) one.visible = true;
    scene.overrideMaterial = material;
    gl.shadowMap.needsUpdate = fresh;
    gl.setRenderTarget(before);
  }

  dispose(): void {
    for (const target of this.#targets) {
      target.depthTexture?.dispose();
      target.dispose();
    }
    for (const { sectors, stones } of this.#copies) {
      for (const one of sectors) one.geometry.dispose();
      for (const one of stones) {
        one.geometry.dispose();
        one.dispose();
      }
    }
    for (const one of [...this.#materials, this.#plain]) one.dispose();
  }
}
