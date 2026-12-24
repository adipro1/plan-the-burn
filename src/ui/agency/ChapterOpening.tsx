import { useEffect, useRef, useState } from 'react';
import { beginRockets } from '../../game/company/rocket/agency.ts';
import { chaptersOf } from '../../game/company/chapters.ts';
import { LATER_LAUNCH_PRICE, LAUNCH_PRICE } from '../../game/company/flight.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { doIt, open } from '../../state/agencyStore.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { journeyText } from '../../text/journey.ts';
import { MainButton } from '../MainButton.tsx';
import { price } from '../format.ts';
import { useRest } from './carry.ts';
import { play } from './effects.ts';
import { JourneyCloth, JourneyPatch } from './JourneyPictures.tsx';
import { Talk } from './Talk.tsx';
import { WrenDrawing } from './WrenDrawing.tsx';
import { useCompany } from './parts.tsx';
import './opening.css';

const text = chapterTwoText.opening;
/** The stamp comes down on the letter after so long, ms. */
const STAMPS = 1150;

/**
 * Chapter 2 begins at the table: a letter, an old drawing on top of it, and the patch of the
 * chapter on both. The chapter counts as begun when the last page is left.
 */
export function ChapterOpening({ stage }: { stage: LandStage }) {
  useRest(stage, 700);
  const [page, setPage] = useState<0 | 1 | 2>(0);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    play('paper');
    if (page !== 0) return undefined;
    const timer = setTimeout(() => play('stamp'), STAMPS);
    return () => clearTimeout(timer);
  }, [page]);
  const turn = () => {
    setPage(page === 0 ? 1 : 2);
    // The button that was pressed is gone, so the keyboard goes on with the new one.
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus());
  };
  const talk = page === 0 ? text.letterTalk : text.drawingTalk;
  return (
    <dialog
      ref={box}
      open
      aria-label={text.label}
      className="chapter opening"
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
        <Start onBegin={begin} />
      )}
    </dialog>
  );
}

function begin(): void {
  doIt(beginRockets());
  open(null);
}

/** The name of the chapter, and the goals that nobody has reached yet. */
function Start({ onBegin }: { onBegin: () => void }) {
  const chapter = chaptersOf({ ...useCompany(), chapter: 2 })[1];
  useEffect(() => {
    const timer = setTimeout(() => play('confirm'), 350);
    return () => clearTimeout(timer);
  }, []);
  if (!chapter) return null;
  return (
    <section className="opening-start">
      <JourneyCloth />
      <JourneyPatch name={chapter.key} className="opening-patch" />
      <div className="land-sheet opening-title">
        <p className="font-semibold text-sky">{journeyText.chapter(chapter.number)}</p>
        <h1>{journeyText.names[chapter.key]}</h1>
        <p className="mt-2 text-lg text-muted">{text.line}</p>
        <ol>
          {chapter.goals.map((goal) => (
            <li key={goal}>
              <JourneyPatch name={goal} sewn={0} />
              <span>{journeyText.goals[goal]}</span>
            </li>
          ))}
        </ol>
        <MainButton onClick={onBegin}>{text.begin}</MainButton>
      </div>
    </section>
  );
}

const PLANKS = [0, 148, 306, 452, 610, 760, 912];

/** Toni's table from above. Everything on it is a flat piece, like on the patches. */
function Table() {
  const { letter } = text;
  const lines = letter.lines(price(LATER_LAUNCH_PRICE), price(LAUNCH_PRICE));
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M0 0h1600v900H0z" fill="#8a5a36" />
      {PLANKS.map((y, i) => (
        <g key={y} transform={`translate(0 ${String(y)})`}>
          <path d="M0 0h1600v156H0z" fill={i % 2 ? '#94623c' : '#875733'} />
          <path d="M0 0h1600v4H0z" fill="#5b3820" />
          <g fill="none" stroke="#6f4526" strokeWidth="2.500" opacity=".55">
            <path d={`M0 42c300-${String(14 + i * 2)} 520 18 900 0s480-12 700 6`} />
            <path d={`M0 96c260 16 620-${String(20 - i)} 980 4s420 10 620-8`} />
            <path d={`M${String(160 + i * 190)} 70c40-22 90-22 130 0-40 20-90 20-130 0z`} />
          </g>
        </g>
      ))}
      <path
        d="M700 0h5v148h-5zM1180 306h5v146h-5zM380 452h5v158h-5zM940 760h5v140h-5z"
        fill="#5b3820"
      />
      {/* The lamp hangs over the middle. */}
      <ellipse cx="800" cy="380" rx="760" ry="470" fill="#ffd98a" opacity=".1" />
      <ellipse cx="800" cy="380" rx="520" ry="330" fill="#ffd98a" opacity=".1" />

      {/* Rings of old coffee, a pencil, and what is left of the cake. */}
      <circle cx="1300" cy="700" r="62" fill="none" stroke="#5b3820" strokeWidth="6" opacity=".5" />
      <Cake />
      <g transform="translate(1290 150) rotate(28)">
        <path d="M4 10h250v16H4z" fill="#0b1526" opacity=".3" />
        <path d="M0 0h222v16H0z" fill="#ffb71b" />
        <path d="M0 5h222v6H0z" fill="#d18e00" />
        <path d="M222 0l34 8-34 8z" fill="#f2d7ac" />
        <path d="M244 5.200l12 2.800-12 2.800z" fill="#2a2f3a" />
        <path d="M-22 0h22v16h-22z" fill="#d8432f" />
        <path d="M-6 0h10v16H-6z" fill="#c3cad6" />
      </g>
      <g transform="translate(120 640) rotate(-32)">
        <path d="M6 12h190v12H6z" fill="#0b1526" opacity=".3" />
        <path d="M80 2h116l10 4-10 4H80z" fill="#c3cad6" />
        <path d="M0-8h84c8 0 8 28 0 28H0c-10 0-10-28 0-28z" fill="#d8432f" />
        <path d="M4 1h76M4 11h76" stroke="#8d2417" strokeWidth="3" />
      </g>

      <g className="opening-letter">
        <path d="M12 14h470v610H12z" fill="#0b1526" opacity=".35" />
        <path d="M0 0h470v610H0z" fill="#fbf8ef" />
        <path d="M0 204h470M0 408h470" stroke="#e2dccb" strokeWidth="3" />
        <path d="M0 0h470v92H0z" fill="#24508c" />
        <g transform="translate(58 46)">
          <circle r="30" fill="#fbf8ef" />
          <path
            d="M0-22c6 5 8 12 8 20v14H-8V-2c0-8 2-15 8-20zM-8 4l-7 12h7zM8 4l7 12H8z"
            fill="#24508c"
          />
          <path d="M-24 18h48" stroke="#d8432f" strokeWidth="4" />
        </g>
        <text x="106" y="44" className="opening-firm" fill="#fff">
          {letter.from[0]}
        </text>
        <text x="106" y="70" className="opening-small" fill="#cfe0f4">
          {letter.from[1]}
        </text>
        <g fill="#26324a" className="opening-lines">
          <text x="40" y="152">
            {letter.hello}
          </text>
          <text x="40" y="206" className="opening-price">
            {lines[0]}
          </text>
          <text x="40" y="244">
            {lines[1]}
          </text>
          <text x="40" y="298">
            {lines[2]}
          </text>
          <text x="40" y="336">
            {lines[3]}
          </text>
        </g>
        <path
          d="M42 402c18-40 30-34 26-6s18 14 26-8 10 22 24 8 14-26 22-12 8 14 28 2 40-8 66-14"
          fill="none"
          stroke="#24508c"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <g className="opening-stamp">
          <path d="M0 0h230v78H0z" fill="none" stroke="#d8432f" strokeWidth="8" />
          <text x="115" y="54" textAnchor="middle" fill="#d8432f">
            {letter.stamp}
          </text>
        </g>
      </g>
      <g className="opening-drawing">
        <WrenDrawing />
      </g>
      <g className="opening-mug">
        <Mug />
      </g>
    </svg>
  );
}

/** Coffee, seen from above. From the second page on it stands where it belongs: on the letter. */
const Mug = () => (
  <>
    <circle cx="12" cy="16" r="70" fill="#0b1526" opacity=".35" />
    <path d="M58-16h40c16 0 16 32 0 32H58z" fill="none" stroke="#e8eef5" strokeWidth="13" />
    <circle r="68" fill="#f4f7fb" />
    <circle r="58" fill="#c3cfde" />
    <circle r="54" fill="#4a2716" />
    <path d="M-38-10c12-24 44-30 62-14-20-6-44 0-52 20-2 8-14 4-10-6z" fill="#7a4a2c" />
    <g fill="none" stroke="#e9cfae" strokeWidth="3.500" strokeLinecap="round">
      <path d="M8 18c10 4 20 0 24-8" />
    </g>
  </>
);

const Cake = () => (
  <g transform="translate(300 170)">
    <ellipse cx="8" cy="12" rx="118" ry="112" fill="#0b1526" opacity=".3" />
    <circle r="112" fill="#f4f7fb" />
    <circle r="88" fill="#dbe4ee" />
    <circle r="82" fill="#f4f7fb" />
    <path d="M-46 34L34-44c22 14 32 36 30 62z" fill="#ff9fb4" />
    <path d="M-46 34L64 18l-2 18-104 14z" fill="#8a4b2c" />
    <path d="M-44 42l107-15v5L-43 47z" fill="#f6d9a0" />
    <circle cx="34" cy="-12" r="12" fill="#d8432f" />
    <circle cx="30" cy="-16" r="3.500" fill="#fff" opacity=".7" />
    <g fill="#8a4b2c">
      <circle cx="-30" cy="-34" r="4" />
      <circle cx="-14" cy="-52" r="3" />
      <circle cx="-44" cy="-12" r="3" />
      <circle cx="16" cy="62" r="3.500" />
    </g>
    <g transform="rotate(64) translate(-70 -118)">
      <path d="M0 0h118v8H0z" fill="#aab6c6" />
      <path
        d="M118-7h40M118 4h44M118 15h40M118-9v26"
        stroke="#aab6c6"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </g>
  </g>
);
