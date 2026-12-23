import {
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  type Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = `${import.meta.env.BASE_URL}land/`;

export interface PictureOptions {
  readonly color?: boolean;
  readonly flip?: boolean;
  readonly repeat?: boolean;
}

/** Unpacks a picture in the background, so that nothing stutters while it arrives. */
export async function loadPicture(name: string, options: PictureOptions = {}): Promise<Texture> {
  const loader = new ImageBitmapLoader();
  loader.setOptions({
    imageOrientation: options.flip ? 'flipY' : 'none',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
  const texture = new Texture(await loader.loadAsync(`${BASE}${name}.webp`));
  texture.flipY = false;
  texture.colorSpace = options.color ? SRGBColorSpace : NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  if (options.repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export async function loadData(name: string): Promise<ArrayBuffer> {
  const answer = await fetch(`${BASE}${name}`);
  if (!answer.ok) throw new Error(`${name}: ${String(answer.status)}`);
  return answer.arrayBuffer();
}

export async function loadModel(name: string): Promise<Object3D> {
  return (await new GLTFLoader().loadAsync(`${BASE}${name}.glb`)).scene;
}
