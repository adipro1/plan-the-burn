import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ABOVE_STATIONS, ROCKET_JOBS, SPACE } from '../../data/company/rockets.ts';
import {
  buildRocket,
  buildingDays,
  designChance,
  meansOf,
  rocketJobs,
  saveRocketDraft,
  taskOf,
} from '../../game/company/rocket/agency.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import {
  drawingOf,
  freshRocketName,
  lookAtRocket,
  rocketParts,
} from '../../game/company/rocket/workshop.ts';
import type { RocketLook } from '../../game/company/rocket/workshop.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { designOf } from '../../render/rocket/fromPlan.ts';
import { PART_NAMES, type PartName, type RocketHall } from '../../render/rocket/hall/RocketHall.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { refusalText } from '../../text/agency.ts';
import { rocketRefusal, rocketText as text } from '../../text/rocket.ts';
import { kg, km, million, price } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { enlarged } from '../land/scale.ts';
import { GOOD_CHANCE, POOR_CHANCE, Says } from '../workshop/pieces.tsx';
import { Corner } from '../workshop/WorkshopScreen.tsx';
import { EnlargeHall, growingHall, InHall } from './Building.tsx';
import { Climb } from './Climb.tsx';
import { PartChoices } from './Parts.tsx';
import { openHall } from './openHall.ts';
import './rocket.css';

const nothing = () => undefined;

/** The hall where the player builds an own rocket. It opens on the screen `rocket`. */
export function RocketWorkshop() {
  const [round, setRound] = useState(0);
  return <Door key={round} onRetry={() => setRound(round + 1)} />;
}

function Door({ onRetry }: { onRetry: () => void }) {
  const company = useCompany();
  const [state, setState] = useState<Awaited<ReturnType<typeof openHall>> | null>(null);
  const [failed, setFailed] = useState(false);
  // Only the agency that opens the door decides what is prepared.
  const [first] = useState(company);
  useEffect(() => {
    let wanted = true;
    openHall(first).then(
      (ready) => {
        if (wanted) setState(ready);
      },
      (error: unknown) => {
        console.error(error);
        if (wanted) setFailed(true);
      },
    );
    return () => {
      wanted = false;
    };
  }, [first]);
  // Nobody sees the land behind this page, so all work goes into the hall.
  const waiting = state === null && !failed;
  useEffect(() => {
    if (!waiting) return undefined;
    LandStage.now?.rest(true);
    return () => LandStage.now?.rest(false);
  }, [waiting]);
  if (state) return <Table {...state} />;
  return (
    <div className="rk-opening">
      <output className="title">{failed ? text.failed : text.opening}</output>
      {failed ? (
        <div>
          <MainButton onClick={onRetry}>{text.retry}</MainButton>
          <SideButton onClick={() => open(null)}>{text.leave}</SideButton>
        </div>
      ) : (
        <span className="rk-wait" />
      )}
    </div>
  );
}

function Table({ stage, hall }: { stage: LandStage; hall: RocketHall }) {
  const company = useCompany();
  const why = useAgency((s) => s.why);
  // No day passes in here, so everything that the rocket depends on stays as it was at the door.
  const [now] = useState(company);
  const [drawing, setDrawing] = useState(() => drawingOf(now, text.names));
  const { name, plan, job } = drawing;
  const look = useMemo(() => lookAtRocket(now, plan, job), [now, plan, job]);
  const parts = useMemo(() => rocketParts(now, plan.stages[0]?.width ?? 'slim'), [now, plan]);
  const chance = useChance(now, plan, job, look);
  const [part, setPart] = useState<PartName | null>(null);
  const { problem, fix, flight } = look;
  const hangar = hangarOf(company);
  // At first Toni only shows where to look. The finished answer comes to whoever has seen a rocket
  // fail, or has tried two things in vain.
  const [tries, setTries] = useState(0);
  const [failedOnce] = useState(() => hangar.reports.some(({ success }) => !success));
  const answers = fix !== null && (failedOnce || tries >= 2);
  const calls = answers || part === look.look ? null : look.look;

  const change = useCallback(
    (next: RocketPlan, at?: PartName) => {
      play('grab');
      setDrawing((old) => ({ ...old, plan: next }));
      if (at) setPart(at);
      setTries((old) => (lookAtRocket(now, next, job).problem ? old + 1 : 0));
    },
    [now, job],
  );
  // The drawing board keeps everything, also when the player just leaves.
  const fresh = useRef(true);
  const latest = useRef(drawing);
  useEffect(() => {
    latest.current = drawing;
    if (fresh.current) {
      fresh.current = false;
      return undefined;
    }
    const timer = setTimeout(() => doIt(saveRocketDraft(drawing)), 250);
    return () => clearTimeout(timer);
  }, [drawing]);
  useEffect(
    () => () => {
      const { company: last } = useAgency.getState();
      const kept = last && hangarOf(last).draft;
      if (last && JSON.stringify(kept) !== JSON.stringify(latest.current) && !hangarOf(last).rocket)
        doIt(saveRocketDraft(latest.current));
    },
    [],
  );

  // The hall shows what the drawing says.
  const livery = useMemo(() => liveryOf(now), [now]);
  useLayoutEffect(() => {
    hall.clear();
    stage.goToWorkshop(true, hall);
    return () => {
      stage.goToWorkshop(false);
    };
  }, [stage, hall]);
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) {
      hall.show(designOf(plan, livery));
      return undefined;
    }
    // The parts come in when the picture has faded in.
    const timer = setTimeout(() => {
      shown.current = true;
      hall.show(designOf(plan, livery), 'first');
    }, 480);
    return () => clearTimeout(timer);
  }, [hall, plan, livery]);
  useEffect(() => {
    hall.choose(part);
    hall.tell({ wished: !plan.fins && (part === 'fins' || problem?.change === 'add-fins') });
    hall.call(calls);
  }, [hall, part, plan.fins, problem, calls]);
  useEffect(() => {
    hall.tell({
      onSeat: () => play('snap'),
      onPick: (picked) => {
        play('tap');
        setPart((old) => (old === picked ? null : picked));
      },
    });
    return () => hall.tell({ onSeat: nothing, onPick: nothing });
  }, [hall]);
  useEffect(() => {
    // Escape closes the part first, lets go of the name second, and only then leaves the hall.
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const field = event.target instanceof HTMLInputElement ? event.target : null;
      if (part === null && !field) return;
      event.stopImmediatePropagation();
      if (part === null) field?.blur();
      else setPart(null);
    };
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, [part]);

  const room = useRef<HTMLDivElement>(null);
  useRoom(room, hall);
  useBeside(room, part, plan);

  const cost = look.numbers.price;
  const poor = company.money < cost;
  const busy = hangar.rocket;
  const able = look.possible && !poor;
  const { blocked } = look;
  const cannot = blocked
    ? ((text.cannot as Readonly<Record<string, string>>)[blocked.problem] ?? text.cannot.other)
    : text.cannot.money;
  // An empty field shows the name that the rocket gets anyway.
  const suggested = useMemo(
    () =>
      freshRocketName(
        text.names,
        new Set([...hangar.reports.map((one) => one.name), busy?.name ?? '']),
      ),
    [hangar.reports, busy],
  );
  const bar = useRef<HTMLDivElement>(null);
  const build = () => {
    if (able && doIt(buildRocket(name.trim() || suggested, plan, job))) open(null);
    else shake(bar.current);
  };
  const rename = () => {
    const used = new Set([...hangar.reports.map((one) => one.name), name]);
    const at = text.names.indexOf(name) + 1;
    const others = [...text.names.slice(at), ...text.names.slice(0, at)];
    setDrawing((old) => ({ ...old, name: freshRocketName(others, used) }));
  };
  const jobs = rocketJobs(now);
  const { height } = taskOf(now, job);
  const tooHeavy = problem?.problem === 'hall-too-small';
  const growing = tooHeavy ? growingHall(company) : null;
  const enlarges = growing !== null && growing.opens === null;
  const FixButton = enlarges && growing.ready ? SideButton : MainButton;
  const Build = problem ? SideButton : MainButton;

  let says: string;
  let mood: 'happy' | 'worried' | 'calm' = 'happy';
  if (why) [says, mood] = [rocketRefusal(why) ?? refusalText(why), 'worried'];
  else if (problem) {
    says = tooHeavy
      ? text.says.crane(kg(look.numbers.dryMass), kg(meansOf(now).hall))
      : ((answers ? undefined : text.hints[problem.problem]) ??
        text.problems[problem.problem] ??
        '');
    if (growing?.opens) says += ` ${text.hall.opens(growing.opens)}.`;
    mood = 'worried';
  } else if (busy) [says, mood] = [text.says.next, 'calm'];
  else if (poor) [says, mood] = [text.short(price(cost), price(company.money)), 'worried'];
  else if (height > 0) says = text.says.job;
  else {
    const highest = flight?.highest ?? 0;
    // Whoever has been in space looks further up.
    const dreams = hangarOf(now).highest >= SPACE && hangarOf(now).highest <= ABOVE_STATIONS;
    says = (
      highest < SPACE
        ? text.says.good
        : !dreams
          ? text.says.space
          : highest > ABOVE_STATIONS
            ? text.says.higher
            : text.says.lower
    )(km(highest));
  }

  return (
    <div ref={room} className="ws rk">
      <section className="ws-label rk-label land-sheet">
        <div className="rk-name">
          <input
            className="title"
            value={name}
            maxLength={18}
            placeholder={suggested}
            aria-label={text.name}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setDrawing((old) => ({ ...old, name: event.target.value }))}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
          <button
            type="button"
            className="round-button"
            aria-label={text.dice}
            title={text.dice}
            onClick={rename}
          >
            <svg viewBox="0 0 24 24" className="ws-sign size-5" aria-hidden="true">
              <path d="M4 9a8 8 0 0113.500-3.500L20 8M20 3v5h-5M20 15a8 8 0 01-13.500 3.500L4 16M4 21v-5h5" />
            </svg>
          </button>
        </div>
        {jobs.length > 0 ? (
          <fieldset className="rk-purpose">
            <legend>{text.purpose}</legend>
            {[...jobs, null].map((key) => (
              <Purpose
                key={key ?? 'test'}
                name={key === null ? text.test.name : (text.jobs[key]?.name ?? key)}
                about={
                  key === null
                    ? text.test.about
                    : (text.jobs[key]?.about(km(ROCKET_JOBS[key]?.height ?? 0)) ?? '')
                }
                pay={taskOf(now, key).pay}
                on={job === key}
                onChoose={() => {
                  play('tap');
                  setDrawing((old) => ({ ...old, job: key }));
                }}
              />
            ))}
          </fieldset>
        ) : (
          <p className="rk-only">
            <b>{text.test.name}</b>
            <span>{text.test.about}</span>
          </p>
        )}
        <Lift
          value={look.numbers.lift}
          bad={flight?.end === 'broke-up'}
          dream={flight !== null && blocked !== null}
        />
        <div className="rk-facts">
          <p>
            <span>{text.gauges.chance}</span>
            {flight && blocked && chance?.state !== 'bad' ? (
              <b>{text.gauges.notYet}</b>
            ) : (
              <b data-state={chance?.state}>{chance?.text}</b>
            )}
          </p>
          <p>
            <span>{text.gauges.weight}</span>
            <b>{kg(look.numbers.mass)}</b>
          </p>
        </div>
      </section>
      <Corner />
      <Climb
        peak={flight ? flight.highest : null}
        fallen={flight?.end === 'tipped-over' || flight?.end === 'no-liftoff'}
        broken={flight?.end === 'broke-up'}
        dream={flight !== null && blocked !== null}
        wanted={height}
        best={hangar.highest}
        plan={plan}
      />
      <Tags
        hall={hall}
        plan={plan}
        part={part}
        calls={calls}
        onChoose={(key) => setPart(part === key ? null : key)}
      />
      {part && (
        <PartChoices
          key={part}
          company={now}
          part={part}
          plan={plan}
          parts={parts}
          onChange={change}
        />
      )}
      <div className="ws-bottom rk-bottom">
        <div ref={bar} className="rk-bar land-sheet">
          <Says mood={mood} bad={mood === 'worried'}>
            {says}
          </Says>
          {fix && answers && (
            <FixButton onClick={() => change(fix)}>{fixText(plan, fix)}</FixButton>
          )}
          {growing && growing.opens === null && <EnlargeHall {...growing} />}
          {busy ? (
            <InHall company={company} rocket={busy} />
          ) : (
            <div className="rk-build">
              {able ? (
                <Build onClick={build}>{text.build(price(cost))}</Build>
              ) : (
                <button type="button" className="rk-no" aria-disabled="true" onClick={build}>
                  {text.build(price(cost))}
                </button>
              )}
              <p>{able ? text.days(buildingDays(now, plan)) : cannot}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** The reason stays where it is and shakes its head. */
function shake(bar: HTMLElement | null): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const way = [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${String(x)}px)` }));
  for (const one of bar?.querySelectorAll('.ws-says p, .rk-build:last-child p') ?? [])
    one.animate(way, { duration: 380, easing: 'ease-out' });
}

/** What the fixing button does, read from the difference between the two rockets. */
function fixText(plan: RocketPlan, fix: RocketPlan): string {
  if (plan.fins !== fix.fins) return text.fix.fins;
  const at = fix.stages.findIndex(
    (one, i) => JSON.stringify(one) !== JSON.stringify(plan.stages[i]),
  );
  const [old, next] = [plan.stages[at], fix.stages[at]];
  if (!old || !next) return '';
  if (old.count !== next.count && old.tank !== next.tank) return text.fix.lighter;
  return old.count === next.count ? text.fix.tank(next.tank) : text.fix.engines(next.count);
}

const whole = (value: number) => String(Math.round(value * 100));

/** The estimate flies every kind of failure once, so it comes a moment after the click. */
function useChance(
  company: Parameters<typeof designChance>[0],
  plan: RocketPlan,
  job: string | null,
  look: RocketLook,
) {
  const [range, setRange] = useState<readonly [number, number] | null>(null);
  const flies = look.flight !== null;
  useEffect(() => {
    const timer = setTimeout(
      () => setRange(flies ? designChance(company, plan, job) : [0, 0]),
      flies ? 120 : 0,
    );
    return () => clearTimeout(timer);
  }, [company, plan, job, flies]);
  if (!range) return null;
  const [low, high] = range;
  const middle = (low + high) / 2;
  const { gauges } = text;
  return {
    text:
      high === 0
        ? gauges.none
        : low > 0.99
          ? gauges.certain
          : gauges.between(whole(low), `${whole(high)} %`),
    state: middle < POOR_CHANCE ? 'bad' : middle < GOOD_CHANCE ? 'open' : 'good',
  };
}

function Purpose({
  name,
  about,
  pay,
  on,
  onChoose,
}: {
  name: string;
  about: string;
  pay: number;
  on: boolean;
  onChoose: () => void;
}) {
  return (
    <label>
      <input type="radio" name="purpose" checked={on} onChange={onChoose} />
      <span>
        <b>{name}</b>
        <small>{about}</small>
      </span>
      {pay > 0 && <em>{million(pay)}</em>}
    </label>
  );
}

/**
 * Thrust against weight. The mark is where it begins to leave the ground. Too much of it is as bad
 * as too little.
 */
function Lift({ value, bad, dream }: { value: number; bad: boolean; dream: boolean }) {
  const most = 5;
  return (
    <div
      className="ws-gauge rk-lift"
      data-state={bad || value < 1.05 ? 'bad' : dream ? 'open' : 'good'}
    >
      <svg viewBox="0 0 24 24" className="ws-sign size-5" aria-hidden="true">
        <path d="M12 20V5M6 11l6-6 6 6" />
      </svg>
      <span>{text.gauges.lift}</span>
      <span className="ws-value">{text.gauges.liftValue(value.toFixed(1))}</span>
      <div className="ws-bar">
        <div style={{ width: `${String(Math.min(1, value / most) * 100)}%` }} />
        <i style={{ left: `${String(100 / most)}%` }} />
      </div>
    </div>
  );
}

/** px from one name to the next. */
const ROOM_FOR_NAME = 43;

/** The names of the parts stand beside the rocket and follow it. */
function Tags({
  hall,
  plan,
  part,
  calls,
  onChoose,
}: {
  hall: RocketHall;
  plan: RocketPlan;
  part: PartName | null;
  /** The part that Toni wants to be looked at. */
  calls: PartName | null;
  onChoose: (part: PartName) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const said = new Map<string, string>();
    const follow = () => {
      const big = enlarged();
      const places = PART_NAMES.map((key) => hall.screenOf(key));
      const line = Math.max(...places.map(({ x }) => x)) / big + 22;
      // Names that would cover each other make room, from the top down.
      const heights: number[] = [];
      for (const { y } of places)
        heights.push(Math.max(y / big, (heights.at(-1) ?? -99) + ROOM_FOR_NAME));
      PART_NAMES.forEach((key, i) => {
        const element = box.current?.querySelector<HTMLElement>(`[data-part="${key}"]`);
        const place = places[i];
        if (!element || !place) return;
        const y = heights[i] ?? 0;
        const next = `translate(${line.toFixed(1)}px, ${y.toFixed(1)}px)`;
        if (said.get(key) === next) return;
        said.set(key, next);
        element.style.transform = next;
        element.style.setProperty('--lead', `${(line - place.x / big + 4).toFixed(1)}px`);
      });
    };
    hall.tell({ onFrame: follow });
    return () => hall.tell({ onFrame: nothing });
  }, [hall]);
  const one = plan.stages[0];
  if (!one) return null;
  const words: Record<PartName, string> = {
    nose: text.parts.nose,
    tank: text.tag.tank(one.tank),
    engine: text.tag.engine(one.count, text.engines[one.engine] ?? ''),
    fins: plan.fins ? text.parts.fins : text.tag.noFins,
  };
  return (
    <div ref={box} className="rk-tags">
      {PART_NAMES.map((key) => (
        <div key={key} data-part={key} data-look={calls === key ? '' : undefined}>
          <button
            type="button"
            aria-pressed={part === key}
            onClick={() => onChoose(key)}
            onPointerEnter={() => hall.point(key)}
            onPointerLeave={() => hall.point(null)}
          >
            {words[key]}
          </button>
        </div>
      ))}
    </div>
  );
}

/** Tells the hall which part of the window the panels leave free. */
function useRoom(room: React.RefObject<HTMLDivElement | null>, hall: RocketHall): void {
  useEffect(() => {
    const element = room.current;
    if (!element) return undefined;
    const box = (name: string) => element.querySelector(name)?.getBoundingClientRect();
    const measure = () => {
      const left = box('.rk-label')?.right ?? 0;
      const right = window.innerWidth - (box('.rk-climb')?.left ?? window.innerWidth);
      const below = window.innerHeight - (box('.rk-bottom')?.top ?? window.innerHeight);
      // Names and cards stand on the right of the rocket, and keep their place while closed.
      hall.cover(left, right + 390 * enlarged(), 10, below);
    };
    const watcher = new ResizeObserver(measure);
    for (const one of element.querySelectorAll('.rk-label, .rk-climb, .rk-bottom'))
      watcher.observe(one);
    watcher.observe(element);
    measure();
    return () => watcher.disconnect();
  }, [room, hall]);
}

/** The cards stand as high as the part that they are for, as far as the panels allow. */
function useBeside(
  room: React.RefObject<HTMLDivElement | null>,
  part: PartName | null,
  plan: RocketPlan,
): void {
  const size = plan.stages.map(({ tank }) => tank).join(' ');
  useLayoutEffect(() => {
    if (part === null) return undefined;
    const place = () => {
      const big = enlarged();
      const cards = room.current?.querySelector<HTMLElement>('.rk-choices');
      const name = room.current?.querySelector(`[data-part="${part}"] button`);
      const bar = room.current?.querySelector('.rk-bottom');
      if (!cards || !name || !bar) return;
      cards.dataset['tank'] = size;
      const at = name.getBoundingClientRect();
      const lowest = bar.getBoundingClientRect().top / big - 12 - cards.offsetHeight;
      const wish = (at.top + at.height / 2) / big - cards.offsetHeight * 0.4;
      cards.style.setProperty(
        '--top',
        `${String(Math.round(Math.max(84, Math.min(lowest, wish))))}px`,
      );
    };
    place();
    // Once more when the rocket has found its new size.
    const timer = setTimeout(place, 700);
    window.addEventListener('resize', place);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', place);
    };
  }, [room, part, size]);
}

export default RocketWorkshop;
