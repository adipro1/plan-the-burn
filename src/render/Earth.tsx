import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BackSide,
  ClampToEdgeWrapping,
  type Group,
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  NoColorSpace,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  Texture,
  Vector3,
} from 'three';
import { clock } from '../state/flightStore.ts';
import {
  AIR_FRAGMENT,
  AIR_TOP,
  AIR_VERTEX,
  GROUND_FRAGMENT,
  GROUND_VERTEX,
} from './earthShader.ts';
import { createNoise } from './noise.ts';
import { EARTH_RADIUS } from './scale.ts';
import { SUN } from './sunlight.ts';

/** One turn of Earth against the stars, s. */
const DAY = 86164;

/**
 * The highest latitude the orbit reaches, and the longitude below that point at the start,
 * degrees. With these the flight begins over the Atlantic, looking north to Ireland, and the
 * burn is over Poland.
 */
const ORBIT_TILT = 50.7;
const TOP_LONGITUDE = 20;

/** Turns the globe so that the flight plane is a real, tilted orbit passing over Europe. */
function globeTurn(): Quaternion {
  const rad = Math.PI / 180;
  // Directions on the globe at the northernmost point of the orbit. Three.js puts north at +y
  // and longitude 0 at +x, with east towards -z.
  const lat = ORBIT_TILT * rad;
  const lon = TOP_LONGITUDE * rad;
  const up = new Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  );
  const east = new Vector3(-Math.sin(lon), 0, -Math.cos(lon));
  const side = new Vector3().crossVectors(up, east);
  // In the scene the top of the arc is +y and the craft flies towards -x there.
  const fromGlobe = new Matrix4().makeBasis(up, east, side);
  const sceneUp = new Vector3(0, 1, 0);
  const sceneEast = new Vector3(-1, 0, 0);
  const toScene = new Matrix4().makeBasis(
    sceneUp,
    sceneEast,
    new Vector3().crossVectors(sceneUp, sceneEast),
  );
  return new Quaternion().setFromRotationMatrix(toScene.multiply(fromGlobe.transpose()));
}

/** Earth with day, city lights, clouds and air. The pictures are NASA's; see the credits. */
export function Earth({ detailed, onReady }: { detailed: boolean; onReady: () => void }) {
  const gl = useThree((s) => s.gl);
  const spin = useRef<Group>(null);
  const turn = useMemo(() => globeTurn(), []);
  const ground = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          dayMap: { value: null },
          nightMap: { value: null },
          cloudMap: { value: null },
          europeMap: { value: null },
          atlanticMap: { value: null },
          stormMap: { value: null },
          noiseMap: { value: createNoise() },
          loaded: { value: 0 },
          sharp: { value: 0 },
          cloudDrift: { value: 0 },
          sun: { value: SUN },
        },
        vertexShader: GROUND_VERTEX,
        fragmentShader: GROUND_FRAGMENT,
      }),
    [],
  );
  const air = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          sun: { value: SUN },
        },
        vertexShader: AIR_VERTEX,
        fragmentShader: AIR_FRAGMENT,
      }),
    [],
  );

  useEffect(() => {
    let gone = false;
    // Pictures are unpacked in the background, so nothing stutters while they arrive.
    const loader = new ImageBitmapLoader();
    loader.setOptions({ imageOrientation: 'flipY' });
    const load = async (name: string, color: boolean): Promise<Texture> => {
      const texture = new Texture(
        await loader.loadAsync(`${import.meta.env.BASE_URL}earth/${name}.webp`),
      );
      texture.flipY = false;
      texture.needsUpdate = true;
      texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
      texture.wrapS = RepeatWrapping;
      texture.wrapT = ClampToEdgeWrapping;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
      texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      // Send it to the graphics card now, so it does not cause a hitch when it is first drawn.
      gl.initTexture(texture);
      return texture;
    };
    const show = (uniform: string, texture: Texture) => {
      const target = ground.uniforms[uniform];
      if (gone || !target) return texture.dispose();
      (target.value as Texture | null)?.dispose();
      target.value = texture;
    };
    const run = async () => {
      const [day, night, clouds] = await Promise.all([
        load('day-2048', true),
        load('night-2048', false),
        load('clouds-2048', false),
      ]);
      show('dayMap', day);
      show('nightMap', night);
      show('cloudMap', clouds);
      if (ground.uniforms['loaded']) ground.uniforms['loaded'].value = 1;
      if (gone) return;
      onReady();
      // The sharp maps of the places the first flight passes. The film gives them time.
      const [europe, atlantic, storm] = await Promise.all([
        load('europe', true),
        load('atlantic', true),
        load('storm', false),
      ]);
      show('europeMap', europe);
      show('atlanticMap', atlantic);
      show('stormMap', storm);
      if (ground.uniforms['sharp']) ground.uniforms['sharp'].value = 1;
      if (gone) return;
      show('nightMap', await load('night-4096', false));
      if (detailed && !gone) show('dayMap', await load('day-4096', true));
    };
    // Without pictures the game still works, on a dark globe.
    run().catch((error: unknown) => {
      console.warn('The pictures of Earth could not be loaded.', error);
      if (!gone) onReady();
    });
    return () => {
      gone = true;
    };
  }, [gl, ground, detailed, onReady]);

  useFrame((_, delta) => {
    // Clouds move slowly over the ground, so the planet is never quite still.
    const drift = ground.uniforms['cloudDrift'];
    if (drift) drift.value += Math.min(delta, 0.1) * 0.000012;
    // Earth turns eastwards underneath the orbit, at its real speed.
    if (spin.current) spin.current.rotation.y = (clock.t / DAY) * 2 * Math.PI;
  });

  return (
    <>
      <group quaternion={turn}>
        <group ref={spin}>
          <mesh material={ground}>
            <sphereGeometry args={[EARTH_RADIUS, 384, 192]} />
          </mesh>
        </group>
      </group>
      <mesh material={air}>
        <sphereGeometry args={[EARTH_RADIUS + AIR_TOP * 1.05, 192, 128]} />
      </mesh>
    </>
  );
}
