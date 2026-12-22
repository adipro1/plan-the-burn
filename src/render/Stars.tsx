import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  ShaderMaterial,
} from 'three';
import { planetShare } from './Picture.ts';
import { SUN } from './sunlight.ts';

const DISTANCE = 200;
/** The tilt of the Milky Way and the ecliptic against the scene is free to choose. */
const TURN = new Matrix4().makeRotationX(0.9).multiply(new Matrix4().makeRotationZ(1.1));

const STAR_VERTEX = /* glsl */ `
  attribute vec3 color;
  attribute float size;
  uniform float pixels;
  varying vec3 light;
  void main() {
    // Where the picture is coarse a star stays small, and gives its light to fewer pixels.
    float wanted = size * pixels;
    float drawn = max(wanted, 1.5);
    light = color * (wanted * wanted) / (drawn * drawn);
    gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
    gl_PointSize = drawn;
  }`;
const STAR_FRAGMENT = /* glsl */ `
  varying vec3 light;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(light * exp(-r * r * 4.0), 1.0);
  }`;

const SUN_VERTEX = /* glsl */ `
  uniform vec3 sun;
  varying vec2 at;
  void main() {
    at = position.xy;
    // A flat picture that faces the camera from the direction of the Sun.
    vec3 side = normalize(cross(sun, vec3(0.0, 0.0, 1.0)));
    vec3 along = cross(side, sun);
    vec3 place = sun + (side * position.x + along * position.y) * 0.16;
    gl_Position = projectionMatrix * viewMatrix * vec4(place * ${DISTANCE.toFixed(1)} + cameraPosition, 1.0);
  }`;
const SUN_FRAGMENT = /* glsl */ `
  varying vec2 at;
  /** Larger on narrow screens, where the glare would fill the whole width. */
  uniform float narrow;
  void main() {
    float r = length(at) * 0.16;
    float disc = smoothstep(0.0058, 0.0044, r);
    r *= narrow;
    float glare = 0.0009 / (r * r + 0.0009) * 0.5 + 0.02 * exp(-r * 22.0);
    glare *= smoothstep(0.16, 0.08, r) / narrow;
    gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * disc * 60.0 + mix(vec3(1.0, 0.72, 0.45), vec3(1.0, 0.93, 0.84), exp(-r * 40.0)) * glare, 1.0);
  }`;

/** The real stars that an eye can see, about five thousand of them, and the Sun. */
export function Stars() {
  const geometry = useMemo(() => new BufferGeometry(), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { pixels: { value: 1 } },
        vertexShader: STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  const sun = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { sun: { value: SUN }, narrow: { value: 1 } },
        vertexShader: SUN_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        side: DoubleSide,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useFrame(({ gl, size }) => {
    const { pixels } = material.uniforms;
    if (pixels) pixels.value = gl.getPixelRatio() * planetShare.now;
    const { narrow } = sun.uniforms;
    if (narrow) narrow.value = Math.min(1.8, Math.max(1, (1.1 * size.height) / size.width));
  });
  useEffect(() => {
    let gone = false;
    const run = async () => {
      const answer = await fetch(`${import.meta.env.BASE_URL}stars.bin`);
      if (!answer.ok) throw new Error(String(answer.status));
      const data = new DataView(await answer.arrayBuffer());
      if (!gone) fill(geometry, data);
    };
    run().catch((error: unknown) => console.warn('The stars could not be loaded.', error));
    return () => {
      gone = true;
    };
  }, [geometry]);
  return (
    <>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-2} />
      <mesh material={sun} frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  );
}

/** Six bytes a star: two angles, brightness and colour. See scripts/build-stars.py. */
function fill(geometry: BufferGeometry, data: DataView): void {
  const positions: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  const color = new Color();
  for (let i = 0; i + 6 <= data.byteLength; i += 6) {
    const lon = (data.getUint16(i, true) / 65535) * 2 * Math.PI;
    const lat = ((data.getInt16(i + 2, true) / 32767) * Math.PI) / 2;
    const magnitude = data.getUint8(i + 4) / 32 - 1.5;
    const hue = data.getUint8(i + 5) / 100 - 0.4;
    positions.push(
      DISTANCE * Math.cos(lat) * Math.cos(lon),
      DISTANCE * Math.sin(lat),
      -DISTANCE * Math.cos(lat) * Math.sin(lon),
    );
    // Real brightness differs a thousand times; the eye sees much less than that.
    const light = 0.95 * 10 ** (-0.4 * 0.62 * (magnitude - 0.5));
    color.setRGB(
      Math.min(1, 0.72 + 0.32 * hue),
      0.86 - 0.08 * Math.abs(hue - 0.4),
      Math.min(1, 1.08 - 0.42 * hue),
    );
    colors.push(color.r * light, color.g * light, color.b * light);
    sizes.push(1.7 + 2.2 * Math.min(1.4, light));
  }
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3).applyMatrix4(TURN));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('size', new Float32BufferAttribute(sizes, 1));
}
