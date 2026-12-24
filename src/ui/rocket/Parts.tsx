import { useId } from 'react';
import type { ReactNode } from 'react';
import { ENGINES, NOSES, WIDTHS } from '../../data/company/rockets.ts';
import { engineRoom } from '../../game/company/rocket/design.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import {
  type rocketParts,
  tooHeavyForHall,
  withCount,
  withEngine,
  withTank,
} from '../../game/company/rocket/workshop.ts';
import { knownAs } from '../../game/company/rocket/firing.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import { hallLimit } from '../../game/company/land.ts';
import type { PartName } from '../../render/rocket/hall/RocketHall.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { kg, price } from '../format.ts';
import { Sign } from '../workshop/pieces.tsx';
import { EnginesFromBelow, RocketDrawing } from './pictures.tsx';

/** The choices for one part, as small pictures. A click puts it on the rocket at once. */
export function PartChoices({
  company,
  part,
  plan,
  parts,
  onChange,
}: {
  company: Company;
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
  // What the crane cannot lift can still be tried on, but it carries a lock.
  const heavy = (next: RocketPlan) => tooHeavyForHall(company, next);
  const tried =
    part === 'engine'
      ? Array.from({ length: engineRoom(engine, width) }, (_, i) => withCount(plan, i + 1))
      : part === 'tank'
        ? parts.lengths.map((value) => withTank(plan, value))
        : [];
  const why = tried.some(heavy) ? text.heavy(kg(hallLimit(company))) : null;
  let choices: ReactNode = null;
  let later: string | null = null;
  if (part === 'engine') {
    const room = engineRoom(engine, width);
    const known = knownAs(hangarOf(company).engines[engine]);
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
              heavy={heavy(withCount(plan, value)) ? why : null}
              onClick={take(withCount(plan, value))}
            >
              <EnginesFromBelow engine={engine} count={value} across={WIDTHS[width].across} />
            </Card>
          ))}
        </div>
        <p className="rk-each">
          <b>{text.engines[engine]}</b>
          <span className="rk-known" title={text.knownAbout}>
            <span className="pips" aria-hidden="true">
              {[1, 2, 3].map((mark) => (
                <i key={mark} data-on={mark <= known || undefined} />
              ))}
            </span>
            {text.known[known]}
          </span>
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
            heavy={heavy(withTank(plan, value)) ? why : null}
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
      {why && (
        <p className="rk-later">
          <Sign name="lock" className="size-4" />
          {why}
        </p>
      )}
      {later && !why && (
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
  heavy = null,
  onClick,
  children,
}: {
  on: boolean;
  label: string;
  title?: string;
  /** Why it cannot be built today. */
  heavy?: string | null;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="rk-card"
      aria-pressed={on}
      aria-label={[title ?? label, heavy].filter(Boolean).join('. ')}
      title={heavy ?? undefined}
      data-heavy={heavy ? '' : undefined}
      data-silent=""
      onClick={onClick}
    >
      {children}
      <span>{label}</span>
      {heavy && <Sign name="lock" className="rk-lock" />}
    </button>
  );
}
