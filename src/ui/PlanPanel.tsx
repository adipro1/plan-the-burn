import type { FlightStore } from '../state/flightStore.ts';
import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';
import { km, metresPerSecond } from './format.ts';

export function PlanPanel() {
  const deltaV = useFlight((s) => s.deltaV);
  const commit = useFlight((s) => s.commit);
  const verdict = useFlight(describe);
  const good = useFlight((s) => s.plannedOutcome.verdict === 'good');

  return (
    <section
      aria-label={en.plan.label}
      className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3"
    >
      <p className={`flex-1 basis-64 text-xl ${good ? 'font-medium' : ''}`} aria-live="polite">
        {verdict}
      </p>
      <output htmlFor="push" className="font-mono text-2xl text-plan tabular-nums">
        {metresPerSecond(deltaV)}
      </output>
      <MainButton onClick={commit}>{en.plan.commit}</MainButton>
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
