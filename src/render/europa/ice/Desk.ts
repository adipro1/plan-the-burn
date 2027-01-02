import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Shape,
  SphereGeometry,
  SpotLight,
  TorusGeometry,
  type Texture,
  Vector2,
  type WebGLRenderer,
} from 'three';
import { handShape } from './hand.ts';
import { mix, smooth } from '../../mars/voyage/Reel.ts';

const round = (w: number, h: number, r: number): Shape => {
  const s = new Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
};

/** Fine scratches and dust, so that painted metal is never one smooth colour. */
function worn(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ink = canvas.getContext('2d');
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (ink) {
    ink.fillStyle = '#9a9a9a';
    ink.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26000; i++) {
      const v = Math.round(118 + dice() * 74);
      ink.fillStyle = `rgb(${String(v)} ${String(v)} ${String(v)} / 0.35)`;
      ink.fillRect(dice() * 512, dice() * 512, 1 + dice() * 1.6, 1 + dice() * 1.6);
    }
    for (let i = 0; i < 90; i++) {
      const [x, y, a] = [dice() * 512, dice() * 512, dice() * 6.3];
      const long = 8 + dice() * 46;
      ink.strokeStyle = `rgb(225 225 225 / ${String(0.05 + dice() * 0.16)})`;
      ink.lineWidth = 0.7;
      ink.beginPath();
      ink.moveTo(x, y);
      ink.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
      ink.stroke();
    }
  }
  return new CanvasTexture(canvas);
}

/** The words on the plate under the button, pressed into metal. */
function plate(words: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [768, 128];
  const ink = canvas.getContext('2d');
  if (ink) {
    ink.fillStyle = '#d3d6da';
    ink.fillRect(0, 0, 768, 128);
    ink.fillStyle = '#131a26';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = "650 66px 'Archivo', sans-serif";
    ink.fillText(words, 384, 68);
  }
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  made.anisotropy = 8;
  return made;
}

/**
 * The last button in mission control, from near by. Of whoever presses it only the hand is seen.
 * Lengths in cm, y is up, and the button is in the middle.
 */
export class Desk {
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(33, 16 / 9, 1, 400);
  readonly #button = new Group();
  readonly #hand = new Group();
  readonly #lamp: MeshStandardMaterial;
  readonly #ring: MeshBasicMaterial;
  readonly #spot = new SpotLight(0xffe0b8, 15000, 170, 0.5, 0.9, 2);
  readonly #gone: { dispose(): void }[] = [];
  /** cm by which the camera moves to the left, so that the drawing is seen as well. */
  #aside = 0;

  constructor(mirror: Texture, words: string, small: boolean) {
    const scene = this.#scene;
    scene.environment = mirror;
    scene.environmentIntensity = 0.5;
    scene.background = new Color(0x02040a);
    const keep = <T extends { dispose(): void }>(one: T): T => {
      this.#gone.push(one);
      return one;
    };
    const skin = keep(worn());
    const metal = (color: number, rough: number, shine: number) =>
      keep(
        new MeshStandardMaterial({ color, roughness: rough, metalness: shine, roughnessMap: skin }),
      );
    const add = (
      shape: ConstructorParameters<typeof Mesh>[0],
      material: MeshStandardMaterial,
      to: Group | Scene = scene,
    ) => {
      const mesh = new Mesh(keep(shape as BoxGeometry), material);
      mesh.castShadow = mesh.receiveShadow = true;
      to.add(mesh);
      return mesh;
    };
    const paint = metal(0x344a6b, 0.66, 0.2);
    const dark = metal(0x1b2432, 0.62, 0.35);
    const steel = metal(0xb9bec6, 0.42, 0.95);
    const bevel = {
      bevelEnabled: true,
      bevelSize: 0.18,
      bevelThickness: 0.18,
      bevelSegments: 4,
      curveSegments: 10,
    };
    // The panel, and a raised piece that belongs to this button alone.
    const panel = add(new BoxGeometry(190, 6, 84), paint);
    panel.position.y = -4.6;
    const own = add(new ExtrudeGeometry(round(19, 23, 1.6), { depth: 1.1, ...bevel }), dark);
    own.rotation.x = -Math.PI / 2;
    own.position.set(0, -1.5, 1.6);
    for (const x of [-8, 8])
      for (const z of [-8.4, 11.6]) {
        const screw = add(new CylinderGeometry(0.55, 0.6, 0.3, 24), steel);
        screw.position.set(x, 0, z);
        const slot = add(new BoxGeometry(0.85, 0.06, 0.13), dark);
        slot.position.set(x, 0.17, z);
        slot.rotation.y = x * 1.3 + z;
      }
    // A collar, so that nobody presses it with an elbow.
    const collar = [
      [5.1, -0.4],
      [6.3, -0.4],
      [6.3, 0.9],
      [6.05, 1.35],
      [5.5, 1.45],
      [5.1, 1.2],
      [5.1, -0.4],
    ].map(([x = 0, y = 0]) => new Vector2(x, y));
    add(new LatheGeometry(collar, 96), steel);
    this.#ring = keep(new MeshBasicMaterial({ color: 0xff5a3c }));
    const ring = new Mesh(keep(new TorusGeometry(4.86, 0.16, 12, 96)), this.#ring);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.5;
    scene.add(ring);
    this.#lamp = keep(
      new MeshStandardMaterial({
        color: 0xb3261c,
        roughness: 0.34,
        metalness: 0,
        emissive: 0xff2a14,
        emissiveIntensity: 0.35,
      }),
    );
    const top = [
      [0, 2.25],
      [1.5, 2.27],
      [3, 2.4],
      [3.9, 2.52],
      [4.25, 2.44],
      [4.42, 2.15],
      [4.45, 1.6],
      [4.45, -1],
    ].map(([x = 0, y = 0]) => new Vector2(x, y));
    add(new LatheGeometry(top.toReversed(), 96), this.#lamp, this.#button);
    scene.add(this.#button);
    // Its name on a small plate.
    const sign = keep(plate(words));
    const signs = keep(new MeshStandardMaterial({ map: sign, roughness: 0.5, metalness: 0.55 }));
    const label = add(new BoxGeometry(11.6, 0.14, 2.1), steel);
    label.position.set(0, -0.12, 9);
    const name = add(new PlaneGeometry(11.4, 1.9), signs);
    name.rotation.x = -Math.PI / 2;
    name.position.set(0, -0.04, 9);
    // The neighbours: switches in rows that somebody has used for years.
    const count = small ? 46 : 36;
    const [foot, lever] = [
      new InstancedMesh(keep(new CylinderGeometry(0.85, 1, 0.5, 20)), steel, count),
      new InstancedMesh(keep(new CapsuleGeometry(0.26, 1.7, 6, 14)), steel, count),
    ];
    const at = new Matrix4();
    const lean = new Matrix4();
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const column = Math.floor(i / 2) % 6;
      const row = Math.floor(i / 12);
      const [x, z] = [side * (18 + column * 5.4), -19 + row * 9.5];
      at.makeTranslation(x, -1.4, z);
      foot.setMatrixAt(i, at);
      const up = (i * 7) % 5 < 2 ? 0.5 : -0.5;
      at.makeTranslation(x, -0.4, z).multiply(lean.makeRotationX(up));
      lever.setMatrixAt(i, at);
    }
    foot.castShadow = lever.castShadow = foot.receiveShadow = true;
    scene.add(foot, lever);
    if (!small) {
      // The first drawing of the ship came along. It hung on the wall for all these years.
      const paper = keep(new MeshStandardMaterial({ map: keep(drawing()), roughness: 0.92 }));
      const sheet = add(new PlaneGeometry(11.6, 8.3), paper);
      sheet.rotation.set(-Math.PI / 2, 0, 0.16);
      sheet.position.set(-16.6, -1.55, 9.5);
      this.#aside = 5;
    }
    // Far behind it, out of focus: the lamps and screens of the room.
    const glow = keep(blurred());
    for (const [x, y, w, h, color] of [
      [-66, 4, 62, 30, 0x2f6ea8],
      [6, 7, 58, 26, 0x1f5a98],
      [70, 3, 46, 26, 0x2a7a96],
      [-28, -7, 11, 11, 0xffb25a],
      [41, -9, 9, 9, 0xffb25a],
      [-92, -8, 9, 9, 0x43d692],
      [22, -11, 7, 7, 0xff7a5a],
    ] as const) {
      const light = new Mesh(
        keep(w > 10 ? new PlaneGeometry(w, h) : new CircleGeometry(w / 2, 40)),
        keep(
          new MeshBasicMaterial({
            color,
            map: glow,
            transparent: true,
            opacity: 0.5,
            depthWrite: false,
          }),
        ),
      );
      light.position.set(x, y + 4, -120);
      scene.add(light);
    }
    // The hand, in the sleeve of the agency. That of a child is smaller.
    const skinned = keep(
      new MeshStandardMaterial({ color: 0xad7a62, roughness: 1, roughnessMap: skin }),
    );
    add(handShape(), skinned, this.#hand);
    const nail = keep(new MeshStandardMaterial({ color: 0xc79a86, roughness: 0.3 }));
    const thumb = add(new SphereGeometry(0.5, 20, 14), nail, this.#hand);
    thumb.scale.set(0.9, 0.24, 1.15);
    thumb.position.set(-1.72, 2.26, 8.1);
    thumb.rotation.set(0.12, 0.2, 0.35);
    const cloth = metal(0x1d4470, 0.95, 0);
    const sleeve = [
      [2.75, 0.2],
      [3.15, 0],
      [3.45, 0.25],
      [3.5, 1.9],
      [3.3, 2.2],
      [3.7, 6],
      [3.9, 9],
      [4.5, 34],
    ].map(([x = 0, y = 0]) => new Vector2(x, y));
    const arm = add(new LatheGeometry(sleeve, 48), cloth, this.#hand);
    cloth.side = DoubleSide;
    arm.position.set(3.5, 4.6, 20.4);
    arm.rotation.set(Math.PI / 2 - 0.1, 0, -0.07);
    this.#hand.scale.setScalar(small ? 0.82 : 1);
    scene.add(this.#hand);
    const spot = this.#spot;
    spot.position.set(-15, 46, 30);
    spot.target.position.set(0, 0, 1);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.radius = 7;
    spot.shadow.bias = -0.0006;
    spot.shadow.normalBias = 0.09;
    spot.shadow.camera.near = 20;
    spot.shadow.camera.far = 90;
    const rim = new DirectionalLight(0x5c9be0, 0.9);
    rim.position.set(30, 20, -60);
    scene.add(spot, spot.target, rim, new HemisphereLight(0x53709a, 0x0a0e16, 0.35));
  }

  /** `near` is where the hand is, 0 away and 1 on the button. `down` is how far it is pressed. */
  draw(
    gl: WebGLRenderer,
    aspect: number,
    share: number,
    near: number,
    down: number,
    clock: number,
  ): void {
    const camera = this.#camera;
    const s = smooth(0, 1, share);
    camera.aspect = aspect;
    camera.position.set(mix(13, 9, s) - this.#aside, mix(18, 16.5, s), mix(43, 37, s));
    camera.lookAt(mix(1.5, 2, s) - this.#aside, mix(0.6, 0.2, s), mix(1, 3.5, s));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#button.position.y = -1.15 * down;
    const n = smooth(0, 1, near);
    this.#hand.position.set(mix(9, 0.3, n), mix(5.5, 2.2, n) - 1.15 * down, mix(21, 0.6, n));
    this.#hand.rotation.set(0, 0.5, 0);
    this.#hand.visible = near > 0;
    // It breathes as long as it waits. Pressed, its light goes out.
    const light = (1 - 0.93 * smooth(0.5, 1, down)) * (0.82 + 0.18 * Math.sin(clock * 2));
    this.#lamp.emissiveIntensity = 0.42 * light;
    this.#ring.color.setRGB(1, 0.2, 0.1).multiplyScalar(0.05 + 2.1 * light);
    gl.toneMappingExposure = 0.72;
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, camera);
  }

  dispose(): void {
    for (const one of this.#gone) one.dispose();
    this.#spot.shadow.dispose();
    this.#scene.traverse((one) => {
      if (one instanceof InstancedMesh) one.dispose();
    });
  }
}

/** Squared paper, an ink pen, and the ship as somebody has thought of it first. */
function drawing(): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 732];
  const ink = canvas.getContext('2d');
  if (ink) {
    ink.fillStyle = '#efe8d6';
    ink.fillRect(0, 0, 1024, 732);
    ink.strokeStyle = 'rgb(120 160 200 / 0.4)';
    ink.lineWidth = 1.5;
    ink.beginPath();
    for (let x = 32; x < 1024; x += 32) ink.rect(x, -5, 0, 750);
    for (let y = 32; y < 732; y += 32) ink.rect(-5, y, 1040, 0);
    ink.stroke();
    ink.strokeStyle = '#1e3357';
    ink.lineCap = ink.lineJoin = 'round';
    ink.lineWidth = 7;
    for (const path of [
      // The body with its engine, the dish, two wings in panels, the poles and the arm of the compass.
      'M470 300h84v150h-84zM486 450l-14 42h80l-14-42M470 340h84M470 410h84',
      'M440 238q72 62 144 0M512 268v32M512 268l-14-46M512 268l14-46',
      'M470 348H96v74h374M554 348h374v74H554M190 348v74M284 348v74M378 348v74M646 348v74M740 348v74M834 348v74',
      'M238 180v410M786 180v410',
      'M540 450l92 130M560 474l16-10M584 508l16-10M608 542l16-10',
    ])
      ink.stroke(new Path2D(path));
    ink.lineWidth = 3;
    ink.stroke(
      new Path2D('M96 640h832M96 626v28M928 626v28M700 96q70-46 150 0M850 96l-26-4M850 96l-10-24'),
    );
    // Where a cup once stood.
    ink.strokeStyle = 'rgb(140 96 50 / 0.28)';
    ink.lineWidth = 11;
    ink.beginPath();
    ink.arc(890, 640, 74, 0.4, 5.9);
    ink.stroke();
    ink.fillStyle = 'rgb(0 0 0 / 0.05)';
    ink.fillRect(508, 0, 8, 732);
  }
  const made = new CanvasTexture(canvas);
  made.colorSpace = SRGBColorSpace;
  made.anisotropy = 8;
  return made;
}

/** A light without an edge. */
function blurred(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ink = canvas.getContext('2d');
  if (ink) {
    ink.filter = 'blur(13px)';
    ink.fillStyle = '#fff';
    ink.fillRect(26, 26, 76, 76);
  }
  return new CanvasTexture(canvas);
}
