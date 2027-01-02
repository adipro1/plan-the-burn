import type { ReactNode } from 'react';
import type { ShipDesign } from '../../game/company/europa/ship.ts';
import {
  type Dive,
  FINDS,
  type TourQuestion,
  type TourState,
  type Week as Way,
} from '../../game/company/europa/tour.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { useNumbers } from '../mars/pieces.tsx';
import { Ship } from './draw/Ship.tsx';
import type { Hint } from './Tour.tsx';
import { fatesOf } from './view.ts';

const text = europaRoomText.week;
const tour = europaRoomText.tour;

/** What the last dive has brought, in one line, and what went wrong. */
export function Result({ dives }: { readonly dives: readonly Dive[] }) {
  const dive = dives.at(-1);
  const fate = fatesOf(dives).at(-1);
  if (!dive || !fate) return null;
  const { found, lost, trouble, answer, well, place } = dive;
  return (
    <p className="eu-result" data-bad={fate.failed || undefined}>
      <b>{europaRoomText.places[place]}</b>
      {/* One outcome only. Whatever went well before the memory failed helps nobody any more. */}
      {fate.failed ? (
        <span data-low>{tour.lost(lost)}</span>
      ) : fate.melted > 0.5 ? (
        <span data-low>{tour.half(found, fate.melted)}</span>
      ) : (
        <>
          <span data-good>{tour.found(found)}</span>
          {trouble && (
            <span>
              {tour.troubles[trouble]} {answer === 'brave' ? (well ? tour.well : tour.bad) : ''}
            </span>
          )}
        </>
      )}
    </p>
  );
}

/** A quiet week, and time for one thing. Each card does what it says when the mouse is on it. */
export function Week({
  question: { ways, rest, risk, rested },
  tour: state,
  design,
  minutes,
  onHint,
  onPick,
}: {
  readonly question: Extract<TourQuestion, { ask: 'week' }>;
  readonly tour: TourState;
  readonly design: ShipDesign;
  /** That a radio call takes now. */
  readonly minutes: number;
  readonly onHint: (hint: Hint | null) => void;
  readonly onPick: (key: string) => void;
}) {
  useNumbers(ways, onPick);
  const { aboard, health, rounds } = state;
  // With nothing behind it there is no choice, only one thing left to do.
  const ends = ways.length === 1;
  const cards: Readonly<
    Record<Way, { hint: Hint; good: string; about: string | null; art: ReactNode }>
  > = {
    send: {
      hint: { sends: true },
      good: text.sends(aboard),
      // After it comes the last dive, and that one sends its picture at once.
      about: ends ? null : text.risk(risk),
      art: <Sends />,
    },
    rest: {
      hint: { health: health + rest, risk: rested },
      good: text.rests(rest),
      about: text.risk(rested),
      art: <Rests design={design} health={health} />,
    },
    aim: {
      // The least it brings, without any tool that helps there.
      hint: { risk, finds: FINDS.low },
      good: text.aims((FINDS.low[0] + FINDS.low[1]) / (FINDS.high[0] + FINDS.high[1])),
      about: text.risk(risk),
      art: <Aims />,
    },
  };
  return (
    <section className="eu-row" data-many={ends ? 1 : 3} aria-label={text.title}>
      <Result dives={state.dives} />
      <header>
        <h1>{ends ? text.ends : text.title}</h1>
        {ends && <p>{rounds < 1 ? europaRoomText.last.why.fuel : europaRoomText.last.why.tired}</p>}
      </header>
      <div>
        {!ends && !ways.includes('send') && (
          <div className="eu-big-card" data-empty>
            <Sends />
            <span>
              <b className="title">{text.ways.send[0]}</b>
              <span>{text.nothing}</span>
            </span>
          </div>
        )}
        {ways.map((way) => {
          const { hint, good, about, art } = cards[way];
          return (
            <button
              key={way}
              type="button"
              className="eu-big-card"
              data-way={way}
              data-only={ends || undefined}
              data-silent
              onMouseEnter={() => onHint(hint)}
              onMouseLeave={() => onHint(null)}
              onFocus={() => onHint(hint)}
              onBlur={() => onHint(null)}
              onClick={() => onPick(way)}
            >
              {art}
              <span>
                <b className="title">{text.ways[way][0]}</b>
                <span>{way === 'send' ? text.sent(minutes) : text.ways[way][1]}</span>
                <span className="mars-facts">
                  <span data-good>{good}</span>
                  <span data-low={(way === 'rest' ? rested : risk) > 0.2 ? true : undefined}>
                    {about}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** From the large dish to the blue dot, piece by piece. */
function Sends() {
  return (
    <svg viewBox="0 0 320 130" aria-hidden="true" data-look="real">
      <path d="M0 0h320v130H0z" fill="#0b1830" />
      <path
        d="M78 96Q180 20 268 42"
        fill="none"
        stroke="#3a5a86"
        strokeWidth="2"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      <g className="eu-packets" fill="#ffd57a">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x="-5"
            y="-5"
            width="10"
            height="10"
            rx="2"
            style={{ animationDelay: `${String(-i * 0.5)}s` }}
          />
        ))}
      </g>
      <g transform="translate(58 104) rotate(42) scale(.5)">
        <path className="eu-white" d="M-82-22Q0 48 82-22q-82 24-164 0z" />
        <ellipse cy="-22" rx="82" ry="11" className="eu-white" />
        <path {...{ fill: 'none' }} className="eu-line" d="M-26-16L0-56 26-16" />
        <circle cy="-56" r="6" className="eu-foil" />
      </g>
      <circle cx="276" cy="43" r="20" fill="#5cc0ff" opacity=".2" className="eu-hears" />
      <circle cx="276" cy="43" r="11" fill="#2f86c9" />
      <path d="M268 38q6-5 9 0t8 2q-2 8-9 6t-8-8z" fill="#5fb87a" />
    </svg>
  );
}

/** Far out, where the radiation is thin. */
function Rests({ design, health }: { design: ShipDesign; health: number }) {
  return (
    <svg viewBox="0 0 320 130" aria-hidden="true" data-look="real">
      <path d="M0 0h320v130H0z" fill="#0b1830" />
      <circle cx="34" cy="100" r="17" fill="#e6cda8" />
      <path d="M17 95q17 5 34 0v5q-17 5-34 0zM19 106q15 4 30 0v4q-15 3-28 0z" fill="#a9633f" />
      <circle cx="34" cy="100" r="42" fill="#a565e0" opacity=".16" />
      <circle cx="34" cy="100" r="64" fill="#a565e0" opacity=".1" />
      <g transform="translate(196 72) rotate(-8) scale(.21)" className="eu-floats">
        <Ship tools={design.tools} armour={design.armour} health={health} />
      </g>
      <g fill="#43d692" className="eu-pluses">
        {[
          [138, 52],
          [252, 46],
          [214, 24],
        ].map(([x, y]) => (
          <path key={x} d={`M${String(x)} ${String(y)}h6v-6h5v6h6v5h-6v6h-5v-6h-6z`} />
        ))}
      </g>
    </svg>
  );
}

/** The next line past the moon lies much closer to the ice. */
function Aims() {
  return (
    <svg viewBox="0 0 320 130" aria-hidden="true">
      <path d="M0 0h320v130H0z" fill="#0b1830" />
      <circle cx="160" cy="250" r="162" fill="#dce9f1" />
      <g fill="none" stroke="#a9653f" strokeWidth="3.500" strokeLinecap="round">
        <path d="M76 124q50-16 96 2M150 90q40 6 90 34M104 104q30 2 40 24" />
      </g>
      <path
        d="M0 40Q160 76 320 40"
        fill="none"
        stroke="#7f98b8"
        strokeWidth="2"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <g className="eu-aims">
        <path
          d="M0 50Q160 110 320 50"
          fill="none"
          stroke="#ffb71b"
          strokeWidth="3.500"
          strokeLinecap="round"
        />
        <circle cx="160" cy="80" r="6" fill="#fff" />
      </g>
      <path
        d="M160 52v12M154 59l6 7 6-7"
        fill="none"
        stroke="#ffb71b"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
