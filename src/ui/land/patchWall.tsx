import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { baseText } from '../../text/base.ts';
import { Patch } from '../agency/Patch.tsx';

/** The wall is 14.96 m by 4.62 m. This many pixels are enough from every view of the land. */
const WIDTH = 1536;
const HEIGHT = 474;
const PATCH = 146;
const EDGE = 44;
const HEAD = 116;
const COLUMNS = 9;
const PLACES = COLUMNS * 2;
/** A young agency has few patches: one row of large ones, so that the wall never looks bare. */
const FEW = { patch: 296, columns: 4 } as const;

const pictures = new Map<string, Promise<HTMLImageElement>>();

/** The same patch as everywhere in the game, as a picture that a canvas can draw. */
function pictureOf(mission: string): Promise<HTMLImageElement> {
  const known = pictures.get(mission);
  if (known) return known;
  const place = document.createElement('div');
  const root = createRoot(place);
  flushSync(() => root.render(<Patch mission={mission} size={FEW.patch} />));
  const svg = place.querySelector('svg');
  const text = svg ? new XMLSerializer().serializeToString(svg) : '';
  root.unmount();
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
  const ready = image.decode().then(() => image);
  pictures.set(mission, ready);
  return ready;
}

/** Paints the wall: the agency's name, its newest patches, and places for more. */
export async function patchWall(
  name: string,
  patches: readonly string[],
): Promise<HTMLCanvasElement> {
  // React may be drawing right now, and the patches need a drawing of their own.
  await Promise.resolve();
  // More jobs than places: the newest stay, and the number tells the rest.
  const shown = patches.slice(-PLACES);
  const [images] = await Promise.all([
    Promise.all(shown.map(pictureOf)),
    document.fonts.load("800 60px 'Archivo'"),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const page = canvas.getContext('2d');
  if (!page) return canvas;
  page.fillStyle = '#12243e';
  page.fillRect(0, 0, WIDTH, HEIGHT);
  page.fillStyle = '#ffb71b';
  page.fillRect(0, HEAD - 8, WIDTH, 5);
  page.textBaseline = 'middle';
  page.font = "800 66px 'Archivo'";
  page.fillStyle = '#f4f7fb';
  page.fillText(name, EDGE, 56, WIDTH - 480);
  page.textAlign = 'right';
  page.font = "600 40px 'Archivo'";
  page.fillStyle = '#a3b5cc';
  page.fillText(baseText.wall(patches.length), WIDTH - EDGE, 58);
  const few = shown.length <= FEW.columns;
  const columns = few ? FEW.columns : COLUMNS;
  const patch = few ? FEW.patch : PATCH;
  const step = (WIDTH - 2 * EDGE) / columns;
  for (let i = 0; i < (few ? columns : PLACES); i++) {
    const x = EDGE + step * ((i % columns) + 0.5);
    const y = few ? HEAD + 178 : HEAD + 88 + Math.floor(i / COLUMNS) * 172;
    const image = images[i];
    if (image) {
      page.drawImage(image, x - patch / 2, y - patch / 2, patch, patch);
      continue;
    }
    // An empty place, waiting for the next job.
    page.beginPath();
    page.arc(x, y, patch / 2 - 14, 0, Math.PI * 2);
    page.fillStyle = '#182e4d';
    page.fill();
    page.setLineDash([12, 12]);
    page.lineWidth = 4;
    page.strokeStyle = '#4a6a94';
    page.stroke();
  }
  return canvas;
}
