import {
  BackSide,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import type { Mission } from '../data/missions.ts';
import type { Design, Slot } from '../data/parts.ts';
import { useGame } from '../state/gameStore.ts';
import { scene as bridge, sidePanels, workshopCamera, workshopSounds } from '../state/scene.ts';
import { lessMotion } from './motion.ts';
import { DECK, type Piece, RING, ShipParts, piecesOf, sizeOf } from './shipParts.ts';

/** Height of the floor below the engine mount, m. It fits the stand in `film/parts.py`. */
const FLOOR = -3.75;
/** Height of the camera that took the picture of the hall, m, and how far its floor reaches. */
const EYE = 4;
const REACH = 24;
const FIELD_OF_VIEW = 30;
const INTEREST = 1.6;

/** The way a new part comes in, m, and which click of the player's leads to it. */
const COMES_FROM: Record<Piece, readonly [x: number, y: number, z: number]> = {
  engine: [0, -1.6, 1.2],
  tank: [0, 0.9, 2.6],
  body: [0, 0.9, 2.6],
  ring: [0, 1.6, 1.6],
  guidance: [0, 1.4, 0],
  power: [0, 0, 0],
  payload: [0, 2, 0],
};
const SLOT_OF: Record<Piece, Slot | null> = {
  engine: 'engine',
  tank: 'tank',
  body: 'frame',
  ring: 'frame',
  guidance: 'guidance',
  power: 'power',
  payload: null,
};

interface Placed {
  model: string;
  object: Object3D;
  height: number;
  /** Where it stands now, and how fast it is moving there. */
  y: number;
  speed: number;
  /** 1 when it has just been chosen, 0 when it is in place. */
  away: number;
  awaySpeed: number;
}

/** The hall in which the player builds: the craft on its stand, at its real size. */
export class WorkshopView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.3, 200);
  readonly #ship = new Group();
  readonly #key = new DirectionalLight(0xfff1e0, 2.6);
  readonly #placed = new Map<Piece, Placed>();
  readonly #aim = new Vector3(0, 1, 0);
  #distance = 14;
  #parts: ShipParts | null = null;
  #design: Design | null = null;
  #job: Mission | null = null;
  #started = false;
  #size = { width: 1, height: 1 };
  #first = true;
  /** For how long the camera still looks at the part that was changed, s. */
  #interest = 0;
  readonly #before = new Vector3();
  /** Nothing moves any more, so the shadows can stay as they are. */
  #still = false;

  /** Loads the hall and the parts. They are only needed here, so nobody waits for them earlier. */
  start(gl: WebGLRenderer): void {
    if (this.#started) return;
    this.#started = true;
    this.#light(gl);
    const run = async () => {
      const [hall, parts] = await Promise.all([
        new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}hall.webp`),
        ShipParts.load(),
      ]);
      hall.colorSpace = SRGBColorSpace;
      this.#furnish(gl, hall);
      const stand = parts.copy('stand');
      stand.rotation.y = -0.4;
      this.scene.add(stand);
      this.#parts = parts;
      useGame.setState({ workshopReady: true });
    };
    run().catch((error: unknown) => console.warn('The workshop could not be loaded.', error));
  }

  get ready(): boolean {
    return this.#parts !== null;
  }

  #light(gl: WebGLRenderer): void {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    this.#key.position.set(7, 15, 9);
    this.#key.castShadow = true;
    this.#key.shadow.mapSize.set(2048, 2048);
    this.#key.shadow.radius = 5;
    this.#key.shadow.bias = -0.0004;
    this.#key.shadow.normalBias = 0.03;
    this.#key.shadow.autoUpdate = false;
    const { camera } = this.#key.shadow;
    camera.left = camera.bottom = -9;
    camera.right = camera.top = 11;
    camera.near = 2;
    camera.far = 40;
    const rim = new DirectionalLight(0x9fc0ff, 1.5);
    rim.position.set(-9, 5, -10);
    const evening = new DirectionalLight(0xffb27a, 1.1);
    evening.position.set(14, 1, -2);
    this.scene.add(
      this.#ship,
      this.#key,
      rim,
      evening,
      new HemisphereLight(0xcfdcf0, 0x26272a, 0.35),
    );
  }

  /** The picture of the hall becomes the room, and what shiny parts mirror. */
  #furnish(gl: WebGLRenderer, hall: Texture): void {
    const room = new GroundedSkybox(hall, EYE, REACH, 64);
    room.position.y = FLOOR + EYE - 0.01;
    // The hall is a backdrop: a little darker than the craft, so that the craft stands out.
    (room.material as MeshBasicMaterial).color = new Color(0.62, 0.62, 0.64);
    this.scene.add(room);
    const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: 0.62 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR + 0.01;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // The lamps were cut off at white in the picture. For reflections they get their light back.
    const mirrored = new Scene();
    const wall = new Mesh(
      new SphereGeometry(10, 48, 32),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { hall: { value: hall } },
        vertexShader: /* glsl */ `
          varying vec3 direction;
          void main() {
            direction = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D hall;
          varying vec3 direction;
          void main() {
            vec3 d = normalize(direction);
            vec2 at = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
            vec3 light = textureLod(hall, at, 1.0).rgb;
            float bright = max(light.r, max(light.g, light.b));
            gl_FragColor = vec4(light * (1.0 + 7.0 * smoothstep(0.82, 1.0, bright)) * 1.15, 1.0);
          }`,
      }),
    );
    mirrored.add(wall);
    const maker = new PMREMGenerator(gl);
    this.scene.environment = maker.fromScene(mirrored, 0, 0.1, 100, { size: 512 }).texture;
    this.scene.environmentIntensity = 0.95;
    maker.dispose();
    wall.geometry.dispose();
    wall.material.dispose();
  }

  /**
   * Brings the craft up to date with the player's choice, and moves everything one frame on.
   * False when the picture is the same as in the last frame.
   */
  update(width: number, height: number, seconds: number): boolean {
    const resized = width !== this.#size.width || height !== this.#size.height;
    this.#size = { width, height };
    const { design, job, slot } = useGame.getState();
    if (this.#parts && (design !== this.#design || job !== this.#job))
      this.#rebuild(this.#parts, design, job);
    this.#move(Math.min(seconds, 0.05));
    const wasStill = this.#still;
    const { x, y, z } = this.camera.position;
    const { fov } = this.camera;
    const covered = this.camera.view?.offsetX;
    this.#look(width, height, design, slot, seconds);
    const moved = this.camera.position.distanceTo(this.#before.set(x, y, z));
    return (
      resized ||
      !wasStill ||
      moved > 1e-4 ||
      Math.abs(fov - this.camera.fov) > 1e-4 ||
      covered !== this.camera.view?.offsetX
    );
  }

  #rebuild(parts: ShipParts, design: Design, job: Mission): void {
    const first = this.#design === null || job !== this.#job;
    this.#interest = first ? 0 : INTEREST;
    this.#design = design;
    this.#job = job;
    this.#still = false;
    for (const [piece, { model, height }] of Object.entries(piecesOf(design, job.id)) as [
      Piece,
      { model: string; height: number },
    ][]) {
      const old = this.#placed.get(piece);
      if (old?.model === model) {
        old.height = height;
        continue;
      }
      if (old) this.#ship.remove(old.object);
      const object = parts.copy(model);
      object.traverse((part) => (part.userData['piece'] = piece));
      this.#ship.add(object);
      const calm = first || lessMotion.matches;
      this.#placed.set(piece, {
        model,
        object,
        height,
        y: calm ? height : (old?.y ?? height),
        speed: 0,
        away: calm ? 0 : 1,
        awaySpeed: 0,
      });
    }
  }

  #move(seconds: number): void {
    if (this.#still) return;
    let moving = false;
    const steps = Math.max(1, Math.ceil(seconds / 0.008));
    const dt = seconds / steps;
    for (const [piece, part] of this.#placed) {
      const before = part.away;
      for (let i = 0; i < steps; i++) {
        part.speed += ((part.height - part.y) * 190 - part.speed * 21) * dt;
        part.y += part.speed * dt;
        // A part comes in fast and stops at the end, as on a rail.
        part.awaySpeed += (-part.away * 170 - part.awaySpeed * 25) * dt;
        part.away = Math.max(0, part.away + part.awaySpeed * dt);
      }
      if (lessMotion.matches) part.y = part.height;
      if (before > 0.03 && part.away <= 0.03) workshopSounds.landed();
      if (part.away < 0.002) part.away = 0;
      if (Math.abs(part.y - part.height) < 0.001 && Math.abs(part.speed) < 0.01)
        part.y = part.height;
      else moving = true;
      if (part.away > 0) moving = true;
      const [x, y, z] = COMES_FROM[piece];
      part.object.position.set(x * part.away, part.y + y * part.away, z * part.away);
      const size = 1 - 0.25 * part.away;
      if (piece === 'power') {
        // Solar wings unfold from the side of the craft.
        for (const wing of part.object.children)
          if (wing.name === 'wing') {
            wing.rotation.z = (part.away * Math.PI) / 2;
            wing.scale.x = size;
          }
      } else part.object.scale.setScalar(size);
    }
    this.#key.shadow.needsUpdate = true;
    this.#still = !moving && this.#placed.size > 0;
  }

  #look(width: number, height: number, design: Design, slot: Slot, seconds: number): void {
    const { low, high } = sizeOf(design);
    const ring = RING[design.tank];
    // Each place in the craft has its own view: near enough to see what a new part changes.
    const [middle, tall] = {
      engine: [low * 0.45, 5.4],
      tank: [ring * 0.45, ring + 4],
      frame: [ring * 0.55, ring + 4],
      guidance: [ring + DECK, 4.6],
      power: [ring * 0.6, design.power === 'solar' ? 12.5 : 6.5],
    }[slot] as [number, number];
    const whole = (high - low) * 1.2;
    // The camera goes nearer to a part that was just changed, and then back to the whole craft.
    this.#interest = Math.max(0, this.#interest - seconds);
    const near = this.#interest > 0 ? 0.55 : 0;
    const shown = (Math.min(whole, tall) * near + whole * (1 - near)) * workshopCamera.zoom;
    const centre = ((low + high) / 2) * (1 - near) + middle * near;
    const free = Math.max(0.3, (width - sidePanels.left - sidePanels.right) / height);
    const wide = design.power === 'solar' ? 13.5 : 5;
    const tan = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    const wanted = Math.max(shown / 2 / tan, (wide * workshopCamera.zoom) / 2 / tan / free);
    // The walls end where the picture of the hall ends. From there on the lens gets wider.
    const distance = Math.min(REACH * 0.92, wanted);
    const angle = (2 * Math.atan((tan * wanted) / distance) * 180) / Math.PI;
    const share = this.#first || lessMotion.matches ? 1 : 1 - Math.exp(-4.5 * seconds);
    this.#first = false;
    this.#aim.y += (centre - this.#aim.y) * share;
    this.#distance += (distance - this.#distance) * share;
    this.camera.fov += (angle - this.camera.fov) * share;
    // It turns slowly until the player takes over.
    if (!workshopCamera.touched && !lessMotion.matches) workshopCamera.turn += seconds * 0.06;
    const { turn, up } = workshopCamera;
    const flat = Math.cos(up) * this.#distance;
    this.camera.position.set(
      Math.sin(turn) * flat,
      Math.max(FLOOR + 0.5, this.#aim.y + Math.sin(up) * this.#distance),
      Math.cos(turn) * flat,
    );
    this.camera.aspect = width / height;
    // The craft stands in the middle of the part that no panel covers.
    const aside = (sidePanels.right - sidePanels.left) / 2;
    this.camera.setViewOffset(width, height, aside, 0, width, height);
    this.camera.lookAt(this.#aim);
    this.camera.updateMatrixWorld();
  }

  /** The place in the craft under a point of the picture, CSS pixels. */
  slotAt(x: number, y: number): Slot | null {
    const ray = new Raycaster();
    const { width, height } = this.#size;
    ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), this.camera);
    const piece = ray.intersectObject(this.#ship, true)[0]?.object.userData['piece'] as
      Piece | undefined;
    return piece ? SLOT_OF[piece] : null;
  }
}

/** The one workshop. */
export const workshop = new WorkshopView();
bridge.slotAt = (x, y) => workshop.slotAt(x, y);
