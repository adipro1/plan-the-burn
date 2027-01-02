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
import { fatesOf } from '../view.ts';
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
  sign,
}: {
  design: ShipDesign;
  place: Place;
  low: boolean;
  screen: Ref<HTMLCanvasElement>;
  gone: boolean;
  /** What a trouble looks like in the picture, in words for those who cannot see it. */
  sign: string | null;
}) {
  return (
    <section className="land-panel ice-strip" data-gone={gone} data-asks={sign !== null}>
      <canvas ref={screen} aria-label={sign ?? text.radar} />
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
  question: { trouble, crew },
  who,
  old,
  first,
  onAnswer,
}: {
  question: Extract<TourQuestion, { ask: 'trouble' }>;
  who: Speaker;
  /** Points that are on board from before. */
  old: number;
  /** Nobody has asked anything like it before. */
  first: boolean;
  onAnswer: (key: 'brave' | 'safe') => void;
}) {
  const words = text.troubles[trouble];
  const effects = TROUBLE_EFFECTS[trouble];
  return (
    <div className="ice-ask" data-first={first}>
      {first && <p className="ice-crew">{text.nobody}</p>}
      <Ask
        says={words.says}
        sign={words.watch}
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
                  line('safe', text.always, text.effect(effects.safe, old))
                ) : (
                  <>
                    {line('well', text.ifWell, text.effect(effects.fine, old))}
                    {line('bad', text.ifBad, text.effect(effects.bad, old))}
                  </>
                )}
              </span>
            </>
          ),
        }))}
      />
    </div>
  );
}

const CELLS = 12;
const EACH = 0.15;
const ARRIVES = 0.55;
/** Seconds after which the heat is seen in the older finds, and after which the whole memory fails. */
const MELTS = 3;
const FAILS = 3.2;
/** If both happen, one is read after the other. */
const FAILS_LATER = 6.6;

/** What was on board before a dive, and what the heat and a failure took of it. */
export interface Kept {
  readonly old: number;
  readonly melted: number;
  readonly failed: boolean;
}
/** Points on board after these dives. */
export function aboardAfter(dives: readonly Dive[]): number {
  const fates = fatesOf(dives);
  return dives.reduce((aboard, { found, week }, i) => {
    const fate = fates[i];
    return !fate || fate.failed || week === 'send' ? 0 : aboard - fate.melted + found;
  }, 0);
}
/** What became of the last of these dives. */
export function keptOf(dives: readonly Dive[]): Kept {
  const last = fatesOf(dives).at(-1);
  return {
    old: aboardAfter(dives.slice(0, -1)),
    melted: last?.melted ?? 0,
    failed: last?.failed ?? false,
  };
}
/** Too hot, and it was wrong to go on. */
export const tooHot = (dive: Dive): boolean =>
  dive.trouble === 'hot' && dive.answer === 'brave' && !dive.well;
/** Seconds of the last view, so that everything in it can be read. */
export const savesFor = (dive: Dive, { melted, failed }: Kept): number =>
  failed ? (tooHot(dive) ? 11 : 7.5) : melted > 0 ? 8 : tooHot(dive) ? 7.5 : 6;

/** The finds fly into the memory, beside the older ones. Heat or a failure may take some of them. */
export function Memory({ dive, kept }: { dive: Dive; kept: Kept }) {
  const { old, melted, failed } = kept;
  const [full, setFull] = useState(0);
  const [hot, setHot] = useState(false);
  const [dark, setDark] = useState(0);
  const heats = tooHot(dive);
  // Older finds fill their part of the cells from the beginning.
  const share = (CELLS * old) / Math.max(0.01, old + dive.found);
  const older = old > 0 ? Math.min(CELLS - 2, Math.max(2, Math.round(share / 2) * 2)) : 0;
  const fresh = CELLS - older;
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (seconds: number, run: () => void) =>
      timers.push(setTimeout(run, seconds * 1000));
    for (let i = 0; i < fresh; i++)
      later(ARRIVES + i * EACH, () => {
        setFull(i + 1);
        findSound(i);
      });
    if (heats)
      later(MELTS, () => {
        setHot(true);
        if (melted > 0) lostSound();
      });
    if (failed) {
      const at = heats ? FAILS_LATER : FAILS;
      later(at, lostSound);
      // One after the other, and the last one takes its time.
      for (let i = 0; i < CELLS; i++) later(at + 0.1 + i * 0.07, () => setDark(i + 1));
    }
    return () => timers.forEach(clearTimeout);
  }, [fresh, heats, melted, failed]);
  const lost = dark > 0;
  const stateOf = (i: number): string => {
    if (CELLS - i <= dark) return 'lost';
    if (i >= older) return i - older < full ? 'new' : 'empty';
    return hot && i >= older / 2 ? 'melted' : 'old';
  };
  let about = full === fresh && !failed && !heats ? text.savedAbout : '';
  if (hot) about = melted > 0 ? text.melted(melted) : text.spared;
  if (lost) about = text.lostAbout(dive.lost - melted, melted > 0);
  return (
    <section className="land-panel ice-memory" data-lost={lost}>
      <span>{text.memory}</span>
      <div className="ice-cells" aria-hidden="true">
        {Array.from({ length: CELLS }, (_, i) => (
          <i key={i} data-is={stateOf(i)}>
            {!calm() && i >= older + full && (
              <span
                className="ice-find"
                style={{ animationDelay: `${String((i - older) * EACH)}s` }}
              />
            )}
          </i>
        ))}
      </div>
      <b>{lost ? text.lost : text.saved((dive.found * Math.min(fresh, full)) / fresh)}</b>
      <p>{about}</p>
    </section>
  );
}
