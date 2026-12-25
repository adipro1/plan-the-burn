import { useEffect, useMemo, useRef, useState } from 'react';
import { type StageUse, fitted, placesIn, stagesFor } from '../../game/company/rocket/again.ts';
import { type RocketTask, billOf } from '../../game/company/rocket/agency.ts';
import { type RocketPlan, thrownAway } from '../../game/company/rocket/design.ts';
import { glanceAtRocket } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { open } from '../../state/agencyStore.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { kg, price } from '../format.ts';

const text = chapterThreeText.back;
/** ms after the last click, because every fitting flies the rocket a few times. */
const QUIET = 220;
const USES: readonly StageUse[] = ['new', 'check', 'overhaul'];

/** Whether the first stage comes back, what that costs in payload, and which stage it is. */
export function Back({
  company,
  plan,
  task,
  job,
  use,
  onUse,
  onFit,
}: {
  company: Company;
  plan: RocketPlan;
  task: RocketTask;
  job: string | null;
  use: StageUse;
  onUse: (use: StageUse) => void;
  onFit: (plan: RocketPlan) => void;
}) {
  const { goal, payload } = task;
  const places = placesIn(company);
  const on = plan.back !== undefined;
  const bare = useMemo(
    () => JSON.stringify([thrownAway(plan), goal, payload]),
    [plan, goal, payload],
  );
  const [done, setDone] = useState('');
  const fit = useRef({ plan, onFit });
  useEffect(() => {
    fit.current = { plan, onFit };
  });
  // Every change to the rocket changes what it has to keep for the way home.
  useEffect(() => {
    if (!on || done === bare) return undefined;
    const timer = setTimeout(() => {
      const old = fit.current.plan;
      const next = fitted(company, thrownAway(old), { goal, payload });
      setDone(bare);
      if (JSON.stringify(next.back) !== JSON.stringify(old.back)) fit.current.onFit(next);
    }, QUIET);
    return () => clearTimeout(timer);
  }, [company, on, bare, done, goal, payload]);
  const ready = on && done === bare;
  const carries = useMemo(
    () =>
      ready
        ? {
            back: glanceAtRocket(company, plan, task).carries,
            thrown: glanceAtRocket(company, thrownAway(plan), task).carries,
          }
        : null,
    [ready, company, plan, task],
  );
  const stages = stagesFor(company, plan);
  const works = (plan.back?.places.length ?? 0) > 0;
  if (places.length === 0)
    return (
      <div className="rk-back">
        <p>
          <b>{text.name}</b>
          <small>{text.needs}</small>
        </p>
        <button type="button" className="rk-quiet" onClick={() => open('build')}>
          {text.toPlaces}
        </button>
      </div>
    );
  return (
    <div className="rk-back">
      <label className="rk-switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={on}
          checked={on}
          onChange={() => {
            onUse('new');
            setDone('');
            onFit(on ? thrownAway(plan) : { ...plan, back: { kept: 0, places: [] } });
          }}
        />
        <b>{text.name}</b>
        <i aria-hidden="true" />
      </label>
      {on && (
        <p aria-live="polite">
          {!ready || !carries ? (
            <small>{text.thinks}</small>
          ) : works ? (
            <>
              <small>
                {text.less(kg(Math.floor(carries.back)), kg(Math.floor(carries.thrown)))}
              </small>
              <small>
                {plan.back?.places[0] === 'ship'
                  ? text.to.ship
                  : plan.back?.places.length === 1
                    ? text.to.only
                    : text.to.field}
              </small>
            </>
          ) : (
            <small data-state="bad">{text.cannot}</small>
          )}
        </p>
      )}
      {ready && works && stages.length > 0 && (
        <fieldset className="rk-used">
          <legend>{text.stage}</legend>
          {USES.map((key) => (
            <label key={key}>
              <input
                type="radio"
                name="first-stage"
                checked={use === key}
                onChange={() => onUse(key)}
              />
              <span>{text.use[key]}</span>
              <em>{price(billOf(company, plan, job, key).rocket)}</em>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
