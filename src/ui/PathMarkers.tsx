import type { RefObject } from 'react';
import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { km } from './format.ts';

/** Small marks on the paths. The 3D scene moves them; see render/Markers. */
export function PathMarkers({ ref }: { ref: RefObject<HTMLDivElement | null> }) {
  const lowest = useFlight((s) => km(s.plannedOutcome.lowest));
  const highest = useFlight((s) => km(s.plannedOutcome.highest));
  const untouched = useFlight((s) => s.deltaV === 0);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden text-sm select-none"
    >
      <div className="marker" data-marker="falls" hidden>
        <svg viewBox="-8 -8 16 16" className="mark size-4 stroke-danger stroke-2">
          <path d="M-5-5L5 5M5-5L-5 5" />
        </svg>
        <span className="mark-label rounded-sm bg-ground/70 px-1 text-danger">
          {en.markers.falls}
        </span>
      </div>
      <div className="marker" data-marker="lowest" hidden>
        <Dot />
        <span className="mark-label">
          {en.markers.lowest} <span className="font-mono tabular-nums">{lowest}</span>
        </span>
      </div>
      <div className="marker" data-marker="highest" hidden>
        <Dot />
        <span className="mark-label">
          {en.markers.highest} <span className="font-mono tabular-nums">{highest}</span>
        </span>
      </div>
      <div className="marker" data-marker="burn" hidden>
        {/* The handle is pulled along the path, away from where the engine will fire. */}
        <div className="pull">
          <span className="pull-line" />
          <span className="pull-from" />
          <span className={`pull-handle ${untouched ? 'pull-invite' : ''}`}>
            {untouched && <span className="pull-word">{en.plan.pull}</span>}
          </span>
        </div>
      </div>
      <div className="marker" data-marker="craft" hidden>
        <div className="plume" />
        <svg viewBox="-8 -8 16 16" className="mark craft size-5 fill-text">
          <path d="M7 0L-5 5L-2 0L-5-5Z" />
        </svg>
      </div>
    </div>
  );
}

function Dot() {
  return (
    <svg viewBox="-8 -8 16 16" className="mark size-4 fill-plan">
      <circle r="3" />
    </svg>
  );
}
