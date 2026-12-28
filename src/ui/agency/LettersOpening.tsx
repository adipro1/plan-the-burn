import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { beginMoon } from '../../game/company/moonway.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { chapterThreeText } from '../../text/chapter-three.ts';
import { MainButton } from '../MainButton.tsx';
import { useRest } from './carry.ts';
import { play } from './effects.ts';
import { Mug, Planks, Start } from './openings.tsx';
import { Talk } from './Talk.tsx';
import './opening.css';
import './letters.css';

const text = chapterThreeText.opening;

/**
 * Chapter 3 begins at the same table. The postman tips his bag out over it, wave after wave, until
 * no wood is left to see. Then nine letters come to the top.
 */
export function LettersOpening({ stage }: { stage: LandStage }) {
  useRest(stage, 700);
  const [page, setPage] = useState<0 | 1 | 2>(0);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (page === 2) return undefined;
    const sounds = page === 0 ? WAVES : [0, 1, 2];
    const timers = sounds.map((i) =>
      setTimeout(() => play('paper'), page === 0 ? 250 + i * 330 : i * 170),
    );
    return () => timers.forEach(clearTimeout);
  }, [page]);
  const turn = () => {
    setPage(page === 0 ? 1 : 2);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus());
  };
  const talk = page === 0 ? text.talk : text.openTalk;
  return (
    <dialog
      ref={box}
      open
      aria-label={text.label}
      className="chapter opening post"
      data-page={page}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        begin();
      }}
    >
      <Table />
      {page < 2 ? (
        <>
          <button type="button" className="opening-skip" onClick={begin}>
            {text.skip}
          </button>
          <section key={page} className="guide land-sheet pops" aria-live="polite">
            <Talk
              mood={page === 0 ? 'worried' : 'happy'}
              title={talk[0] ?? ''}
              text={talk[1]}
              aside={<MainButton onClick={turn}>{text.next}</MainButton>}
            />
          </section>
        </>
      ) : (
        <Start number={3} line={text.line} button={text.begin} onBegin={begin} />
      )}
    </dialog>
  );
}

function begin(): void {
  open(doIt(beginMoon()) ? 'astronauts' : null);
}

/** Always the same heap, so that nothing jumps when the page is drawn again. */
const chance = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const WAVES = [0, 1, 2, 3, 4, 5];
const PAPERS = ['#fbf8ef', '#f3ead6', '#e9d3ad', '#dfeaf5', '#f6d9d3', '#e4edd8', '#d9b98a'];
const STAMPS = ['#d8432f', '#24508c', '#3f7d4e', '#c98a12', '#7a4a86'];
const EACH = 27;

interface Letter {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  readonly paper: string;
  readonly stamp: string;
  readonly kind: number;
}
/** They fall in rows, so that no part of the table stays free, and lie as crooked as they like. */
const HEAP: readonly (readonly Letter[])[] = WAVES.map((wave) =>
  Array.from({ length: EACH }, (_, i): Letter => {
    const n = wave * EACH + i + 1;
    return {
      x: -60 + ((i % 9) + chance(n)) * 192,
      y: -30 + (Math.floor(i / 9) + chance(n + 900)) * 320,
      turn: (chance(n + 1800) - 0.5) * 76,
      paper: PAPERS[Math.floor(chance(n + 2700) * PAPERS.length)] ?? '#fbf8ef',
      stamp: STAMPS[Math.floor(chance(n + 3600) * STAMPS.length)] ?? '#d8432f',
      kind: Math.floor(chance(n + 4500) * 5),
    };
  }),
);

/** 210 by 136. From the front, from the back, by air, and one with a window. */
function Envelope({ paper, stamp, kind }: Pick<Letter, 'paper' | 'stamp' | 'kind'>) {
  return (
    <>
      <path d="M7 9h210v136H7z" fill="#0b1526" opacity=".28" />
      <path d="M0 0h210v136H0z" fill={paper} />
      {kind === 0 ? (
        <path
          d="M0 0l105 78L210 0M0 136l78-78M210 136l-78-78"
          fill="none"
          stroke="#0b1526"
          strokeOpacity=".22"
          strokeWidth="3"
        />
      ) : (
        <>
          {kind === 1 && (
            <path
              d="M0 0h210v136H0zM9 9v118h192V9z"
              fill={stamp}
              fillRule="evenodd"
              opacity=".75"
            />
          )}
          <path d="M164 16h30v36h-30z" fill={stamp} />
          <path d="M170 22h18v24h-18z" fill="#fff" opacity=".35" />
          <path
            d="M128 26c10-8 18 8 28 0M128 38c10-8 18 8 28 0"
            fill="none"
            stroke="#26324a"
            strokeOpacity=".45"
            strokeWidth="2.500"
          />
          {kind === 2 ? (
            <path d="M26 66h96v44H26z" fill="#fff" opacity=".65" />
          ) : (
            <path
              d="M52 78c20-6 30 5 52 0s34-3 48 1M52 96c16-4 34 4 60-1M52 113c12-3 22 2 36 0"
              fill="none"
              stroke="#26324a"
              strokeOpacity=".7"
              strokeWidth="3.500"
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </>
  );
}

/** The pages that have come out of their envelopes: place, turn, colour of the paper. */
const PAGES = [
  [150, 96, -9, '#fbf8ef'],
  [1130, 84, 7, '#dfeaf5'],
  [1180, 470, -6, '#f6d9d3'],
  [84, 498, 6, '#f3ead6'],
  [760, 60, 3, '#e4edd8'],
] as const;

/** Where the nine lie that Toni has read twice. */
const NINE = [
  [286, 96, -5],
  [492, 70, 3],
  [700, 92, -2],
  [908, 66, 4],
  [1112, 98, -4],
  [388, 262, 4],
  [596, 244, -3],
  [806, 262, 2],
  [1012, 246, -4],
] as const;

const at = (x: number, y: number, turn: number) =>
  `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`;
const late = (seconds: number) => ({ '--late': `${seconds.toFixed(2)}s` }) as CSSProperties;

function Table() {
  const { letters } = text;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Planks />
      <g transform="translate(1330 690)">
        <Mug />
      </g>
      {HEAP.map((wave, i) => (
        <g key={WAVES[i]} className="post-wave" style={late(0.2 + i * 0.33)}>
          {wave.map((one) => (
            <g key={`${String(one.x)} ${String(one.y)}`} transform={at(one.x, one.y, one.turn)}>
              <Envelope {...one} />
            </g>
          ))}
        </g>
      ))}
      <g className="post-pages">
        {PAGES.map(([x, y, turn, paper], i) => (
          <g key={x} transform={at(x, y, turn)}>
            <g className="post-page" style={late(2.2 + i * 0.12)}>
              <path d="M8 10h350v164H8z" fill="#0b1526" opacity=".3" />
              <path d="M0 0h350v164H0z" fill={paper} />
              <path d="M0 82h350" stroke="#26324a" strokeOpacity=".12" strokeWidth="2.500" />
              <text x="30" y={letters.lines[i]?.length === 1 ? 94 : 70}>
                {letters.lines[i]?.map((line, k) => (
                  <tspan key={line} x="30" dy={k ? 42 : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          </g>
        ))}
        {/* The small advertisement that has done all this, cut out of a newspaper. */}
        <g transform={at(610, 300, -3)}>
          <g className="post-page" style={late(3)}>
            <path d="M8 10l372 6 4 214-376-4z" fill="#0b1526" opacity=".35" />
            <path
              d="M0 4l60-4 62 5 70-5 64 4 62-4 54 3 4 214-70 5-62-6-60 6-66-4-58 4-62-5z"
              fill="#e8e4d8"
            />
            <path d="M22 24h332v170H22z" fill="none" stroke="#26324a" strokeWidth="4" />
            <text x="188" y="78" textAnchor="middle" className="post-advert">
              {letters.advert.map((line, k) => (
                <tspan key={line} x="188" dy={k ? 44 : 0}>
                  {line}
                </tspan>
              ))}
            </text>
          </g>
        </g>
      </g>
      <g className="post-nine">
        <path d="M0 0h1600v900H0z" fill="#0b1526" opacity=".5" />
        {NINE.map(([x, y, turn], i) => (
          <g key={x} transform={`${at(x * 1.24 - 192, y * 1.3 - 20, turn)} scale(1.2)`}>
            <g className="post-best" style={late(0.15 + i * 0.08)}>
              <Envelope
                paper={PAPERS[i % 5] ?? '#fbf8ef'}
                stamp={STAMPS[i % STAMPS.length] ?? '#d8432f'}
                kind={i % 3 === 1 ? 1 : 3}
              />
              {/* A corner that has been turned over more than once. */}
              <path d="M0 0h30L0 26z" fill="#ffb71b" />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
