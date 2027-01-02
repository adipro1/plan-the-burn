import { useEffect, useRef } from 'react';
import { marsRoomText } from '../../../text/mars-room.ts';
import { drawSky, drawTable, type Frame } from './drawMap.ts';
import type { MapView } from './sky.ts';

/** Pixels at the left that the list of the craft covers. */
const LIST = 286;
/** Whether that list is there, 0 or 1. */
const asideOf = ({ craft, atMars }: MapView): number =>
  craft.length > 0 || atMars.orbiter || atMars.ground ? 1 : 0;
/** How fast the picture follows the calendar and the panels, per second. */
const FOLLOWS = 7;

/**
 * The planets on their table. It draws only while something moves: the days, a panel that comes up,
 * or a craft that calls.
 */
export function SkyMap({
  view,
  day,
  bottom,
}: {
  readonly view: MapView;
  readonly day: number;
  /** Pixels of the window that are covered from below. */
  readonly bottom: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef({ view, day, bottom });
  const wake = useRef<() => void>(() => undefined);
  useEffect(() => {
    wanted.current = { view, day, bottom };
    wake.current();
  });
  useEffect(() => {
    const one = canvas.current;
    const ctx = one?.getContext('2d', { alpha: false });
    if (!one || !ctx) return undefined;
    const back = document.createElement('canvas');
    const paint = back.getContext('2d', { alpha: false });
    if (!paint) return undefined;
    let shown = wanted.current.day;
    let low = wanted.current.bottom;
    let aside = asideOf(wanted.current.view);
    let frame = 0;
    let last = 0;
    let drawn = '';
    let size = { wide: 0, high: 0, dense: 1 };
    const measure = () => {
      const dense = Math.min(2, devicePixelRatio);
      size = { wide: innerWidth, high: innerHeight, dense };
      for (const each of [one, back]) {
        each.width = Math.round(innerWidth * dense);
        each.height = Math.round(innerHeight * dense);
      }
      drawn = '';
      go();
    };
    const tick = (now: number) => {
      const seconds = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
      last = now;
      const { view: what, day: goal, bottom: under } = wanted.current;
      const share = 1 - Math.exp(-FOLLOWS * seconds);
      // Another game, or a skip: nobody wants to see the planets race back.
      shown = Math.abs(goal - shown) > 60 ? goal : shown + (goal - shown) * share;
      low += (under - low) * share;
      const wants = asideOf(what);
      aside += (wants - aside) * share;
      const { wide, high, dense } = size;
      const table: Frame = {
        wide,
        high,
        top: 96 * (wide / Math.max(1, one.clientWidth || wide)),
        bottom: Math.round(low),
        aside: Math.round(aside * LIST * (wide / Math.max(1, one.clientWidth || wide))),
      };
      const key = JSON.stringify(table);
      if (key !== drawn) {
        paint.setTransform(dense, 0, 0, dense, 0, 0);
        drawTable(paint, table, what);
        drawn = key;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(back, 0, 0);
      ctx.setTransform(dense, 0, 0, dense, 0, 0);
      drawSky(ctx, table, what, shown, marsRoomText.map, (now / 1500) % 1);
      const moves =
        Math.abs(goal - shown) > 0.01 ||
        Math.abs(under - low) > 0.5 ||
        Math.abs(wants - aside) > 0.001 ||
        what.craft.some(({ calls }) => calls);
      frame = moves ? requestAnimationFrame(tick) : 0;
      if (!moves) last = 0;
    };
    const go = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    wake.current = go;
    measure();
    window.addEventListener('resize', measure);
    // The names are drawn with the font of the game, which may come a moment later.
    document.fonts.ready.then(go).catch(() => undefined);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', measure);
    };
  }, []);
  return <canvas ref={canvas} className="mars-map" aria-label={marsRoomText.map.label} />;
}
