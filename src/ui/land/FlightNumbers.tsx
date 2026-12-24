import { useEffect, useRef, useState } from 'react';
import type { LandStage } from '../../render/land/LandStage.ts';
import { isBlast } from '../../render/land/fate.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { flightNow, useLand } from '../../state/landStore.ts';
import { agencyText } from '../../text/agency.ts';
import { landText as text } from '../../text/land.ts';
import { flightText } from '../../text/flight.ts';
import { SideButton } from '../MainButton.tsx';
import { Trouble } from '../flight/Trouble.tsx';
import { captionLine, captionsOf } from '../flight/captions.ts';
import { countdown, km, kmPerHour, times } from '../format.ts';

/** Clock, height and speed of the flight, written ten times a second without React. */
export function FlightNumbers({ stage }: { stage: LandStage }) {
  const clock = useRef<HTMLSpanElement>(null);
  const height = useRef<HTMLElement>(null);
  const speed = useRef<HTMLElement>(null);
  const speedName = useRef<HTMLElement>(null);
  const fast = useRef<HTMLSpanElement>(null);
  const replay = useRef<HTMLParagraphElement>(null);
  const caption = useLand((s) => s.caption);
  const asking = useLand((s) => s.asking);
  const flight = useAgency((s) => (s.company?.reports.length ?? 1) - 1);
  const mood = useLand((s) => s.flightMood);
  /** The engine is off and it goes round the Earth, so there is no orbit left to skip to. */
  const [upThere, setUpThere] = useState(false);

  useEffect(() => {
    let known: unknown = null;
    let list: ReturnType<typeof captionsOf> = [];
    const { launch } = stage;
    const write = () => {
      // The answer to a question can change what is still to come.
      if (known !== launch.fate) {
        known = launch.fate;
        list = captionsOf(launch, useLand.getState().outcome);
      }
      const { t, pace, altitude, speed: v, fromOrbit } = flightNow;
      if (clock.current)
        clock.current.textContent = t < 0 ? `T−${countdown(-t)}` : `T+${countdown(Math.floor(t))}`;
      const lost = t >= launch.lossAt;
      const deaf = lost || (launch.fate.trouble === 'blackout' && useLand.getState().asking);
      if (replay.current) replay.current.hidden = !launch.shot(t).shot.replay;
      if (height.current)
        height.current.textContent = deaf
          ? flightText.noSignal
          : altitude < 10
            ? `${altitude.toFixed(1)} km`
            : km(altitude);
      if (speed.current) speed.current.textContent = deaf ? flightText.noSignal : kmPerHour(v);
      if (speedName.current)
        speedName.current.textContent = fromOrbit ? text.launch.orbitSpeed : text.launch.speed;
      if (fast.current) {
        fast.current.style.visibility = pace > 1.95 ? 'visible' : 'hidden';
        fast.current.textContent = text.launch.fast(times(pace));
      }
      const now = list.find(([, from, to]) => t >= from && t < to)?.[0] ?? null;
      if (now !== useLand.getState().caption) useLand.setState({ caption: now });
      const { outcome: end, flightMood } = useLand.getState();
      const { events } = launch.ascent;
      const certain = t > events.release + (launch.troubleAt > events.release ? 10.5 : 8);
      const feeling = lost
        ? 'shocked'
        : certain
          ? end === 'lost'
            ? 'shocked'
            : 'cheering'
          : t < 0
            ? 'waiting'
            : 'flying';
      setUpThere(!lost && t >= events.upperCutoff);
      if (feeling !== flightMood) useLand.setState({ flightMood: feeling });
    };
    write();
    const timer = setInterval(write, 100);
    return () => clearInterval(timer);
  }, [stage]);

  return (
    <>
      <section className="land-panel flight-bar">
        <p>
          <span ref={clock} className="text-2xl font-bold" />
          <span ref={fast} className="text-sm font-semibold text-sky" />
        </p>
        <dl>
          <div>
            <dt>{text.launch.height}</dt>
            <dd ref={height} />
          </div>
          <div>
            <dt ref={speedName} />
            <dd ref={speed} />
          </div>
        </dl>
      </section>
      <output
        key={caption}
        // On the beach the guests stand below, so it is said above their heads.
        data-high={caption === 'land' || undefined}
        className="land-caption absolute bottom-16 left-1/2 max-w-2xl -translate-x-1/2 text-center text-xl"
      >
        {!asking && captionLine(caption, flight)}
      </output>
      {asking && stage.launch.fate.trouble === 'blackout' && <div className="no-picture" />}
      <p ref={replay} hidden className="replay-mark">
        {flightText.replay}
      </p>
      <Trouble stage={stage} />
      <div className="absolute right-4 bottom-4" hidden={asking}>
        <SideButton onClick={() => stage.skip()}>
          {mood === 'shocked' && isBlast(stage.launch.fate.ending)
            ? flightText.skipReplay
            : upThere
              ? agencyText.goOn
              : text.launch.skip}
        </SideButton>
      </div>
    </>
  );
}
