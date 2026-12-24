import { useId } from 'react';
import type { ReactNode } from 'react';
import { ENGINES, NOSES, WIDTHS } from '../../data/company/rockets.ts';
import { engineRoom } from '../../game/company/rocket/design.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import {
  type rocketParts,
  withCount,
  withEngine,
  withTank,
} from '../../game/company/rocket/workshop.ts';
import type { PartName } from '../../render/rocket/hall/RocketHall.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { price } from '../format.ts';
import { Sign } from '../workshop/pieces.tsx';
import { EnginesFromBelow, RocketDrawing } from './pictures.tsx';

/** The choices for one part, as small pictures. A click puts it on the rocket at once. */
export function PartChoices({
  part,
  plan,
  parts,
  onChange,
}: {
  part: PartName;
  plan: RocketPlan;
  parts: ReturnType<typeof rocketParts>;
  onChange: (plan: RocketPlan, part: PartName) => void;
}) {
  const title = useId();
  const one = plan.stages[0];
  if (!one) return null;
  const take = (next: RocketPlan) => () => onChange(next, part);
  const { engine, count, tank, width } = one;
  let choices: ReactNode = null;
  let later: string | null = null;
  if (part === 'engine') {
    const room = engineRoom(engine, width);
    choices = (
      <>
        {parts.engines.length > 1 && (
          <div className="rk-kinds">
            {parts.engines.map((key) => (
              <Card
                key={key}
                on={key === engine}
                label={text.engines[key] ?? key}
                onClick={take(withEngine(plan, key))}
              >
                <EnginesFromBelow engine={key} count={1} across={WIDTHS[width].across} />
              </Card>
            ))}
          </div>
        )}
        <div className="rk-cards rk-counts">
          {Array.from({ length: room }, (_, i) => i + 1).map((value) => (
            <Card
              key={value}
              on={value === count}
              label={String(value)}
              title={text.count(value)}
              onClick={take(withCount(plan, value))}
            >
              <EnginesFromBelow engine={engine} count={value} across={WIDTHS[width].across} />
            </Card>
          ))}
        </div>
        <p className="rk-each">
          <b>{text.engines[engine]}</b>
          <span>{text.each(price(ENGINES[engine]?.price ?? 0))}</span>
        </p>
      </>
    );
    if (parts.more.engines > 0) later = text.later.engine;
  } else if (part === 'tank')
    choices = (
      <div className="rk-cards rk-tanks">
        {parts.lengths.map((value) => (
          <Card
            key={value}
            on={value === tank}
            label={text.metres(value)}
            onClick={take(withTank(plan, value))}
          >
            <svg viewBox="-130 -1130 260 1140" aria-hidden="true">
              <RocketDrawing plan={withTank(plan, value)} lit="tank" />
            </svg>
          </Card>
        ))}
      </div>
    );
  else if (part === 'fins')
    choices = (
      <div className="rk-cards rk-pair">
        {[false, true].map((fins) => (
          <Card
            key={String(fins)}
            on={plan.fins === fins}
            label={fins ? text.fins.on : text.fins.off}
            onClick={take({ ...plan, fins })}
          >
            <svg viewBox="-150 -230 300 240" aria-hidden="true">
              <RocketDrawing plan={{ ...plan, fins }} lit="fins" />
            </svg>
          </Card>
        ))}
      </div>
    );
  else {
    choices = (
      <div className="rk-cards rk-pair">
        {parts.noses.map((nose) => (
          <Card
            key={nose}
            on={nose === plan.nose}
            label={text.noses[nose] ?? nose}
            onClick={take({ ...plan, nose })}
          >
            <svg
              viewBox={`-150 ${String(-(NOSES[nose]?.length ?? 2) * 100 - 130)} 300 ${String((NOSES[nose]?.length ?? 2) * 100 + 60)}`}
              aria-hidden="true"
            >
              <g
                transform={`translate(0 ${String((ENGINES[engine]?.length ?? 0.8) * 100 + 80 - 100)})`}
              >
                <RocketDrawing plan={{ ...withTank(plan, 0.8), nose, fins: false }} lit="nose" />
              </g>
            </svg>
          </Card>
        ))}
      </div>
    );
    if (parts.more.noses > 0) later = text.later.nose;
  }
  return (
    <section className="rk-choices land-sheet" aria-labelledby={title}>
      <h2 id={title}>{text.parts[part]}</h2>
      <p>{text.about[part]}</p>
      {choices}
      {later && (
        <p className="rk-later">
          <Sign name="lock" className="size-4" />
          {later}
        </p>
      )}
    </section>
  );
}

function Card({
  on,
  label,
  title,
  onClick,
  children,
}: {
  on: boolean;
  label: string;
  title?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="rk-card"
      aria-pressed={on}
      aria-label={title ?? label}
      data-silent=""
      onClick={onClick}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}
