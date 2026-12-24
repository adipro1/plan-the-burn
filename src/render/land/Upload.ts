import { BufferGeometry, Mesh, MeshBasicMaterial, Sphere } from 'three';

/**
 * Brings the corners of large shapes to the graphics chip before anybody sees them: one list in
 * every picture, so that no picture has to wait for all of them.
 */
class Upload {
  readonly #waiting: BufferGeometry[] = [];
  /** Nothing is drawn of it, but Three.js hands its corners to the chip like those of others. */
  readonly carrier = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ visible: false }));

  constructor() {
    this.carrier.frustumCulled = false;
    this.carrier.visible = false;
    this.carrier.name = 'upload';
  }

  add(shape: BufferGeometry): void {
    for (const [name, list] of Object.entries(shape.attributes)) {
      const part = new BufferGeometry().setAttribute(name, list);
      // Three.js asks for it to sort what it draws.
      part.boundingSphere = new Sphere();
      this.#waiting.push(part);
    }
  }

  /** Before every picture: the next list goes along with it. */
  update(): void {
    const next = this.#waiting.shift();
    this.carrier.visible = next !== undefined;
    if (next) this.carrier.geometry = next;
  }
}

export const upload = new Upload();
