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
import { EARTH_RADIUS, KM } from './scale.ts';

/** From Earth to the Sun. The craft starts in daylight and flies towards the night. */
const SUN = new Vector3(0.62, 0.42, -0.66).normalize();
/** Height of the drawn air, km. Real air thins out too, it has no edge. */
const AIR_TOP = 160;
/** One turn of Earth against the stars, s. */
const DAY = 86164;

/** The highest latitude the orbit reaches, and the longitude below that point at the start, degrees. */
const ORBIT_TILT = 52;
const TOP_LONGITUDE = 13;

const GROUND_VERTEX = /* glsl */ `
  varying vec2 mapPlace;
  varying vec3 normalOut;
  varying vec3 place;
  void main() {
    mapPlace = uv;
    normalOut = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    place = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const GROUND_FRAGMENT = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D cloudMap;
  uniform float loaded;
  uniform vec3 sun;
  varying vec2 mapPlace;
  varying vec3 normalOut;
  varying vec3 place;
  void main() {
    vec3 up = normalize(normalOut);
    vec3 view = normalize(cameraPosition - place);
    float height = dot(up, sun);
    float light = smoothstep(-0.08, 0.35, height) * (0.25 + 0.75 * max(height, 0.0));
    float dark = 1.0 - smoothstep(-0.18, 0.06, height);

    vec3 ground = texture2D(dayMap, mapPlace).rgb;
    float water = smoothstep(0.0, 0.06, ground.b - ground.r) * step(ground.r, 0.2);
    // The sea is a little lighter and greyer from space than on the map.
    ground = mix(ground, ground * 0.9 + vec3(0.004, 0.012, 0.028), water);
    float cloud = texture2D(cloudMap, mapPlace).r * loaded;
    cloud = smoothstep(0.04, 0.95, cloud);

    vec3 color = ground * light * 1.55;
    // The Sun mirrored in the sea.
    float mirror = pow(max(dot(reflect(-sun, up), view), 0.0), 40.0);
    color += vec3(1.0, 0.86, 0.66) * mirror * water * 0.35 * (1.0 - cloud) * step(0.0, height);
    // Low sunlight turns clouds and ground warm.
    vec3 sunlight = mix(vec3(1.0, 0.62, 0.4), vec3(1.0), smoothstep(0.0, 0.3, height));
    color = mix(color, vec3(0.92) * light * 1.15, cloud * 0.92) * sunlight;

    float cities = texture2D(nightMap, mapPlace).r * loaded;
    color += vec3(1.0, 0.72, 0.42) * cities * dark * 2.0 * (1.0 - cloud * 0.8);
    color += ground * dark * 0.012;

    // Air over the ground: a blue veil that thickens towards the edge.
    float edge = pow(1.0 - max(dot(up, view), 0.0), 2.6);
    vec3 air = mix(vec3(0.9, 0.45, 0.25), vec3(0.28, 0.5, 0.95), smoothstep(-0.05, 0.3, height));
    color += air * edge * smoothstep(-0.15, 0.4, height) * 0.6;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const AIR_VERTEX = /* glsl */ `
  varying vec3 place;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    place = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/** How bright the air is depends on how low the line of sight passes over the ground. */
const AIR_FRAGMENT = /* glsl */ `
  uniform vec3 sun;
  uniform float radius;
  uniform float thickness;
  varying vec3 place;
  void main() {
    vec3 ray = normalize(place - cameraPosition);
    vec3 nearest = cameraPosition - ray * dot(cameraPosition, ray);
    float height = (length(nearest) - radius) / thickness;
    float haze = exp(-max(height, 0.0) * 5.5) * smoothstep(1.0, 0.75, height);
    float sunHeight = dot(normalize(nearest), sun);
    float lit = smoothstep(-0.25, 0.35, sunHeight);
    vec3 color = mix(vec3(1.0, 0.5, 0.25), vec3(0.42, 0.66, 1.0), smoothstep(-0.15, 0.25, sunHeight));
    gl_FragColor = vec4(color * haze * lit * 0.95, 1.0);
    #include <colorspace_fragment>
  }`;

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
          loaded: { value: 0 },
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
          radius: { value: EARTH_RADIUS },
          thickness: { value: AIR_TOP * KM },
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
      if (!detailed) return;
      show('dayMap', await load('day-4096', true));
      show('cloudMap', await load('clouds-4096', false));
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

  useFrame(() => {
    // Earth turns eastwards underneath the orbit, at its real speed.
    if (spin.current) spin.current.rotation.y = (clock.t / DAY) * 2 * Math.PI;
  });

  return (
    <>
      <group quaternion={turn}>
        <group ref={spin}>
          <mesh material={ground}>
            <sphereGeometry args={[EARTH_RADIUS, 192, 128]} />
          </mesh>
        </group>
      </group>
      <mesh material={air}>
        <sphereGeometry args={[EARTH_RADIUS + AIR_TOP * KM * 1.05, 192, 128]} />
      </mesh>
    </>
  );
}
