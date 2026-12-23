import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  Group,
  PerspectiveCamera,
  Scene,
  Sphere,
  WebGLRenderer,
} from 'three';
import type { WorkshopView } from './WorkshopView.ts';
import type { ShipParts } from './shipParts.ts';

const SIZE = 256;
/** What is on each picture. Some parts make no sense without the ring they are fixed to. */
const PICTURES: Readonly<Record<string, readonly [model: string, height: number][]>> = {
  'engine-a': [['engine-a', 0]],
  'engine-b': [['engine-b', 0]],
  'engine-c': [['engine-c', 0]],
  'tank-s': [['tank-s', 0]],
  'tank-m': [['tank-m', 0]],
  'tank-l': [['tank-l', 0]],
  'tank-xl': [['tank-xl', 0]],
  'frame-light': [
    ['tank-s', 0],
    ['body-light-s', 0],
    ['ring-light', 2.63],
  ],
  'frame-standard': [
    ['tank-s', 0],
    ['body-standard-s', 0],
    ['ring-standard', 2.63],
  ],
  'frame-composite': [
    ['tank-s', 0],
    ['body-composite-s', 0],
    ['ring-composite', 2.63],
  ],
  'guidance-basic': [['guidance-basic', 0]],
  'guidance-mid': [['guidance-mid', 0]],
  'guidance-advanced': [['guidance-advanced', 0]],
  'power-battery': [
    ['ring-light', 0],
    ['power-battery', 0],
  ],
  'power-solar': [
    ['ring-light', 0],
    ['wing', 0],
  ],
  'payload-first-orbit': [['payload-first-orbit', 0]],
  'payload-higher-ground': [['payload-higher-ground', 0]],
  'payload-clean-sweep': [['payload-clean-sweep', 0]],
  'payload-long-look': [['payload-long-look', 0]],
  'payload-weather-eye': [['payload-weather-eye', 0]],
  'payload-fixed-star': [['payload-fixed-star', 0]],
};
/** Tanks are shown at one scale, so that their sizes can be compared. */
const TANK_RADIUS = 3.7;

/** Only for `scripts/photograph-parts.mjs`. The game itself never loads this. */
export async function photograph(
  workshop: WorkshopView,
  parts: ShipParts,
): Promise<Record<string, string>> {
  const gl = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(SIZE * 2, SIZE * 2);
  gl.toneMapping = ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.15;
  workshop.start(gl);
  while (!workshop.ready) await new Promise((resolve) => setTimeout(resolve, 100));
  const scene = new Scene();
  scene.environment = workshop.scene.environment;
  const key = new DirectionalLight(0xfff1e0, 3);
  key.position.set(4, 6, 6);
  const rim = new DirectionalLight(0x9fc0ff, 2);
  rim.position.set(-6, 2, -5);
  scene.add(key, rim);
  const camera = new PerspectiveCamera(18, 1, 0.1, 200);
  const photos: Record<string, string> = {};
  const small = document.createElement('canvas');
  small.width = small.height = SIZE;
  for (const [name, models] of Object.entries(PICTURES)) {
    const subject = new Group();
    for (const [model, height] of models) {
      const part = parts.copy(model);
      part.position.y = height;
      subject.add(part);
    }
    scene.add(subject);
    const { center, radius } = new Box3().setFromObject(subject).getBoundingSphere(new Sphere());
    const shown = name.startsWith('tank') ? TANK_RADIUS : radius;
    const distance = (shown / Math.sin((9 * Math.PI) / 180)) * 0.92;
    // Seen from the front, the wings would be a thin line across the picture.
    const [x, z] = name === 'power-solar' ? [0.9, 0.5] : [0.5, 0.84];
    camera.position.set(x, 0.22, z).normalize().multiplyScalar(distance).add(center);
    camera.lookAt(center);
    gl.render(scene, camera);
    const brush = small.getContext('2d');
    if (!brush) throw new Error('This browser cannot draw.');
    brush.clearRect(0, 0, SIZE, SIZE);
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(gl.domElement, 0, 0, SIZE, SIZE);
    photos[name] = small.toDataURL('image/webp', 0.86);
    scene.remove(subject);
  }
  return photos;
}
