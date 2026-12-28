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
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unzip } from './unzip.ts';

const BASE = `${import.meta.env.BASE_URL}land/`;

export interface PictureOptions {
  readonly color?: boolean;
  readonly flip?: boolean;
  readonly repeat?: boolean;
}

/** A line that breaks for a moment is no reason to give up. */
async function again<T>(fetching: () => Promise<T>): Promise<T> {
  for (const wait of [600, 2500]) {
    try {
      return await fetching();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return fetching();
}

/** Unpacks a picture in the background, so that nothing stutters while it arrives. */
export async function loadPicture(name: string, options: PictureOptions = {}): Promise<Texture> {
  const loader = new ImageBitmapLoader();
  // The pictures of the Earth are shared with the older game.
  const kind = name.startsWith('../') ? 'webp' : 'avif';
  loader.setOptions({
    imageOrientation: options.flip ? 'flipY' : 'none',
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });
  const texture = new Texture(await again(() => loader.loadAsync(`${BASE}${name}.${kind}`)));
  texture.flipY = false;
  texture.colorSpace = options.color ? SRGBColorSpace : NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  if (options.repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** A file of numbers. It comes zipped. */
export async function loadData(name: string): Promise<ArrayBuffer> {
  return again(async () => {
    const answer = await fetch(`${BASE}${name}`);
    if (!answer.ok) throw new Error(`${name}: ${String(answer.status)}`);
    return unzip(await answer.arrayBuffer());
  });
}

/** A model that `scripts/pack-models.mjs` has packed. */
export async function loadModel(name: string): Promise<Object3D> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return (await loader.parseAsync(await loadData(`${name}.model`), '')).scene;
}
