import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  type PerspectiveCamera,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Astronaut } from '../../../moon/person.ts';
import { type Crowd, meadowCrowd } from './Sets.ts';

/** The meadow over the sea, m, and the way to the Moon, which stands in the north-east at night. */
const PLACE = [176, -128] as const;
const MOON = new Vector3(0.36, 0.5, -0.79).normalize();
const FLAT = Math.hypot(MOON.x, MOON.z);
const [AX, AZ] = [MOON.x / FLAT, MOON.z / FLAT];
/** m from the eye to those who came back. */
const AHEAD = 17;

/** The whole town by the sea at night, with small lights, and the three who were up there. */
export class NightBeach {
  readonly group = new Group();
  readonly middle = new Vector3();
  readonly #crowd: Crowd;
  readonly #lights: Points<BufferGeometry, ShaderMaterial>;
  readonly #height: (x: number, z: number) => number;

  constructor(height: (x: number, z: number) => number) {
    this.#height = height;
    const eye = PLACE;
    const to = [eye[0] + AX * 100, eye[1] + AZ * 100] as const;
    this.#crowd = meadowCrowd(height, eye, to, (ahead, aside) => {
      // They make room for the three.
      return Math.hypot(ahead - AHEAD, aside) < 3.1 || (ahead > AHEAD && Math.abs(aside) < 4);
    });
    this.#crowd.act('stand', 'wave', 'stand', 'film', 'stand');
    this.#lights = lights(
      this.#crowd.places.map(({ at, size = 1 }) => [at[0], at[1] + 2.02 * size, at[2]]),
    );
    this.group.add(this.#crowd.people.group, this.#lights);
    this.middle.set(
      eye[0] + AX * AHEAD,
      height(eye[0] + AX * AHEAD, eye[1] + AZ * AHEAD),
      eye[1] + AZ * AHEAD,
    );
  }

  #at(ahead: number, aside: number, target: Vector3): Vector3 {
    const x = PLACE[0] + AX * ahead - AZ * aside;
    const z = PLACE[1] + AZ * ahead + AX * aside;
    return target.set(x, this.#height(x, z), z);
  }

  show(people: readonly Astronaut[], share: number, time: number): void {
    const { uniforms } = this.#lights.material;
    if (uniforms['time']) uniforms['time'].value = time;
    const turn = Math.atan2(-AZ, AX);
    const middle = (people.length - 1) / 2;
    people.forEach((one, i) => {
      this.#at(AHEAD + 0.25 * Math.abs(i - middle), (i - middle) * 0.86, one.object.position);
      one.object.rotation.set(0, turn + (middle - i) * 0.14, 0);
      one.stand(time * 0.6 + i * 2, 0.05 * (i - middle));
      // Their faces are bare, and the outer ones look over to the others.
      one.wear('arm');
      one.face('glad', time, 0, 0.3);
      one.glance(
        1.1 * Math.sign(middle - i) * smooth(0.6, 0.68, share) * (1 - smooth(0.88, 0.96, share)),
      );
      // One of them waves to it, as if somebody were still up there.
      if (i === 0) one.wave(smooth(0.66, 0.76, share) * (1 - smooth(0.92, 1, share)), time * 0.7);
    });
  }

  /** First over all the heads, and then close behind the three. */
  look(camera: PerspectiveCamera, share: number): void {
    const near = share > 0.46;
    const s = smooth(0, 1, near ? (share - 0.46) / 0.54 : share / 0.46);
    if (near) {
      this.#at(AHEAD - 6.4 + 1.5 * s, 0.9 - 0.6 * s, camera.position);
      camera.position.y += 1.28;
      this.#at(AHEAD + 40, 0.5, LOOK);
      LOOK.y = camera.position.y + 9;
      camera.fov = 44;
    } else {
      this.#at(-5.5 + 3.4 * s, -1.6, camera.position);
      camera.position.y += 3.1 - 0.4 * s;
      this.#at(60, 0, LOOK);
      LOOK.y = camera.position.y + 9.4;
      camera.fov = 50;
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(LOOK);
  }

  dispose(): void {
    this.#lights.geometry.dispose();
    this.#lights.material.dispose();
  }
}

const LOOK = new Vector3();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** A candle in a glass, over every second head. */
function lights(places: readonly (readonly [number, number, number])[]) {
  const some = places.filter((_, i) => (i * 0.618) % 1 < 0.56);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(Float32Array.from(some.flat()), 3));
  shape.setAttribute(
    'dice',
    new BufferAttribute(
      Float32Array.from(some, (_, i) => (i * 0.7549) % 1),
      1,
    ),
  );
  const points = new Points(
    shape,
    new ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float dice;
        uniform float time;
        varying float bright;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          bright = 0.8 + 0.2 * sin(time * (3.0 + 4.0 * dice) + dice * 40.0);
          gl_PointSize = clamp(330.0 / -p.z, 3.0, 60.0);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying float bright;
        void main() {
          float r = length(gl_PointCoord * 2.0 - 1.0);
          float core = smoothstep(0.2, 0.08, r), ring = pow(max(0.0, 1.0 - r), 3.0);
          vec3 light = (vec3(1.0, 0.82, 0.52) * core + vec3(0.9, 0.42, 0.12) * ring * 0.5) * bright;
          gl_FragColor = vec4(light, 0.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  return points;
}
