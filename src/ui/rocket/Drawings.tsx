import { useEffect, useId, useState } from 'react';
import type { RocketTask } from '../../game/company/rocket/agency.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { drawingsFor } from '../../game/company/rocket/workshop.ts';
import type { RocketDrawingBoard } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { kg, price } from '../format.ts';
import { RocketPicture, heightOf } from './pictures.tsx';
import { runSlowly } from './useRocketLook.ts';

/** Finished drawings on blue paper, so that nobody has to begin with an empty hall. */
export function Drawings({
  company,
  task,
  onTake,
  onClose,
}: {
  company: Company;
  task: RocketTask;
  onTake: (plan: RocketPlan) => void;
  onClose: () => void;
}) {
  const title = useId();
  const [all, setAll] = useState<readonly RocketDrawingBoard[] | null>(null);
  useEffect(() => runSlowly(drawingsFor(company, task), setAll), [company, task]);
  if (!all) return null;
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
          return (
            <button
              key={key}
              type="button"
              className="rk-paper"
              data-silent=""
              style={{ animationDelay: `${String(i * 70)}ms` }}
              onClick={() => onTake(plan)}
            >
              <span className="rk-sheet">
                <RocketPicture plan={plan} {...(tallest && { room: tallest })} />
              </span>
              <b>{words?.name ?? key}</b>
              <small>{words?.about}</small>
              <span className="rk-what" data-enough={carries >= task.payload || undefined}>
                <em>{text.drawings.carries(kg(Math.floor(carries)))}</em>
                <i>{price(cost)}</i>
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
