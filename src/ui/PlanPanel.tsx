import type { CSSProperties } from 'react';
import type { FlightStore } from '../state/flightStore.ts';
import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';
import { km, metresPerSecond } from './format.ts';

export function PlanPanel() {
  const deltaV = useFlight((s) => s.deltaV);
  const max = useFlight((s) => s.mission.burn.maxDeltaV);
  const setDeltaV = useFlight((s) => s.setDeltaV);
  const commit = useFlight((s) => s.commit);
  const verdict = useFlight(describe);

  return (
    <section aria-label={en.plan.label} className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-base" aria-live="polite">
          {verdict}
        </p>
        <output htmlFor="push" className="shrink-0 font-mono text-xl text-plan tabular-nums">
          {metresPerSecond(deltaV)}
        </output>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <input
          id="push"
          type="range"
          className="push min-w-0 flex-1 basis-64"
          style={{ '--share': deltaV / max } as CSSProperties}
          aria-label={en.plan.control}
          aria-valuetext={`${metresPerSecond(deltaV)}. ${verdict}`}
          min={0}
          max={max}
          step={1}
          value={deltaV}
          onChange={(event) => setDeltaV(event.target.valueAsNumber)}
        />
        <MainButton onClick={commit}>{en.plan.commit}</MainButton>
      </div>
    </section>
  );
}

function describe({ deltaV, planned, plannedOutcome }: FlightStore): string {
  if (deltaV === 0) return en.plan.hint;
  const { verdicts } = en.plan;
  switch (plannedOutcome.verdict) {
    case 'falls':
      return verdicts.falls(Math.round(planned.end.t / 60));
    case 'too-low':
      return verdicts['too-low'](km(plannedOutcome.lowest));
    case 'too-high':
      return verdicts['too-high'](km(plannedOutcome.highest));
    case 'good':
      return verdicts.good;
  }
}
