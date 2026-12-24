import {
  BufferGeometry,
  Color,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  OneFactor,
  Quaternion,
  ShaderMaterial,
  Vector3,
  ZeroFactor,
} from 'three';
import { airDensity } from '../../sim/ascent.ts';
import { createRandom } from '../../sim/rng.ts';
import { createGlare } from './Launcher.ts';
import type { Puff } from './Puffs.ts';
import { GLOW, outdoor } from './outdoor.ts';

export type BlastKind = 'fireball' | 'breakup' | 'burst';

interface Piece {
  readonly at: Vector3;
  readonly speed: Vector3;
  readonly axis: Vector3;
  turn: number;
  readonly spin: number;
  readonly size: number;
  /** Area times drag over mass, m²/kg. Tin sheet is stopped at once, an engine flies far. */
  readonly drag: number;
  readonly shade: number;
  heat: number;
  readonly cools: number;
  /** Leaves a trail, and where its last ball is. */
  readonly smokes: boolean;
  readonly last: Vector3;
  gone: boolean;
}

interface Cloud extends Puff {
  vx: number;
  vy: number;
  vz: number;
  age: number;
  readonly life: number;
  readonly from: number;
  readonly to: number;
  /** How fast it is slowed down and how fast it rises in the end. */
  readonly brake: number;
  readonly rise: number;
  readonly strength: number;
  readonly cools: number;
}

const STEP = 1 / 30;
const GRAVITY = 9.81;
const LARGE = 40;
const SPARKS = 90;
const PIECES = LARGE + SPARKS;
/** Balls of fire and smoke at the same time. The trail of the rocket needs room too. */
export const MOST_CLOUDS = 330;
/** The upper stage is still full, so it follows a moment later, s. */
const SECOND = 3.1;

/** Pieces of torn skin. Far away they keep a least size, so that burning ones can be seen. */
const PIECE_VERTEX = /* glsl */ `
  attribute vec2 look;
  uniform float least;
  varying vec3 side;
  varying vec2 state;
  void main() {
    vec3 middle = instanceMatrix[3].xyz;
    vec4 seen = modelViewMatrix * vec4(middle, 1.0);
    float size = length(instanceMatrix[0].xyz);
    float larger = max(1.0, -seen.z * least * (0.35 + look.x) / max(size, 0.01));
    vec3 off = mat3(instanceMatrix) * position * larger;
    side = normalize(mat3(instanceMatrix) * normal);
    state = look;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(middle + off, 1.0);
  }`;
const PIECE_FRAGMENT = /* glsl */ `
  uniform vec3 sunDirection;
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  varying vec3 side;
  varying vec2 state;
  ${GLOW}
  void main() {
    float light = abs(dot(normalize(side), sunDirection));
    vec3 color = state.y * (sunColor * light * 0.32 + skyColor * 0.3);
    color += vec3(26.0, 8.5, 1.8) * state.x * state.x;
    gl_FragColor = vec4(color, 1.0 - glowOf(color));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The wave that runs out through the air, seen as a thin bright rim. */
const WAVE_VERTEX = /* glsl */ `
  varying vec3 side;
  varying vec3 ray;
  void main() {
    side = normalize(mat3(modelMatrix) * normal);
    vec4 at = modelMatrix * vec4(position, 1.0);
    ray = at.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * at;
  }`;
const WAVE_FRAGMENT = /* glsl */ `
  uniform vec3 color;
  uniform float power;
  varying vec3 side;
  varying vec3 ray;
  void main() {
    float rim = pow(1.0 - abs(dot(normalize(side), normalize(ray))), 5.0);
    gl_FragColor = vec4(color * rim * power, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** A bent plate, as a tank leaves it behind. */
function plate(): BufferGeometry {
  return new CylinderGeometry(0.8, 0.95, 1.5, 5, 1, true, 0, 1.7).translate(-0.6, 0, -0.5);
}

/**
 * The end of a rocket: a ball of fire, a wave, and pieces that fly on with the speed the rocket
 * had. Weight and the drag of the air bring them down. The same moment always looks the same, so
 * a replay shows what really happened.
 */
export class Blast {
  readonly group = new Group();
  /** Where it happened, and the point that a camera should follow. */
  readonly at = new Vector3();
  readonly middle = new Vector3();
  /** The front of the rocket, which flies on for a moment. */
  readonly nose = { at: new Vector3(), turn: new Quaternion(), whole: false };
  readonly clouds: Cloud[] = [];
  readonly light = new Color();
  /** How large the flash is. A small rocket has a small one. */
  flash = 1;
  readonly #speed = new Vector3();
  #kind: BlastKind = 'fireball';
  #pieces: Piece[] = [];
  #now = Infinity;
  #steps = 0;
  #random = createRandom(5);
  #second = false;
  readonly #mesh: InstancedMesh<BufferGeometry, ShaderMaterial>;
  readonly #look: InstancedBufferAttribute;
  readonly #wave: Mesh<IcosahedronGeometry, ShaderMaterial>;
  readonly #flash = createGlare();
  readonly #noseSpeed = new Vector3();

  constructor(light: { sun: Color; sky: Color }) {
    const geometry = plate();
    this.#look = new InstancedBufferAttribute(new Float32Array(PIECES * 2), 2);
    this.#look.setUsage(DynamicDrawUsage);
    geometry.setAttribute('look', this.#look);
    this.#mesh = new InstancedMesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          least: { value: 0.001 },
          sunDirection: outdoor.sun,
          sunColor: { value: light.sun },
          skyColor: { value: light.sky },
        },
        vertexShader: PIECE_VERTEX,
        fragmentShader: PIECE_FRAGMENT,
        side: DoubleSide,
      }),
      PIECES,
    );
    this.#mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.#mesh.frustumCulled = false;
    this.#mesh.renderOrder = 4;
    this.#wave = new Mesh(
      new IcosahedronGeometry(1, 12),
      new ShaderMaterial({
        uniforms: { color: { value: new Color(1, 1, 1) }, power: { value: 0 } },
        vertexShader: WAVE_VERTEX,
        fragmentShader: WAVE_FRAGMENT,
        side: DoubleSide,
        forceSinglePass: true,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    );
    this.#wave.renderOrder = 8;
    this.group.add(this.#mesh, this.#wave, this.#flash);
    this.group.visible = false;
  }

  /** Without an upper stage that flies on and follows with a bang of its own. */
  single = false;

  /** `at` in m, `speed` in m/s. `lean` is how far the rocket leans over, rad. */
  set(kind: BlastKind, at: Vector3, speed: Vector3, lean: number): void {
    this.#kind = kind;
    this.at.copy(at);
    this.#speed.copy(speed);
    this.nose.turn.setFromAxisAngle(SOUTH, -lean);
    this.#lean.copy(this.nose.turn);
    this.#now = Infinity;
  }
  readonly #lean = new Quaternion();

  /** Moves everything to this many seconds after the start. Before that nothing is there. */
  show(since: number, fov: number, height: number): void {
    this.group.visible = since >= 0;
    if (since < 0) return;
    if (since < this.#now) this.#begin();
    // A jump far ahead catches up, but never for longer than a picture may take.
    const wanted = Math.floor(since / STEP);
    while (this.#steps < wanted) this.#step();
    this.#now = since;
    this.#draw(since, fov, height);
  }

  #begin(): void {
    const random = (this.#random = createRandom(this.#kind === 'fireball' ? 5 : 11));
    const space = this.#kind === 'burst';
    this.#steps = 0;
    this.#second = false;
    this.clouds.length = 0;
    this.nose.at.copy(this.at);
    this.nose.turn.copy(this.#lean);
    this.nose.whole = !space && !this.single;
    this.#noseSpeed.copy(this.#speed);
    this.#noseSpeed.x += space ? 0 : 9;
    this.#noseSpeed.y += space ? 0 : 16;
    this.#pieces = Array.from({ length: PIECES }, (_, i): Piece => {
      const large = i < LARGE;
      const way = ball(random, new Vector3());
      // The tanks burst to the sides more than along the rocket.
      const push = (large ? 26 + 75 * random() : 60 + 130 * random()) * (space ? 0.42 : 1);
      const speed = way.clone().multiplyScalar(push).add(this.#speed);
      if (!space) speed.y += 14;
      return {
        at: this.at.clone().addScaledVector(way, space ? 1 : 5 + 10 * random()),
        speed,
        axis: ball(random, new Vector3()).normalize(),
        turn: random() * 6,
        spin: (random() - 0.5) * (large ? 9 : 20),
        size: large ? (space ? 0.25 + 0.5 * random() : 0.8 + 2.3 * random() ** 2) : 0.16,
        drag: large ? 0.0015 + 0.012 * random() ** 2 : 0.012,
        shade: 0.05 + 0.75 * random() ** 3,
        heat: large ? 0.2 + 0.5 * random() : 0.7 + 0.5 * random(),
        cools: large ? 0.25 : 0.32 + 0.3 * random(),
        smokes: !space && i < 9,
        last: this.at.clone(),
        gone: false,
      };
    });
    if (space) this.#fire(46, 1, 26, 0.9);
    else this.#fire(88, this.#kind === 'fireball' ? 1 : 0.85, 0, 1);
  }

  /** A ball of burning fuel. In space the gas flies apart and is gone at once. */
  #fire(count: number, share: number, thin: number, heat: number): void {
    const random = this.#random;
    const from = this.#second ? this.nose.at : this.at;
    const speed = this.#second ? this.#noseSpeed : this.#speed;
    for (let i = 0; i < count; i++) {
      const way = ball(random, WAY);
      const push = (thin || 330 * share) * (0.35 + 0.65 * random()) * (thin ? 2.2 : 1);
      this.clouds.push({
        x: from.x + way.x * 5 * share,
        y: from.y + way.y * 5 * share,
        z: from.z + way.z * 5 * share,
        vx: way.x * push + speed.x,
        vy: way.y * push + speed.y,
        vz: way.z * push + speed.z,
        size: 1,
        turn: random() * 6.3,
        cell: Math.floor(random() * 4),
        cover: 0,
        heat: heat * (1.15 + 0.75 * random()),
        soot: thin ? 0 : 0.72 + 0.26 * random(),
        first: 4 + random() * 6,
        age: 0,
        life: thin ? 0.7 + 0.8 * random() : 11 + 10 * random(),
        from: thin ? 1.2 : 11 * share,
        to: thin ? 11 : (30 + 32 * random()) * share,
        brake: thin ? 0 : 2.9,
        rise: thin ? 0 : 9 + 6 * random(),
        strength: thin ? 0.5 : 0.96,
        cools: thin ? 1.4 : 0.34 + 0.4 * random(),
      });
    }
  }

  #puff(at: Vector3, size: number, more: Partial<Cloud>): void {
    if (this.clouds.length >= MOST_CLOUDS) this.clouds.shift();
    const random = this.#random;
    this.clouds.push({
      x: at.x,
      y: at.y,
      z: at.z,
      vx: 0,
      vy: 0,
      vz: 0,
      size,
      turn: random() * 6.3,
      cell: Math.floor(random() * 4),
      cover: 0,
      heat: 0,
      soot: 0.55,
      first: size,
      age: 0,
      life: 9 + 3 * random(),
      from: size,
      to: size * 3.2,
      brake: 1.5,
      rise: 1.5,
      strength: 0.62,
      cools: 2.4,
      ...more,
    });
  }

  #step(): void {
    this.#steps += 1;
    const now = this.#steps * STEP;
    const space = this.#kind === 'burst';
    const fall = (at: Vector3, speed: Vector3, drag: number) => {
      if (!space) {
        // Weight, and air that pushes against the way it flies.
        const v = speed.length();
        speed.multiplyScalar(1 / (1 + 0.5 * airDensity(at.y / 1000) * v * drag * STEP));
        speed.y -= GRAVITY * STEP;
      }
      at.addScaledVector(speed, STEP);
    };
    for (const piece of this.#pieces) {
      if (piece.gone) continue;
      fall(piece.at, piece.speed, piece.drag);
      piece.turn += piece.spin * STEP;
      piece.heat *= Math.exp(-STEP * piece.cools);
      if (piece.smokes) this.#trail(piece.at, piece.last, piece.speed, 1.6 + piece.size, now);
      if (!space && piece.at.y < 0) {
        piece.gone = true;
        if (piece.size > 1)
          for (let i = 0; i < 3; i++)
            this.#puff(piece.at.setY(2 + 5 * i), 3 + 2 * i, {
              vy: 16 - i * 3,
              soot: 0,
              life: 4,
              brake: 1.2,
              rise: -4,
            });
      }
    }
    const { nose } = this;
    fall(nose.at, this.#noseSpeed, 0.0012);
    nose.turn.premultiply(SPIN.setFromAxisAngle(TILT, 0.95 * STEP));
    if (nose.whole) this.#trail(nose.at, this.#noseLast, this.#noseSpeed, 5, now);
    else this.#noseLast.copy(nose.at);
    if (!space && !this.single && !this.#second && now > SECOND) {
      this.#second = true;
      nose.whole = false;
      this.#fire(40, 0.5, 0, 1.05);
      // It takes some of the pieces with it.
      this.#pieces.forEach((piece, i) => {
        if (i < LARGE ? i % 3 !== 0 : i % 2 !== 0) return;
        ball(this.#random, WAY).multiplyScalar(18 + 60 * this.#random());
        piece.at.copy(nose.at);
        piece.speed.copy(this.#noseSpeed).add(WAY);
        piece.heat = Math.max(piece.heat, 0.9);
        piece.last.copy(piece.at);
        piece.gone = false;
      });
    }
    let kept = 0;
    for (const p of this.clouds) {
      p.age += STEP;
      if (p.age >= p.life) continue;
      const slow = Math.exp(-STEP * p.brake);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow + p.rise * (1 - slow);
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      p.z += p.vz * STEP;
      const grown = 1 - Math.exp(-p.age * (space ? 1.6 : 1.5));
      p.size = p.from + (p.to - p.from) * grown + p.age * p.to * 0.03;
      p.heat *= Math.exp(-STEP * p.cools);
      p.turn += STEP * 0.12;
      const left = 1 - p.age / p.life;
      p.cover = p.strength * Math.min(1, p.age * 14) * Math.min(1, left * 1.8);
      this.clouds[kept++] = p;
    }
    this.clouds.length = kept;
  }
  readonly #noseLast = new Vector3();

  /** A ball of smoke every few metres of the way of a burning piece. */
  #trail(at: Vector3, last: Vector3, speed: Vector3, size: number, now: number): void {
    const gap = size * 2.1 + speed.length() * 0.035;
    const way = WAY.copy(at).sub(last);
    const far = way.length();
    if (far < gap || now > 14) return;
    last.copy(at);
    // Fast pieces drop their smoke further apart, so each ball has to be larger.
    this.#puff(at, size * (1 + 0.0042 * speed.length()) * (0.8 + 0.4 * this.#random()), {
      vx: speed.x * 0.1,
      vy: speed.y * 0.1,
      vz: speed.z * 0.1,
      heat: 0.85 * Math.exp(-now * 0.12),
      life: 7 + 3 * this.#random(),
    });
  }

  #draw(since: number, fov: number, height: number): void {
    const { nose, middle } = this;
    const space = this.#kind === 'burst';
    const pixel = (2 * Math.tan((fov * Math.PI) / 360)) / Math.max(height, 1);
    set(this.#mesh.material, 'least', pixel * 1.5);
    let count = 0;
    for (const piece of this.#pieces) {
      if (piece.gone) continue;
      const small = piece.size < 0.2;
      if (small && piece.heat < 0.06) continue;
      // Sparks are drawn long, the way they fly.
      if (small) {
        TURN.setFromUnitVectors(UP, WAY.copy(piece.speed).normalize());
        SIZE.set(piece.size, piece.size * (3 + piece.speed.length() * 0.05), piece.size);
      } else {
        TURN.setFromAxisAngle(piece.axis, piece.turn);
        SIZE.setScalar(piece.size);
      }
      this.#mesh.setMatrixAt(count, PLACE.compose(piece.at, TURN, SIZE));
      this.#look.setXY(count, piece.heat, piece.shade);
      count += 1;
    }
    this.#mesh.count = count;
    this.#mesh.instanceMatrix.needsUpdate = this.#look.needsUpdate = true;

    // The wave runs with the speed of sound. Where there is no air, it is a thin shell of gas.
    const wave = this.#wave;
    const lasts = space ? 0.8 : 1.5;
    wave.visible = since < lasts;
    wave.position.copy(this.at).addScaledVector(this.#speed, since * 0.5);
    wave.scale.setScalar(4 + (space ? 190 : 340) * since);
    set(wave.material, 'power', (space ? 1.6 : 2.2) * (1 - since / lasts) ** 2);

    const again = this.#second ? since - SECOND : Infinity;
    const flash = Math.exp(-since * 4.2) + (again > 0 ? 0.45 * Math.exp(-again * 5) : 0);
    const flashing = this.#flash;
    flashing.visible = flash > 0.01;
    flashing.position.copy(again > 0 && again < 2 ? nose.at : this.at);
    set(flashing.material, 'power', flash * (space ? 2.4 : this.#kind === 'breakup' ? 1.6 : 4.5));
    set(flashing.material, 'size', (space ? 30 : 300) * this.flash);
    set(flashing.material, 'least', 0.05 * this.flash);
    // It lights the pad and the smoke for as long as the fuel burns.
    this.light
      .setRGB(1, 0.52, 0.2)
      .multiplyScalar(space ? 90 * flash : 26000 * flash + 5200 * Math.exp(-since * 0.55));

    const s = Math.min(1, Math.max(0, (since - 0.8) / 3));
    middle
      .copy(this.at)
      .addScaledVector(this.#speed, space ? 0 : 0.34 * (1 - Math.exp(-since * 2.9)));
    if (!space) middle.lerp(nose.at, s * s * (3 - 2 * s) * 0.75);
  }
}

const set = (material: ShaderMaterial, name: string, value: number) => {
  const uniform = material.uniforms[name];
  if (uniform) uniform.value = value;
};

/** A point in a ball, more of them near its rim. */
function ball(random: () => number, to: Vector3): Vector3 {
  const y = random() * 2 - 1;
  const turn = random() * Math.PI * 2;
  const flat = Math.sqrt(1 - y * y);
  return to
    .set(Math.cos(turn) * flat, y, Math.sin(turn) * flat)
    .multiplyScalar(0.35 + 0.65 * random() ** 0.5);
}

const UP = new Vector3(0, 1, 0);
const SOUTH = new Vector3(0, 0, 1);
const TILT = new Vector3(0.35, 0.1, -1).normalize();
const WAY = new Vector3();
const SIZE = new Vector3();
const SPIN = new Quaternion();
const TURN = new Quaternion();
const PLACE = new Matrix4();
