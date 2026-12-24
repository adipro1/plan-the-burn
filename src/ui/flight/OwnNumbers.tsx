import { useEffect, useRef, useState } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { EDGE } from '../../render/land/own/schedule.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import { ownFlightText as text } from '../../text/own-flight.ts';
import { SideButton } from '../MainButton.tsx';
import { climbed, countdown, kmPerHour } from '../format.ts';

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
  const highest = useAgency((s) => s.own?.report.highest ?? 0);

  useEffect(() => {
    const write = () => {
      const { t, altitude, speed: v, beat: now, lossAt, cutoff } = ownNow;
      const gone = t >= lossAt;
      if (clock.current)
        clock.current.textContent = t < 0 ? `T−${countdown(-t)}` : `T+${countdown(Math.floor(t))}`;
      if (height.current) height.current.textContent = gone ? '–' : climbed(altitude);
      if (speed.current) speed.current.textContent = gone ? '–' : kmPerHour(v);
      // The words come when it has passed the line, not before.
      setBeat(
        now === 'line' && altitude < EDGE
          ? 'rise'
          : now === 'cutoff' && t < cutoff
            ? 'burning'
            : now,
      );
    };
    write();
    const timer = setInterval(write, 80);
    return () => clearInterval(timer);
  }, []);

  if (beat !== said.at) setSaid({ at: beat, before: [...said.before, said.at] });
  if (dark) return null;
  // Low flights never leave the thick air behind.
  const words =
    said.before.includes(beat) || (beat === 'climb' && highest < 9)
      ? ''
      : beat === 'highest'
        ? text.peak(climbed(highest))
        : (text.captions[beat] ?? '');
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
      {beat === 'line' ? (
        <output className="own-edge">
          <strong>{text.space.line}</strong>
          <span>{text.space.name}</span>
        </output>
      ) : (
        <output
          key={beat}
          className="own-caption land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
        >
          {words}
        </output>
      )}
      {beat === 'again' && <p className="replay-mark">{text.replay}</p>}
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
