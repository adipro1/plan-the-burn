import { useCallback, useEffect, useRef } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { play } from '../agency/effects.ts';

/** So many pixels turn a click into a drag. */
const STARTS = 7;

interface Drag {
  readonly spot: string;
  readonly key: string;
  readonly from: { x: number; y: number };
  held: boolean;
}

/**
 * Carries a part from its card to the satellite, or from the satellite away. Over the tray a
 * picture of it follows the hand, because the room lies behind the tray.
 */
export function useDrag(
  stage: LandStage,
  onDrop: (spot: string, key: string, stays: boolean) => void,
) {
  const ghost = useRef<HTMLImageElement>(null);
  const drag = useRef<Drag | null>(null);
  /** A drag ends with a click on the card, which must not fit the part once more. */
  const dragged = useRef(false);
  const drop = useRef(onDrop);
  useEffect(() => {
    drop.current = onDrop;
  });

  const begin = useCallback(
    (spot: string, key: string, x: number, y: number, held: boolean) => {
      drag.current = { spot, key, from: { x, y }, held };
      dragged.current = false;
      if (!held) return;
      stage.workshop.grab(spot, key, x, y);
      play('grab', key);
    },
    [stage],
  );

  useEffect(() => {
    const { workshop } = stage;
    const show = (x: number, y: number) => {
      const picture = ghost.current;
      const now = drag.current;
      if (!picture) return;
      const tray = document.querySelector('.ws-bottom')?.getBoundingClientRect();
      const over = now?.held === true && tray !== undefined && y > tray.top - 6;
      picture.style.opacity = over ? '1' : '0';
      if (!now || !over) return;
      const url = workshop.pictures.get(now.key);
      if (url && picture.src !== url) picture.src = url;
      picture.style.translate = `${String(x)}px ${String(y)}px`;
    };
    const move = (event: PointerEvent) => {
      const now = drag.current;
      if (!now) return;
      const { clientX: x, clientY: y } = event;
      if (!now.held) {
        if (Math.hypot(x - now.from.x, y - now.from.y) < STARTS) return;
        now.held = true;
        dragged.current = true;
        workshop.grab(now.spot, now.key, x, y);
        play('grab', now.key);
      }
      document.documentElement.classList.toggle('ws-near', workshop.hold(x, y));
      show(x, y);
    };
    const up = (event: PointerEvent) => {
      const now = drag.current;
      drag.current = null;
      document.documentElement.classList.remove('ws-near');
      show(0, 0);
      if (!now?.held) return;
      if (event.type === 'pointercancel') workshop.hold(-9999, -9999);
      const stays = workshop.release(now.from);
      if (!stays) play('back');
      drop.current(now.spot, now.key, stays);
    };
    workshop.tell({
      onPull: (spot, x, y) => {
        const key = workshop.keyAt(spot);
        if (key) begin(spot, key, x, y, true);
      },
    });
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      workshop.tell({ onPull: () => undefined });
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (drag.current?.held) workshop.release();
      drag.current = null;
    };
  }, [stage, begin]);

  return { ghost, dragged, begin };
}
