import { useEffect, useRef } from 'react';
import { rocketDeltaV } from '../sim/burn.ts';
import { altitude, orbitShape } from '../sim/elements.ts';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { countdown, km, kmPerSecond, metresPerSecond } from './format.ts';

const ROWS = ['altitude', 'speed', 'highest', 'lowest', 'deltaV', 'next'] as const;
type Row = (typeof ROWS)[number];
/** A phone only has room for the three that Mission 1 is about. */
const ON_PHONE = new Set<Row>(['altitude', 'highest', 'lowest']);

/** Six numbers. They are written straight into the page about ten times a second. */
export function Telemetry() {
  const cells = useRef<Partial<Record<Row, HTMLElement | null>>>({});

  useEffect(() => {
    const update = () => {
      for (const [row, text] of Object.entries(read())) {
        const cell = cells.current[row as Row];
        if (cell && cell.textContent !== text) cell.textContent = text;
      }
    };
    update();
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, []);

  return (
    <dl
      aria-label={en.telemetry.label}
      className="grid grid-cols-3 gap-x-4 gap-y-2 md:flex md:flex-col md:gap-3"
    >
      {ROWS.map((row) => (
        <div key={row} className={ON_PHONE.has(row) ? '' : 'hidden md:block'}>
          <dt className="text-xs text-muted">{en.telemetry[row]}</dt>
          <dd className="font-mono text-sm tabular-nums md:text-base">
            <span
              ref={(element) => {
                cells.current[row] = element;
              }}
              data-testid={`telemetry-${row}`}
            />
            <Planned row={row} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** While planning, the numbers that the plan changes show what they will become. */
function Planned({ row }: { row: Row }) {
  const text = useFlight(({ phase, burns, correcting, planned, plannedOutcome }) => {
    if ((phase !== 'planning' && !correcting) || !burns.some(({ push }) => push !== 0)) return null;
    if (row === 'highest') return km(plannedOutcome.highest);
    if (row === 'lowest') return km(plannedOutcome.lowest);
    if (row === 'deltaV') return metresPerSecond(deltaVLeft(planned.propellantLeft));
    return null;
  });
  if (!text) return null;
  return (
    <span className="block whitespace-nowrap text-plan md:inline">
      <span aria-hidden="true"> {en.telemetry.arrow} </span>
      <span className="sr-only"> {en.telemetry.planned} </span>
      {text}
    </span>
  );
}

function deltaVLeft(propellant: number): number {
  const { craft } = useFlight.getState().setup;
  return rocketDeltaV(craft.isp, craft.dryMass + propellant, craft.dryMass);
}

function read(): Record<Row, string> {
  const { planned, flown } = useFlight.getState();
  const trajectory = flown ?? planned;
  const { state, propellant } = stateAt(trajectory, clock.t);
  const shape = orbitShape(state);
  const event = trajectory.events.find((candidate) => candidate.t > clock.t);
  const next =
    event ?? (trajectory.end.t > clock.t ? { kind: 'lap' as const, t: trajectory.end.t } : null);
  return {
    altitude: km(altitude(state)),
    speed: kmPerSecond(Math.hypot(state.vx, state.vy)),
    highest: km(shape.highest),
    lowest: km(shape.lowest),
    deltaV: metresPerSecond(deltaVLeft(propellant)),
    next: next ? `${en.events[next.kind]} ${countdown(next.t - clock.t)}` : '–',
  };
}
