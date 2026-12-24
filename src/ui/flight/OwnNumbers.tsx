import { useEffect, useRef, useState } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { EDGE } from '../../render/land/own/schedule.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import { ownFlightText as text } from '../../text/own-flight.ts';
import { SideButton } from '../MainButton.tsx';
import { countdown, km, kmPerHour, metres } from '../format.ts';

const high = (value: number) =>
  value < 1 ? metres(value * 1000) : value < 20 ? `${value.toFixed(1)} km` : km(value);

/** Height and speed of an own rocket, straight from its calculated flight, without React. */
export function OwnNumbers({ stage }: { stage: LandStage }) {
  const clock = useRef<HTMLSpanElement>(null);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const [beat, setBeat] = useState('count');
  const dark = useLand((s) => s.dark);
  const highest = useAgency((s) => s.own?.report.highest ?? 0);

  useEffect(() => {
    const write = () => {
      const { t, altitude, speed: v, beat: now, lossAt } = ownNow;
      const gone = t >= lossAt;
      if (clock.current)
        clock.current.textContent = t < 0 ? `T−${countdown(-t)}` : `T+${countdown(Math.floor(t))}`;
      if (height.current) height.current.textContent = gone ? '–' : high(altitude);
      if (speed.current) speed.current.textContent = gone ? '–' : kmPerHour(v);
      // The words come when it has passed the line, not before.
      setBeat(now === 'line' && altitude < EDGE ? 'rise' : now);
    };
    write();
    const timer = setInterval(write, 80);
    return () => clearInterval(timer);
  }, []);

  if (dark) return null;
  // Low flights never leave the thick air behind.
  const words =
    beat === 'climb' && highest < 9
      ? ''
      : beat === 'highest'
        ? text.peak(high(highest))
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
          className="land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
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
