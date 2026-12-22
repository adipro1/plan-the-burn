import { type CSSProperties, type ReactNode, useRef } from 'react';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';

/** How far the strongest burn is pulled, as a share of the width of the picture. */
export const PULL_WIDTH = 0.42;

/**
 * The whole picture is the control: press anywhere and pull in the direction of flight.
 * The slider in the plan panel does the same for thumbs, the keyboard and screen readers.
 */
export function PullArea({ children }: { children: ReactNode }) {
  const inFlight = useGame((s) => s.stage === 'flight');
  const deltaV = useFlight((s) => s.deltaV);
  const max = useFlight((s) => s.mission.burn.maxDeltaV);
  const planning = useFlight((s) => s.phase === 'planning') && inFlight;
  const setDeltaV = useFlight((s) => s.setDeltaV);
  const grip = useRef<{ x: number; deltaV: number } | null>(null);

  const letGo = () => {
    grip.current = null;
  };
  return (
    <div
      className={`pull-area relative min-h-0 flex-1 ${planning ? 'cursor-grab active:cursor-grabbing' : ''}`}
      style={{ '--share': deltaV / max, '--pull-width': PULL_WIDTH } as CSSProperties}
      onPointerDown={(event) => {
        if (!planning || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        grip.current = { x: event.clientX, deltaV };
      }}
      onPointerMove={(event) => {
        if (!grip.current) return;
        const pulled =
          (event.clientX - grip.current.x) / (event.currentTarget.clientWidth * PULL_WIDTH);
        setDeltaV(Math.round(Math.min(max, Math.max(0, grip.current.deltaV + pulled * max))));
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    >
      {children}
    </div>
  );
}
