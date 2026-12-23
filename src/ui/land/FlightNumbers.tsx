import { useEffect, useRef } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { IGNITION } from '../../render/land/Launcher.ts';
import type { AscentEvents } from '../../sim/ascent.ts';
import { flightNow, useLand } from '../../state/landStore.ts';
import { agencyText } from '../../text/agency.ts';
import { landText as text } from '../../text/land.ts';
import { SideButton } from '../MainButton.tsx';
import { countdown, km, kmPerHour, times } from '../format.ts';

const lines = { ...text.captions, ...agencyText.captions };
type Caption = keyof typeof lines;

/** What is said, from when, and until when. */
const captions = (
  e: AscentEvents,
  end: Caption,
): readonly (readonly [Caption, number, number])[] => [
  ['arms', -7, -3.4],
  ['ignition', IGNITION, -0.1],
  ['liftoff', 0, 4],
  ['land', 9, 18],
  ['along', 35, 48],
  ['air', 55, 68],
  ['hull', 76, 120],
  ['cutoff', e.boosterCutoff, e.separation],
  ['separation', e.separation, e.upperIgnition],
  ['upper', e.upperIgnition, e.upperIgnition + 6],
  ['fairing', e.fairing, e.fairing + 6],
  ['climb', e.fairing + 12, e.fairing + 170],
  ['orbit', e.upperCutoff, e.upperCutoff + 14],
  ['release', e.release, e.release + 6],
  [end, e.release + 8, Infinity],
];

/** The satellite is in orbit by then, so there is nothing left to skip. */
const AT_THE_END: readonly Caption[] = ['release', 'signal', 'weak', 'silence'];

/** What is heard of the satellite once it flies alone. */
const ENDS = { success: 'signal', partial: 'weak', lost: 'silence' } as const;

/** Clock, height and speed of the flight, written ten times a second without React. */
export function FlightNumbers({ stage }: { stage: LandStage }) {
  const clock = useRef<HTMLParagraphElement>(null);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const speedName = useRef<HTMLElement>(null);
  const fast = useRef<HTMLParagraphElement>(null);
  const caption = useLand((s) => s.caption) as Caption | null;

  useEffect(() => {
    const list = captions(stage.launch.ascent.events, ENDS[useLand.getState().outcome]);
    const write = () => {
      const { t, pace, altitude, speed: v, fromOrbit } = flightNow;
      if (clock.current)
        clock.current.textContent = t < 0 ? `T−${countdown(-t)}` : `T+${countdown(Math.floor(t))}`;
      if (height.current)
        height.current.textContent = altitude < 10 ? `${altitude.toFixed(1)} km` : km(altitude);
      if (speed.current) speed.current.textContent = kmPerHour(v);
      if (speedName.current)
        speedName.current.textContent = fromOrbit ? text.launch.orbitSpeed : text.launch.speed;
      if (fast.current) {
        fast.current.style.visibility = pace > 1.95 ? 'visible' : 'hidden';
        fast.current.textContent = text.launch.fast(times(pace));
      }
      const now = list.find(([, from, to]) => t >= from && t < to)?.[0] ?? null;
      if (now !== useLand.getState().caption) useLand.setState({ caption: now });
    };
    write();
    const timer = setInterval(write, 100);
    return () => clearInterval(timer);
  }, [stage]);

  return (
    <>
      <section className="land-panel absolute top-4 left-4 w-72 p-4">
        <p ref={clock} className="font-mono text-2xl" />
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
          <dt className="text-muted">{text.launch.height}</dt>
          <dd ref={height} className="text-right font-mono" />
          <dt ref={speedName} className="text-muted" />
          <dd ref={speed} className="text-right font-mono" />
        </dl>
        <p ref={fast} className="mt-2 text-sm text-muted" />
      </section>
      <output
        key={caption}
        className="land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
      >
        {caption && lines[caption]}
      </output>
      <div className="land-panel absolute right-4 bottom-4">
        <SideButton onClick={() => stage.skip()}>
          {caption !== null && AT_THE_END.includes(caption) ? agencyText.goOn : text.launch.skip}
        </SideButton>
      </div>
    </>
  );
}
