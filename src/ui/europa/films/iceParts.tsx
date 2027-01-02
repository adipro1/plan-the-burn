import { type ReactNode, type Ref, useEffect, useState } from 'react';
import {
  type Dive,
  PLACES,
  type Place,
  TROUBLE_EFFECTS,
  type TourQuestion,
} from '../../../game/company/europa/tour.ts';
import type { ShipDesign, ShipTool } from '../../../game/company/europa/ship.ts';
import { diveText as text } from '../../../text/europa-ice.ts';
import { europaRoomText } from '../../../text/europa-room.ts';
import { findSound, lostSound } from '../../audio/europa-ice.ts';
import '../../flight/flight.css';
import { Ask, type Speaker } from '../../flight/Ask.tsx';
import { calm } from '../pieces.tsx';
import { ToolPicture } from '../draw/Ship.tsx';

/** Whether a tool is good at this place, as the rules of the dives say it. */
const works = (tool: ShipTool, place: Place, low: boolean): boolean => {
  const { kind } = PLACES[place];
  if (tool === 'camera') return kind === 'crack';
  if (tool === 'heat') return kind === 'broken';
  return tool === 'dust' ? low : true;
};

/** The picture of the radar while it is drawn, and the tools on board. Those that help are bright. */
export function Strip({
  design,
  place,
  low,
  screen,
  gone,
}: {
  design: ShipDesign;
  place: Place;
  low: boolean;
  screen: Ref<HTMLCanvasElement>;
  gone: boolean;
}) {
  return (
    <section className="land-panel ice-strip" data-gone={gone}>
      <canvas ref={screen} aria-label={text.radar} />
      <ul className="ice-tools">
        {(['radar', ...design.tools] as const).map((tool) => (
          <li key={tool} data-on={tool === 'radar' || works(tool, place, low)}>
            <ToolPicture tool={tool} />
            {tool === 'radar' ? europaRoomText.radar[0] : europaRoomText.tools[tool][0]}
          </li>
        ))}
      </ul>
    </section>
  );
}

const line = (how: 'well' | 'bad' | 'safe', name: string, says: string): ReactNode => (
  <span data-how={how}>
    <i />
    <span>
      {says}
      <small>{name}</small>
    </span>
  </span>
);

const TIME = 25;

/** Something happens on the way down. Both answers say what they do before they are given. */
export function TroubleAsk({
  question: { trouble, seems, crew },
  who,
  onAnswer,
}: {
  question: Extract<TourQuestion, { ask: 'trouble' }>;
  who: Speaker;
  onAnswer: (key: 'brave' | 'safe') => void;
}) {
  const words = text.troubles[trouble];
  const effects = TROUBLE_EFFECTS[trouble];
  return (
    <Ask
      says={words.says}
      sign={words.signs[seems]}
      crew={crew}
      time={TIME}
      mood="worried"
      who={who}
      timer={text.timer}
      ticks={3}
      onAnswer={(key) => onAnswer(key === 'brave' ? 'brave' : 'safe')}
      answers={(['brave', 'safe'] as const).map((key) => ({
        key,
        name: words.choices[key][0],
        price: words.choices[key][1],
        below: (
          <>
            <span className="ice-effects">
              {key === 'safe' ? (
                line('safe', text.always, text.effect(effects.safe))
              ) : (
                <>
                  {line('well', text.ifWell, text.effect(effects.fine))}
                  {line('bad', text.ifBad, text.effect(effects.bad))}
                </>
              )}
            </span>
            {key === crew && <span className="ice-crew">{text.crew}</span>}
          </>
        ),
      }))}
    />
  );
}

const CELLS = 12;
const EACH = 0.15;
const ARRIVES = 0.55;
/** Seconds after which a memory that fails goes dark. */
const FAILS = 3.2;

/** The finds fly into the memory. Sometimes it goes dark afterwards, and everything in it is gone. */
export function Memory({ dive }: { dive: Dive }) {
  const [full, setFull] = useState(0);
  const [dark, setDark] = useState(0);
  const loses = dive.lost > 0;
  const melts = dive.trouble === 'hot' && !dive.well;
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (seconds: number, run: () => void) =>
      timers.push(setTimeout(run, seconds * 1000));
    for (let i = 0; i < CELLS; i++)
      later(ARRIVES + i * EACH, () => {
        setFull(i + 1);
        findSound(i);
      });
    if (loses) {
      later(FAILS, lostSound);
      // One after the other, and the last one takes its time.
      for (let i = 0; i < CELLS; i++) later(FAILS + 0.1 + i * 0.07, () => setDark(i + 1));
    }
    return () => timers.forEach(clearTimeout);
  }, [loses]);
  const lost = dark > 0;
  return (
    <section className="land-panel ice-memory" data-lost={lost}>
      <span>{text.memory}</span>
      <div className="ice-cells" aria-hidden="true">
        {Array.from({ length: CELLS }, (_, i) => (
          <i key={i} data-full={CELLS - i <= dark ? 'lost' : i < full}>
            {!calm() && i >= full && (
              <span className="ice-find" style={{ animationDelay: `${String(i * EACH)}s` }} />
            )}
          </i>
        ))}
      </div>
      <b>{lost ? text.lost : text.saved((dive.found * Math.min(CELLS, full)) / CELLS)}</b>
      <p>
        {lost
          ? melts
            ? text.melted(dive.lost)
            : text.lostAbout(dive.lost)
          : full === CELLS && !loses
            ? text.savedAbout
            : ''}
      </p>
    </section>
  );
}
