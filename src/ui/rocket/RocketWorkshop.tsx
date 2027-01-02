import { Tip } from '../agency/Tip.tsx';
import { CREW_JOBS } from '../../data/company/capsules.ts';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { halfOfJob } from '../../data/company/europa.ts';
import { kindOfJob } from '../../data/company/mars.ts';
import { ABOVE_STATIONS, ROCKET_GOALS, SPACE } from '../../data/company/rockets.ts';
import {
  billOf,
  buildRocket,
  buildingDays,
  meansOf,
  saveRocketDraft,
  taskOf,
} from '../../game/company/rocket/agency.ts';
import type { Company } from '../../game/company/state.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { sellingRocket } from '../../game/company/rocket/seats.ts';
import {
  additions,
  drawingLike,
  drawingOf,
  freshRocketName,
  glanceAtRocket,
  isTooMuch,
  madeForOrbit,
  readyFor,
  tooHeavy,
} from '../../game/company/rocket/workshop.ts';
import type { RocketLook } from '../../game/company/rocket/workshop.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import type { RocketDesign } from '../../render/rocket/design.ts';
import { designOf } from '../../render/rocket/fromPlan.ts';
import type { PointName, RocketHall } from '../../render/rocket/hall/RocketHall.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import type { Livery } from '../../render/rocket/looks.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { useLand } from '../../state/landStore.ts';
import { refusalText } from '../../text/agency.ts';
import { rocketRefusal, rocketText as text } from '../../text/rocket.ts';
import { seatsText } from '../../text/seats.ts';
import { type StageUse, canComeBack, stagesFor } from '../../game/company/rocket/again.ts';
import { kg, km, price } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { enlarged } from '../land/scale.ts';
import { Says } from '../workshop/pieces.tsx';
import { Corner } from '../workshop/WorkshopScreen.tsx';
import { Back } from './Back.tsx';
import { EnlargeHall, growingHall, InHall } from './Building.tsx';
import { Climb } from './Climb.tsx';
import { Drawings } from './Drawings.tsx';
import { Orbit } from './Orbit.tsx';
import { PartChoices, nextRockets } from './Parts.tsx';
import { Purposes } from './Purposes.tsx';
import { Seats } from './Seats.tsx';
import { Tags } from './Tags.tsx';
import type { Choice } from './Tags.tsx';
import { openHall } from './openHall.ts';
import { useChance, useRocketLook } from './useRocketLook.ts';
import './rocket.css';

const CapsulePlace = lazy(() => import('./CapsulePlace.tsx'));

const nothing = () => undefined;

/** The rocket as the hall shows it, with a load under its shell. */
const inHall = (
  plan: RocketPlan,
  livery: Livery,
  used = false,
  job: string | null = null,
): RocketDesign => {
  const design = { ...designOf(plan, livery), ...(used && { soot: 1 }) };
  // People sit in a capsule, and that has no nose around it.
  if (job !== null && job in CREW_JOBS) return { ...design, nose: { kind: 'capsule' } };
  return design.nose.kind === 'fairing'
    ? { ...design, nose: { ...design.nose, load: true } }
    : design;
};

/**
 * The hall where the player builds an own rocket. It opens on the screen `rocket`. While a rocket
 * for an orbit is in there, strangers come and ask for a seat.
 */
export function RocketWorkshop() {
  const [round, setRound] = useState(0);
  return <Door key={round} onRetry={() => setRound(round + 1)} />;
}

/** The capsule of a job with people that nobody has built yet. It is what the player comes for. */
const newCapsule = (company: Company): boolean => {
  const { job } = drawingOf(company, text.names);
  return !company.capsule && !hangarOf(company).rocket && job !== null && job in CREW_JOBS;
};

function Door({ onRetry }: { onRetry: () => void }) {
  const company = useCompany();
  const [capsule, setCapsule] = useState(() => newCapsule(company));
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
  const [drawing, setDrawing] = useState(() => sellingRocket(company) === null);
  if (state && capsule) {
    const { job, plan } = drawingOf(company, text.names);
    if (job !== null)
      return (
        <Suspense fallback={<div className="rk-opening" />}>
          <CapsulePlace job={job} plan={plan} onDone={() => setCapsule(false)} />
        </Suspense>
      );
  }
  if (state)
    return drawing || !sellingRocket(company) ? (
      <Table {...state} onSell={() => setDrawing(false)} onCapsule={() => setCapsule(true)} />
    ) : (
      <Seats {...state} onBoard={() => setDrawing(true)} />
    );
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

const isOrbit = (company: Parameters<typeof taskOf>[0], job: string | null) =>
  ROCKET_GOALS[taskOf(company, job).goal].kind === 'orbit';

/** What the player can open for a part that Toni means. */
function choiceOf({ look, at }: RocketLook, { stages }: RocketPlan): Choice | null {
  if (look === null) return null;
  if (look === 'stage') return 'add';
  if (look === 'tank' || look === 'engine')
    return stages.length > 1 ? `stage-${at + 1}` : `${look}-1`;
  return look;
}

function Table({
  stage,
  hall,
  onSell,
  onCapsule,
}: {
  stage: LandStage;
  hall: RocketHall;
  /** To the strangers who want a seat on the rocket in the hall. */
  onSell: () => void;
  /** To the capsule for people that this rocket carries. */
  onCapsule: () => void;
}) {
  const company = useCompany();
  const why = useAgency((s) => s.why);
  // No day passes in here, so everything that the rocket depends on stays as it was at the door.
  const [now] = useState(company);
  const [drawing, setDrawing] = useState(() => drawingOf(now, text.names));
  const { name, plan, job } = drawing;
  const { look, sure, task } = useRocketLook(now, plan, job);
  const [wish, setWish] = useState<StageUse>('new');
  // Whoever changes the first stage needs a new one.
  const use = wish !== 'new' && stagesFor(now, plan).length > 0 ? wish : 'new';
  const chance = useChance(now, plan, job, look, use);
  const orbit = ROCKET_GOALS[task.goal].kind === 'orbit';
  const target = kindOfJob(job);
  // The asteroid is close enough to be reached without a swing.
  const toMars = target !== null && target !== 'asteroid';
  const more = useMemo(
    () => additions(now, plan, task).some(({ key }) => key !== 'fins'),
    [now, plan, task],
  );
  const [part, setPart] = useState<Choice | null>(null);
  // Nobody has to invent a rocket for an orbit out of nothing.
  const [papers, setPapers] = useState(() => orbit && !madeForOrbit(plan));
  const { problem, fix, flight } = look;
  const hangar = hangarOf(company);
  // At first Toni only shows where to look. The finished answer comes to whoever has seen a rocket
  // fail, or has tried two things in vain.
  const [tries, setTries] = useState(0);
  const [failedOnce] = useState(() => hangar.reports.some(({ success }) => !success));
  const answers = fix !== null && (failedOnce || tries >= 2);
  const wanted = choiceOf(look, plan);
  const calls = answers || part === wanted ? null : wanted;

  const change = useCallback(
    (next: RocketPlan, at?: Choice) => {
      play('grab');
      setDrawing((old) => ({ ...old, plan: next }));
      const number = Number(/\d+$/.exec(at ?? '')?.[0] ?? 1);
      // A stage that has just been taken off has no panel any more.
      if (number > next.stages.length || (at?.startsWith('stage') && next.stages.length === 1))
        setPart(null);
      else if (at) setPart(at);
      else setPart((old) => (old === 'add' || old === 'boosters' ? null : old));
      setTries((old) => (glanceAtRocket(now, next, task).problem ? old + 1 : 0));
    },
    [now, task],
  );
  /** A rocket that goes straight up and one for an orbit wait side by side in the drawer. */
  const drawer = useRef<{ up?: RocketPlan; round?: RocketPlan }>({});
  const choose = (next: string | null) => {
    if (next === job) return;
    play('tap');
    drawer.current[orbit ? 'round' : 'up'] = plan;
    const round = isOrbit(now, next);
    const kept = round === orbit ? plan : drawer.current[round ? 'round' : 'up'];
    const ready = readyFor(now, kept ?? plan, taskOf(now, next));
    setDrawing((old) => ({ ...old, job: next, plan: ready }));
    setTries(0);
    if (round !== orbit) setPart(null);
    setPapers(round && !madeForOrbit(ready));
  };
  const forPeople = job !== null && job in CREW_JOBS && !hangar.rocket;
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
      hall.show(inHall(plan, livery, use !== 'new', job));
      return undefined;
    }
    // The parts come in when the picture has faded in.
    const timer = setTimeout(() => {
      shown.current = true;
      hall.show(inHall(plan, livery, use !== 'new', job), 'first');
    }, 480);
    return () => clearTimeout(timer);
  }, [hall, plan, livery, use, job]);
  // One that has been in space stands behind the new rocket, unless it is the first stage of it.
  const spare = (now.hangar?.stages ?? []).findLast(
    (one) => use === 'new' || one.id !== stagesFor(now, plan)[0]?.id,
  );
  useEffect(() => {
    // The nose is part of every drawing, but nobody sees it here.
    const back = { kept: 0, places: [] };
    const alone = { nose: 'test-nose', fins: false, booster: null, back };
    hall.park(spare ? designOf({ ...alone, stages: [spare.stage] }, livery) : null);
  }, [hall, spare, livery]);
  useEffect(() => {
    const real = (choice: Choice | null): PointName | null => (choice === 'add' ? null : choice);
    hall.choose(real(part));
    hall.tell({ wished: !plan.fins && (part === 'fins' || problem?.change === 'add-fins') });
    hall.call(real(calls));
  }, [hall, part, plan.fins, problem, calls]);
  // What the open cards offer is made while the player looks at them.
  useEffect(() => {
    const timer = setTimeout(
      () =>
        hall.prepare(
          nextRockets({ company: now, task, plan }, part).map((one) =>
            inHall(one, livery, false, job),
          ),
        ),
      300,
    );
    return () => clearTimeout(timer);
  }, [hall, now, task, plan, part, livery, job]);
  const several = plan.stages.length > 1;
  useEffect(() => {
    hall.tell({
      onSeat: () => play('snap'),
      onPick: (picked) => {
        play('tap');
        const next =
          picked !== null && several && /^(tank|engine)/.test(picked)
            ? (picked.replace(/^[a-z]+/, 'stage') as PointName)
            : picked;
        setPart((old) => (old === next ? null : next));
      },
    });
    return () => hall.tell({ onSeat: nothing, onPick: nothing });
  }, [hall, several]);
  useEffect(() => {
    // Escape closes the part first, lets go of the name second, and only then leaves the hall.
    const press = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const field = event.target instanceof HTMLInputElement ? event.target : null;
      if (part === null && !field && !papers) return;
      event.stopImmediatePropagation();
      if (papers) setPapers(false);
      else if (part === null) field?.blur();
      else setPart(null);
    };
    window.addEventListener('keydown', press, true);
    return () => window.removeEventListener('keydown', press, true);
  }, [part, papers]);

  const room = useRef<HTMLDivElement>(null);
  useRoom(room, hall);
  const drawn = useDrawn(hall);
  useBeside(room, part, plan);

  const { total: cost, advance } = billOf(now, plan, job, use);
  const poor = company.money + advance < cost;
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
    if (!able || !doIt(buildRocket(name.trim() || suggested, plan, job, use))) shake(bar.current);
    // Whoever wants a seat has seen the light in the hall and comes in at once.
    else if (sells()) onSell();
    else open(null);
  };
  const rename = () => {
    const used = new Set([...hangar.reports.map((one) => one.name), name]);
    const at = text.names.indexOf(name) + 1;
    const others = [...text.names.slice(at), ...text.names.slice(0, at)];
    setDrawing((old) => ({ ...old, name: freshRocketName(others, used) }));
  };
  const { height, payload } = task;
  const tooHeavyNow = problem?.problem === 'hall-too-small' || problem?.problem === 'pad-too-small';
  const heavy = tooHeavyNow ? tooHeavy(now, plan, payload) : null;
  const tooHeavyIn = heavy?.by === 'hall';
  const growing = tooHeavyIn ? growingHall(company) : null;
  const enlarges = growing !== null && growing.opens === null;
  const FixButton = enlarges && growing.wise ? SideButton : MainButton;
  // Whoever builds this has been told that it will not do what it is for.
  const hopeless = problem !== null && flight !== null && !flight.delivered;
  const tooLow = problem !== null && flight !== null && flight.highest < height;
  const useless = hopeless || tooLow;
  const risky = !useless && chance?.state === 'bad' && !chance.none;
  const tooMuch = orbit && risky && isTooMuch(plan, look.carries, task);
  const Build = problem || tooMuch ? SideButton : MainButton;

  let says: string;
  let mood: 'happy' | 'worried' | 'calm' = 'happy';
  if (why) [says, mood] = [rocketRefusal(why) ?? refusalText(why), 'worried'];
  else if (papers) [says, mood] = [text.says.drawings, 'calm'];
  else if (problem) {
    says = heavy
      ? tooHeavyIn
        ? text.says.crane(kg(look.numbers.dryMass), kg(meansOf(now).hall))
        : text.says.pad(kg(look.numbers.mass), kg(heavy.most))
      : ((answers ? undefined : text.hints[problem.problem]) ??
        text.problems[problem.problem] ??
        '');
    if (growing?.opens) says += ` ${text.hall.opens(growing.opens)}.`;
    mood = 'worried';
  } else if (busy) [says, mood] = [text.says.next, 'calm'];
  else if (poor) [says, mood] = [text.short(price(cost), price(company.money)), 'worried'];
  else if (orbit) {
    const free = Math.floor(look.carries) - Math.ceil(payload);
    says = tooMuch
      ? text.says.tooMuch
      : risky
        ? text.says.poor
        : toMars
          ? text.says.mars
          : halfOfJob(job)
            ? text.says.europa
            : free >= 20
              ? text.says.orbit
              : text.says.orbitFull;
    if (risky) mood = 'worried';
  } else if (height > 0) says = text.says.job;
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
    <div ref={room} className="ws rk" data-drawn={drawn}>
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
        <Purposes company={now} job={job} onChoose={choose} />
        <div hidden={papers}>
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
        </div>
        {orbit && !papers && canComeBack(now) && plan.stages.length > 1 && !plan.booster && (
          <Back
            company={now}
            plan={plan}
            task={task}
            job={job}
            use={use}
            onUse={setWish}
            onFit={(next) => {
              if (!next.back !== !plan.back) play('tap');
              setDrawing((old) => ({ ...old, plan: next }));
            }}
          />
        )}
        {forPeople && !papers && (
          <button
            type="button"
            className="rk-quiet"
            onClick={() => {
              doIt(saveRocketDraft(drawing));
              onCapsule();
            }}
          >
            {text.capsule}
          </button>
        )}
        {busy && sellingRocket(company) && !papers && (
          <button type="button" className="rk-quiet" onClick={onSell}>
            {seatsText.back}
          </button>
        )}
        {orbit && !papers && (
          <button
            type="button"
            className="rk-quiet"
            onClick={() => {
              setPart(null);
              setPapers(true);
            }}
          >
            {text.drawings.open}
          </button>
        )}
      </section>
      <Corner />
      <Tip about="rocket" floats />
      {orbit ? (
        <Orbit
          plan={plan}
          task={task}
          look={look}
          dream={flight !== null && blocked !== null}
          waits={papers}
          mars={toMars}
          strangers={
            !task.capsule &&
            now.hangar !== undefined &&
            now.hangar.orbits > 0 &&
            task.goal !== 'transfer'
          }
        />
      ) : (
        <Climb
          peak={flight ? flight.highest : null}
          fallen={flight?.end === 'tipped-over' || flight?.end === 'no-liftoff'}
          broken={flight?.end === 'broke-up'}
          dream={flight !== null && blocked !== null}
          wanted={height}
          best={hangar.highest}
          plan={plan}
        />
      )}
      {!papers && (
        <Tags
          hall={hall}
          plan={plan}
          more={more}
          capsule={job !== null && job in CREW_JOBS}
          chosen={part}
          calls={calls}
          onChoose={(key) => setPart(part === key ? null : key)}
        />
      )}
      {papers && (
        <Drawings
          company={now}
          task={task}
          job={job}
          onTake={(next) => {
            setPapers(false);
            change(next);
            setTries(0);
          }}
          onClose={() => setPapers(false)}
        />
      )}
      {part && !papers && (
        <PartChoices
          key={part}
          company={now}
          choice={part}
          task={task}
          plan={plan}
          onChange={change}
        />
      )}
      <div className="ws-bottom rk-bottom">
        <div ref={bar} className="rk-bar land-sheet">
          <Says mood={mood} bad={mood === 'worried' && !risky}>
            {says}
          </Says>
          {fix && answers && !papers && (
            <FixButton onClick={() => change(fix)}>
              {fixText(plan, fix, drawingLike(now, fix, task))}
            </FixButton>
          )}
          {orbit && problem && !heavy && !fix && sure && !papers && (
            <SideButton onClick={() => setPapers(true)}>{text.drawings.open}</SideButton>
          )}
          {growing && growing.opens === null && <EnlargeHall {...growing} />}
          {papers ? null : busy ? (
            <InHall company={company} rocket={busy} />
          ) : (
            <div className="rk-build">
              {able ? (
                <Build onClick={build}>{useless ? text.anyway : text.build(price(cost))}</Build>
              ) : (
                <button type="button" className="rk-no" aria-disabled="true" onClick={build}>
                  {text.build(price(cost))}
                </button>
              )}
              <p data-bad={(able && useless) || undefined}>
                {!able
                  ? cannot
                  : useless
                    ? text.hopeless[job === null ? 'test' : 'job'](price(cost))
                    : text.days(buildingDays(now, plan, job, use))}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const sells = (): boolean => {
  const { company } = useAgency.getState();
  return company !== null && sellingRocket(company) !== null;
};

/** The reason stays where it is and shakes its head. */
function shake(bar: HTMLElement | null): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const way = [0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${String(x)}px)` }));
  for (const one of bar?.querySelectorAll('.ws-says p, .rk-build:last-child p') ?? [])
    one.animate(way, { duration: 380, easing: 'ease-out' });
}

const differences = (a: RocketPlan, b: RocketPlan): number =>
  Math.abs(a.stages.length - b.stages.length) +
  a.stages.filter((one, i) => b.stages[i] && JSON.stringify(one) !== JSON.stringify(b.stages[i]))
    .length +
  Number(a.fins !== b.fins) +
  Number(a.nose !== b.nose) +
  Number(JSON.stringify(a.booster) !== JSON.stringify(b.booster));

/** What the fixing button does, read from the difference between the two rockets. */
function fixText(plan: RocketPlan, fix: RocketPlan, drawn: string | null): string {
  const words = text.fix;
  // More than one thing is different, so it is one of the finished drawings.
  const name = drawn === null ? undefined : text.drawings.names[drawn]?.name;
  if (name !== undefined && differences(plan, fix) > 1) return words.drawing(name);
  if (plan.stages.length !== fix.stages.length)
    return plan.stages.length < fix.stages.length ? words.stage : words.lessStage;
  if (plan.fins !== fix.fins) return words.fins;
  const at = fix.stages.findIndex(
    (one, i) => JSON.stringify(one) !== JSON.stringify(plan.stages[i]),
  );
  const [old, next] = [plan.stages[at], fix.stages[at]];
  if (!old || !next) {
    if (plan.nose !== fix.nose) return text.changes['use-fairing'] ?? '';
    return fix.booster ? words.boosters(fix.booster.count) : words.noBoosters;
  }
  const several = plan.stages.length > 1;
  const said = (change: string) =>
    several ? words.at(at + 1, change.charAt(0).toLowerCase() + change.slice(1)) : change;
  const { things } = words;
  const strap = JSON.stringify(plan.booster) !== JSON.stringify(fix.booster);
  // Every real change has its name, so that nobody gets a larger rocket than the button says.
  const parts = [
    ...(old.engine !== next.engine || old.count !== next.count
      ? [things.engines(next.count, text.engines[next.engine] ?? '')]
      : []),
    ...(old.width !== next.width
      ? [things.wide(things.width[next.width], next.tank)]
      : old.tank !== next.tank
        ? [things.tank(next.tank)]
        : []),
    ...(strap ? [things.boosters(fix.booster?.count ?? 0)] : []),
  ];
  if (parts.length > 1) return said(words.use(parts));
  if (old.width !== next.width)
    return said(old.width === 'wide' || next.width === 'slim' ? words.slimmer : words.wider);
  if (old.engine !== next.engine)
    return said(words.engine(next.count, text.engines[next.engine] ?? ''));
  if (old.count === next.count)
    return several ? words.at(at + 1, words.longTank(next.tank)) : words.tank(next.tank);
  return said(words.engines(next.count));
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

/** Whether the hall is on the screen. Names and panels wait for it, because they belong to its parts. */
function useDrawn(hall: RocketHall): boolean {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const [first, began] = [hall.pictures, performance.now()];
    const timer = setInterval(() => {
      const stands = hall.on && !useLand.getState().dark && hall.pictures > first + 2;
      // Whatever happens to the picture, nobody is left without a page.
      if (!stands && performance.now() - began < 12000) return;
      clearInterval(timer);
      setDrawn(true);
    }, 60);
    return () => clearInterval(timer);
  }, [hall]);
  return drawn;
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
  part: Choice | null,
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
