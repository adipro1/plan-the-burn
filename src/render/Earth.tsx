import { useMemo } from 'react';
import { BackSide, ShaderMaterial, Vector3 } from 'three';
import { EARTH } from '../data/bodies.ts';
import { EARTH_RADIUS, KM } from './scale.ts';

const AIR_RADIUS = (EARTH.radius + EARTH.endAltitude) * KM;
const LIGHT = new Vector3(0.75, 0.6, -0.8).normalize();

/** A plain Earth: lit from one side, with a fine grid so its roundness is readable. */
function createGround(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { light: { value: LIGHT } },
    vertexShader: /* glsl */ `
      varying vec3 place;
      void main() {
        place = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 light;
      varying vec3 place;
      float grid(float value, float change) {
        float distanceToLine = abs(fract(value - 0.5) - 0.5) / change;
        return 1.0 - smoothstep(0.2, 1.1, distanceToLine);
      }
      void main() {
        vec3 p = normalize(place);
        // The poles point out of the flight plane, so the craft circles the equator.
        float latitude = degrees(asin(clamp(p.z, -1.0, 1.0))) / 15.0;
        float longitude = degrees(atan(p.y, p.x)) / 15.0;
        float fade = smoothstep(0.99, 0.9, abs(p.z));
        // The angle jumps on one side of the globe. A turned copy has its jump elsewhere.
        float turned = degrees(atan(-p.y, -p.x)) / 15.0;
        float change = min(fwidth(longitude), fwidth(turned));
        float line = max(grid(latitude, fwidth(latitude)), grid(longitude, change) * fade);
        float day = smoothstep(-0.15, 1.0, dot(p, light));
        vec3 ground = mix(vec3(0.012, 0.013, 0.015), vec3(0.075, 0.082, 0.093), day);
        gl_FragColor = vec4(ground + line * mix(0.006, 0.022, day), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** The air, up to the height where a flight ends. Drawn to scale. */
function createAir(): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { light: { value: LIGHT } },
    vertexShader: /* glsl */ `
      varying vec3 place;
      void main() {
        place = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 light;
      varying vec3 place;
      void main() {
        float day = smoothstep(-0.6, 0.8, dot(normalize(place), light));
        gl_FragColor = vec4(vec3(0.75, 0.8, 0.85), mix(0.14, 0.4, day));
        #include <colorspace_fragment>
      }`,
  });
}

export function Earth() {
  const ground = useMemo(() => createGround(), []);
  const air = useMemo(() => createAir(), []);
  return (
    <>
      <mesh material={ground}>
        <sphereGeometry args={[EARTH_RADIUS, 128, 96]} />
      </mesh>
      <mesh material={air}>
        <sphereGeometry args={[AIR_RADIUS, 128, 96]} />
      </mesh>
    </>
  );
}
