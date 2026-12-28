import {
  Box3,
  Color,
  Mesh,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { RocketKit } from '../buildRocket.ts';
import type { Livery } from '../looks.ts';
import type { Bay } from './Bay.ts';

const [WIDE, HIGH] = [220, 180];

/**
 * Takes a picture of the satellite of each stranger in the light of the hall, for the hands of its
 * owner. Gives them back by the key of the stranger.
 */
export function photographRiders(
  gl: WebGLRenderer,
  { scene, key }: Bay,
  kit: RocketKit,
  livery: Livery,
  who: readonly string[],
): Map<string, string> {
  const pictures = new Map<string, string>();
  const target = Object.assign(
    new WebGLRenderTarget(WIDE, HIGH, { samples: 4, colorSpace: SRGBColorSpace }),
    // As in Screen: Three.js then finishes the colours in the materials.
    { isXRRenderTarget: true },
  );
  target.texture.internalFormat = 'RGBA8';
  const camera = new PerspectiveCamera(22, WIDE / HIGH, 0.1, 40);
  const page = document.createElement('canvas');
  page.width = WIDE;
  page.height = HIGH;
  const pen = page.getContext('2d');
  const shown = scene.children.filter((one) => one.visible && !('isLight' in one));
  for (const one of shown) one.visible = false;
  const [color, alpha] = [gl.getClearColor(new Color()), gl.getClearAlpha()];
  gl.setClearColor(0x000000, 0);
  gl.resetState();
  const pixels = new Uint8Array(WIDE * HIGH * 4);
  for (const one of who) {
    const mesh = new Mesh(kit.rider(one, livery), kit.surface);
    mesh.position.y = 3;
    scene.add(mesh);
    const area = new Box3().setFromObject(mesh);
    const middle = area.getCenter(new Vector3());
    const size = area.getSize(new Vector3()).length() / 2;
    camera.position
      .copy(middle)
      .addScaledVector(new Vector3(-0.62, 0.42, 1).normalize(), (size / Math.sin(0.19)) * 0.86);
    camera.lookAt(middle);
    gl.setRenderTarget(target);
    gl.clear();
    // The land only draws shadows when it asks for them, and without any the light looks wrong.
    key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
    gl.render(scene, camera);
    gl.readRenderTargetPixels(target, 0, 0, WIDE, HIGH, pixels);
    mesh.removeFromParent();
    if (!pen) continue;
    const picture = pen.createImageData(WIDE, HIGH);
    for (let y = 0; y < HIGH; y++)
      picture.data.set(
        pixels.subarray((HIGH - 1 - y) * WIDE * 4, (HIGH - y) * WIDE * 4),
        y * WIDE * 4,
      );
    pen.putImageData(picture, 0, 0);
    pictures.set(one, page.toDataURL('image/webp', 0.9));
  }
  gl.setRenderTarget(null);
  gl.setClearColor(color, alpha);
  target.dispose();
  for (const one of shown) one.visible = true;
  key.shadow.needsUpdate = gl.shadowMap.needsUpdate = true;
  return pictures;
}
