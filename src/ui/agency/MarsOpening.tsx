import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { MARS_WINDOWS } from '../../data/company/mars.ts';
import { beginMars } from '../../game/company/mars/agency.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { marsStoryText } from '../../text/mars-story.ts';
import { MainButton } from '../MainButton.tsx';
import { useRest } from './carry.ts';
import { play } from './effects.ts';
import { Mug, Planks, Start } from './openings.tsx';
import { useCompany } from './parts.tsx';
import { Talk } from './Talk.tsx';
import './opening.css';
import './marsOpening.css';

const text = marsStoryText.opening;
/** The pen goes around the day after so long, ms. */
const RING = 750;

/**
 * Chapter 4 begins outside. It is evening, a red dot stands over the hall, and the hermit has
 * brought his telescope. Then the calendar lies on Toni's table, with one day marked.
 */
export function MarsOpening({ stage }: { stage: LandStage }) {
  useRest(stage, 700);
  const [page, setPage] = useState<0 | 1 | 2>(0);
  const box = useRef<HTMLDialogElement>(null);
  // From the last page on the chapter could count as begun, and the day must not move with it.
  const [best] = useState(useCompany().day + MARS_WINDOWS.first);
  useEffect(() => {
    if (page !== 1) return undefined;
    play('paper');
    const timer = setTimeout(() => play('stamp'), RING);
    return () => clearTimeout(timer);
  }, [page]);
  const turn = () => {
    setPage(page === 0 ? 1 : 2);
    // The button that was pressed is gone, so the keyboard goes on with the new one.
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus());
  };
  const [title, about] = page === 0 ? text.sky : text.calendar;
  return (
    <dialog
      ref={box}
      open
      aria-label={text.label}
      className="chapter opening mars-opening"
      data-page={page}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        begin();
      }}
    >
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {page > 0 && <Table best={best} />}
        <g className="mars-evening">
          <Evening />
        </g>
      </svg>
      {page < 2 ? (
        <>
          <button type="button" className="opening-skip" onClick={begin}>
            {text.skip}
          </button>
          <section key={page} className="guide land-sheet pops" aria-live="polite">
            <Talk
              mood={page === 0 ? 'calm' : 'happy'}
              title={title}
              text={about}
              aside={<MainButton onClick={turn}>{text.next}</MainButton>}
            />
          </section>
        </>
      ) : (
        <Start number={4} line={text.line} button={text.begin} onBegin={begin} />
      )}
    </dialog>
  );
}

function begin(): void {
  open(doIt(beginMars()) ? 'mars' : null);
}

/** Always the same stars. Three groups of them twinkle, one after the other. */
const STARS = (() => {
  let dice = 29;
  const next = () => (dice = (dice * 48271) % 2147483647) / 2147483647;
  return [0, 1, 2].map(() =>
    Array.from({ length: 46 }, () => {
      const y = next() ** 1.3 * 500;
      return {
        x: Math.round(next() * 1600),
        y: Math.round(y),
        r: 0.9 + next() ** 4 * 2.4,
        dim: (0.35 + next() * 0.6) * (1 - y / 620),
      };
    }),
  );
})();

const SKY = [
  [0, '#0b1533'],
  [170, '#121f47'],
  [300, '#1f2d5e'],
  [400, '#374173'],
  [476, '#5f527f'],
  [532, '#966779'],
  [574, '#cc8570'],
] as const;
const DARK = '#0c1c2b';

/** Somebody who sits in the grass, seen from behind. */
const sitting = (at: string, coat: string, hair: string) => (
  <g transform={at}>
    <path d="M-34 62c-6-40 6-66 34-66s40 26 34 66z" fill={coat} />
    <path d="M0-4c28 0 40 26 34 66H6C18 40 18 12 0-4z" fill="#000" opacity=".22" />
    <circle cy="-24" r="19" fill={hair} />
    <path d="M0-43a19 19 0 010 38c8-10 8-28 0-38z" fill="#000" opacity=".2" />
  </g>
);

/** The land from the hill, on the first evening on which everybody looks at the same dot. */
function Evening() {
  return (
    <>
      {SKY.map(([y, fill]) => (
        <path
          key={y}
          d={`M-20 ${String(y)}c400-${String(y ? 26 : 0)} 1240-${String(y ? 26 : 0)} 1640 0V900H-20z`}
          fill={fill}
        />
      ))}
      {STARS.map((group, i) => (
        <g
          key={i}
          className="mars-stars"
          style={{ '--late': `${String(i * 1.7)}s` } as CSSProperties}
        >
          {group.map(({ x, y, r, dim }, k) => (
            <circle key={k} cx={x} cy={y} r={r} fill="#fff" opacity={dim} />
          ))}
        </g>
      ))}
      {/* Mars. It is the only one that stays still. */}
      <circle cx="1040" cy="236" r="74" fill="#ff7a4a" opacity=".06" />
      <circle cx="1040" cy="236" r="32" fill="#ff7a4a" opacity=".16" />
      <circle cx="1040" cy="236" r="11" fill="#ff8a58" />
      <circle cx="1037" cy="233" r="5" fill="#ffd9bf" />

      {/* The sea, with a last piece of the day in it. */}
      <path d="M0 604h1600v300H0z" fill="#39466f" />
      <path d="M0 604h1600v10H0z" fill="#d99577" opacity=".7" />
      <path
        d="M980 624h120M1002 636h76M1022 648h36"
        stroke="#ff8a58"
        strokeWidth="4"
        strokeLinecap="round"
        opacity=".55"
      />
      <path d="M420 690c120-46 420-62 700-58s420 26 480 40v230H380z" fill="#1c3f45" />
      <path d="M380 740c260-50 900-56 1220-22v184H340z" fill="#17343c" />

      {/* The hall, right under the dot. Somebody has left the light on. */}
      <g transform="translate(1040 690)">
        <path d="M-150 6v-78Q0-196 150-72V6z" fill="#4c5a75" />
        <path d="M0-134q75 0 150 62V6H0z" fill={DARK} opacity=".28" />
        <path d="M-150-72Q0-196 150-72v14Q0-182-150-58z" fill="#b9862f" />
        <path d="M-84 6v-70H84V6z" fill="#ffd98a" />
        <path d="M-84-64H-20V6h-64z" fill="#2c3b5a" />
        <path d="M36 6v-30c0-14 24-14 24 0V6zM40-36a8 8 0 1116 0 8 8 0 01-16 0z" fill="#2c3b5a" />
        <path d="M-84 6h168l60 26H-30z" fill="#ffd98a" opacity=".16" />
        <path d="M0-134v-52" stroke="#8d99b3" strokeWidth="4" />
        <path d="M0-186h44l-10 12 10 12H0z" fill="#a63a30" />
      </g>
      <g transform="translate(1266 694)">
        <path d="M-52 4v-76H52V4z" fill="#3c4966" />
        <path d="M0-72h52V4H0z" fill={DARK} opacity=".25" />
        <path
          d="M-38-58h18v16h-18zM-10-58H8v16h-18zM18-58h18v16H18zM18-32h18v16H18z"
          fill="#ffd98a"
        />
        <path d="M-38-32h18v16h-18zM-10-32H8v16h-18z" fill="#22304d" />
      </g>
      {/* The next rocket on the pad, with a red lamp on the tower. */}
      <g transform="translate(1448 700)">
        <path d="M-60 6h120l-14-16h-92z" fill="#2a3853" />
        <path d="M-16-10v-118c0-22 8-34 16-42 8 8 16 20 16 42v118z" fill="#8c97ae" />
        <path d="M0-170c8 8 16 20 16 42v118H0z" fill={DARK} opacity=".3" />
        <path d="M-15-134c1-18 8-29 15-36 7 7 14 18 15 36z" fill="#a63a30" />
        <path
          d="M30-10v-170M46-10v-170M30-176l16 18-16 18 16 18-16 18 16 18-16 18 16 18-16 18M16-120h14M16-60h14"
          stroke="#5b4a5f"
          strokeWidth="4"
          fill="none"
        />
        <circle cx="38" cy="-188" r="12" fill="#ff6251" opacity=".25" />
        <circle cx="38" cy="-188" r="5" fill="#ff6251" />
      </g>
      {[700, 748, 800, 1354].map((x, i) => (
        <g key={x} transform={`translate(${String(x)} ${String(694 + (i % 2) * 8)})`}>
          <path d="M-4 6h8v-26h-8z" fill={DARK} />
          <circle cy="-42" r={24 + (i % 2) * 5} fill="#1a3a3a" />
        </g>
      ))}

      {/* The hill in front, the hermit, and the telescope that he never told anybody about. */}
      <path d="M-40 672c120-50 440-62 660 8s320 150 520 260H-40z" fill="#13293a" />
      <path d="M-40 672c120-50 440-62 660 8l-10 6c-220-66-500-52-650-8z" fill="#3a4d5e" />
      <g transform="translate(280 540)">
        <path
          d="M30 0L-26 112M30 0l8 118M30 0l62 106"
          stroke="#7d5a3a"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <g transform="translate(30 -6) rotate(-29)">
          <path d="M-104-13H46v26h-150z" fill="#c9a24a" />
          <path d="M-104 0H46v13h-150z" fill="#8a6a2a" />
          <path d="M46-20h92v40H46z" fill="#d9b45c" />
          <path d="M46 0h92v20H46z" fill="#9a772f" />
          <path d="M132-24h14v48h-14zM40-20h9v40h-9zM-112-9h10v18h-10z" fill="#5a4320" />
        </g>
        {/* He bends down to it, with his hands behind his back. */}
        <g transform="translate(-122 14)">
          <path d="M-18 104c-2-24 0-40 6-52l34 4c2 16 0 32-4 48z" fill="#2c3245" />
          <path d="M-22 62c-10-46 12-80 52-82l20 18c-6 34-24 58-40 70z" fill="#6a5238" />
          <path d="M-22 62c-6-26-2-46 8-60 6 24 18 46 24 66z" fill="#000" opacity=".22" />
          <path d="M-16 34c-12 8-18 18-10 26l24-6z" fill="#6a5238" />
          <path d="M22-14c-8-34 10-52 32-50s28 22 22 40-34 26-54 10z" fill="#8d8478" />
          <path d="M62-52c12 0 18 10 18 20l5 8-9 3c-2 12-10 16-20 14z" fill="#c99672" />
          <path d="M50-18c10 8 24 4 28-6 6 18-2 40-20 46-14-8-18-26-8-40z" fill="#8d8478" />
          <path d="M20-30c-4-26 16-44 42-36 12 4 14 12 10 16-22-4-36 4-52 20z" fill="#a63a30" />
        </g>
      </g>
      {/* Two of the crew wait for their turn. One of them has found it without any telescope. */}
      <g transform="translate(548 610)">
        <path d="M26 24L86-26" stroke="#2f5f8f" strokeWidth="15" strokeLinecap="round" />
        <circle cx="92" cy="-31" r="8" fill="#c99672" />
        {sitting('', '#2f5f8f', '#c8742c')}
      </g>
      {sitting('translate(476 608) scale(.96)', '#8a4a3a', '#2a1c16')}
      <g transform="translate(640 662)">
        <circle r="60" fill="#ffd98a" opacity=".12" />
        <path d="M-9-16H9v28H-9z" fill="#ffe3a0" />
        <path d="M-12-20h24v5h-24zM-12 12h24v6h-24z" fill="#3a2f22" />
        <path d="M-9-20c0-18 18-18 18 0" stroke="#3a2f22" strokeWidth="3" fill="none" />
      </g>
    </>
  );
}

/** The month of the best day as it lies in the calendar, Monday first. */
function monthOf(day: number) {
  // The agency opens on the first of March 2027.
  const best = new Date(Date.UTC(2027, 2, 1 + day));
  const [year, month] = [best.getUTCFullYear(), best.getUTCMonth()];
  return {
    name: new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(best),
    year,
    empty: (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7,
    days: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
    best: best.getUTCDate(),
  };
}

const CELL = [80, 64] as const;

function Table({ best }: { best: number }) {
  const month = monthOf(best);
  const at = (day: number): [number, number] => {
    const i = month.empty + day - 1;
    return [32 + ((i % 7) + 0.5) * CELL[0], 212 + Math.floor(i / 7) * CELL[1]];
  };
  const [x, y] = at(month.best);
  /** The note stands where the paper has room. */
  const left = x > 330;
  return (
    <g className="mars-table">
      <Planks />
      {/* How Toni understands it: two rings, and once in a long while everything is in one line. */}
      <g transform="translate(92 150) rotate(-7)">
        <path d="M10 12h420v440H10z" fill="#0b1526" opacity=".32" />
        <path d="M0 0h420v440H0z" fill="#dfeaf5" />
        <path
          d="M0 44h420M0 88h420M0 132h420M0 176h420M0 220h420M0 264h420M0 308h420M0 352h420M0 396h420M44 0v440M88 0v440M132 0v440M176 0v440M220 0v440M264 0v440M308 0v440M352 0v440M396 0v440"
          stroke="#a9c3dd"
          strokeWidth="1.500"
        />
        <g fill="none" stroke="#26324a" strokeWidth="4" strokeLinecap="round">
          <path d="M210 108c62-2 112 48 112 112s-50 112-112 112S98 284 98 220s48-108 108-112" />
          <path d="M214 40c100 0 178 80 176 182S306 402 206 400 30 316 32 216 116 42 206 40" />
          <path d="M226 210L392 118" stroke="#d8432f" strokeDasharray="3 13" strokeWidth="6" />
        </g>
        <circle cx="210" cy="220" r="26" fill="#ffd23f" stroke="#26324a" strokeWidth="4" />
        <circle cx="308" cy="166" r="16" fill="#2f86c9" stroke="#26324a" strokeWidth="4" />
        <circle cx="366" cy="134" r="13" fill="#d9683a" stroke="#26324a" strokeWidth="4" />
      </g>
      <g className="mars-calendar">
        <path d="M14 18h624v626H14z" fill="#0b1526" opacity=".35" />
        <path d="M0 0h624v626H0z" fill="#fbf8ef" />
        <path d="M0 0h624v116H0z" fill="#d8432f" />
        {[96, 240, 384, 528].map((hole) => (
          <g key={hole}>
            <circle cx={hole} cy="20" r="9" fill="#7c1f13" />
            <path
              d={`M${String(hole)} 20v-34`}
              stroke="#c3cad6"
              strokeWidth="7"
              strokeLinecap="round"
            />
          </g>
        ))}
        <text x="34" y="92" className="mars-month" fill="#fff">
          {month.name}
        </text>
        <text x="590" y="92" textAnchor="end" className="mars-year" fill="#ffd9d0">
          {month.year}
        </text>
        {text.week.map((name, i) => (
          <text
            key={name}
            x={32 + (i + 0.5) * CELL[0]}
            y="156"
            textAnchor="middle"
            className="mars-week"
            fill="#8b8472"
          >
            {name}
          </text>
        ))}
        <path d="M32 172h560" stroke="#e2dccb" strokeWidth="3" />
        {Array.from({ length: month.days }, (_, i) => {
          const [dx, dy] = at(i + 1);
          return (
            <text
              key={i}
              x={dx}
              y={dy + 11}
              textAnchor="middle"
              fill={i + 1 === month.best ? '#d8432f' : '#26324a'}
              className={i + 1 === month.best ? 'mars-best' : 'mars-day'}
            >
              {i + 1}
            </text>
          );
        })}
        <g transform={`translate(${String(x)} ${String(y)})`}>
          <path
            d="M20-34C-18-46-50-22-44 6S8 42 36 26 44-30 6-36-34-24-40-8"
            pathLength="1"
            className="mars-ring"
          />
        </g>
        {/* A yellow note, a little over the edge. */}
        <g
          transform={`translate(${String(left ? -168 : 594)} ${String(y - 66)}) rotate(${left ? '-5' : '5'})`}
        >
          <g className="mars-note">
            <path d="M6 9h196v132H6z" fill="#0b1526" opacity=".28" />
            <path d="M0 0h196v132H0z" fill="#ffe27a" />
            <path d="M0 0h196v22H0z" fill="#f2cc4e" />
            <text x="98" y="68" textAnchor="middle" fill="#26324a">
              {text.note.map((line, k) => (
                <tspan key={line} x="98" dy={k ? 40 : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        </g>
      </g>
      {/* What the telescope has seen: a red dot. Everybody wants a print of it. */}
      <g transform="translate(1290 96) rotate(9)">
        <path d="M8 10h196v230H8z" fill="#0b1526" opacity=".32" />
        <path d="M0 0h196v230H0z" fill="#fbf8ef" />
        <path d="M14 14h168v160H14z" fill="#0b1533" />
        <circle cx="98" cy="94" r="34" fill="#ff7a4a" opacity=".14" />
        <circle cx="98" cy="94" r="15" fill="#e2703f" />
        <path d="M88 84q10-6 20 0-4 4-10 4t-10-4z" fill="#ffe9dc" />
        <circle cx="44" cy="46" r="1.800" fill="#fff" />
        <circle cx="150" cy="130" r="1.600" fill="#fff" />
        <circle cx="140" cy="40" r="1.300" fill="#fff" />
      </g>
      <g transform="translate(1440 668)">
        <Mug />
      </g>
    </g>
  );
}
