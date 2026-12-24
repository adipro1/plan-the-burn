import {
  BufferAttribute,
  BufferGeometry,
  type Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  type Texture,
} from 'three';
import { put } from './Plasma.ts';

const ROUND = 96;
const ROWS = 14;
const SHEETS = 3;

/**
 * Water that is thrown up all around. Each row of the sheet left the water a little later than the
 * one above it, and every drop of it falls as it has to.
 */
const VERTEX = /* glsl */ `
  uniform float since;
  uniform float strong;
  varying vec2 at;
  varying float old;
  varying float high;
  void main() {
    float turn = position.x * 6.28318;
    float sheet = position.z;
    float late = position.y;
    float jets = 0.5 + 0.5 * sin(turn * 7.0 + sheet * 2.1) * sin(turn * 3.0 + sheet * 4.0 + 1.0);
    float thin = 0.5 + 0.5 * sin(turn * 23.0 + sheet * 5.0);
    float up = (3.0 + 1.5 * sheet) * (0.62 + 0.3 * jets + 0.16 * thin) * strong;
    float outwards = (2.5 - 0.85 * sheet) * (0.8 + 0.25 * jets) * strong;
    float t = max(0.0, since - late * 0.42 - 0.03 * sheet);
    float r = 0.52 + outwards * t;
    vec3 place = vec3(sin(turn) * r, up * t - 4.9 * t * t, cos(turn) * r);
    at = vec2(position.x, late);
    old = t;
    high = place.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D noiseMap;
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  varying vec2 at;
  varying float old;
  varying float high;
  void main() {
    // Drawn out into threads, which tear into drops as they fly.
    float threads = texture2D(noiseMap, vec2(at.x * 5.0, at.y * 0.35)).r;
    float drops = texture2D(noiseMap, vec2(at.x * 9.0 + 0.3, at.y * 2.6 + 0.2)).g;
    float torn = 0.28 + 0.34 * smoothstep(0.1, 0.95, old);
    float water = smoothstep(torn, torn + 0.16, threads * 0.55 + drops * 0.45);
    water *= smoothstep(-0.05, 0.08, high) * smoothstep(0.0, 0.03, old) * smoothstep(1.35, 0.7, old);
    if (water < 0.01) discard;
    vec3 color = (sunColor * 0.26 + skyColor * 0.9) * (0.72 + 0.4 * drops);
    gl_FragColor = vec4(color, 0.86 * water);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Splash {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(noise: Texture, light: { sun: Color; sky: Color }) {
    const places: number[] = [];
    const index: number[] = [];
    for (let sheet = 0; sheet < SHEETS; sheet++) {
      const first = places.length / 3;
      for (let i = 0; i <= ROUND; i++)
        for (let j = 0; j <= ROWS; j++) {
          places.push(i / ROUND, j / ROWS, sheet);
          if (i === ROUND || j === ROWS) continue;
          const a = first + i * (ROWS + 1) + j;
          index.push(a, a + 1, a + ROWS + 1, a + 1, a + ROWS + 2, a + ROWS + 1);
        }
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
    shape.setIndex(index);
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        uniforms: {
          since: { value: 0 },
          strong: { value: 1 },
          noiseMap: { value: noise },
          sunColor: { value: light.sun },
          skyColor: { value: light.sky },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }

  /** `since` it touched the water, s, and how strongly it hit, about 1 for a soft landing. */
  set(since: number, strong: number): void {
    this.mesh.visible = since > 0 && since < 2;
    put(this.mesh.material, 'since', since);
    put(this.mesh.material, 'strong', strong);
  }
}
