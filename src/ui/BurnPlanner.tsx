import { type CSSProperties, useEffect, useState } from 'react';
import type { PlannedBurn } from '../game/plan.ts';
import { rocketDeltaV } from '../sim/burn.ts';
import { MAX_NODES } from '../sim/predict.ts';
import { clock, orbitBefore, useFlight } from '../state/flightStore.ts';
import { conic } from '../sim/kepler.ts';
import { EARTH } from '../data/bodies.ts';
import { passage } from '../game/plan.ts';
import { en } from '../text/en.ts';
import { MainButton, SideButton } from './MainButton.tsx';
import { duration, metresPerSecond } from './format.ts';
import { isRisky, planWords } from './words.ts';

// What the player can do never changes, so nothing has to watch it.
const { addBurn, commit, carryOn, select, setPush, removeBurn, placeBurn } = useFlight.getState();

/** The plan of every flight after the first: burns are put on the path, moved and pulled. */
export function BurnPlanner() {
  const burns = useFlight((s) => s.burns);
  const selected = useFlight((s) => s.selected);
  const started = useFlight((s) => s.started);
  const correcting = useFlight((s) => s.correcting);
  const good = useFlight((s) => s.plannedOutcome.verdict === 'good' && !s.problem && !isRisky(s));
  const blocked = useFlight((s) => s.problem !== null);
  const words = useFlight(planWords);
  const left = useFlight(({ setup: { craft }, planned }) =>
    metresPerSecond(rocketDeltaV(craft.isp, craft.dryMass + planned.propellantLeft, craft.dryMass)),
  );
  const burn = burns[selected];
  const pushed = burns.some(({ push }, i) => i >= started && push !== 0);
  useBurnKeys();

  return (
    <section aria-label={en.planner.label} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p
          className={`min-w-64 flex-1 text-xl ${good ? 'font-medium' : ''}`}
          aria-live="polite"
          data-testid="plan"
        >
          {burns.length === 0 ? en.planner.empty : words}
        </p>
        {burns.length > 0 && (
          <p className="font-mono text-sm text-muted tabular-nums">{en.planner.left(left)}</p>
        )}
        {correcting ? (
          <MainButton onClick={carryOn} disabled={blocked}>
            {en.planner.carryOn}
          </MainButton>
        ) : (
          <MainButton onClick={commit} quiet={!good} disabled={blocked || !pushed}>
            {en.planner.commit}
          </MainButton>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-muted/25 pt-3">
        <fieldset className="flex items-center gap-1" aria-label={en.planner.label}>
          {burns.length > 0 && (
            <span aria-hidden="true" className="mr-1 text-sm text-muted">
              {en.planner.burns}
            </span>
          )}
          {burns.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={en.planner.burn(i + 1)}
              aria-pressed={i === selected}
              disabled={i < started}
              onClick={() => select(i)}
              className="mr-1 min-h-11 min-w-9 border-b-2 border-transparent text-muted hover:text-text disabled:opacity-40 aria-pressed:border-plan aria-pressed:text-text"
            >
              {i + 1}
            </button>
          ))}
          {burns.length < MAX_NODES && (
            <SideButton onClick={() => addBurn()}>{en.planner.add}</SideButton>
          )}
        </fieldset>
        {burn && selected >= started && <BurnControls key={selected} burn={burn} />}
      </div>
    </section>
  );
}

/** The bar of the slider runs from zero in the middle to the thumb. */
function barStyle(share: number): CSSProperties {
  const [from, to] = [Math.min(0, share), Math.max(0, share)].map((end) => 50 + 44 * end);
  const bar = (to ?? 50) - (from ?? 50);
  return {
    '--bar': `${bar}%`,
    // A background is placed by the room that is left beside it.
    '--bar-at': `${((from ?? 50) / (100 - bar)) * 100}%`,
  } as CSSProperties;
}

function BurnControls({ burn }: { burn: PlannedBurn }) {
  const selected = useFlight((s) => s.selected);
  const strongest = useFlight((s) => s.mission.strongest);
  const push = Math.round(burn.push * 10) / 10;
  return (
    <>
      <div className="flex items-center gap-1">
        <Step label={en.planner.less} onClick={() => setPush(push - 1)} path="M4 10h12" />
        <label className="flex flex-col">
          <span className="sr-only">{en.planner.push}</span>
          <input
            type="range"
            className="burn-slider w-36"
            style={barStyle(burn.push / strongest)}
            min={-strongest}
            max={strongest}
            step={1}
            value={burn.push}
            aria-valuetext={en.planner.pushValue(metresPerSecond(Math.abs(burn.push)), push < 0)}
            onChange={(event) => setPush(event.target.valueAsNumber)}
          />
        </label>
        <Step label={en.planner.more} onClick={() => setPush(push + 1)} path="M4 10h12M10 4v12" />
        <output className="w-28 pl-2 leading-tight text-plan" data-testid="push">
          <span className="block font-mono tabular-nums">{metresPerSecond(Math.abs(push))}</span>{' '}
          <span className="text-sm">{push < 0 ? en.planner.back : en.planner.forwards}</span>
        </output>
      </div>
      <PlaceControls burn={burn} index={selected} />
      <Step
        label={en.planner.remove}
        onClick={() => removeBurn(selected)}
        path="M5 5l10 10M15 5L5 15"
      />
    </>
  );
}

/** Moves the burn along the orbit: to its two ends, or by a small step. */
function PlaceControls({ burn, index }: { burn: PlannedBurn; index: number }) {
  const orbit = orbitBefore(index);
  const from = Math.max(clock.t, orbit.burns.at(-1)?.cutoff ?? 0) + 60;
  const last = orbit.segments.at(-1);
  const period = last ? conic(EARTH.mu, last.from).period : 5400;
  const step = Math.min(period, 86400) / 180;
  const ends = (['highest', 'lowest'] as const).flatMap((end) => {
    const time = passage(orbit, end, from);
    return time === null ? [] : [{ end, time }];
  });
  return (
    <fieldset className="flex items-center gap-1" aria-label={en.planner.place}>
      <Step
        label={en.planner.earlier}
        onClick={() => placeBurn(Math.max(from, burn.time - step), null)}
        path="M12 4l-6 6 6 6"
      />
      {ends.length > 0 ? (
        <select
          aria-label={en.planner.place}
          value={burn.at ?? 'free'}
          onChange={(event) => {
            const chosen = ends.find(({ end }) => end === event.target.value);
            placeBurn(chosen?.time ?? burn.time, chosen?.end ?? null);
          }}
          className="min-h-11 rounded-sm border border-muted/50 bg-ground px-2 hover:border-text"
        >
          {ends.map(({ end }) => (
            <option key={end} value={end}>
              {en.planner.at[end]}
            </option>
          ))}
          <option value="free">{en.planner.at.free}</option>
        </select>
      ) : (
        <span className="w-28 text-center font-mono text-sm text-muted tabular-nums">
          {en.planner.inTime(duration(burn.time - clock.t))}
        </span>
      )}
      <Step
        label={en.planner.later}
        onClick={() => placeBurn(burn.time + step, null)}
        path="M8 4l6 6-6 6"
      />
    </fieldset>
  );
}

/** A small button that repeats while it is held down. */
function Step({ label, onClick, path }: { label: string; onClick: () => void; path: string }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    const wait = setTimeout(() => onClick(), 350);
    return () => clearTimeout(wait);
  });
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      onPointerDown={() => setHeld(label !== en.planner.remove)}
      onPointerUp={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
      className="grid size-11 place-items-center rounded-sm text-muted hover:text-text"
    >
      <svg
        viewBox="0 0 20 20"
        className="size-5 fill-none stroke-current stroke-2"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </button>
  );
}

/** Up and down change the strength of the chosen burn, whatever has the focus. */
function useBurnKeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)
        return;
      const { burns, selected } = useFlight.getState();
      const burn = burns[selected];
      if (!burn) return;
      const by = event.shiftKey ? 10 : 1;
      if (event.key === 'ArrowUp') setPush(burn.push + by);
      else if (event.key === 'ArrowDown') setPush(burn.push - by);
      else if (event.key === 'Delete') removeBurn(selected);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
