import { type CSSProperties, type PointerEvent, type ReactNode, useRef } from 'react';
import { MAX_NODES } from '../sim/predict.ts';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { ghost, scene } from '../state/scene.ts';

// What the player can do never changes, so nothing has to watch it.
const { setPush, placeBurn, addBurn, select } = useFlight.getState();

/** How far the strongest burn is pulled, as a share of the width of the picture. */
const PULL_WIDTH = 0.42;
/** Later burns are also pulled up and down, where there is less room: a share of the height. */
const PULL_HEIGHT = 0.5;
/** From the burn to its handle when there is no push, CSS pixels. The same as in styles.css. */
const REST = 44;
/** A new burn can be placed when the pointer is this near to the path, CSS pixels. */
const NEAR = 26;

type Grip =
  | { kind: 'first'; x: number; push: number }
  /** Pulling a handle: the direction of travel on the screen, and where along it the hand is. */
  | { kind: 'push'; burn: number; x: number; y: number; along: [number, number]; from: number }
  | { kind: 'move'; burn: number };

/**
 * The whole picture is the control. On the first flight, press anywhere and pull in the
 * direction of flight. Later, click on the path to place a burn, pull its handle, or drag it
 * along the orbit. The panels below do the same for the keyboard and screen readers.
 */
export function PullArea({ children }: { children: ReactNode }) {
  const inFlight = useGame((s) => s.stage === 'flight');
  const first = useFlight((s) => s.mission.placedBurn !== undefined);
  const push = useFlight((s) => s.burns[0]?.push ?? 0);
  const strongest = useFlight((s) => s.mission.strongest);
  const editing = useFlight((s) => s.phase === 'planning' || s.correcting) && inFlight;
  const grip = useRef<Grip | null>(null);

  const letGo = () => {
    grip.current = null;
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!editing || event.button !== 0) return;
    const { x, y, span } = place(event, first);
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('button, a, input, select, summary')) return;
    if (first) {
      grip.current = { kind: 'first', x, push };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const marked = target?.closest<HTMLElement>('[data-burn]');
    const burn = Number(marked?.dataset['burn'] ?? -1);
    if (marked && target?.closest('[data-handle]')) {
      const turn = parseFloat(marked.style.getPropertyValue('--travel')) || 0;
      const now = useFlight.getState().burns[burn]?.push ?? 0;
      const from = now === 0 ? REST : Math.sign(now) * lengthOf(now, strongest, span);
      grip.current = { kind: 'push', burn, x, y, along: [Math.cos(turn), Math.sin(turn)], from };
      select(burn);
    } else if (marked) {
      grip.current = { kind: 'move', burn };
      select(burn);
    } else {
      const spot = scene.nearest(x, y, null);
      if (!spot || spot.away > NEAR || useFlight.getState().burns.length >= MAX_NODES) return;
      addBurn(spot.time, spot.at);
      ghost.time = null;
      grip.current = { kind: 'move', burn: useFlight.getState().selected };
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const { x, y, span } = place(event, first);
    const held = grip.current;
    if (!held) {
      // Near the path a mark shows where a new burn would go.
      const over = event.target instanceof Element && event.target.closest('[data-burn], button');
      const spot =
        editing && !first && !over && event.pointerType === 'mouse'
          ? scene.nearest(x, y, null)
          : null;
      const possible = spot && spot.away < NEAR && useFlight.getState().burns.length < MAX_NODES;
      ghost.time = possible ? spot.time : null;
      event.currentTarget.style.cursor = possible ? 'copy' : '';
      return;
    }
    if (held.kind === 'first') {
      const pulled = (x - held.x) / span;
      setPush(Math.round(Math.min(strongest, Math.max(0, held.push + pulled * strongest))));
    } else if (held.kind === 'push') {
      const [cos, sin] = held.along;
      const at = held.from + (x - held.x) * cos + (y - held.y) * sin;
      // Between the two resting places of the handle there is no push.
      const pulled = Math.max(0, Math.abs(at) - REST) / span;
      setPush(Math.sign(at) * Math.round(Math.min(1, pulled) * strongest), held.burn);
    } else {
      const spot = scene.nearest(x, y, held.burn);
      if (spot) placeBurn(spot.time, spot.at, held.burn);
    }
  };

  return (
    <div
      className={`pull-area absolute inset-0 ${editing && first ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={
        {
          '--share': push / strongest,
          '--span': first
            ? `${PULL_WIDTH * 100}cqw`
            : `min(${PULL_WIDTH * 100}cqw, ${PULL_HEIGHT * 100}cqh)`,
        } as CSSProperties
      }
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onPointerLeave={() => (ghost.time = null)}
    >
      {children}
    </div>
  );
}

/** The pointer in the picture, and how far the strongest burn is pulled, CSS pixels. */
function place(event: PointerEvent<HTMLDivElement>, first: boolean) {
  const box = event.currentTarget.getBoundingClientRect();
  const wide = box.width * PULL_WIDTH;
  return {
    x: event.clientX - box.left,
    y: event.clientY - box.top,
    span: first ? wide : Math.min(wide, box.height * PULL_HEIGHT),
  };
}

function lengthOf(push: number, strongest: number, span: number): number {
  return REST + Math.min(1, Math.abs(push) / strongest) * span;
}
