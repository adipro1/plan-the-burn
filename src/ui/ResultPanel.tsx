import { useEffect, useRef } from 'react';
import type { Outcome } from '../game/mission.ts';
import { useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { useSave } from '../state/storage.ts';
import { en } from '../text/en.ts';
import { MainButton, SideButton } from './MainButton.tsx';
import { km } from './format.ts';

export function ResultPanel() {
  const planned = useFlight((s) => s.plannedOutcome);
  const flown = useFlight((s) => s.flownOutcome);
  const flyAgain = useGame((s) => s.flyAgain);
  const askForName = useGame((s) => s.askForName);
  const goToHeadquarters = useGame((s) => s.goToHeadquarters);
  const unnamed = useSave((s) => s.agency === null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Tell keyboard and screen reader users that the flight is over.
  useEffect(() => heading.current?.focus(), []);
  if (!flown) return null;

  return (
    <section
      aria-label={en.result.label}
      className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4"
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
      <div className="flex gap-3">
        {flown.verdict === 'good' && unnamed ? (
          <>
            <SideButton onClick={flyAgain}>{en.result.again}</SideButton>
            <MainButton onClick={askForName}>{en.result.next}</MainButton>
          </>
        ) : flown.verdict === 'good' ? (
          <>
            <SideButton onClick={flyAgain}>{en.result.again}</SideButton>
            {/* Headquarters needs a larger screen than a phone has. */}
            <div className="hidden md:block">
              <MainButton onClick={goToHeadquarters}>{en.result.headquarters}</MainButton>
            </div>
          </>
        ) : (
          <MainButton onClick={flyAgain}>{en.result.again}</MainButton>
        )}
      </div>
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
