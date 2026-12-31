import { useState } from 'react';
import { MARS_WINDOWS } from '../../data/company/mars.ts';
import type { Voyage } from '../../game/company/mars/state.ts';
import {
  flyVoyage,
  HEIGHTS,
  type VoyageOption,
  type VoyageQuestion,
} from '../../game/company/mars/voyage.ts';
import { speedOut } from '../../sim/mars/voyage.ts';
import { marsRoomText } from '../../text/mars-room.ts';
import { Face } from '../agency/Face.tsx';
import { million } from '../format.ts';
import { MarsBall, Orbiter } from './draw/Craft.tsx';
import { Sheet, useNumbers } from './pieces.tsx';

const text = marsRoomText.ask;

/** A craft calls. The picture says what the answers mean, the words only name them. */
export function Call({
  voyage,
  question,
  accent,
  cover,
  onAnswer,
}: {
  readonly voyage: Voyage;
  readonly question: VoyageQuestion;
  readonly accent: string;
  readonly cover: (pixels: number) => void;
  readonly onAnswer: (key: string) => void;
}) {
  const { ask, options, sign } = question;
  const [over, setOver] = useState<string | null>(null);
  useNumbers(
    options.map(({ key }) => key),
    onAnswer,
  );
  const words = text[ask];
  const says = words.says(voyage.name);
  const { dose } = flyVoyage(voyage.plan, voyage.choices);
  return (
    <Sheet label={says} className="mars-call" role="alertdialog" cover={cover}>
      <figure className="mars-call-picture" data-ask={ask}>
        {ask === 'swing' && <SwingPicture late={voyage.plan.late} chosen={over} />}
        {ask === 'storm' && (
          <StormPicture
            voyage={voyage}
            accent={accent}
            asleep={over === 'sleep'}
            had={dose}
            range={options.find(({ key }) => key === over)?.dose ?? null}
          />
        )}
        {ask === 'course' && <CoursePicture chosen={over} drifts={sign === 'drifts'} />}
      </figure>
      <div className="mars-call-words">
        <header>
          <span className="mars-face">
            <Face portrait="toni" mood={ask === 'storm' ? 'worried' : 'calm'} />
          </span>
          <div>
            <p className="text-sm font-semibold text-sky">{text.who}</p>
            <h1 className="text-xl">{says}</h1>
          </div>
        </header>
        <p className="text-muted">{words.about}</p>
        {words.signs[sign] && <p className="mars-sign">{words.signs[sign]}</p>}
        <ul>
          {options.map((option) => (
            <li key={option.key}>
              <Choice ask={ask} option={option} onOver={setOver} onAnswer={onAnswer} />
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}

function Choice({
  ask,
  option: { key, fuel, fuelLow, fuelHigh, pays, gives, height, dose },
  onOver,
  onAnswer,
}: {
  ask: VoyageQuestion['ask'];
  option: VoyageOption;
  onOver: (key: string | null) => void;
  onAnswer: (key: string) => void;
}) {
  const [name, price] = text.choice(ask, key);
  const look = () => onOver(key);
  const away = () => onOver(null);
  return (
    <button
      type="button"
      className="trouble-choice mars-choice"
      onMouseEnter={look}
      onMouseLeave={away}
      onFocus={look}
      onBlur={away}
      onClick={() => onAnswer(key)}
      data-silent
    >
      <span className="title text-lg">{name}</span>
      <span className="mars-facts">
        {height !== undefined && <span>{text.height(height)}</span>}
        {gives !== undefined && <span data-good>{text.gives(gives)}</span>}
        {pays !== undefined && <span data-good>{text.pays(million(pays))}</span>}
        <span data-good={fuel < 0.005 || undefined} data-low={fuel > 0.3 || undefined}>
          {fuelLow !== undefined && fuelHigh !== undefined
            ? text.fuelBetween(fuelLow, fuelHigh)
            : text.fuel(fuel)}
        </span>
      </span>
      <span className="trouble-price">{price}</span>
      {dose && (
        <span className="mars-dose">
          {text.radiation}
          <Dose had={0} range={dose} />
          {text.dose(...dose)}
        </span>
      )}
    </button>
  );
}

const at = (share: number) => `${(Math.min(1, share) * 100).toFixed(1)}%`;

/** What the electronics have taken, and between what and what the next hour may add. */
export function Dose({
  had,
  range,
}: {
  readonly had: number;
  readonly range: readonly [number, number] | null;
}) {
  return (
    <span className="mars-dose-bar" aria-hidden="true">
      <i style={{ width: at(had) }} />
      {range && (
        <i
          data-may
          style={{ left: at(had + range[0]), width: at(Math.max(0.012, range[1] - range[0])) }}
        />
      )}
    </span>
  );
}

const GROUND = 6378;
const PULL = 398_600;
/** km/s with which it falls back from its wide loop. */
const COMES = 1;

/** On the picture, or not far outside of it. */
const inside = ([x, y]: readonly [number, number]) => Math.hypot(x, y) < 620;
/** How far a hyperbola can turn away from its lowest point. */
const end = (e: number) => Math.acos(-1 / e);

/**
 * The line past the Earth, to scale. It comes slowly and leaves fast, so each half is a piece of its
 * own hyperbola. It always comes from the same side, and the picture shows how far it is bent.
 */
function pastEarth(height: number, out: number, r: number) {
  const low = GROUND + height;
  const oval = (speed: number) => 1 + (low * speed ** 2) / PULL;
  const [a, b] = [oval(COMES), oval(out)];
  const comes = (84 * Math.PI) / 180;
  const nearest = comes + end(a);
  const point = (e: number, angle: number): readonly [number, number] => {
    const far = ((low * (1 + e)) / (1 + e * Math.cos(angle)) / GROUND) * r;
    return [far * Math.cos(nearest + angle), -far * Math.sin(nearest + angle)];
  };
  const line = (e: number, from: number, to: number) =>
    Array.from({ length: 61 }, (_, i) => point(e, from + ((to - from) * i) / 60));
  return {
    line: [...line(a, -end(a) * 0.992, 0), ...line(b, 0, end(b) * 0.985)].filter(inside),
    nearest: point(a, 0),
  };
}

const pathOf = (line: readonly (readonly [number, number])[]) =>
  `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;

function SwingPicture({ late, chosen }: { late: number; chosen: string | null }) {
  const out = speedOut(late, MARS_WINDOWS.trip);
  const r = 50;
  return (
    <svg viewBox="-150 -156 440 312" aria-hidden="true">
      <defs>
        <radialGradient id="mars-earth" cx=".34" cy=".3" r=".8">
          <stop offset="0" stopColor="#59b3f0" />
          <stop offset=".6" stopColor="#2473b5" />
          <stop offset="1" stopColor="#0d2947" />
        </radialGradient>
        <clipPath id="mars-earth-cut">
          <circle r={r} />
        </clipPath>
      </defs>
      <circle r={r + 5} fill="#5cc0ff" opacity=".2" />
      <circle r={r} fill="url(#mars-earth)" />
      <g clipPath="url(#mars-earth-cut)" fill="#58b076" opacity=".9">
        <path d="M-46-26q16-22 34-14t10 20-20 12-14 16-14-8zM10-2q18-10 30 4t2 26-20 10-2-18-10-22zM-16 32q14-6 24 2t-6 12-18-14z" />
      </g>
      {Object.entries(HEIGHTS).map(([key, height]) => {
        const { line, nearest } = pastEarth(height, out, r);
        const on = chosen === key;
        // The name stands on its line, a little before it leaves the picture.
        const [x, y] = line.findLast(([a, b]) => a < 214 && b > -110) ?? nearest;
        return (
          <g
            key={key}
            className="mars-pass"
            data-on={on || undefined}
            data-dim={(chosen !== null && !on) || undefined}
          >
            <path d={pathOf(line)} pathLength={1} />
            <circle cx={nearest[0]} cy={nearest[1]} r="4.500" />
            <text x={x} y={y - 12} textAnchor="end">
              {text.choice('swing', key)[0]}
            </text>
          </g>
        );
      })}
      <text x="-128" y="-134" className="mars-note">
        {text.drawing.from}
      </text>
      <text x="280" y="-136" textAnchor="end" className="mars-note">
        {text.drawing.to}
      </text>
    </svg>
  );
}

const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const SPARKS = Array.from({ length: 58 }, (_, i) => ({
  x: 96 + seeded(i) ** 0.8 * 190,
  y: 16 + seeded(i + 100) * 176,
  r: 1.4 + seeded(i + 200) * 2.6,
  late: seeded(i + 300) * 2.4,
}));

function StormPicture({
  voyage: { kind },
  accent,
  asleep,
  had,
  range,
}: {
  voyage: Voyage;
  accent: string;
  asleep: boolean;
  had: number;
  range: readonly [number, number] | null;
}) {
  return (
    <>
      <svg viewBox="0 0 440 214" aria-hidden="true">
        <circle cx="-26" cy="104" r="96" fill="#ff9a3c" opacity=".22" />
        <circle cx="-26" cy="104" r="76" fill="#ffc65c" />
        <path
          d="M48 56q30-34 58-8-12-2-20 12M50 152q36 30 60-2-14 6-26-6"
          fill="none"
          stroke="#ffc65c"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <g fill="#ffb27a">
          {SPARKS.map(({ x, y, r, late }) => (
            <circle
              key={`${String(x)} ${String(y)}`}
              className="mars-spark"
              cx={x}
              cy={y}
              r={r}
              style={{ animationDelay: `${(-late).toFixed(2)}s` }}
            />
          ))}
        </g>
        <g
          transform="translate(222 30) scale(.94)"
          className="mars-sleeper"
          data-asleep={asleep || undefined}
        >
          <OnItsWay kind={kind} accent={accent} />
        </g>
        {asleep && (
          <g className="mars-zzz" fill="#a3b5cc" fontWeight="800">
            <text x="352" y="62" fontSize="20">
              z
            </text>
            <text x="370" y="42" fontSize="26">
              z
            </text>
            <text x="392" y="22" fontSize="32">
              z
            </text>
          </g>
        )}
      </svg>
      <figcaption className="mars-radiation">
        <b>{text.radiation}</b>
        <Dose had={had} range={range} />
        <span>
          <span>{text.had}</span>
          <span>{text.limit}</span>
        </span>
      </figcaption>
    </>
  );
}

/** In between, everything that will land is still folded into its shell. */
export function OnItsWay({
  kind,
  accent,
}: {
  readonly kind: Voyage['kind'];
  readonly accent: string;
}) {
  if (kind === 'orbiter' || kind === 'asteroid')
    return (
      <svg viewBox="0 0 190 124" width="190" height="124">
        <Orbiter accent={accent} />
      </svg>
    );
  return (
    <g transform="translate(96 62) rotate(-90)">
      <path d="M-46 14Q-40-34-14-44H14Q40-34 46 14z" fill="#fbf8f0" />
      <path d="M-38-10Q-32-30-14-44H14Q32-30 38-10z" fill={accent} />
      <path d="M-46 14h92q4 0 2 5Q30 44 0 44T-48 19q-2-5 2-5z" fill="#8a4a2c" />
      <path d="M-20-44h40v-14h-40z" fill="#c5c1b8" />
      <path d="M-34-58h68v-8h-68z" fill="#22418c" />
      <circle cy="-8" r="6" fill="#4a505c" />
    </g>
  );
}

const CLOUD = Array.from({ length: 46 }, (_, i) => {
  // Most guesses lie near the middle, a few far out.
  const far = Math.sqrt(-2 * Math.log(1 - seeded(i + 500) * 0.985)) / 2.2;
  const angle = seeded(i + 700) * Math.PI * 2;
  return [far * Math.cos(angle), far * Math.sin(angle)] as const;
});

/**
 * Where it may arrive. Now the cloud is off the ring. A push now brings it over, but what was
 * measured badly stays as a wide cloud, and with a leak it is drawn out long. Later it is small.
 */
function CoursePicture({ chosen, drifts }: { chosen: string | null; drifts: boolean }) {
  const [x, y, wide, high, turn] =
    chosen === 'now'
      ? drifts
        ? [36, -16, 86, 26, -24]
        : [6, -4, 30, 24, 0]
      : chosen === 'wait'
        ? [0, 0, 11, 11, 0]
        : [104, -48, drifts ? 74 : 40, 34, -24];
  return (
    <svg viewBox="-190 -112 400 262" aria-hidden="true">
      <g transform="translate(-96 60)">
        <MarsBall r={74} />
      </g>
      <g fill="none" stroke="#43d692">
        <circle r="30" strokeWidth="4" />
        <circle r="44" strokeWidth="1.500" opacity=".5" />
        <path d="M-58 0h20M38 0h20M0-58v20M0 38v20" strokeWidth="2.500" />
      </g>
      <text x="0" y="78" textAnchor="middle" className="mars-note">
        {text.drawing.target}
      </text>
      <g
        className="mars-cloud"
        style={{
          transform: `translate(${String(x)}px, ${String(y)}px) rotate(${String(turn)}deg)`,
        }}
      >
        {CLOUD.map(([a, b]) => (
          <circle
            key={a}
            r="3.200"
            className="mars-guess"
            style={{
              transform: `translate(${(a * wide).toFixed(1)}px, ${(b * high).toFixed(1)}px)`,
            }}
          />
        ))}
      </g>
    </svg>
  );
}
