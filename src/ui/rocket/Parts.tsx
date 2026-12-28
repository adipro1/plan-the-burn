import { useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { BOOSTER_COUNTS, ENGINES, WIDTHS } from '../../data/company/rockets.ts';
import type { RocketTask } from '../../game/company/rocket/agency.ts';
import { MOST_STAGES, engineRoom } from '../../game/company/rocket/design.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { knownAs } from '../../game/company/rocket/firing.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import {
  additions,
  noseChoices,
  readyFor,
  removeStage,
  rocketParts,
  tooHeavy,
  widthChoices,
  withBoosterCount,
  withCount,
  withEngine,
  withTank,
  withWidth,
} from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { stageOf } from '../../render/rocket/hall/RocketHall.ts';
import type { PointName } from '../../render/rocket/hall/RocketHall.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { kg, price } from '../format.ts';
import { Sign } from '../workshop/pieces.tsx';
import { EnginesFromBelow, RocketPicture, TankFromAbove } from './pictures.tsx';
import type { Choice } from './Tags.tsx';

type Change = (plan: RocketPlan, at?: Choice) => void;
interface Job {
  readonly company: Company;
  readonly task: RocketTask;
  readonly plan: RocketPlan;
}

/** Every rocket that one click in an open panel can lead to, so that it can be made beforehand. */
export function nextRockets({ company, task, plan }: Job, choice: Choice | null): RocketPlan[] {
  if (choice === null) return [];
  if (choice === 'add') return additions(company, plan, task).map((one) => one.plan);
  if (choice === 'fins') return [{ ...plan, fins: !plan.fins }];
  if (choice === 'boosters')
    return BOOSTER_COUNTS.map((count) => withBoosterCount(company, plan, count));
  if (choice === 'nose') return noseChoices(company, plan, task).map((nose) => ({ ...plan, nose }));
  const at = stageOf(choice) - 1;
  const one = plan.stages[at];
  if (!one) return [];
  const { engines, lengths } = rocketParts(company, one.width, { at, now: one.engine });
  return [
    ...lengths.map((tank) => withTank(plan, tank, at)),
    ...engines.map((engine) => withEngine(plan, engine, at)),
    ...Array.from({ length: engineRoom(one.engine, one.width) }, (_, i) =>
      withCount(plan, i + 1, at),
    ),
  ];
}

/** The choices for one part, as small pictures. A click puts it on the rocket at once. */
export function PartChoices({
  choice,
  onChange,
  ...job
}: Job & { choice: Choice; onChange: Change }) {
  const title = useId();
  const { plan } = job;
  const stage = plan.stages.length > 1 && /^(stage|tank|engine)/.test(choice);
  const at = choice === 'add' ? 0 : stageOf(choice) - 1;
  const kind = choice.replace(/-\d+$/, '') as keyof typeof text.parts | 'stage';
  const orbit = job.task.goal !== 'height';
  const about =
    kind === 'stage'
      ? at === 0
        ? text.about.first
        : text.about.upper
      : kind === 'nose' && orbit
        ? text.about.shell
        : kind === 'add'
          ? aboutAdding(additions(job.company, plan, job.task).map(({ key }) => key))
          : text.about[kind];
  return (
    <section className="rk-choices land-sheet" aria-labelledby={title}>
      <h2 id={title}>{kind === 'stage' ? text.stage(at + 1) : text.parts[kind]}</h2>
      <p>{about}</p>
      {stage ? (
        <Stage {...job} at={at} onChange={(next) => onChange(next, choice)} />
      ) : kind === 'engine' ? (
        <Engines {...job} at={0} onChange={(next) => onChange(next, choice)} />
      ) : kind === 'tank' ? (
        <Tanks {...job} at={0} onChange={(next) => onChange(next, choice)} />
      ) : kind === 'fins' ? (
        <div className="rk-cards rk-pair">
          {[false, true].map((fins) => (
            <Card
              key={String(fins)}
              on={plan.fins === fins}
              label={fins ? text.fins.on : text.fins.off}
              onClick={() => onChange({ ...plan, fins }, fins ? choice : undefined)}
            >
              <RocketPicture plan={{ ...plan, fins }} room={{ ...plan, fins: true }} lit="fins" />
            </Card>
          ))}
        </div>
      ) : kind === 'boosters' ? (
        <Boosters {...job} onChange={onChange} />
      ) : kind === 'add' ? (
        <Add {...job} onChange={onChange} />
      ) : (
        <Noses {...job} onChange={(next) => onChange(next, choice)} />
      )}
    </section>
  );
}

/** Asks only for what is really on offer. */
function aboutAdding(offered: readonly string[]): string {
  const { add, addBoth, addSide } = text.about;
  const stage = offered.includes('top') || offered.includes('below');
  if (!stage) return addSide;
  return offered.includes('boosters') ? addBoth : add;
}

/** N at the place where the stage works. */
const forceOf = (engine: string, at: number) =>
  ENGINES[engine]?.[at === 0 ? 'seaThrust' : 'thrust'] ?? 0;

const Wheel = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9.500" />
    <circle cx="12" cy="12" r="2.200" />
    <path d="M2.500 11.500h7.300M14.200 11.500h7.300M12 14.200v7.300" />
  </svg>
);

/** A whole stage: first its engines, and its tank on a second page. */
function Stage({
  at,
  onChange,
  ...job
}: Job & { at: number; onChange: (plan: RocketPlan) => void }) {
  const [page, setPage] = useState<'engine' | 'tank'>('engine');
  const { company, plan, task } = job;
  const Page = page === 'engine' ? Engines : Tanks;
  return (
    <>
      <div className="rk-pages">
        {(['engine', 'tank'] as const).map((key) => (
          <button key={key} type="button" aria-pressed={page === key} onClick={() => setPage(key)}>
            {text.parts[key]}
          </button>
        ))}
      </div>
      <Page {...job} at={at} onChange={onChange} />
      <button
        type="button"
        className="rk-quiet"
        data-silent=""
        onClick={() => onChange(removeStage(company, plan, at, task))}
      >
        {text.takeOff}
      </button>
    </>
  );
}

/** What crane and pad cannot take can still be tried on, but it carries a lock. */
function useLock({ company, task }: Job) {
  return (next: RocketPlan) => {
    const heavy = tooHeavy(company, next, task.payload);
    return heavy && text.heavy[heavy.by](kg(heavy.most));
  };
}

function Engines({
  at,
  onChange,
  ...job
}: Job & { at: number; onChange: (plan: RocketPlan) => void }) {
  const lock = useLock(job);
  const { company, plan, task } = job;
  const one = plan.stages[at];
  if (!one) return null;
  const { engine, count, width } = one;
  const { across } = WIDTHS[width];
  const { engines, locked } = rocketParts(company, width, { at, now: engine });
  const most = Math.max(...engines.map((key) => forceOf(key, at)));
  const known = knownAs(hangarOf(company).engines[engine]);
  const counts = Array.from({ length: engineRoom(engine, width) }, (_, i) => i + 1);
  const why = counts.map((value) => lock(withCount(plan, value, at))).find(Boolean) ?? null;
  return (
    <>
      {engines.length > 1 && (
        <div className="rk-cards rk-kinds" style={many(engines.length)}>
          {engines.map((key) => (
            <Card
              key={key}
              on={key === engine}
              label={text.engines[key] ?? key}
              title={`${text.engines[key] ?? key}. ${ENGINES[key]?.steers ? text.steers : text.steersNot}`}
              below={
                <span className="rk-force">
                  <i
                    title={text.strength}
                    style={{ '--force': Math.max(0.06, forceOf(key, at) / most) } as CSSProperties}
                  />
                  {ENGINES[key]?.steers && <Wheel />}
                </span>
              }
              onClick={() => onChange(readyFor(company, withEngine(plan, key, at), task))}
            >
              <EnginesFromBelow engine={key} count={1} across={across} />
            </Card>
          ))}
        </div>
      )}
      {counts.length > 1 && (
        <div className="rk-cards rk-counts" data-small={counts.length > 4 || undefined}>
          {counts.map((value) => (
            <Card
              key={value}
              on={value === count}
              label={String(value)}
              title={text.count(value)}
              heavy={lock(withCount(plan, value, at))}
              onClick={() => onChange(withCount(plan, value, at))}
            >
              <EnginesFromBelow engine={engine} count={value} across={across} />
            </Card>
          ))}
        </div>
      )}
      <p className="rk-each">
        <span className="rk-known" title={text.knownAbout}>
          <span className="pips" aria-hidden="true">
            {[1, 2, 3].map((mark) => (
              <i key={mark} data-on={mark <= known || undefined} />
            ))}
          </span>
          {text.known[known]}
        </span>
        {task.goal !== 'height' && (
          <span className="rk-steer">
            {ENGINES[engine]?.steers && <Wheel />}
            {ENGINES[engine]?.steers ? text.steers : text.steersNot}
          </span>
        )}
        <span>{text.each(price(ENGINES[engine]?.price ?? 0))}</span>
      </p>
      <Later why={why ?? (locked > 0 ? text.later.engine : null)} />
    </>
  );
}

function Tanks({
  at,
  onChange,
  ...job
}: Job & { at: number; onChange: (plan: RocketPlan) => void }) {
  const lock = useLock(job);
  const { company, plan, task } = job;
  const one = plan.stages[at];
  if (!one) return null;
  const { width, tank } = one;
  const { lengths } = WIDTHS[width];
  const widths = widthChoices(company, plan, at);
  const widest = Math.max(...widths.map(({ width: key }) => WIDTHS[key].across));
  const longest = withTank(plan, lengths.at(-1) ?? tank, at);
  const all = lengths.map((value) => ({ value, next: withTank(plan, value, at) }));
  const why = all.map(({ next }) => lock(next)).find(Boolean) ?? null;
  const tight = widths.some(({ fits }) => !fits) && widths.length > 1;
  return (
    <>
      {widths.length > 1 && (
        <div className="rk-cards rk-kinds" style={many(widths.length)}>
          {widths.map(({ width: key, fits }) => (
            <Card
              key={key}
              on={key === width}
              label={text.widths[key]}
              heavy={
                fits
                  ? null
                  : WIDTHS[key].across < WIDTHS[width].across
                    ? text.widthTight
                    : text.widthLoose
              }
              onClick={() => onChange(readyFor(company, withWidth(plan, key, at), task))}
            >
              <TankFromAbove across={WIDTHS[key].across} widest={widest} />
            </Card>
          ))}
        </div>
      )}
      <div className="rk-cards rk-tanks" style={many(lengths.length)}>
        {all.map(({ value, next }) => (
          <Card
            key={value}
            on={value === tank}
            label={text.metres(value)}
            heavy={lock(next)}
            onClick={() => onChange(next)}
          >
            <RocketPicture plan={next} room={longest} lit="tank" at={at} />
          </Card>
        ))}
      </div>
      <Later
        why={
          why ??
          (tight
            ? (widths
                .filter(({ fits }) => !fits)
                .map(({ width: key }) =>
                  WIDTHS[key].across < WIDTHS[width].across ? null : text.widthLoose,
                )
                .find(Boolean) ?? null)
            : null)
        }
      />
    </>
  );
}

function Boosters({ onChange, ...job }: Job & { onChange: Change }) {
  const lock = useLock(job);
  const { company, plan } = job;
  const four = withBoosterCount(company, plan, 4);
  const all = BOOSTER_COUNTS.map((count) => ({
    count,
    next: withBoosterCount(company, plan, count),
  }));
  return (
    <>
      <div className="rk-cards rk-trio">
        {all.map(({ count, next }) => (
          <Card
            key={count}
            on={(plan.booster?.count ?? 0) === count}
            label={text.boosterCount(count)}
            title={text.boosterTitle(count)}
            heavy={lock(next)}
            onClick={() => onChange(next, count === 0 ? undefined : 'boosters')}
          >
            <RocketPicture plan={next} room={four} lit="boosters" />
          </Card>
        ))}
      </div>
      <Later why={all.map(({ next }) => lock(next)).find(Boolean) ?? null} />
    </>
  );
}

function Noses({ onChange, ...job }: Job & { onChange: (plan: RocketPlan) => void }) {
  const { company, plan, task } = job;
  const all = noseChoices(company, plan, task);
  const top = plan.stages.at(-1);
  if (!top) return null;
  const short = {
    ...plan,
    stages: [{ ...top, tank: WIDTHS[top.width].lengths[0] ?? 1 }],
    booster: null,
    fins: false,
  };
  const largest = { ...short, nose: all.at(-1) ?? plan.nose };
  return (
    <>
      <div className="rk-cards rk-pair">
        {all.map((nose) => (
          <Card
            key={nose}
            on={nose === plan.nose}
            label={text.noses[nose] ?? nose}
            onClick={() => onChange({ ...plan, nose })}
          >
            <RocketPicture plan={{ ...short, nose }} room={largest} lit="nose" />
          </Card>
        ))}
      </div>
      <Later why={all.length === 1 && task.goal === 'height' ? text.later.nose : null} />
    </>
  );
}

/** What can come to the rocket. Each card shows the whole rocket as it would be then. */
function Add({ onChange, ...job }: Job & { onChange: Change }) {
  const lock = useLock(job);
  const { company, plan, task } = job;
  const all = additions(company, plan, task);
  const goes: Record<(typeof all)[number]['key'], PointName> = {
    top: `stage-${plan.stages.length + 1}`,
    below: 'stage-1',
    boosters: 'boosters',
    fins: 'fins',
  };
  return (
    <div className="rk-cards rk-kinds rk-adds" style={many(Math.min(3, all.length))}>
      {all.map(({ key, plan: next }) => (
        <Card
          key={key}
          on={false}
          label={text.additions[key]}
          heavy={lock(next)}
          onClick={() => onChange(next, goes[key])}
        >
          <RocketPicture
            plan={next}
            {...(key === 'top' || key === 'below'
              ? {
                  lit: 'stage',
                  at: key === 'top' ? Math.min(MOST_STAGES, next.stages.length) - 1 : 0,
                }
              : { lit: key })}
          />
        </Card>
      ))}
    </div>
  );
}

/** So many cards stand in one row. */
const many = (count: number) => ({ '--many': count }) as CSSProperties;

const Later = ({ why }: { why: string | null }) =>
  why && (
    <p className="rk-later">
      <Sign name="lock" className="size-4" />
      {why}
    </p>
  );

function Card({
  on,
  label,
  title,
  heavy = null,
  below,
  onClick,
  children,
}: {
  on: boolean;
  label: string;
  title?: string;
  /** Why it cannot be built today. */
  heavy?: string | null;
  /** Under the name. */
  below?: ReactNode;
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
      {below}
      {heavy && <Sign name="lock" className="rk-lock" />}
    </button>
  );
}
