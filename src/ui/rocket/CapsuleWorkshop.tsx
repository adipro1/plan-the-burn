import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CAPSULE, CREW_JOBS, ESCAPE_TEST, HULLS, type Seats } from '../../data/company/capsules.ts';
import {
  type CapsuleDesign,
  capsuleFor,
  capsuleMass,
  capsuleOf,
  capsuleWeights,
  chanceHome,
  riskOf,
  saveCapsule,
  shieldUse,
  warningsOf,
} from '../../game/company/rocket/capsule.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { CapsuleRoom } from '../../render/land/own/crew/CapsuleRoom.ts';
import { doIt, useAgency } from '../../state/agencyStore.ts';
import { crewText } from '../../text/crewFlight.ts';
import { Face } from '../agency/Face.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { kg, price } from '../format.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { GOOD_CHANCE, POOR_CHANCE } from '../workshop/pieces.tsx';
import { openCapsule } from './openCapsule.ts';
import './capsule.css';

const text = crewText.capsule;

export interface CapsuleWorkshopProps {
  /** Key of the job that it is built for. It says how many seats and days are needed. */
  readonly job?: string;
  /** kg that the rocket below can lift, if there is one. */
  readonly carries?: number;
  /** 0 to 1: that this rocket does what it should. */
  readonly rocket?: number;
  /** The capsule is as the player wants it. */
  readonly onDone: () => void;
  /** Fires the escape rocket on the pad. Without it the test is not offered. */
  readonly onTry?: () => void;
}

/** Where the crew capsule is put together, in the rocket hall. */
export default function CapsuleWorkshop(props: CapsuleWorkshopProps) {
  const [open, setOpen] = useState<{ stage: LandStage; room: CapsuleRoom } | null>(null);
  const [failed, setFailed] = useState(false);
  const company = useCompany();
  const [first] = useState(company);
  const failedNow = props.onDone;
  useEffect(() => {
    let wanted = true;
    openCapsule(first).then(
      (made) => wanted && setOpen(made),
      (error: unknown) => {
        console.error(error);
        if (wanted) setFailed(true);
      },
    );
    return () => {
      wanted = false;
    };
  }, [first]);
  useEffect(() => {
    if (failed) failedNow();
  }, [failed, failedNow]);
  if (!open)
    return (
      <div className="rk-opening">
        <span className="rk-wait" />
      </div>
    );
  return <Bench {...props} {...open} />;
}

function Bench({
  job,
  carries,
  rocket = 0.9,
  onDone,
  onTry,
  stage,
  room,
}: CapsuleWorkshopProps & { stage: LandStage; room: CapsuleRoom }) {
  const company = useCompany();
  const why = useAgency((s) => s.why);
  const state = capsuleOf(company);
  const needs = CREW_JOBS[job ?? ''];
  const [design, setDesign] = useState<CapsuleDesign>(
    () => capsuleFor(company, job ?? null) ?? state.design,
  );
  const [inside, setInside] = useState(false);
  const days = needs?.days ?? 1;
  const weights = useMemo(() => capsuleWeights(design), [design]);
  const mass = capsuleMass(design);
  const risk = useMemo(() => riskOf({ ...state, design }, days), [state, design, days]);
  const share = chanceHome(risk, rocket);
  const heavy = carries !== undefined && mass > carries;

  const change = useCallback((next: Partial<CapsuleDesign>) => {
    play('grab');
    setDesign((old) => ({ ...old, ...next }));
  }, []);

  useLayoutEffect(() => {
    stage.goToWorkshop(true, room);
    return () => stage.goToWorkshop(false);
  }, [stage, room]);
  useEffect(() => room.show(design), [room, design]);
  useEffect(() => room.open(inside), [room, inside]);
  useEffect(() => {
    const forget = room.hear({
      seat: () => play('snap'),
      tap: () => {
        play('tap');
        setInside((old) => !old);
      },
    });
    return () => {
      forget();
      room.open(false);
    };
  }, [room]);
  // Whatever stands there is kept, also when the player just leaves.
  const latest = useRef(design);
  useEffect(() => {
    latest.current = design;
    const timer = setTimeout(() => doIt(saveCapsule(design)), 250);
    return () => clearTimeout(timer);
  }, [design]);
  useEffect(() => () => void doIt(saveCapsule(latest.current)), []);

  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = page.current;
    if (!element) return undefined;
    const box = (name: string) => element.querySelector(name)?.getBoundingClientRect();
    const measure = () =>
      room.cover({
        left: box('.cap-facts')?.right ?? 0,
        right: innerWidth - (box('.cap-parts')?.left ?? innerWidth),
        top: 8,
        below: innerHeight - (box('.rk-bottom')?.top ?? innerHeight),
      });
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    for (const one of element.querySelectorAll('section')) watcher.observe(one);
    measure();
    return () => watcher.disconnect();
  }, [room]);

  const tried = state.escape.includes(design.seats);
  const flown = state.dummy.includes(design.seats);
  const [warning] = warningsOf(risk, []).filter(
    // What only a test can answer is no fault of the drawing.
    (key) => key !== 'no-dummy' && key !== 'no-escape-test',
  );
  const says = why
    ? undefined
    : heavy
      ? text.says.heavy
      : warning
        ? crewText.warnings[warning]
        : flown && tried
          ? text.says.tried
          : flown
            ? text.says.good
            : text.says.dummy;
  const mood = heavy || warning ? 'worried' : 'happy';
  const worn = shieldUse(design).half;
  const tests = design.escape && !tried && onTry;
  return (
    <div ref={page} className="ws rk cap">
      <section className="cap-facts land-sheet" aria-live="polite">
        <h1 className="title">{text.title}</h1>
        <p className="cap-chance" data-state={stateOf(share)}>
          <span>{text.home}</span>
          <strong>{text.chance(share)}</strong>
          <i>
            <b style={{ width: `${String(share * 100)}%` }} />
          </i>
        </p>
        <p className="cap-chance cap-weight" data-state={heavy ? 'bad' : 'plain'}>
          <span>{text.weight}</span>
          <strong>{kg(mass)}</strong>
          {carries !== undefined && (
            <>
              <i>
                <b style={{ width: `${String(Math.min(1, mass / carries) * 100)}%` }} />
              </i>
              <small>{heavy ? text.heavy : text.carries(kg(Math.floor(carries)))}</small>
            </>
          )}
        </p>
        <ul className="cap-tests">
          <li data-done={flown || undefined}>
            <Tick done={flown} />
            {flown ? text.trying.dummy : text.trying.noDummy}
          </li>
          {design.escape && (
            <li data-done={tried || undefined}>
              <Tick done={tried} />
              {tried ? text.trying.done : crewText.warnings['no-escape-test']}
            </li>
          )}
        </ul>
      </section>

      <section className="cap-parts land-sheet">
        <fieldset className="cap-seats">
          <legend className="sr-only">{text.seatsName}</legend>
          {([1, 3] as const).map((seats) => (
            <label key={seats}>
              <input
                type="radio"
                name="seats"
                checked={design.seats === seats}
                onChange={() => change({ seats })}
              />
              <Couches count={seats} />
              <span>{text.seats[seats]}</span>
            </label>
          ))}
        </fieldset>

        <Row name={text.air} says={text.days(design.air)} mass={weights.air}>
          <fieldset className="cap-bottles" aria-label={text.air}>
            {Array.from({ length: CAPSULE.air.most }, (_, i) => (
              <button
                key={i}
                type="button"
                data-silent
                data-on={i < design.air || undefined}
                data-needed={i < days || undefined}
                aria-label={text.days(i + 1)}
                aria-pressed={design.air === i + 1}
                onClick={() => change({ air: i + 1 })}
              />
            ))}
          </fieldset>
        </Row>

        <Row name={text.shield} says={text.thick(design.shield)} mass={weights.shield}>
          <div className="cap-shield">
            <input
              type="range"
              min={CAPSULE.shield.least}
              max={CAPSULE.shield.most}
              step={CAPSULE.shield.step}
              value={design.shield}
              aria-label={text.shield}
              style={
                {
                  '--thick': `${String(5 + (design.shield / CAPSULE.shield.most) * 25)}px`,
                  '--worn': `${String(Math.min(1, worn) * 100)}%`,
                } as React.CSSProperties
              }
              onChange={(event) => change({ shield: Number(event.target.value) })}
            />
          </div>
        </Row>

        <Switch
          name={text.escape}
          on={design.escape}
          mass={HULLS[design.seats].escape}
          onChange={(escape) => change({ escape })}
        >
          <path d="M12 2c2 2 2.500 4 2.500 6v3h-5V8c0-2 .5-4 2.500-6zM9.500 11L7 21M14.500 11L17 21M8.700 14.500h6.600M7.700 18.300h8.600M9 11l6 4M15 11l-6 4" />
        </Switch>
        <Switch
          name={text.spare}
          on={design.spare}
          mass={HULLS[design.seats].spare.mass}
          onChange={(spare) => change({ spare })}
        >
          <path d="M3 11a9 8 0 0118 0q-2.250-2-4.500 0-2.250-2-4.500 0-2.250-2-4.500 0Q5.250 9 3 11zM3 11l9 10 9-10M12 11v10" />
        </Switch>

        <Row name={text.windows} says="" mass={weights.windows}>
          <fieldset className="cap-panes" aria-label={text.windows}>
            {CAPSULE.windows.map((count) => (
              <button
                key={count}
                type="button"
                data-silent
                data-on={count <= design.windows || undefined}
                aria-label={`${text.windows}: ${String(count)}`}
                aria-pressed={design.windows === count}
                onClick={() => change({ windows: count })}
              />
            ))}
          </fieldset>
        </Row>
      </section>

      <div className="cap-look">
        <SideButton onClick={() => setInside(!inside)}>
          {inside ? text.close : text.open}
        </SideButton>
      </div>

      <div className="ws-bottom rk-bottom">
        <div className="rk-bar land-sheet">
          <div
            className="ws-says"
            data-bad={mood === 'worried' ? '' : undefined}
            aria-live="polite"
          >
            <span className="ws-face">
              <Face portrait="toni" mood={mood} />
            </span>
            <p>{says}</p>
          </div>
          {tests && (
            <SideButton
              onClick={() => {
                doIt(saveCapsule(design));
                onTry();
              }}
            >
              {`${text.trying.title}, ${price(ESCAPE_TEST.cost)}`}
            </SideButton>
          )}
          <MainButton onClick={onDone} disabled={heavy}>
            {text.done}
          </MainButton>
        </div>
      </div>
    </div>
  );
}

const stateOf = (share: number) =>
  share < POOR_CHANCE ? 'bad' : share < GOOD_CHANCE ? 'open' : 'good';

const Tick = ({ done }: { done: boolean }) => (
  <svg viewBox="0 0 24 24" className="ws-sign size-5" aria-hidden="true">
    <path d={done ? 'M5 13l4 4L19 7' : 'M12 5v9M12 18v.5'} />
  </svg>
);

/** People on their backs, as they lie in there. */
function Couches({ count }: { count: Seats }) {
  return (
    <svg viewBox={`0 0 ${String(count * 26)} 26`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${String(i * 26)} 0)`}>
          <circle cx="13" cy="8" r="5" />
          <path d="M4 25c0-7 4-10 9-10s9 3 9 10z" />
        </g>
      ))}
    </svg>
  );
}

function Row({
  name,
  says,
  mass,
  children,
}: {
  name: string;
  says: string;
  mass: number;
  children: React.ReactNode;
}) {
  return (
    <div className="cap-row">
      <p>
        <b>{name}</b>
        <span>{says}</span>
        <em>{kg(Math.round(mass))}</em>
      </p>
      {children}
    </div>
  );
}

function Switch({
  name,
  on,
  mass,
  onChange,
  children,
}: {
  name: string;
  on: boolean;
  mass: number;
  onChange: (on: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="cap-switch"
      data-silent
      onClick={() => onChange(!on)}
    >
      <svg viewBox="0 0 24 24" className="ws-sign" aria-hidden="true">
        {children}
      </svg>
      <span>
        <b>{name}</b>
        <small>{on ? text.on : text.off}</small>
      </span>
      <em>{kg(mass)}</em>
      <i />
    </button>
  );
}
