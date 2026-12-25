import {
  CircleGeometry,
  CanvasTexture,
  Color,
  Group,
  HemisphereLight,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  Scene,
  SphereGeometry,
  type Texture,
  Vector3,
} from 'three';
import { type Livery, looksOf } from '../../../rocket/looks.ts';
import { shadeOf } from '../../../rocket/shade.ts';
import { type Corner, Shape, type Spot } from '../../../rocket/Shape.ts';
import { LiveHead } from '../../../people/LiveHead.ts';
import { addGlow } from '../../outdoor.ts';
import { createHole, createPane, put } from './Plasma.ts';

/** What is written inside: on the chest of the passenger, and on the note beside the seat. */
export interface CabinWords {
  readonly name: string;
  readonly note: readonly string[];
}

/** A person in the seat instead of the dummy, with something of their own on the string. */
export interface CabinGuest {
  readonly thing: (s: Shape) => void;
  readonly who: string;
  /** Who sits further back. */
  readonly friends: readonly string[];
}
/** What is wrong in there. */
export type CabinTrouble = 'smoke' | 'leak' | 'dark' | 'spin' | 'weightless';

/** What it is like in there. */
export interface CabinMoment {
  /** g */
  readonly push: number;
  /** 0 to 1 */
  readonly heat: number;
  /** Share of the shield that is gone. */
  readonly worn: number;
  readonly time: number;
  /** 0 to 1 over the view. */
  readonly share: number;
  /** 0 to 1: the thing has come off its string and floats across the picture. */
  readonly loose?: number;
  readonly trouble?: CabinTrouble | null;
}

const HEAD: Spot = [-0.1, 0.06, -0.64];
const PANE: Spot = [0.33, 0.135, -0.66];
const SKIN = new Color(0xd8a768);
const EYE = 0.024;

/**
 * Inside of the capsule: the dummy in its seat, a round window beside it, and a small star on a
 * string that shows which way everything is pulled. The shield lies behind the seat.
 */
export class Cabin {
  readonly scene = new Scene();
  readonly #head = new Group();
  readonly #pupils: Mesh[] = [];
  readonly #body = new Group();
  readonly #star = new Group();
  readonly #pane;
  readonly #hole;
  readonly #fire = new PointLight(0xffffff, 0, 0, 1.4);
  readonly #ember = new PointLight(0xff6a20, 0, 0, 1.6);
  readonly #lamps: MeshBasicMaterial[] = [];
  readonly #friends: Group[] = [];
  /** The faces, first the one in front. */
  readonly #faces: LiveHead[] = [];
  /** Only with faces: it falls on them from the side of the camera. */
  readonly #soft = new PointLight(0xffe9d2, 0, 0, 1.2);
  readonly #sky = new HemisphereLight(0x8fa9cc, 0x2a2018, 0.35);
  readonly #panel = new PointLight(0x9fd0ff, 0.05, 0, 1.3);
  readonly #string: Mesh;
  /** The bend of the Earth behind the window, as long as nothing burns there. */
  readonly #outside: Mesh<CircleGeometry, MeshBasicMaterial> | null = null;

  constructor(
    surface: MeshStandardMaterial,
    livery: Livery,
    noise: Texture,
    mirror: Texture | null,
    words: CabinWords,
    guest: CabinGuest | null = null,
    /** Whether the Earth is in the window as long as nothing burns there. */
    sees = false,
  ) {
    const looks = looksOf(livery);
    const cook = (add: (s: Shape) => void, fine = 0.007): Mesh => {
      const shape = new Shape(looks);
      add(shape);
      return new Mesh(
        shape.finish((p, n, i) => shadeOf(p, n, i, fine, 0.22)),
        surface,
      );
    };
    this.scene.environment = mirror;
    this.scene.environmentIntensity = 0.05;
    this.#head.position.set(...HEAD);
    const face = (who: string): Group => {
      const live = new LiveHead(surface, who, { helmet: true });
      live.object.scale.setScalar(FACE);
      live.object.position.y = -0.112;
      this.#faces.push(live);
      const holder = new Group();
      holder.add(live.object, cook(addCollar, 0.005));
      return holder;
    };
    if (guest) {
      this.#head.add(face(guest.who));
      this.#soft.position.set(-0.32, 0.26, 0.02);
      this.scene.add(this.#soft);
    } else this.#head.add(cook(addHead, 0.005), ...this.#eyes());
    for (const [i, who] of (guest?.friends ?? []).entries()) {
      // The others lie beside, a little further back.
      const other = new Group();
      const head = face(who);
      head.position.set(...HEAD);
      other.add(head, cook(addSuit));
      const [x, y, z] = BESIDE[i] ?? BESIDE[0];
      other.position.set(x, y, z);
      other.rotation.z = i === 0 ? 0 : -0.12;
      this.#friends.push(other);
      this.scene.add(other);
    }
    this.#body.add(cook(addSuit));
    const sign = this.#sign(words);
    this.scene.add(cook(addWalls), this.#body, this.#head);
    const chest = plate(sign.name, 0.125, 0.044);
    chest.position.set(-0.1 + 0.082, -0.2, -0.468);
    chest.rotation.x = -0.12;
    this.#body.add(chest);
    const note = plate(sign.note, 0.13, 0.13);
    note.position.set(-0.365, 0.15, -0.69);
    note.rotation.set(0, 0.45, 0.07);
    this.scene.add(note);
    this.#pane = createPane(noise, 0.112);
    this.#pane.position.set(...PANE).add(OUT.set(-0.006, 0, 0.012));
    this.#pane.rotation.y = -0.62;
    if (sees) {
      this.#outside = new Mesh(
        new CircleGeometry(0.108, 40),
        new MeshBasicMaterial({ map: earth() }),
      );
      this.#outside.material.color.setScalar(1.5);
      this.#outside.position.set(...PANE).add(OUT.set(-0.0095, 0, 0.0085));
      this.#outside.rotation.y = -0.62;
      this.scene.add(this.#outside);
    }
    this.#hole = createHole(noise, 0.2);
    this.#hole.position.set(-0.43, -0.12, -0.7);
    this.#hole.rotation.y = 0.5;
    this.#fire.position.set(PANE[0] - 0.06, PANE[1], PANE[2] + 0.12);
    this.#ember.position.set(-0.38, -0.12, -0.6);
    const panel = this.#panel;
    panel.position.set(0.02, 0.2, -0.05);
    this.scene.add(this.#pane, this.#hole, this.#fire, this.#ember, panel);
    this.scene.add(this.#sky);
    for (const [i, color] of [0x55ffa0, 0xffc24a, 0x55ffa0, 0xff5a45].entries()) {
      const lamp = new Mesh(
        new SphereGeometry(0.0055, 10, 8),
        new MeshBasicMaterial({ color: new Color(color).multiplyScalar(2) }),
      );
      addGlow(lamp.material);
      lamp.position.set(0.2 + i * 0.026, -0.193, -0.532 - i * 0.0185);
      this.#lamps.push(lamp.material);
      this.scene.add(lamp);
    }
    // The star, and the string that it hangs on.
    const star = cook((s) => {
      if (guest) return guest.thing(s);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        s.along([0, 0, 0], [Math.sin(a) * 0.036, Math.cos(a) * 0.036, 0], (long) => {
          s.lathe(
            'accent',
            [
              [0, -0.004],
              [0.0135, 0.002],
              [0.0105, long * 0.6],
              [0.003, long],
              [0, long + 0.002],
            ],
            { sides: 14, soft: true },
          );
        });
      }
    }, 0.004);
    star.position.y = -STRING;
    const string = cook(
      (s) => s.bar('white', [0, 0, 0], [0, -STRING + 0.03, 0], 0.0012, 6, 0),
      0.01,
    );
    this.#string = string;
    this.#star.add(star, string);
    this.#star.position.set(0.125, 0.292, -0.4);
    this.scene.add(this.#star);
  }

  /** Somebody of the team has stuck two of those eyes on it. */
  #eyes(): Mesh[] {
    const white = new MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.2 });
    const black = new MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.15 });
    return [-1, 1].flatMap((side) => {
      const ball = new Mesh(new SphereGeometry(EYE, 24, 14).scale(1, 1, 0.42), white);
      ball.position.set(side * 0.038, 0.026, 0.1);
      ball.rotation.y = side * 0.3;
      const pupil = new Mesh(new SphereGeometry(EYE * 0.52, 18, 10).scale(1, 1, 0.3), black);
      pupil.position.z = EYE * 0.36;
      ball.add(pupil);
      this.#pupils.push(pupil);
      return [ball];
    });
  }

  #sign({ name, note }: CabinWords): { name: CanvasTexture; note: CanvasTexture } {
    return {
      name: draw(384, 136, (page) => {
        page.fillStyle = '#13233b';
        page.fillRect(0, 0, 384, 136);
        page.strokeStyle = '#ffb71b';
        page.lineWidth = 7;
        page.strokeRect(10, 10, 364, 116);
        page.fillStyle = '#f4f7fb';
        page.font = "800 76px 'Archivo', system-ui, sans-serif";
        page.textAlign = 'center';
        page.textBaseline = 'middle';
        page.fillText(name, 192, 72);
      }),
      note: draw(320, 320, (page) => {
        page.fillStyle = '#f3e39a';
        page.fillRect(0, 0, 320, 320);
        page.fillStyle = 'rgb(255 255 255 / 0.5)';
        page.fillRect(90, 0, 140, 40);
        page.fillStyle = '#2a2c33';
        page.font = "600 46px 'Archivo', system-ui, sans-serif";
        page.textAlign = 'center';
        for (const [i, line] of note.entries()) page.fillText(line, 160, 112 + i * 58);
      }),
    };
  }

  /** What each of them feels, and where they look. */
  #feel(face: LiveHead, i: number, moment: CabinMoment, shake: number): void {
    const { push, heat, time, share, loose = 0, trouble = null } = moment;
    const { gaze } = face;
    if (trouble) {
      face.feels = i === 1 ? 'amazed' : 'worried';
      [gaze.x, gaze.y] = [0.9 * Math.sin(time * 1.4 + i * 2), 0.3];
    } else if (push > 0.4) {
      face.feels = push > 3.5 || heat > 0.5 ? 'worried' : 'amazed';
      [gaze.x, gaze.y] = [0.5 + 0.3 * shake * Math.sin(time * 9), 0.2];
    } else if (loose > 0) {
      // The thing crosses the picture, and all of them follow it.
      face.feels = loose > 0.45 - i * 0.12 ? 'glad' : 'amazed';
      [gaze.x, gaze.y] = [(i === 2 ? -0.4 : 0.9) - 1.3 * loose, 0.5];
    } else {
      face.feels = share > 0.3 + i * 0.1 ? 'glad' : 'happy';
      [gaze.x, gaze.y] = [0.8, 0.1];
    }
    face.update(time);
    face.object.rotation.set(
      0.05 * gaze.y - 0.06,
      0.32 * gaze.x + (i === 1 ? 0.35 : i === 2 ? -0.45 : 0),
      0,
    );
  }

  /** Puts everything where it is at this moment. */
  set(moment: CabinMoment, camera: PerspectiveCamera): void {
    const { push, heat, worn, time, share, loose = 0, trouble = null } = moment;
    const shake = Math.min(1, push / 9);
    const rattle = (a: number, b: number) =>
      shake * (Math.sin(time * a) * 0.6 + Math.sin(time * b + 1.3) * 0.4);
    // Pressed into the seat, and shaken in it.
    const float = Math.exp(-push * 2.2);
    this.#head.position.set(
      HEAD[0] + 0.0055 * rattle(61, 97) + float * 0.004 * Math.sin(time * 0.7),
      HEAD[1] + 0.0065 * rattle(73, 41) + float * 0.006 * Math.sin(time * 0.9),
      HEAD[2] - 0.016 * shake + 0.004 * rattle(83, 59),
    );
    this.#head.rotation.set(
      0.05 * rattle(53, 71) - 0.05 * shake,
      0.05 * rattle(47, 89) + 0.24 * smooth(0.12, 0.34, share) - 0.24 * smooth(0.62, 0.8, share),
      0.06 * rattle(39, 67) + float * 0.05 * Math.sin(time * 0.5),
    );
    this.#body.position.set(0.0026 * rattle(57, 83), 0.0032 * rattle(69, 43), -0.006 * shake);
    for (const [i, one] of this.#faces.entries()) this.#feel(one, i, moment, shake);
    for (const [i, pupil] of this.#pupils.entries()) {
      const wild = 0.3 + 0.7 * shake;
      const a = time * (7 + i * 2.3) + i * 2 + 5 * rattle(31, 77);
      const far = EYE * 0.42 * (push > 0.4 ? wild : 0.5);
      const calm = push > 0.4 ? 0 : 1;
      pupil.position.x = far * (Math.sin(a) * (1 - calm) + calm * Math.sin(time * 0.6 + i));
      pupil.position.y =
        far * (Math.cos(a * 1.31) * (1 - calm) + calm * Math.cos(time * 0.43 + i * 2));
    }
    // Weightless it drifts, and then it points straight at the shield behind the seat.
    const pulled = 1 - float;
    this.#star.rotation.set(
      pulled * (Math.PI / 2 - 0.14) +
        float * (0.5 + 0.35 * Math.sin(time * 0.6)) +
        0.06 * rattle(29, 45),
      0,
      float * 0.5 * Math.sin(time * 0.47 + 1) + 0.07 * rattle(33, 51),
    );
    this.#string.visible = loose === 0;
    this.#star.position.set(0.125, 0.292, -0.4);
    if (loose > 0) {
      // Nobody holds it. It crosses the picture slowly and turns while it does.
      this.#star.position.set(0.2 - 0.3 * loose, 0.2 + 0.03 * Math.sin(time * 0.5), -0.34);
      this.#star.rotation.set(0.6 + time * 0.23, time * 0.31, 0.4 + 0.2 * Math.sin(time * 0.4));
    }
    if (trouble === 'spin' || trouble === 'weightless')
      this.#star.rotation.z += time * (trouble === 'spin' ? 2.6 : 0.6);
    for (const [i, other] of this.#friends.entries())
      other.position.y =
        (BESIDE[i] ?? BESIDE[0])[1] +
        0.004 * rattle(43 + i * 9, 77) +
        float * 0.004 * Math.sin(time * 0.6 + i);
    const calm = this.#outside !== null && heat < 0.01;
    if (this.#outside) {
      this.#outside.visible = calm;
      this.#pane.visible = !calm;
    }
    const flicker =
      0.72 + 0.17 * Math.sin(time * 31) * Math.sin(time * 13.7) + 0.16 * Math.sin(time * 23);
    this.#fire.color.setRGB(1, 0.32 + 0.38 * heat * heat, 0.12 + 0.24 * heat * heat);
    this.#fire.intensity = 0.02 + 1.5 * heat ** 1.4 * flicker;
    if (calm) {
      // The day side of the Earth is the brightest lamp up there.
      this.#fire.color.setRGB(0.5, 0.76, 1);
      this.#fire.intensity = trouble === 'dark' ? 0.12 : trouble ? 0.3 : 0.75;
    }
    const through = Math.min(1, Math.max(0, (worn - 0.86) / 0.28));
    this.#ember.intensity = through * 1.3 * flicker;
    put(this.#hole.material, 'grown', through);
    put(this.#hole.material, 'time', time);
    this.#hole.visible = through > 0.001;
    const pane = this.#pane.material;
    put(pane, 'power', heat);
    put(pane, 'time', time);
    put(pane, 'smut', Math.min(1, 0.12 + worn * 1.1));
    for (const [i, lamp] of this.#lamps.entries()) {
      const on =
        i === 3
          ? through > 0 && Math.sin(time * 14) > 0
          : i === 1
            ? Math.sin(time * 5) > -0.2
            : true;
      const [r, g, b] = LAMPS[i] ?? [1, 1, 1];
      lamp.color.setRGB(r, g, b).multiplyScalar(on ? 2.4 : 0.1);
    }
    // In the dark only the lamp that says so is left.
    const dim = trouble === 'dark' ? 0.06 : trouble === 'smoke' ? 0.55 : 1;
    this.#sky.intensity = 0.35 * dim * (loose > 0 || trouble ? 2.6 : 1);
    this.#panel.intensity = (loose > 0 || trouble ? 0.22 : 0.05) * dim;
    this.#panel.color.setRGB(0.62, 0.82, 1);
    if (this.#faces.length > 0) {
      // A small lamp over the camera, so that everybody sees who is up there.
      this.#sky.intensity = Math.max(this.#sky.intensity, 0.85 * dim);
      this.#soft.intensity = trouble === 'dark' ? 0.09 : trouble ? 0.34 : 0.6;
    }
    if (trouble) {
      const beat = 0.5 + 0.5 * Math.sin(time * 6.5);
      this.#panel.color.setRGB(1, 0.16, 0.08);
      this.#panel.intensity = 0.04 + 0.3 * beat * beat;
    }
    camera.position.set(
      0.03 + 0.0035 * rattle(45, 63),
      0.065 + 0.0045 * rattle(51, 87),
      0.03 - 0.05 * share,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(LOOK.set(0.045, -0.025, -0.64));
    camera.rotateZ(0.012 * rattle(37, 55) + (trouble === 'spin' ? 0.12 * Math.sin(time * 1.7) : 0));
    camera.fov = 50;
    camera.near = 0.02;
    camera.far = 5;
  }
}

const STRING = 0.17;
const LAMPS = [
  [0.2, 1, 0.42],
  [1, 0.6, 0.12],
  [0.2, 1, 0.42],
  [1, 0.12, 0.06],
] as const;
const OUT = new Vector3();
const LOOK = new Vector3();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** The sea, a few clouds and the thin blue line, for the small window. */
const earth = () =>
  draw(256, 256, (page) => {
    page.fillStyle = '#01030a';
    page.fillRect(0, 0, 256, 256);
    const air = page.createRadialGradient(150, 470, 330, 150, 470, 372);
    for (const [at, color] of [
      [0, '#2b74b8'],
      [0.5, '#6db7ee'],
      [0.62, '#d3efff'],
      [0.72, '#4a9be8'],
      [1, 'rgb(20 60 140 / 0)'],
    ] as const)
      air.addColorStop(at, color);
    page.fillStyle = air;
    page.fillRect(0, 0, 256, 256);
    page.beginPath();
    page.arc(150, 470, 350, 0, Math.PI * 2);
    page.clip();
    const sea = page.createLinearGradient(0, 120, 0, 256);
    sea.addColorStop(0, '#5fa9dd');
    sea.addColorStop(1, '#123f78');
    page.fillStyle = sea;
    page.fillRect(0, 100, 256, 160);
    page.filter = 'blur(2px)';
    page.fillStyle = 'rgb(255 255 255 / 0.75)';
    for (let i = 0; i < 60; i++) {
      const y = 128 + 122 * ((i * 0.7549) % 1) ** 1.3;
      page.beginPath();
      const wide = (3 + (y - 120) * 0.17) * (0.4 + 1.5 * ((i * 0.5698) % 1) ** 2);
      page.ellipse(256 * ((i * 0.3247 + 0.1 * Math.sin(i)) % 1), y, wide, wide * 0.24, -0.25, 0, 7);
      page.fill();
    }
  });

/** A small picture with words on it. */
const draw = (wide: number, high: number, make: (page: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [wide, high];
  const page = canvas.getContext('2d');
  if (page) make(page);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
};

const skin = () => [SKIN.r, SKIN.g, SKIN.b] as const;
const suit = () => [0.76, 0.2, 0.045] as const;

function plate(picture: Texture, wide: number, high: number): Mesh {
  const paint = new MeshStandardMaterial({ map: picture, roughness: 0.8 });
  // A little light of its own, so that it can be read before the fire comes.
  paint.emissive.setScalar(0.16);
  paint.emissiveMap = picture;
  return new Mesh(new PlaneGeometry(wide, high), paint);
}

/** A head as test dummies have: smooth, the colour of sand, with yellow and black marks. */
function addHead(s: Shape): void {
  const outline: Corner[] = [
    [0, -0.128],
    [0.034, -0.125],
    [0.056, -0.112],
    [0.072, -0.082],
    [0.083, -0.04],
    [0.092, 0.01],
    [0.0955, 0.05],
    [0.09, 0.09],
    [0.07, 0.122],
    [0.038, 0.141],
    [0, 0.147],
  ];
  s.put(new Matrix4().makeScale(0.94, 1, 1.12), () => {
    s.lathe('rubber', outline, { sides: 72, soft: true, tint: skin, every: 0.012 });
  });
  // Nose, brow and mouth are only hinted at.
  s.put(new Matrix4().makeRotationX(-0.16).setPosition(0, -0.02, 0.1), () => {
    s.lathe(
      'rubber',
      [
        [0, -0.024],
        [0.013, -0.018],
        [0.0135, -0.006],
        [0.007, 0.022],
        [0, 0.034],
      ],
      { sides: 20, soft: true, tint: skin },
    );
  });
  s.box('scorched', [0, -0.072, 0.083], [0.046, 0.0042, 0.012], 0.002);
  // Round marks on both sides and on the forehead, for the cameras of the test centre.
  const mark = (r: number) => {
    s.bar('white', [0, 0, 0], [0, 0, 0.004], r, 28, 0.001);
    for (const [from, name] of [
      [0, 'rubber'],
      [1, 'brass'],
      [2, 'rubber'],
      [3, 'brass'],
    ] as const)
      s.put(new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, 0.0045), () => {
        s.lathe(
          name,
          down([
            [0, 0.0012],
            [r * 0.9, 0.0012],
          ]),
          { from: (from * Math.PI) / 2, arc: Math.PI / 2, sides: 28, bevel: 0 },
        );
      });
  };
  s.put(new Matrix4().makeRotationX(-0.42).setPosition(0, 0.094, 0.0935), () => {
    mark(0.017);
  });
  for (const side of [-1, 1])
    s.put(
      new Matrix4().makeRotationY((side * Math.PI) / 2).setPosition(side * 0.087, 0.02, 0.012),
      () => {
        mark(0.026);
      },
    );
  // The neck is a stack of rubber rings.
  for (let i = 0; i < 4; i++)
    s.lathe(
      i % 2 ? 'steel' : 'rubber',
      [
        [0.044, -0.126 - i * 0.017],
        [0.048, -0.121 - i * 0.017],
        [0.048, -0.114 - i * 0.017],
        [0.044, -0.109 - i * 0.017],
      ],
      { sides: 36, bevel: 0.002 },
    );
}

/** Where the others are, from the one in front. The third is below the window. */
const BESIDE = [
  [-0.44, 0, -0.12],
  [0.56, -0.29, 0.03],
] as const;
/** How large a drawn head is in here. */
const FACE = 0.74;
/** The ring that the helmet sits on. */
function addCollar(s: Shape): void {
  s.lathe(
    'steel',
    [
      [0.098, -0.15],
      [0.124, -0.146],
      [0.124, -0.122],
      [0.1, -0.118],
    ],
    { sides: 60, bevel: 0.004 },
  );
}

/** An orange suit with belts, from the collar down to where the picture ends. */
function addSuit(s: Shape): void {
  const [x, , z] = HEAD;
  const back = z + 0.0;
  s.put(new Matrix4().makeScale(1, 1, 0.62).setPosition(x, -0.13, back), () => {
    s.lathe(
      'lining',
      [
        [0.135, -0.5],
        [0.165, -0.3],
        [0.19, -0.14],
        [0.185, -0.055],
        [0.145, -0.005],
        [0.075, 0.024],
        [0.06, 0.03],
      ],
      { sides: 72, soft: true, tint: suit, every: 0.03, around: 1 },
    );
    s.lathe(
      'dull',
      [
        [0.06, 0.02],
        [0.074, 0.024],
        [0.074, 0.044],
        [0.058, 0.046],
      ],
      { sides: 48, bevel: 0.004 },
    );
  });
  for (const side of [-1, 1]) {
    // Shoulders and arms that lie on the rests.
    s.put(
      new Matrix4().makeScale(1, 1, 1).setPosition(x + side * 0.182, -0.21, back + 0.02),
      () => {
        s.lathe('lining', ball(0.076), { sides: 40, soft: true, tint: suit, around: 0.6 });
      },
    );
    s.along(
      [x + side * 0.192, -0.21, back + 0.03],
      [x + side * 0.225, -0.47, back + 0.11],
      (long) => {
        s.lathe(
          'lining',
          down([
            [0.05, long],
            [0.066, long * 0.4],
            [0.07, 0],
          ]),
          { sides: 36, soft: true, tint: suit, around: 0.6, every: 0.04 },
        );
      },
    );
    // The belts over the shoulders meet at a buckle.
    s.pipe(
      'rubber',
      [
        [x + side * 0.088, -0.108, back - 0.05],
        [x + side * 0.094, -0.12, back + 0.07],
        [x + side * 0.078, -0.19, back + 0.128],
        [x + side * 0.03, -0.32, back + 0.135],
      ],
      0.0125,
      { sides: 10 },
    );
  }
  s.bar('steel', [x, -0.325, back + 0.115], [x, -0.325, back + 0.15], 0.034, 32, 0.005);
  s.bar('red', [x, -0.325, back + 0.12], [x, -0.325, back + 0.155], 0.02, 28, 0.003);
}

const ball = (r: number): Corner[] =>
  Array.from({ length: 13 }, (_, i): Corner => {
    const a = (i / 12) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r];
  });

/** The walls behind the seat, the frame of the window, pipes and boxes. */
function addWalls(s: Shape): void {
  const [hx, hy, hz] = HEAD;
  // Soft mats, sewn into squares.
  for (let i = -5; i <= 5; i++)
    for (let j = -4; j <= 4; j++) {
      const bend = Math.abs(i * 0.13) ** 2 * 0.55;
      s.put(
        new Matrix4().makeRotationY(-i * 0.09).setPosition(i * 0.128, j * 0.128, -0.86 + bend),
        () => {
          s.box('lining', [0, 0, 0], [0.122, 0.122, 0.04], 0.016);
        },
      );
    }
  // The seat: a shell with a head rest.
  s.box('carbon', [hx, hy - 0.03, hz - 0.12], [0.27, 0.32, 0.05], 0.03);
  for (const side of [-1, 1]) {
    s.box('panel', [hx + side * 0.13, hy - 0.01, hz - 0.068], [0.035, 0.22, 0.12], 0.016);
    s.box('carbon', [hx + side * 0.245, -0.34, hz + 0.01], [0.07, 0.42, 0.2], 0.03);
    s.bar(
      'steel',
      [hx + side * 0.115, hy + 0.13, hz - 0.12],
      [hx + side * 0.115, 0.5, hz - 0.12],
      0.011,
      16,
    );
  }
  // The frame of the window with its bolts.
  s.put(new Matrix4().makeRotationY(-0.62).setPosition(...PANE), () => {
    s.box('dull', [0, 0, -0.03], [0.36, 0.36, 0.03], 0.02);
    s.put(new Matrix4().makeRotationX(Math.PI / 2), () => {
      s.lathe(
        'steel',
        down([
          [0.106, 0.01],
          [0.106, 0.03],
          [0.128, 0.036],
          [0.15, 0.022],
          [0.156, -0.02],
        ]),
        { sides: 72, bevel: 0.004 },
      );
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13;
      const [x, y] = [Math.sin(a) * 0.131, Math.cos(a) * 0.131];
      s.bar('bright', [x, y, 0.03], [x, y, 0.04], 0.0062, 6, 0.0015);
    }
  });
  // Ribs of the hull, a handle above, and pipes that run along.
  s.pipe(
    'dull',
    [
      [-0.62, 0.36, -0.52],
      [-0.3, 0.355, -0.72],
      [0.08, 0.35, -0.76],
      [0.44, 0.355, -0.66],
      [0.72, 0.36, -0.44],
    ],
    0.02,
    { sides: 14 },
  );
  s.pipe(
    'copper',
    [
      [0.56, 0.5, -0.5],
      [0.55, 0.1, -0.52],
      [0.5, -0.1, -0.56],
      [0.52, -0.5, -0.54],
    ],
    0.009,
    { sides: 10 },
  );
  s.pipe(
    'red',
    [
      [0.585, 0.5, -0.48],
      [0.575, 0.08, -0.49],
      [0.53, -0.14, -0.53],
      [0.55, -0.5, -0.5],
    ],
    0.007,
    { sides: 10 },
  );
  // The box that measures everything, with its lamps and a cable to the seat.
  s.put(new Matrix4().makeRotationY(-0.62).setPosition(0.255, -0.255, -0.585), () => {
    s.box('dark', [0, 0, 0], [0.22, 0.2, 0.1], 0.012);
    s.box('panel', [0, 0.005, 0.05], [0.196, 0.172, 0.008], 0.004);
    for (const y of [-0.005, -0.032, -0.059])
      s.box('steel', [0, y, 0.054], [0.15, 0.012, 0.006], 0.002);
    for (const x of [-0.085, 0.085])
      for (const y of [-0.07, 0.08]) s.bar('bright', [x, y, 0.05], [x, y, 0.058], 0.005, 6, 0.001);
  });
  s.pipe(
    'rubber',
    [
      [0.16, -0.33, -0.5],
      [0.13, -0.4, -0.47],
      [0.06, -0.38, -0.49],
      [0, -0.33, -0.52],
    ],
    0.008,
    { sides: 10 },
  );
  // A small bottle against fire, which is the only thing in here that looks worried.
  s.at(-0.5, -0.16, -0.52, () => {
    s.lathe(
      'red',
      [
        [0, -0.12],
        [0.036, -0.115],
        [0.04, -0.1],
        [0.04, 0.05],
        [0.03, 0.075],
        [0.012, 0.09],
      ],
      { sides: 32, bevel: 0.004 },
    );
    s.bar('dark', [0, 0.085, 0], [0, 0.12, 0], 0.013, 14);
    s.box('dark', [0.018, 0.125, 0], [0.06, 0.012, 0.014], 0.003);
    for (const y of [-0.06, 0.03])
      s.lathe(
        'steel',
        [
          [0.041, y],
          [0.044, y + 0.003],
          [0.044, y + 0.013],
          [0.041, y + 0.016],
        ],
        { sides: 32, bevel: 0.002 },
      );
  });
}

/** An outline that is written from the top, for faces that look inwards or down. */
const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();
