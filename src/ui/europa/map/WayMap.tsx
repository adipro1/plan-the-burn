import { useEffect, useRef } from 'react';
import { WAY } from '../../../sim/europa/way.ts';
import { europaRoomText } from '../../../text/europa-room.ts';
import { calm } from '../pieces.tsx';
import { type Box, drawTable, drawWay, tableIn, type WayPicture } from './drawWay.ts';

/** How fast the picture follows the calendar and the panels, per second. */
const FOLLOWS = 7;
/** How fast it comes closer or goes back, per second. */
const ZOOMS = 1.6;
/** Until the ship has been past the Earth again, everything happens near the Sun. */
const nearOn = (day: number) => (day < WAY.earth + 12 ? 1 : 0);
/** Seconds of one beat of whatever blinks. */
const BEAT = 2.4;

export interface WayMapProps extends Omit<WayPicture, 'beat' | 'covered'> {
  /** Pixels of the window that are covered from below. */
  readonly bottom: number;
}

/** The long way on its table. It draws only while the days pass or the ship calls. */
export function WayMap(props: WayMapProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef(props);
  const covered = useRef<Box | null>(null);
  const wake = useRef<() => void>(() => undefined);
  useEffect(() => {
    wanted.current = props;
    const panel = document.querySelector('.eu-status')?.getBoundingClientRect();
    covered.current = panel ? [panel.left, 0, panel.right, panel.bottom] : null;
    wake.current();
  });
  useEffect(() => {
    const one = canvas.current;
    const ctx = one?.getContext('2d', { alpha: false });
    const back = document.createElement('canvas');
    const paint = back.getContext('2d', { alpha: false });
    if (!one || !ctx || !paint) return undefined;
    const still = calm();
    let shown = wanted.current.day;
    let low = wanted.current.bottom;
    let near = nearOn(shown);
    let frame = 0;
    let last = 0;
    let drawn = '';
    let quiet = 0;
    const dense = Math.min(2, devicePixelRatio);
    const measure = () => {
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
      const see = wanted.current;
      const share = 1 - Math.exp(-FOLLOWS * seconds);
      // Another game, or a skip: nobody wants to see the planets race back.
      shown = Math.abs(see.day - shown) > 90 ? see.day : shown + (see.day - shown) * share;
      low += (see.bottom - low) * share;
      const goal = nearOn(shown);
      near =
        still || Math.abs(goal - near) < 0.002
          ? goal
          : near + (goal - near) * (1 - Math.exp(-ZOOMS * seconds));
      const scale = innerWidth / Math.max(1, one.clientWidth || innerWidth);
      const table = tableIn(innerWidth, innerHeight, 104 * scale, Math.round(low * scale), near);
      const key = `${String(table.y)} ${String(table.unit)}`;
      if (key !== drawn) {
        paint.setTransform(dense, 0, 0, dense, 0, 0);
        drawTable(paint, table);
        drawn = key;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(back, 0, 0);
      ctx.setTransform(dense, 0, 0, dense, 0, 0);
      drawWay(ctx, table, {
        ...see,
        day: shown,
        covered: covered.current,
        beat: still ? 0.4 : (now / 1000 / BEAT) % 1,
      });
      const moves =
        Math.abs(see.day - shown) > 0.01 || Math.abs(see.bottom - low) > 0.5 || near !== goal;
      quiet = moves ? 0 : quiet + seconds;
      // The last beat of the radio is still heard after the clock has stopped.
      const goes = moves || (!still && (see.calls || quiet < BEAT));
      frame = goes ? requestAnimationFrame(tick) : 0;
      if (!goes) last = 0;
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
  return <canvas ref={canvas} className="mars-map" aria-label={europaRoomText.map.label} />;
}
