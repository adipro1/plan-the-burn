import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flightOfReport } from '../../game/company/rocket/agency.ts';
import { goalOf } from '../../game/company/rocket/design.ts';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { failuresOf, filmOf } from '../../render/land/own/orbitPlan.ts';
import { EDGE } from '../../render/land/own/schedule.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import { ownFlightText as text } from '../../text/own-flight.ts';
import { SideButton } from '../MainButton.tsx';
import { climbed, countdown, kmPerHour } from '../format.ts';
import { OwnWay } from './OwnWay.tsx';

/** The words of a flight that went another way than planned, by the name of the view. */
function wordsOf(report: RocketReport): Readonly<Record<string, string>> {
  const flight = flightOfReport(report);
  const goal = goalOf(report.goal);
  const failures = failuresOf(flight);
  const [first] = failures;
  const { instead } = text;
  // A crew capsule has no cover that opens, but a small rocket that nobody has needed.
  const manned = report.capsule && {
    shell: report.capsule.escape ? instead.tower : '',
    loss: (report.crew ?? []).length > 0 ? instead.people : instead.dummy,
  };
  const stopped = failures.filter(
    ({ kind, stage }) => kind === 'engine-stop' && stage === first?.stage,
  );
  const engines = report.plan.stages[first?.stage ?? 0]?.count ?? 1;
  const proud =
    first?.kind === 'weak-engine' ? instead.weak : instead.proud(engines - stopped.length);
  if (goal.kind === 'height') return { proud, ...manned };
  const { why } = filmOf(flight, goal);
  const reason = why ? (text.why[why] ?? '') : '';
  return {
    cutoff: instead.cutoff,
    fall: instead.fall,
    proud,
    stray: flight.end === 'orbit' ? instead.shut : instead.stray,
    loss: flight.events.some(({ kind }) => kind === 'burns-up')
      ? instead.end
      : (text.captions['loss'] ?? ''),
    ...manned,
    ...(why === 'drift' && { dry: instead.drift }),
    ...(reason && { again: reason, why: reason }),
  };
}

/** km. From here on the sky gets dark. */
const THIN = 10;
/** s until the cloth is full of air. */
const UNFOLDS = 0.6;

/** Height and speed of an own rocket, straight from its calculated flight, without React. */
export function OwnNumbers({ stage }: { stage: LandStage }) {
  const clock = useRef<HTMLSpanElement>(null);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const [beat, setBeat] = useState('count');
  /** Everything is said once. A view that goes on after another one says nothing new. */
  const [said, setSaid] = useState<{ readonly at: string; readonly before: readonly string[] }>({
    at: 'count',
    before: [],
  });
  const dark = useLand((s) => s.dark);
  const report = useAgency((s) => s.own?.report);
  const highest = report?.highest ?? 0;
  const special = useMemo(() => (report ? wordsOf(report) : {}), [report]);
  const orbits = report !== undefined && goalOf(report.goal).kind === 'orbit';

  useLayoutEffect(() => {
    if (dark) return;
    const write = () => {
      const { t, altitude, speed: v, beat: now, lossAt, cutoff, opens } = ownNow;
      const { seconds, touches } = ownNow;
      const gone = t >= lossAt;
      if (clock.current)
        clock.current.textContent = t < 0 ? `T−${countdown(-t)}` : `T+${countdown(Math.floor(t))}`;
      if (height.current) height.current.textContent = gone ? '–' : climbed(altitude);
      if (speed.current) speed.current.textContent = gone ? '–' : kmPerHour(v);
      // The words come when it has passed the line, not before.
      const early =
        (now === 'cutoff' && t < cutoff) ||
        (now === 'climb' && altitude < THIN) ||
        (now === 'chute' && t < opens + UNFOLDS) ||
        (now === 'splash' && seconds < touches);
      const view = now === 'line' && altitude < EDGE ? 'rise' : early ? 'early' : now;
      // Nobody says that the engine is off while it burns.
      setBeat(view === 'rise' && t < cutoff ? 'early' : view);
    };
    // The panel comes with its numbers and never empty.
    write();
    const timer = setInterval(write, 80);
    return () => clearInterval(timer);
  }, [dark]);

  if (beat !== said.at) setSaid({ at: beat, before: [...said.before, said.at] });
  if (dark) return null;
  const words = said.before.includes(beat)
    ? ''
    : beat === 'highest'
      ? text.peak(climbed(highest))
      : (special[beat] ?? text.captions[beat] ?? '');
  return (
    <>
      <section className="land-panel flight-bar">
        <p>
          <span ref={clock} className="text-2xl font-bold" />
        </p>
        <dl>
          <div>
            <dt>{text.height}</dt>
            <dd ref={height} />
          </div>
          <div>
            <dt>{text.speed}</dt>
            <dd ref={speed} />
          </div>
        </dl>
      </section>
      {orbits && <OwnWay />}
      {beat === 'line' || beat === 'orbit' ? (
        <output key={beat} className="own-edge">
          <strong>{(beat === 'line' ? text.space : text.orbit).line}</strong>
          <span>{(beat === 'line' ? text.space : text.orbit).name}</span>
        </output>
      ) : (
        <output
          key={beat}
          className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
        >
          {words}
        </output>
      )}
      {(beat === 'again' || beat === 'why') && <p className="replay-mark">{text.replay}</p>}
      <div className="absolute right-4 bottom-4">
        <SideButton onClick={() => stage.skipOwn()}>{text.skip}</SideButton>
      </div>
    </>
  );
}

/** The way of an own rocket to its pad: a line to each view, and the button for the impatient. */
export function OwnRoad({ stage }: { stage: LandStage }) {
  const [view, setView] = useState('');
  const dark = useLand((s) => s.dark);
  useEffect(() => {
    const timer = setInterval(() => setView(ownNow.beat), 80);
    return () => clearInterval(timer);
  }, []);
  if (dark) return null;
  return (
    <>
      <output
        key={view}
        className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
      >
        {text.road[view] ?? ''}
      </output>
      <div className="absolute right-4 bottom-4">
        <SideButton onClick={() => stage.skipOwn()}>{text.skip}</SideButton>
      </div>
    </>
  );
}
