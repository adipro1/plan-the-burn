import type { CSSProperties } from 'react';
import type { FlightStore } from '../state/flightStore.ts';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';
import { km, metresPerSecond } from './format.ts';

export function PlanPanel() {
  const deltaV = useFlight((s) => s.deltaV);
  const max = useFlight((s) => s.mission.burn.maxDeltaV);
  const setDeltaV = useFlight((s) => s.setDeltaV);
  const commit = useFlight((s) => s.commit);
  const verdict = useFlight(describe);
  // On a large screen nothing is asked before the player can see what it is about.
  const settled = useGame((s) => s.settled);
  const early = settled || deltaV > 0 ? '' : 'md:invisible md:opacity-0';
  const good = useFlight((s) => s.plannedOutcome.verdict === 'good');

  return (
    <section
      aria-label={en.plan.label}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
    >
      {/* On a phone this is the control. On larger screens the burn is pulled in the picture,
          and this one is only there for the keyboard and for screen readers. */}
      <input
        id="push"
        type="range"
        className={`thumb-control order-1 md:sr-only ${deltaV === 0 ? 'thumb-invite' : ''}`}
        style={{ '--share': deltaV / max } as CSSProperties}
        aria-label={en.plan.control}
        aria-valuetext={metresPerSecond(deltaV)}
        min={0}
        max={max}
        step={1}
        value={deltaV}
        onChange={(event) => setDeltaV(event.target.valueAsNumber)}
      />
      <p
        className={`min-h-14 basis-full text-xl md:min-h-0 md:flex-1 transition-opacity duration-300 md:basis-64 ${early} ${good ? 'font-medium' : ''}`}
        aria-live="polite"
      >
        {verdict}
      </p>
      <output
        htmlFor="push"
        className={`order-2 font-mono text-2xl text-plan tabular-nums transition-opacity duration-300 ${early}`}
      >
        {metresPerSecond(deltaV)}
      </output>
      <div className={`order-3 transition-opacity duration-300 ${early}`}>
        <MainButton quiet={deltaV === 0} onClick={commit}>
          {en.plan.commit}
        </MainButton>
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
