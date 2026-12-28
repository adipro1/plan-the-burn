import { useEffect, useId, useState } from 'react';
import { designChance } from '../../game/company/rocket/agency.ts';
import type { RocketTask } from '../../game/company/rocket/agency.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { drawingsFor, tipOf } from '../../game/company/rocket/workshop.ts';
import type { RocketDrawingBoard } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { Face } from '../agency/Face.tsx';
import { chanceOf, kg, price } from '../format.ts';
import { GOOD_CHANCE, POOR_CHANCE } from '../workshop/pieces.tsx';
import { RocketPicture, heightOf } from './pictures.tsx';
import { runSlowly } from './useRocketLook.ts';

const middle = (range: readonly [number, number] | undefined) =>
  range ? (range[0] + range[1]) / 2 : 0;

/** How often each of them would get there, one after the other. */
function* chancesOf(company: Company, all: readonly RocketDrawingBoard[], job: string | null) {
  const found: Record<string, readonly [number, number]> = {};
  for (const { key, plan, carries } of all) {
    found[key] = carries > 0 ? designChance(company, plan, job) : [0, 0];
    yield undefined;
  }
  return found;
}

/** Finished drawings on blue paper, so that nobody has to begin with an empty hall. */
export function Drawings({
  company,
  task,
  job,
  onTake,
  onClose,
}: {
  company: Company;
  task: RocketTask;
  job: string | null;
  onTake: (plan: RocketPlan) => void;
  onClose: () => void;
}) {
  const title = useId();
  const [all, setAll] = useState<readonly RocketDrawingBoard[] | null>(null);
  useEffect(() => runSlowly(drawingsFor(company, task), setAll), [company, task]);
  // The chance of a rocket takes a while, so the papers lie there first.
  const [chances, setChances] = useState<Readonly<Record<string, readonly [number, number]>>>({});
  useEffect(
    () => (all ? runSlowly(chancesOf(company, all, job), setChances) : undefined),
    [company, all, job],
  );
  if (!all) return null;
  const tip = all.every(({ key }) => key in chances)
    ? tipOf(
        all.map((one) => ({ ...one, chance: middle(chances[one.key]) })),
        task,
        company.money,
      )
    : null;
  const tallest = all.reduce<RocketPlan | undefined>(
    (most, { plan }) => (most && heightOf(most) >= heightOf(plan) ? most : plan),
    undefined,
  );
  return (
    <section className="rk-drawings land-sheet" aria-labelledby={title}>
      <header>
        <h2 id={title} className="title">
          {text.drawings.title}
        </h2>
        <p>{text.drawings.about}</p>
      </header>
      <div>
        {all.map(({ key, plan, carries, price: cost }, i) => {
          const words = text.drawings.names[key];
          const chance = chances[key];
          const often = middle(chance);
          return (
            <button
              key={key}
              type="button"
              className="rk-paper"
              data-silent=""
              data-tip={key === tip || undefined}
              style={{ animationDelay: `${String(i * 70)}ms` }}
              onClick={() => onTake(plan)}
            >
              {key === tip && (
                <span className="rk-tip">
                  <Face portrait="toni" mood="happy" />
                  {text.drawings.tip}
                </span>
              )}
              <span className="rk-sheet">
                <RocketPicture plan={plan} {...(tallest && { room: tallest })} />
              </span>
              <b>{words?.name ?? key}</b>
              <small>{words?.about}</small>
              <span className="rk-what" data-enough={carries >= task.payload || undefined}>
                <em>{text.drawings.carries(kg(Math.floor(carries)))}</em>
                <i>{price(cost)}</i>
              </span>
              <span className="rk-chance">
                {chance && (
                  <>
                    {text.drawings.chance}
                    <b
                      data-state={
                        often < POOR_CHANCE ? 'bad' : often < GOOD_CHANCE ? undefined : 'good'
                      }
                    >
                      {chance[1] === 0 ? text.gauges.none : chanceOf(chance)}
                    </b>
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" className="rk-quiet" onClick={onClose}>
        {text.drawings.own}
      </button>
    </section>
  );
}
