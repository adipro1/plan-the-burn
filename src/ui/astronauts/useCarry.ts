import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { play } from '../agency/effects.ts';
import { enlarged } from '../land/scale.ts';

/** So many pixels turn a press into carrying. */
const STARTS = 6;

/** Something in the hand: what it is, and the place under it. */
export interface Carried {
  readonly what: string;
  readonly over: string | null;
}

/**
 * Picks something up and puts it down on a place that has `data-place`. What is carried follows the
 * hand without React: `ghost` is moved by its style.
 */
export function useCarry(onDrop: (what: string, place: string) => void) {
  const ghost = useRef<HTMLDivElement>(null);
  const hand = useRef<{ what: string; x: number; y: number; held: boolean } | null>(null);
  /** A press that has carried something ends with a click that must not count. */
  const moved = useRef(false);
  const drop = useRef(onDrop);
  const [carried, setCarried] = useState<Carried | null>(null);
  useEffect(() => {
    drop.current = onDrop;
  });
  useEffect(() => {
    const placeAt = (x: number, y: number): string | null =>
      document
        .elementsFromPoint(x, y)
        .map((one) => one.closest<HTMLElement>('[data-place]')?.dataset['place'])
        .find((place) => place !== undefined) ?? null;
    const follow = (x: number, y: number) => {
      const big = enlarged();
      if (ghost.current)
        ghost.current.style.translate = `${String(x / big)}px ${String(y / big)}px`;
    };
    const move = (event: PointerEvent) => {
      const now = hand.current;
      if (!now) return;
      const { clientX: x, clientY: y } = event;
      if (!now.held) {
        if (Math.hypot(x - now.x, y - now.y) < STARTS) return;
        now.held = moved.current = true;
        play('grab');
      }
      const over = placeAt(x, y);
      setCarried((before) =>
        before?.what === now.what && before.over === over ? before : { what: now.what, over },
      );
      follow(x, y);
      // The picture in the hand is only there after React has drawn it.
      requestAnimationFrame(() => follow(x, y));
    };
    const up = (event: PointerEvent) => {
      const now = hand.current;
      hand.current = null;
      if (!now?.held) return;
      setCarried(null);
      const place = event.type === 'pointercancel' ? null : placeAt(event.clientX, event.clientY);
      if (place === null) play('back');
      else drop.current(now.what, place);
      // The click of this press comes first.
      setTimeout(() => (moved.current = false));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);
  const grab = useCallback((what: string, event: ReactPointerEvent) => {
    if (event.button !== 0) return;
    hand.current = { what, x: event.clientX, y: event.clientY, held: false };
    moved.current = false;
  }, []);
  /** Whether the click that arrives now belongs to a press that carried something. */
  const wasCarried = useCallback(() => moved.current, []);
  return { ghost, carried, grab, wasCarried };
}
