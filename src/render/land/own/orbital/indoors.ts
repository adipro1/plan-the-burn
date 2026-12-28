import {
  CanvasTexture,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestMipmapLinearFilter,
  SRGBColorSpace,
} from 'three';

/**
 * Light inside the station. Its lamps are always on, whatever the Sun does outside, so rooms and
 * people get their light from here: from the ceiling and a little from the front. No lamp of the
 * scene has to be worked out for it.
 */
export const roomLight = { value: 1 };

export function indoors(material: MeshStandardMaterial, shaded = false): MeshStandardMaterial {
  const before = material.onBeforeCompile.bind(material);
  const key = shaded ? 'person indoors' : 'room indoors';
  material.onBeforeCompile = (shader, gl) => {
    before(shader, gl);
    shader.uniforms['roomLight'] = roomLight;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vRoom;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float roomLight;\nvarying vec3 vRoom;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
          vec3 wayIn = inverseTransformDirection(normal, viewMatrix);
          float deep = mix(0.62, 1.0, smoothstep(-1.05, 0.25, vRoom.z));
          float fall = 0.34 + 0.36 * max(0.0, wayIn.y) + 0.42 * max(0.0, wayIn.z) + 0.16 * abs(wayIn.x);
          vec3 lampColor = mix(vec3(0.86, 0.9, 1.06), vec3(1.2, 1.06, 0.86), 0.55 + 0.45 * wayIn.y);
          float gleam = pow(max(0.0, dot(wayIn, normalize(vec3(0.15, 0.75, 0.62)))), 40.0) * (1.0 - roughnessFactor);
          outgoingLight = (diffuseColor.rgb * lampColor * fall * deep ${shaded ? '* mix(0.5, 1.0, open_)' : ''} + gleam * 0.4) * roomLight;
          #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => key;
  return material;
}
export const roomMaterial = (rough = 0.7): MeshStandardMaterial =>
  indoors(new MeshStandardMaterial({ vertexColors: true, roughness: rough }));

/** What shines by itself in a room: screens, photos, and everything drawn. x, y, wide, high. */
const CELLS = {
  graph: [0, 0, 256, 160],
  map: [256, 0, 256, 160],
  list: [512, 0, 256, 160],
  leds: [768, 0, 256, 160],
  family: [0, 160, 160, 128],
  rocket: [160, 160, 160, 128],
  dog: [320, 160, 160, 128],
  window: [480, 160, 128, 128],
  calendar: [608, 160, 128, 128],
  beach: [736, 160, 160, 128],
  plain: [900, 164, 40, 40],
} as const;
export type Cell = keyof typeof CELLS;
export const cellOf = (key: Cell) => {
  const [x, y, w, h] = CELLS[key];
  return [x / 1024, 1 - (y + h) / 512, (x + w) / 1024, 1 - y / 512] as const;
};

export function drawSheet(): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 512];
  const page = canvas.getContext('2d');
  if (page) {
    const inside = (key: Cell, back: string, draw: (w: number, h: number) => void) => {
      const [x, y, w, h] = CELLS[key];
      page.save();
      page.beginPath();
      page.rect(x, y, w, h);
      page.clip();
      page.translate(x, y);
      page.fillStyle = back;
      page.fillRect(0, 0, w, h);
      draw(w, h);
      page.restore();
    };
    const dot = (x: number, y: number, r: number, color: string) => {
      page.fillStyle = color;
      page.beginPath();
      page.arc(x, y, r, 0, Math.PI * 2);
      page.fill();
    };
    const path = (color: string, thick: number, points: readonly (readonly [number, number])[]) => {
      page.strokeStyle = color;
      page.lineWidth = thick;
      page.lineJoin = page.lineCap = 'round';
      page.beginPath();
      points.forEach(([x, y], i) => (i ? page.lineTo(x, y) : page.moveTo(x, y)));
      page.stroke();
    };
    inside('graph', '#0b1a2e', (w, h) => {
      for (let i = 1; i < 5; i++)
        path('#1d3554', 2, [
          [14, (i * h) / 5],
          [w - 14, (i * h) / 5],
        ]);
      const curve = (color: string, k: number) =>
        path(
          color,
          6,
          Array.from(
            { length: 24 },
            (_, i) => [16 + i * 9.8, h * 0.55 + Math.sin(i * k + k * 5) * 26 - i * 1.4] as const,
          ),
        );
      curve('#5cc0ff', 0.42);
      curve('#ffb71b', 0.27);
    });
    inside('map', '#0d2440', (w, h) => {
      page.fillStyle = '#2f6b52';
      for (const [x, y, a, b] of [
        [48, 46, 34, 22],
        [70, 100, 16, 30],
        [130, 50, 24, 16],
        [138, 92, 20, 30],
        [190, 48, 42, 22],
        [214, 112, 18, 12],
      ] as const) {
        page.beginPath();
        page.ellipse(x, y, a, b, 0.3, 0, Math.PI * 2);
        page.fill();
      }
      path(
        '#ffb71b',
        5,
        Array.from({ length: 30 }, (_, i) => [i * 9, h / 2 + 44 * Math.sin(i * 0.24)] as const),
      );
      dot(w * 0.62, h / 2 + 44 * Math.sin((w * 0.62 * 0.24) / 9), 9, '#ffffff');
    });
    inside('list', '#101c30', (w) => {
      for (let i = 0; i < 6; i++) {
        page.fillStyle = i < 3 ? '#43d692' : '#3a5272';
        page.fillRect(18, 18 + i * 23, 13, 13);
        page.fillStyle = '#a3b5cc';
        page.fillRect(42, 20 + i * 23, w * (0.4 + 0.3 * Math.abs(Math.sin(i * 7))), 9);
      }
    });
    inside('leds', '#1b2028', () => {
      const colors = ['#43d692', '#43d692', '#ffb71b', '#5cc0ff', '#2b3542', '#2b3542'];
      for (let i = 0; i < 10; i++)
        for (let j = 0; j < 6; j++)
          dot(
            18 + i * 24.5,
            18 + j * 25,
            5.5,
            colors[(i * 5 + j * 3 + ((i * j) % 4)) % 6] ?? '#222',
          );
    });
    inside('family', '#bfe0ee', (w, h) => {
      page.fillStyle = '#7fae5a';
      page.fillRect(0, h * 0.7, w, h);
      for (const [x, s, c, k] of [
        [44, 1.1, '#d8432f', '#e9b48c'],
        [80, 1.2, '#2f5f9e', '#c98d62'],
        [112, 0.75, '#ffcf5a', '#e0a47a'],
        [132, 0.6, '#43a86f', '#e0a47a'],
      ] as const) {
        page.fillStyle = c;
        page.beginPath();
        page.ellipse(x, h - 12, 17 * s, 38 * s, 0, Math.PI, 0);
        page.fill();
        dot(x, h - 24 - 34 * s, 13 * s, k);
      }
    });
    inside('rocket', '#fbf6e8', (_, h) => {
      path('#d8432f', 7, [
        [62, 96],
        [62, 48],
        [80, 20],
        [98, 48],
        [98, 96],
        [62, 96],
      ]);
      path('#ffb71b', 7, [
        [66, 104],
        [72, 120],
        [80, 104],
        [88, 122],
        [94, 104],
      ]);
      dot(80, 56, 9, '#5cc0ff');
      dot(132, 26, 13, '#ffcf5a');
      path('#43a86f', 5, [
        [6, h - 6],
        [40, h - 14],
        [120, h - 8],
        [156, h - 14],
      ]);
    });
    inside('dog', '#e8d3a8', () => {
      dot(80, 74, 42, '#8a5a34');
      dot(44, 60, 16, '#5d3a20');
      dot(116, 60, 16, '#5d3a20');
      dot(80, 90, 22, '#e6c9a0');
      dot(66, 66, 5, '#1a1412');
      dot(94, 66, 5, '#1a1412');
      dot(80, 82, 7, '#1a1412');
    });
    inside('window', '#02060f', (w, h) => {
      const sky = page.createRadialGradient(w / 2, h * 1.9, h * 1.15, w / 2, h * 1.9, h * 1.45);
      sky.addColorStop(0, '#2f78b8');
      sky.addColorStop(0.35, '#7fd0f5');
      sky.addColorStop(0.5, '#1c4f8c');
      sky.addColorStop(1, '#02060f');
      page.fillStyle = sky;
      page.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) dot((i * 37) % w, (i * 23) % 58, 1.3, '#ffffff');
    });
    inside('calendar', '#f7f4ea', (w) => {
      page.fillStyle = '#d8432f';
      page.fillRect(0, 0, w, 26);
      for (let i = 0; i < 28; i++) {
        const [x, y] = [12 + (i % 7) * 16, 38 + Math.floor(i / 7) * 21];
        page.fillStyle = '#cfd6de';
        page.fillRect(x, y, 10, 13);
        if (i < 17)
          path('#24508a', 3, [
            [x, y],
            [x + 10, y + 13],
          ]);
      }
    });
    inside('beach', '#8ed0ee', (w, h) => {
      page.fillStyle = '#2f86c9';
      page.fillRect(0, h * 0.45, w, h * 0.25);
      page.fillStyle = '#f0dca8';
      page.fillRect(0, h * 0.68, w, h);
      dot(128, 28, 14, '#fff3c0');
      path('#d8432f', 5, [
        [50, 110],
        [50, 58],
      ]);
      page.fillStyle = '#d8432f';
      page.beginPath();
      page.arc(50, 62, 30, Math.PI, 0);
      page.fill();
    });
    inside('plain', '#ffffff', () => undefined);
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  picture.minFilter = NearestMipmapLinearFilter;
  return picture;
}
export const shiningMaterial = (sheet: CanvasTexture): MeshBasicMaterial =>
  new MeshBasicMaterial({ map: sheet, vertexColors: true });
