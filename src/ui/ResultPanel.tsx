import { useEffect, useRef } from 'react';
import type { Outcome } from '../game/mission.ts';
import { useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { MainButton } from './MainButton.tsx';
import { km } from './format.ts';

export function ResultPanel() {
  const planned = useFlight((s) => s.plannedOutcome);
  const flown = useFlight((s) => s.flownOutcome);
  const flyAgain = useFlight((s) => s.flyAgain);
  const heading = useRef<HTMLHeadingElement>(null);
  // Tell keyboard and screen reader users that the flight is over.
  useEffect(() => heading.current?.focus(), []);
  if (!flown) return null;

  return (
    <section
      aria-label={en.result.label}
      className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4"
    >
      <div className="max-w-prose flex-1 basis-72">
        <h2 ref={heading} tabIndex={-1} className="text-xl font-medium outline-none">
          {en.result[flown.verdict]}
        </h2>
        <p className="mt-1 text-muted">{en.result[`${flown.verdict}Why`]}</p>
      </div>
      <table className="text-left">
        <thead>
          <tr className="text-xs text-muted">
            <th>
              <span className="sr-only">{en.result.label}</span>
            </th>
            <th className="pr-6 font-normal">{en.result.lowest}</th>
            <th className="font-normal">{en.result.highest}</th>
          </tr>
        </thead>
        <tbody>
          <Row label={en.result.planned} outcome={planned} className="text-plan" />
          <Row label={en.result.flown} outcome={flown} className="" />
        </tbody>
      </table>
      <MainButton onClick={flyAgain}>{en.result.again}</MainButton>
    </section>
  );
}

function Row({
  label,
  outcome,
  className,
}: {
  label: string;
  outcome: Outcome;
  className: string;
}) {
  return (
    <tr>
      <th className="pr-6 font-normal text-muted">{label}</th>
      <td className={`pr-6 font-mono tabular-nums ${className}`}>{km(outcome.lowest)}</td>
      <td className={`font-mono tabular-nums ${className}`}>{km(outcome.highest)}</td>
    </tr>
  );
}
