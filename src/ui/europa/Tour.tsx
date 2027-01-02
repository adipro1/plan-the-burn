import { type ReactNode, useRef, useState } from 'react';
import { ROUND_DAYS } from '../../data/company/europa.ts';
import { clearAt, type Place, PLACES, type TourState } from '../../game/company/europa/tour.ts';
import type { ShipDesign } from '../../game/company/europa/ship.ts';
import { radioMinutes } from '../../sim/europa/way.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { play } from '../agency/effects.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { Ship, ToolPicture } from './draw/Ship.tsx';
import { Terrain } from './draw/Terrain.tsx';
import { Hands, Power, Thin, Words } from './Last.tsx';
import { Globe, type Spot } from './map/Globe.tsx';
import { Orbit, Sky } from './map/Sky.tsx';
import { Toni } from './pieces.tsx';
import { Home, Memory, sendHome } from './Proof.tsx';
import { dotsOf, type EuropaView, wayDay } from './view.ts';
import { Week } from './Week.tsx';

const text = europaRoomText.tour;

/** What the mouse lies on, so that every number can show what would change. */
export interface Hint {
  readonly health?: number;
  readonly sends?: boolean;
  readonly risk?: number;
  /** Points of proof that the next dive may bring. */
  readonly finds?: readonly [least: number, most: number];
}

/** At Jupiter. The moon in the middle, the ship on the left, and the one bar that counts on top. */
export function Tour({
  view,
  tour,
  design,
  covered,
  onMove,
  children,
}: {
  readonly view: EuropaView;
  readonly tour: TourState;
  readonly design: ShipDesign;
  /** A card lies over it. */
  readonly covered: boolean;
  readonly onMove: (key: string) => boolean;
  readonly children: ReactNode;
}) {
  const { next } = tour;
  const until = view.europa.tour?.until ?? null;
  const away = until !== null;
  const [hint, setHint] = useState<Hint | null>(null);
  const [picked, setPicked] = useState<Place | null>(null);
  const room = useRef<HTMLDivElement>(null);
  const offers = next?.ask === 'where' ? next.offers : null;
  const best = offers?.toSorted((a, b) => b.finds[0] + b.finds[1] - a.finds[0] - a.finds[1])[0];
  const thin = next?.ask === 'thin' ? next.places : null;
  const choices: readonly Place[] = (offers ?? thin ?? []).map(({ place }) => place);
  const last = tour.dives.at(-1)?.place;
  const at =
    picked && choices.includes(picked)
      ? picked
      : (best?.place ??
        (next?.ask === 'power' ? next.place : undefined) ??
        thin?.find(({ looks }) => looks === 'thin')?.place ??
        thin?.[0]?.place ??
        tour.last?.place ??
        last ??
        null);
  const offer = offers?.find(({ place }) => place === at);
  const spots: readonly Spot[] = [
    ...choices.map((place): Spot => ({ place, look: 'offer' })),
    ...[...new Set(tour.dives.map(({ place }) => place))]
      .filter((place) => !choices.includes(place))
      .map((place): Spot => ({ place, look: 'seen' })),
  ];
  const pick = (place: Place) => {
    if (!choices.includes(place)) return;
    play('tap');
    setPicked(place);
  };
  const move = (key: string) => {
    // The finds set off from where they lie now, so this comes before the numbers change.
    const sends = key === 'send' || (key === 'last' && tour.aboard >= 1);
    if (sends) sendHome(room.current, tour.aboard);
    setHint(null);
    if (onMove(key)) play(sends ? 'coin' : 'confirm');
  };
  const risk =
    !away && (next?.ask === 'where' || next?.ask === 'week') ? (hint?.risk ?? next.risk) : null;
  const mode = away ? 'away' : offers || thin ? 'side' : 'row';
  const shown = hint ?? (offer ? { finds: offer.finds } : null);
  return (
    <div ref={room} className="eu-tour" data-mode={covered ? 'row' : mode}>
      <Sky away={away} />
      {away && <Orbit day={Math.max(0, ROUND_DAYS - (until - view.day))} />}
      <Globe spots={covered || away ? [] : spots} at={at} onPick={pick} />
      <Home tour={tour} hint={away ? null : shown} />
      <div className="eu-left">
        <section className="eu-ship-card land-panel">
          <svg viewBox="-470 -236 940 400" data-look="real" aria-hidden="true">
            <Ship tools={design.tools} armour={design.armour} health={tour.health} />
          </svg>
          <Health now={tour.health} then={hint?.health} />
          <p className="eu-left-dives">
            <span>{text.left}</span>
            <span aria-label={String(Math.floor(tour.rounds + 1e-6))}>
              {Array.from({ length: dotsOf(design, view.way?.rounds ?? tour.rounds) }, (_, i) => (
                <i key={i} data-on={i < Math.floor(tour.rounds + 1e-6) || undefined} />
              ))}
            </span>
            <b>{Math.floor(tour.rounds + 1e-6)}</b>
          </p>
        </section>
        <Memory
          aboard={tour.aboard}
          risk={risk}
          next={next?.ask === 'week'}
          sends={hint?.sends === true}
        />
      </div>
      {!covered && !away && next?.ask === 'where' && at && (
        <>
          <div className="eu-places">
            <header className="land-panel">
              <h1>{tour.dives.length === 0 ? text.where : text.more}</h1>
              {tour.dives.length > 0 && (
                <p data-low={tour.aboard >= 0.5 || undefined}>
                  {tour.aboard >= 0.5 ? text.atStake(tour.aboard) : text.nothing}
                </p>
              )}
            </header>
            <ul>
              {next.offers.map(({ place, finds, seen, tools }) => (
                <li key={place}>
                  <button
                    type="button"
                    aria-pressed={place === at}
                    data-silent
                    onClick={() => pick(place)}
                  >
                    <Terrain place={place} />
                    <span>
                      <b className="title">{europaRoomText.places[place]}</b>
                      <span>{europaRoomText.kinds[PLACES[place].kind][0]}</span>
                      <span className="eu-finds">
                        {text.points(...finds)}
                        {tools.map((tool) => (
                          <span key={tool} title={text.helps(europaRoomText.tools[tool][0])}>
                            <ToolPicture tool={tool} />
                          </span>
                        ))}
                      </span>
                      {seen && <small>{text.seen}</small>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <footer className="mars-foot">
            <Toni mood={next.risk > 0.25 ? 'worried' : 'calm'}>
              {next.enough
                ? text.moreAbout(clearAt(tour.health))
                : tour.dives.length === 0
                  ? text.first
                  : next.low
                    ? text.low
                    : europaRoomText.kinds[PLACES[at].kind][1]}
            </Toni>
            <div>
              {next.enough && (
                <span
                  onMouseEnter={() => setHint({ sends: tour.aboard >= 1 })}
                  onMouseLeave={() => setHint(null)}
                >
                  <SideButton onClick={() => move('last')}>
                    {tour.aboard >= 1 ? text.lastSends(tour.aboard) : text.last}
                  </SideButton>
                </span>
              )}
              <MainButton large onClick={() => move(at)}>
                {text.dive}
              </MainButton>
            </div>
          </footer>
        </>
      )}
      {!covered && !away && next?.ask === 'week' && (
        <Week
          question={next}
          tour={tour}
          design={design}
          minutes={view.europa.left === null ? 0 : minutesOf(view)}
          onHint={setHint}
          onPick={move}
        />
      )}
      {!covered && !away && next?.ask === 'thin' && (
        <Thin question={next} tour={tour} at={at} onPick={pick} onGo={() => at && move(at)} />
      )}
      {!covered && next?.ask === 'power' && (
        <Power risk={next.risk} clear={clearAt(tour.health)} onPick={move} />
      )}
      {!covered && next?.ask === 'words' && <Words onPick={move} />}
      {!covered && next?.ask === 'button' && <Hands age={view.age} onPick={move} />}
      {children}
    </div>
  );
}

const minutesOf = (view: EuropaView): number =>
  Math.round(radioMinutes(wayDay(view.start, view.day)));

const wide = (share: number) => `${(Math.max(0, Math.min(1, share)) * 100).toFixed(1)}%`;

/** The health, and where it would go. */
function Health({ now, then }: { now: number; then: number | undefined }) {
  return (
    <p className="eu-health" data-low={now < 0.35 || undefined}>
      <span>{europaRoomText.health}</span>
      <i aria-hidden="true">
        {then !== undefined && <i style={{ width: wide(then) }} />}
        <i style={{ width: wide(now) }} />
      </i>
      <b>{europaRoomText.percent(now)}</b>
    </p>
  );
}
