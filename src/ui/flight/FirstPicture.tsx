import { useEffect, useEffectEvent, useRef } from 'react';
import { createRandom } from '../../sim/rng.ts';
import { meetText as text } from '../../text/meet.ts';

const WIDE = 960;
const HIGH = 600;
/** How long it stays, ms. */
const STAYS = 7200;

/** The first picture of the telescope: a galaxy, sharp or only nearly. */
export function FirstPicture({ sharp, onDone }: { sharp: boolean; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useEffectEvent(onDone);
  useEffect(() => {
    if (canvas.current) paint(canvas.current, sharp);
    const timer = setTimeout(done, STAYS);
    return () => clearTimeout(timer);
  }, [sharp]);
  return (
    <figure className="first-picture">
      <canvas ref={canvas} width={WIDE} height={HIGH} />
      <p>{sharp ? text.picture : text.blurred}</p>
    </figure>
  );
}

/** Two arms of stars around a bright middle, dust between them, and other galaxies far behind. */
function paint(canvas: HTMLCanvasElement, sharp: boolean): void {
  const page = canvas.getContext('2d');
  if (!page) return;
  const random = createRandom(77);
  const some = () => random() + random() + random() - 1.5;
  page.fillStyle = '#03050c';
  page.fillRect(0, 0, WIDE, HIGH);
  const dot = (x: number, y: number, r: number, color: string, light: number) => {
    const soft = page.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, `rgb(${color} / ${String(light)})`);
    soft.addColorStop(1, `rgb(${color} / 0)`);
    page.fillStyle = soft;
    page.fillRect(x - r, y - r, r * 2, r * 2);
  };
  page.filter = sharp ? 'none' : 'blur(9px)';
  page.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 260; i++) {
    const [x, y] = [random() * WIDE, random() * HIGH];
    const large = random() ** 9;
    dot(x, y, 0.8 + large * 3.4, random() < 0.3 ? '255 205 160' : '205 222 255', 0.35 + large);
  }
  for (let i = 0; i < 16; i++) {
    page.save();
    page.translate(random() * WIDE, random() * HIGH);
    page.rotate(random() * 3);
    page.scale(1, 0.25 + random() * 0.5);
    dot(0, 0, 4 + random() * 7, random() < 0.5 ? '255 200 150' : '160 190 255', 0.7);
    page.restore();
  }
  page.save();
  page.translate(WIDE * 0.5, HIGH * 0.5);
  page.rotate(-0.42);
  page.scale(1, 0.52);
  dot(0, 0, 330, '96 122 190', 0.2);
  dot(0, 0, 190, '255 205 150', 0.28);
  // Clouds of the arms first, then their stars.
  for (const [count, size, light, wide] of [
    [900, 26, 0.035, 0.1],
    [5200, 1.5, 0.5, 0.13],
  ] as const)
    for (let i = 0; i < count; i++) {
      const t = random() ** 0.7;
      const arm = i % 2 ? Math.PI : 0;
      const r = 26 + t * 330;
      const turn = arm + Math.log(r / 26) * 2.35 + some() * (wide + 0.16) * (1.2 - t * 0.5) * 2;
      const far = r + some() * r * wide;
      const pink = random() < 0.05 && t > 0.2;
      const color = pink ? '255 120 150' : t < 0.25 ? '255 214 165' : '168 198 255';
      dot(
        Math.cos(turn) * far,
        Math.sin(turn) * far,
        size * (0.5 + random()) * (pink ? 2.2 : 1),
        color,
        light * (1.15 - t * 0.8),
      );
    }
  // Dark dust along the inner side of each arm.
  page.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 700; i++) {
    const t = random();
    const r = 40 + t * 230;
    const turn = (i % 2 ? Math.PI : 0) + Math.log(r / 26) * 2.35 - 0.36 + some() * 0.1;
    dot(Math.cos(turn) * r, Math.sin(turn) * r, 6 + random() * 9, '30 16 14', 0.24);
  }
  page.globalCompositeOperation = 'lighter';
  dot(0, 0, 78, '255 236 205', 0.95);
  dot(0, 0, 24, '255 250 238', 1);
  page.restore();
  page.filter = 'none';
  page.globalCompositeOperation = 'source-over';
  // A bright star in front, with the cross that the struts of the telescope make.
  if (!sharp) return;
  page.globalCompositeOperation = 'lighter';
  const [x, y] = [WIDE * 0.79, HIGH * 0.24];
  dot(x, y, 26, '205 225 255', 0.8);
  dot(x, y, 6, '255 255 255', 1);
  for (const turn of [0, Math.PI / 2]) {
    page.save();
    page.translate(x, y);
    page.rotate(turn + 0.2);
    page.scale(1, 0.022);
    dot(0, 0, 74, '215 230 255', 1);
    page.restore();
  }
}
