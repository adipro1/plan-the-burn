import {
  type BufferGeometry,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Vector2,
} from 'three';

/** Round things in a shadow need few sides. */
const SIDES = 20;
const RINGS = 14;
/** The outline stays a little inside, so that nothing throws a shadow on itself. */
const INSIDE = 0.95;
/** Anything smaller throws its own shadow. */
const SMALL = 1200;

/** Drawn into the shadow only. In the picture itself it leaves nothing. */
const unseen = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const outlines = new WeakMap<BufferGeometry, BufferGeometry>();

/** The round hull around a shape, from its widest place at every height. */
function outlineOf(shape: BufferGeometry): BufferGeometry {
  const known = outlines.get(shape);
  if (known) return known;
  const place = shape.getAttribute('position');
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < place.count; i++) {
    low = Math.min(low, place.getY(i));
    high = Math.max(high, place.getY(i));
  }
  const rings: ({ r: number; y: number } | undefined)[] = Array(RINGS).fill(undefined);
  for (let i = 0; i < place.count; i++) {
    const y = place.getY(i);
    const at = Math.min(RINGS - 1, Math.floor(((y - low) / (high - low || 1)) * RINGS));
    const r = Math.hypot(place.getX(i), place.getZ(i));
    const ring = rings[at];
    if (!ring || r > ring.r) rings[at] = { r, y };
  }
  const found = rings.filter((ring) => ring !== undefined);
  const made = new LatheGeometry(
    [
      new Vector2(0, low),
      new Vector2((found[0]?.r ?? 0) * INSIDE, low),
      ...found.map(({ r, y }) => new Vector2(r * INSIDE, y)),
      new Vector2((found.at(-1)?.r ?? 0) * INSIDE, high),
      new Vector2(0, high),
    ],
    SIDES,
  );
  outlines.set(shape, made);
  shape.addEventListener('dispose', () => {
    made.dispose();
    outlines.delete(shape);
  });
  return made;
}

/**
 * Lets a round piece throw the shadow of its outline instead of every bolt that is on it. Its
 * meshes keep what they look like.
 */
export function castSimply(piece: Object3D): void {
  for (const one of [...piece.children]) {
    if (!(one instanceof Mesh) || !one.castShadow) continue;
    const mesh = one as Mesh<BufferGeometry, Material>;
    const { geometry } = mesh;
    const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
    if (corners / 3 < SMALL) continue;
    mesh.castShadow = false;
    let shadow: Mesh;
    if (mesh instanceof InstancedMesh) {
      const many = new InstancedMesh(outlineOf(geometry), unseen, mesh.count);
      // The same places, in the same memory.
      many.instanceMatrix = mesh.instanceMatrix as InstancedMesh['instanceMatrix'];
      shadow = many;
    } else shadow = new Mesh(outlineOf(geometry), unseen);
    shadow.castShadow = true;
    mesh.add(shadow);
  }
}
