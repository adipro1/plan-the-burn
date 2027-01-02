import { type ReactNode, useEffect, useRef } from 'react';
import { CALLS } from '../../data/company/europa.ts';
import { roundsOf } from '../../game/company/europa/voyage.ts';
import { radioMinutes, WAY } from '../../sim/europa/way.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { play } from '../agency/effects.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Bar } from '../mars/pieces.tsx';
import { Ship } from './draw/Ship.tsx';
import { WayMap } from './map/WayMap.tsx';
import { Toni } from './pieces.tsx';
import { type EuropaView, wayDay } from './view.ts';
import { Pips } from './Wall.tsx';
import { Window } from './Window.tsx';

const text = europaRoomText.map;
const YEAR = 365.25;
const STOPS = ['mars', 'earth', 'cold', 'jupiter'] as const;
const PLACES = {
  mars: WAY.mars,
  earth: WAY.earth,
  cold: WAY.leaves + CALLS.cold,
  jupiter: WAY.jupiter,
};

/** The next thing on the map: where it is, and in how many days. */
function stopOf({ europa, start, day }: EuropaView) {
  const next = STOPS.find((key) => day < start + CALLS[key]);
  if (europa.stage !== 'way' || !next) return null;
  return { day: PLACES[next], words: text.next(text.stops[next], start + CALLS[next] - day) };
}

/** The long way. The player can stay beside the ship, and then the years rush by. */
export function Way({
  view,
  doze,
  bottom,
  onDoze,
  children,
}: {
  readonly view: EuropaView;
  /** The player stays beside it. */
  readonly doze: boolean;
  readonly bottom: number;
  readonly onDoze: (doze: boolean) => void;
  /** A card that lies over the map. Then nothing else is there. */
  readonly children: ReactNode;
}) {
  const { europa, day, start, way } = view;
  const { stage, design } = europa;
  const at = wayDay(start, day);
  const left = stage === 'way' || stage === 'tour' || stage === 'over';
  const year = Math.floor((day - start) / YEAR) + 1;
  // Every new year is a soft note.
  const was = useRef(year);
  useEffect(() => {
    if (doze && year > was.current) play('note');
    was.current = year;
  }, [doze, year]);
  const sleeps = doze && !children;
  const minutes = left ? Math.round(radioMinutes(Math.min(at, WAY.jupiter))) : 0;
  const { toni } = europaRoomText;
  return (
    <>
      <WayMap
        // Before the good day the table already stands as it will stand then.
        day={left ? at : Math.min(at, WAY.leaves)}
        left={left}
        calls={view.asks !== null}
        stop={children ? null : stopOf(view)}
        names={[text.earth, text.mars, text.jupiter]}
        name={design?.name ?? ''}
        radio={left}
        bottom={Math.max(sleeps ? 40 : 104, bottom)}
      />
      {design && way && (
        <aside className="eu-status land-panel" data-thin={sleeps || undefined}>
          <svg
            viewBox={left ? '-470 -236 940 400' : '-470 -250 940 500'}
            data-look="real"
            aria-hidden="true"
          >
            <Ship tools={design.tools} armour={design.armour} tank={!left} health={way.health} />
          </svg>
          <Bar name={europaRoomText.health} value={way.health} />
          <Pips
            name={text.fuel}
            count={Math.floor(way.rounds + 1e-6)}
            of={Math.floor(roundsOf(design))}
            tone="fuel"
          />
          {left && <p>{text.minutes(minutes)}</p>}
        </aside>
      )}
      {sleeps && left && (
        <p className="eu-year" key={year}>
          <b className="title">{text.year(year)}</b>
        </p>
      )}
      {sleeps && (
        <div className="eu-beside">
          <Window day={day} left={start} />
          <SideButton onClick={() => onDoze(false)}>{text.up}</SideButton>
        </div>
      )}
      {children}
      {!children && !sleeps && stage !== 'build' && stage !== 'over' && (
        <footer className="mars-foot">
          <Toni>
            {stage === 'joins'
              ? toni.joins
              : stage === 'ready'
                ? toni.ready
                : minutes > 12
                  ? toni.far
                  : toni.way}
          </Toni>
          <div>
            <span className="eu-stay">
              {stage === 'joins'
                ? text.joins
                : stage === 'ready'
                  ? text.ready(Math.max(0, start - day))
                  : text.stayAbout}
            </span>
            <MainButton
              onClick={() => {
                play('confirm');
                onDoze(true);
              }}
            >
              {text.stay}
            </MainButton>
          </div>
        </footer>
      )}
    </>
  );
}
