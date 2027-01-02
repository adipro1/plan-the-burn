import type { CSSProperties, ReactNode } from 'react';
import {
  HANDS,
  type LastWords,
  type Place,
  type TourQuestion,
  type TourState,
  WORDS,
} from '../../game/company/europa/tour.ts';
import { europaRoomText } from '../../text/europa-room.ts';
import { MainButton } from '../MainButton.tsx';
import { useNumbers } from '../mars/pieces.tsx';
import { Mina } from './draw/Mina.tsx';
import { Deep, Terrain } from './draw/Terrain.tsx';
import { Toni } from './pieces.tsx';
import { Result } from './Week.tsx';

const text = europaRoomText.last;

/** Every place that the ship has seen, and how thick its ice looks. */
export function Thin({
  question: { places, why },
  tour,
  at,
  onPick,
  onGo,
}: {
  readonly question: Extract<TourQuestion, { ask: 'thin' }>;
  readonly tour: TourState;
  readonly at: Place | null;
  readonly onPick: (place: Place) => void;
  readonly onGo: () => void;
}) {
  const dive = tour.dives.at(-1);
  return (
    <>
      <div className="eu-places eu-thin" data-many={places.length > 4 || undefined}>
        <header className="land-panel">
          <h1>{text.title}</h1>
          <p>{text.about}</p>
        </header>
        <ul>
          {places.map(({ place, looks, sure }) => (
            <li key={place}>
              <button
                type="button"
                aria-pressed={place === at}
                data-silent
                onClick={() => onPick(place)}
              >
                <Terrain place={place} />
                <span>
                  <b className="title">{europaRoomText.places[place]}</b>
                  <span className="eu-ice" data-thin={looks === 'thin' || undefined}>
                    <i aria-hidden="true" />
                    {text[looks]}
                  </span>
                  <small>{sure ? text.sure : text.unsure}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <footer className="mars-foot">
        <div className="eu-why">
          {/* When the memory fails at the very end, no week comes after it to tell of it. */}
          {dive?.week === null && dive.lost > 0.5 && <Result dives={tour.dives} />}
          <Toni>{text.why[why]}</Toni>
        </div>
        <div>
          <MainButton large onClick={onGo}>
            {text.here}
          </MainButton>
        </div>
      </footer>
    </>
  );
}

interface Card {
  readonly key: string;
  readonly words: readonly [name: string, about: string];
  readonly art: ReactNode;
  readonly more?: ReactNode;
}

/** Large cards side by side, each with a picture. */
function Row({
  title,
  about,
  cards,
  onPick,
}: {
  title: string;
  about: string;
  cards: readonly Card[];
  onPick: (key: string) => void;
}) {
  useNumbers(
    cards.map(({ key }) => key),
    onPick,
  );
  return (
    <section className="eu-row" data-many={cards.length} aria-label={title}>
      <header>
        <h1>{title}</h1>
        <p>{about}</p>
      </header>
      <div>
        {cards.map(({ key, words: [name, says], art, more }) => (
          <button
            key={key}
            type="button"
            className="eu-big-card"
            data-silent
            onClick={() => onPick(key)}
          >
            {art}
            <span>
              <b className="title">{name}</b>
              <span>{says}</span>
              {more}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** How much power the radar gets. The picture is as sharp as it will be. */
export function Power({
  risk,
  clear,
  onPick,
}: {
  readonly risk: number;
  /** 0 to 1: how sharp the tired ship can still see. */
  readonly clear: number;
  readonly onPick: (key: string) => void;
}) {
  return (
    <Row
      title={text.power}
      about={text.powerAbout(clear)}
      onPick={onPick}
      cards={[
        {
          key: 'all',
          words: text.powers.all,
          art: <Radar sharp={clear} />,
          more: (
            <span className="mars-facts">
              <span data-low>{text.breaks(risk)}</span>
            </span>
          ),
        },
        {
          key: 'some',
          words: text.powers.some,
          art: <Radar sharp={clear * 0.7} />,
          more: (
            <span className="mars-facts">
              <span data-good>{text.certain}</span>
            </span>
          ),
        },
      ]}
    />
  );
}
const Radar = ({ sharp }: { sharp: number }) => (
  <span
    className="eu-radar-picture"
    style={{ '--blur': `${((1 - sharp) * 6).toFixed(1)}px` } as CSSProperties}
  >
    <Deep sharp={sharp} />
  </span>
);

const SAYS: Readonly<Record<LastWords, ReactNode>> = {
  thanks: (
    <>
      <path d="M132 96q-20-26 2-42 18-10 26 12 8-22 26-12 22 16 2 42l-28 24z" fill="#ff8a7a" />
      <path
        d="M140 72q2-9 9-11"
        stroke="#ffd0c8"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  sleep: (
    <>
      <path d="M176 26a42 42 0 1018 68 52 52 0 01-18-68z" fill="#ffe08a" />
      <circle cx="222" cy="40" r="3" fill="#fff" />
      <circle cx="104" cy="58" r="2.400" fill="#fff" />
      <circle cx="236" cy="82" r="2" fill="#fff" />
    </>
  ),
  hello: (
    <>
      <path
        d="M140 108V66q0-7 6-7t6 7v-20q0-7 6.500-7t6.500 7v18-22q0-7 6.500-7t6.500 7v24-16q0-6 6-6t6 6v34q0 26-26 26-16 0-24-6z"
        fill="#f6d7b8"
      />
      <path
        d="M152 66v18M165 64v20M178 66v18"
        stroke="#c99c74"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M118 44q-10 12-4 26M206 36q12 10 8 26"
        stroke="#9fd4f2"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
};

/** The last message. It takes its time to get there. */
export function Words({ onPick }: { readonly onPick: (key: string) => void }) {
  return (
    <Row
      title={text.words}
      about={text.wordsAbout}
      onPick={onPick}
      cards={WORDS.map((key) => ({
        key,
        words: text.says[key],
        art: (
          <svg viewBox="0 0 320 130" aria-hidden="true">
            <path d="M-200 0h720v130h-720z" fill="#16294a" />
            {SAYS[key]}
          </svg>
        ),
      }))}
    />
  );
}

/** Who presses the last button. */
export function Hands({
  age,
  onPick,
}: {
  readonly age: number;
  readonly onPick: (key: string) => void;
}) {
  return (
    <Row
      title={text.button}
      about={text.buttonAbout}
      onPick={onPick}
      cards={HANDS.map((key) => ({
        key,
        words: text.hands[key](age),
        art: (
          <svg viewBox="0 0 320 130" aria-hidden="true">
            <path d="M-200 0h720v130h-720z" fill="#22324c" />
            <path d="M-200 100h720v30h-720z" fill="#131f35" />
            {key === 'mina' ? (
              <g transform="translate(102 14) scale(1.160)">
                <Mina age={age} />
              </g>
            ) : (
              // Nobody sees the face of whoever plays, only the hand.
              <g>
                <path d="M62 130l52-50 26 22-22 28z" fill="#2f6fb0" />
                <path d="M108 84l8-8 30 24-8 10z" fill="#f4f7fb" />
                <path
                  d="M118 82q16-22 40-26 30-4 62 8 8 4 5 10-3 5-11 3l-32-7q14 10 12 15-3 5-10 2 2 6-3 9-5 2-9-2-4 6-10 4-12 12-26 6z"
                  fill="#e8bd98"
                />
                <path
                  d="M184 72l-20-4M181 88l-18-8M170 96l-14-8"
                  stroke="#c08f6a"
                  strokeWidth="2.500"
                  fill="none"
                  strokeLinecap="round"
                />
              </g>
            )}
            <path d="M206 104h58v14h-58z" fill="#3a4a66" />
            <path d="M214 104q0-18 21-18t21 18z" fill="#e0584a" />
            <path
              d="M222 96q4-6 11-6"
              stroke="#ffb0a4"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        ),
      }))}
    />
  );
}
