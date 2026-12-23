import type { CSSProperties } from 'react';
import { MISSIONS } from '../data/missions.ts';
import type { Outcome } from '../game/mission.ts';
import { type FlightStore, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { useSave } from '../state/storage.ts';
import { en } from '../text/en.ts';
import { km, metresPerSecond } from './format.ts';

/** After the flight the marks stand on the path that was really flown. */
function shownOutcome({ phase, flownOutcome, plannedOutcome }: FlightStore): Outcome {
  return (phase === 'done' && flownOutcome) || plannedOutcome;
}

/** Small marks on the paths. The 3D scene moves them; see render/Markers. */
export function PathMarkers() {
  const lowest = useFlight((s) => km(shownOutcome(s).lowest));
  const highest = useFlight((s) => km(shownOutcome(s).highest));
  const untouched = useFlight((s) => !s.burns[0]?.push);
  const first = useFlight((s) => s.mission.placedBurn !== undefined);
  // Burning up is not a danger when it is the job.
  const falling = useFlight((s) => s.terms.goal.lowest.from === -Infinity);

  return (
    <>
      <div className="marker" data-marker="falls" hidden>
        <svg
          viewBox="-8 -8 16 16"
          className={`mark size-4 stroke-2 ${falling ? 'stroke-plan' : 'stroke-danger'}`}
        >
          <path d="M-5-5L5 5M5-5L-5 5" />
        </svg>
        <span className={`mark-label rounded-sm bg-ground/70 px-1 ${falling ? '' : 'text-danger'}`}>
          {falling ? en.markers.burnsUp : en.markers.falls}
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
      {first ? (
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
      ) : (
        <BurnMarkers />
      )}
      <div className="marker" data-marker="craft" hidden>
        <svg viewBox="-8 -8 16 16" className="mark craft size-5 fill-text">
          <path d="M7 0L-5 5L-2 0L-5-5Z" />
        </svg>
      </div>
    </>
  );
}

/** The burns of the plan. Each can be dragged along the orbit, and has a handle to pull. */
function BurnMarkers() {
  const burns = useFlight((s) => s.burns);
  const selected = useFlight((s) => s.selected);
  const started = useFlight((s) => s.started);
  const strongest = useFlight((s) => s.mission.strongest);
  const editing = useFlight((s) => s.phase === 'planning' || s.correcting);
  return (
    <>
      <div className="marker" data-marker="ghost" hidden>
        <span className="pull-from pull-ghost" />
        <span className="mark-label text-plan">{en.planner.here}</span>
      </div>
      {burns.map(({ push }, i) => {
        const chosen = editing && i === selected && i >= started;
        const share = Math.min(1, Math.abs(push) / strongest);
        return (
          <div
            key={i}
            className="marker"
            data-marker={`burn-${i}`}
            data-burn={i}
            hidden
            style={{ '--share': share, zIndex: chosen ? 2 : 1 } as CSSProperties}
          >
            <div className={`pull ${push < 0 ? 'pull-back' : ''}`}>
              {editing && i >= started && (
                <>
                  <span className="pull-line" style={{ opacity: chosen ? 1 : 0.6 }} />
                  <span
                    data-handle
                    className={`pull-handle pointer-events-auto cursor-grab ${chosen ? '' : 'pull-small'} ${push === 0 && chosen ? 'pull-invite' : ''}`}
                  />
                </>
              )}
              <span
                className={`pull-from ${editing ? 'pull-grip pointer-events-auto cursor-move' : ''}`}
              />
            </div>
            <span className="burn-label rounded-sm bg-ground/70 px-1 text-center font-mono text-sm leading-tight tabular-nums">
              <span className="block font-sans text-xs">{en.planner.burn(i + 1)}</span>
              {push !== 0 && <span className="text-plan">{metresPerSecond(Math.abs(push))}</span>}
            </span>
          </div>
        );
      })}
    </>
  );
}

/** At headquarters: the agency's craft on their real orbits. */
export function FleetMarkers() {
  const results = useSave((s) => s.results);
  const job = useGame((s) => s.job);
  const { highest } = job.standard.goal;
  return (
    <>
      <div className="marker" data-marker="home-goal" hidden>
        <span className="mark-label rounded-sm bg-ground/70 px-1 text-xs">
          {en.headquarters.goalAt(km(Number.isFinite(highest.to) ? highest.best : 60))}
        </span>
      </div>
      {MISSIONS.filter(({ id }) => results[id]?.orbit).map(({ id }) => (
        <div
          key={id}
          className={`marker ${id === job.id ? '' : 'text-muted'}`}
          data-marker={`fleet-${id}`}
          hidden
        >
          <svg viewBox="-8 -8 16 16" className="mark size-3.5 fill-text stroke-ground stroke-3">
            <circle r="6" paintOrder="stroke" />
          </svg>
          <span className="mark-label rounded-sm bg-ground/70 px-1 text-xs">
            {en.missions[id].name}
          </span>
        </div>
      ))}
    </>
  );
}

function Dot() {
  return (
    <svg viewBox="-8 -8 16 16" className="mark size-4 fill-plan">
      <circle r="3" />
    </svg>
  );
}
