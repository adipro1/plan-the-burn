import type { RefObject } from 'react';
import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { km } from './format.ts';

/** Small marks on the paths. The 3D scene moves them; see render/Markers. */
export function PathMarkers({ ref }: { ref: RefObject<HTMLDivElement | null> }) {
  const lowest = useFlight((s) => km(s.plannedOutcome.lowest));
  const highest = useFlight((s) => km(s.plannedOutcome.highest));
  const share = useFlight((s) => s.deltaV / s.mission.burn.maxDeltaV);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden text-sm"
    >
      <div className="marker" data-marker="falls" hidden>
        <svg viewBox="-8 -8 16 16" className="mark size-4 stroke-danger stroke-2">
          <path d="M-5-5L5 5M5-5L-5 5" />
        </svg>
        <span className="mark-label text-danger">{en.markers.falls}</span>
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
        {/* The arrow points along the path and grows with the push. */}
        <svg viewBox="-10 -10 170 20" className="burn-arrow fill-none stroke-plan stroke-2">
          <circle r="6" className="fill-ground" />
          {share > 0 && <path d={`M6 0H${14 + share * 130}m-7-5l7 5l-7 5`} />}
        </svg>
      </div>
      <div className="marker" data-marker="craft" hidden>
        <svg viewBox="-24 -24 48 48" className="mark craft size-12 fill-text">
          <path d="M7 0L-5 5L-2 0L-5-5Z" />
          <path className="plume" d="M-5-2.5L-22 0L-5 2.5Z" />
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
