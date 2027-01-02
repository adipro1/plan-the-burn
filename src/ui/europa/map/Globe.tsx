import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { type Place, PLACES } from '../../../game/company/europa/tour.ts';
import { europaRoomText as text } from '../../../text/europa-room.ts';
import { calm } from '../pieces.tsx';
import { MAP, paintIce } from './paintIce.ts';

/** Real pixels of the picture. On the screen it is made as large as there is room. */
const SIZE = 720;
const R = SIZE / 2 - 2;
const RAD = Math.PI / 180;
/** From the left, a little from above, and mostly from behind the player. */
const SUN = [-0.56, 0.34, 0.755] as const;

/** Which pixel of the map lies where, apart from the turning, and how much light falls there. */
interface Ball {
  readonly pixel: Uint32Array;
  readonly row: Float32Array;
  readonly across: Float32Array;
  readonly light: Float32Array;
  readonly edge: Float32Array;
}
function makeBall(): Ball {
  const all: number[][] = [[], [], [], [], []];
  for (let j = 0; j < SIZE; j++)
    for (let i = 0; i < SIZE; i++) {
      const [x, y] = [(i + 0.5 - SIZE / 2) / R, (SIZE / 2 - j - 0.5) / R];
      const far = Math.hypot(x, y);
      if (far > 1 + 1 / R) continue;
      const z = Math.sqrt(Math.max(0, 1 - far * far));
      const day = Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]);
      all[0]?.push(j * SIZE + i);
      all[1]?.push((0.5 - Math.asin(Math.max(-1, Math.min(1, y))) / Math.PI) * MAP.high);
      all[2]?.push((Math.atan2(x, z) / (2 * Math.PI)) * MAP.wide);
      all[3]?.push(0.035 + 1.06 * day ** 0.8);
      all[4]?.push(Math.min(1, Math.max(0, (1 - far) * R + 0.5)));
    }
  const [pixel = [], row = [], across = [], light = [], edge = []] = all;
  return {
    pixel: Uint32Array.from(pixel),
    row: Float32Array.from(row),
    across: Float32Array.from(across),
    light: Float32Array.from(light),
    edge: Float32Array.from(edge),
  };
}

/** Once for the whole visit: both take a moment to work out. */
let kept: { readonly ball: Ball; readonly map: ImageData } | null = null;
const load = () => {
  if (kept) return kept;
  const map = paintIce();
  if (map) kept = { ball: makeBall(), map };
  return kept;
};

/** One picture with `east` in the middle. `fine` mixes four points of the map, for when it rests. */
function turn(
  into: Uint8ClampedArray,
  { ball, map }: NonNullable<typeof kept>,
  east: number,
  fine: boolean,
) {
  const { pixel, row, across, light, edge } = ball;
  const { data } = map;
  const { wide, high } = MAP;
  const middle = ((east + 180) / 360) * wide + wide * 2;
  for (let k = 0; k < pixel.length; k++) {
    const u = middle + (across[k] ?? 0);
    const v = row[k] ?? 0;
    const shade = light[k] ?? 0;
    const at = (pixel[k] ?? 0) * 4;
    const [x0, y0] = [Math.floor(u) % wide, Math.min(high - 1, Math.floor(v))];
    const a = (y0 * wide + x0) * 4;
    if (fine) {
      const [fx, fy] = [u - Math.floor(u), v - Math.floor(v)];
      const x1 = (x0 + 1) % wide;
      const y1 = Math.min(high - 1, y0 + 1);
      const [b, c, d] = [(y0 * wide + x1) * 4, (y1 * wide + x0) * 4, (y1 * wide + x1) * 4];
      for (let n = 0; n < 3; n++) {
        const top = (data[a + n] ?? 0) * (1 - fx) + (data[b + n] ?? 0) * fx;
        const low = (data[c + n] ?? 0) * (1 - fx) + (data[d + n] ?? 0) * fx;
        into[at + n] = (top * (1 - fy) + low * fy) * shade;
      }
    } else {
      into[at] = (data[a] ?? 0) * shade;
      into[at + 1] = (data[a + 1] ?? 0) * shade;
      into[at + 2] = (data[a + 2] ?? 0) * shade;
    }
    into[at + 3] = (edge[k] ?? 0) * 255;
  }
}

export interface Spot {
  readonly place: Place;
  readonly look: 'offer' | 'seen';
}

/** Europa, with its real places. It turns to whatever is chosen, and a hand can turn it, too. */
export function Globe({
  spots,
  at,
  onPick,
}: {
  readonly spots: readonly Spot[];
  /** What it turns to. Null leaves it as it is. */
  readonly at: Place | null;
  readonly onPick: (place: Place) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const [begins] = useState(at ? PLACES[at].at[1] - 30 : 120);
  const east = useRef<number>(begins);
  const goal = useRef<number>(begins);
  const wake = useRef<() => void>(() => undefined);
  const held = useRef<{ x: number; from: number } | null>(null);
  useEffect(() => {
    // A little beside it, so that the light falls across the place.
    if (at) goal.current = PLACES[at].at[1] + 8;
    wake.current();
  }, [at]);
  // New places get their pins.
  useEffect(() => wake.current());
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    const ready = load();
    if (!ctx || !ready) return undefined;
    const picture = ctx.createImageData(SIZE, SIZE);
    const still = calm();
    let frame = 0;
    let last = 0;
    let shown = Number.NaN;
    let fine = false;
    const pin = () => {
      const names: [HTMLElement, number, number][] = [];
      for (const one of pins.current?.children ?? []) {
        if (!(one instanceof HTMLElement)) continue;
        const where = PLACES[one.dataset['place'] as Place]?.at;
        if (!where) continue;
        const [north, far] = [where[0] * RAD, (where[1] - east.current) * RAD];
        const [x, y, z] = [
          Math.cos(north) * Math.sin(far),
          Math.sin(north),
          Math.cos(north) * Math.cos(far),
        ];
        // Whatever is on the other side waits at the edge.
        const out = z < 0.08 ? 1.03 / Math.max(0.2, Math.hypot(x, y)) : 1;
        one.style.left = `${(50 + 49.7 * x * out).toFixed(2)}%`;
        one.style.top = `${(50 - 49.7 * y * out).toFixed(2)}%`;
        one.toggleAttribute('data-behind', z < 0.08);
        names.push([one, x * out, y * out]);
      }
      // A name goes to the other side where it would lie on its neighbour.
      for (const [one, x, y] of names)
        one.toggleAttribute(
          'data-left',
          names.some(
            ([other, a, b]) =>
              other !== one &&
              other.dataset['look'] === 'offer' &&
              Math.abs(b - y) < 0.13 &&
              a > x &&
              a - x < 0.55,
          ),
        );
    };
    const tick = (now: number) => {
      const seconds = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
      last = now;
      const way = ((((goal.current - east.current) % 360) + 540) % 360) - 180;
      const rests = Math.abs(way) < 0.06;
      east.current =
        rests || still ? east.current + way : east.current + way * (1 - Math.exp(-5.5 * seconds));
      if (shown !== east.current || fine !== rests) {
        turn(picture.data, ready, east.current, rests);
        ctx.putImageData(picture, 0, 0);
        [shown, fine] = [east.current, rests];
      }
      pin();
      frame = rests ? 0 : requestAnimationFrame(tick);
      if (rests) last = 0;
    };
    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    wake.current();
    return () => cancelAnimationFrame(frame);
  }, []);
  const grab = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = { x: event.clientX, from: goal.current };
  };
  const drag = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!held.current) return;
    const wide = event.currentTarget.getBoundingClientRect().width;
    goal.current = held.current.from - ((event.clientX - held.current.x) / wide) * 130;
    wake.current();
  };
  return (
    <div className="eu-globe">
      <canvas
        ref={canvas}
        width={SIZE}
        height={SIZE}
        aria-label={text.tour.label}
        onPointerDown={grab}
        onPointerMove={drag}
        onPointerUp={() => (held.current = null)}
        onPointerCancel={() => (held.current = null)}
      />
      <div ref={pins}>
        {spots.map(({ place, look }) => (
          <button
            key={place}
            type="button"
            className="eu-pin"
            data-place={place}
            data-look={look}
            aria-pressed={look === 'offer' && place === at}
            data-silent
            onClick={() => onPick(place)}
          >
            <i />
            <span>{text.places[place]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
