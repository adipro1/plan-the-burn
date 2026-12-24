import { useEffect, useRef, useState } from 'react';
import { chaptersOf } from '../../game/company/chapters.ts';
import { chapterNow } from '../../game/company/journey.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { open } from '../../state/agencyStore.ts';
import { canTurnPage } from '../../state/chapter.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { flightText } from '../../text/flight.ts';
import { journeyText } from '../../text/journey.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { useRest } from '../agency/carry.ts';
import { JourneyMap } from '../agency/JourneyMap.tsx';
import { Treats } from '../agency/JourneyScreen.tsx';
import { Patch } from '../agency/Patch.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { paintEarth } from './paintEarth.ts';

const SIZE = 900;

/** The end of the chapter, and then a look at what comes next. */
export function ChapterEnd({ stage, onClose }: { stage: LandStage; onClose: () => void }) {
  useRest(stage, 900);
  const [ahead, setAhead] = useState(false);
  return ahead ? <Ahead onClose={onClose} /> : <Summary onClose={() => setAhead(true)} />;
}

/** The journey, with the thread already on its way to the next chapter. */
function Ahead({ onClose }: { onClose: () => void }) {
  const company = useCompany();
  const chapters = chaptersOf(company);
  const { number } = chapterNow(company);
  const next = chapters[number];
  const box = useRef<HTMLDialogElement>(null);
  // The button that was pressed is gone, so the keyboard goes on with the new one.
  useEffect(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus(), []);
  const text = journeyText;
  const { offer } = chapterTwoText;
  const ready = canTurnPage(company);
  if (!next) return null;
  return (
    <dialog
      ref={box}
      open
      aria-label={text.next(text.names[next.key])}
      className="chapter chapter-next"
    >
      <JourneyMap chapters={chapters} now={number} chosen={next.number} />
      <h1 className="journey-title">{text.title}</h1>
      <section className="journey-ticket">
        <div className="journey-words">
          <p>
            <span className="text-sky">{text.chapter(next.number)}</span>
          </p>
          <h2 className="title">{text.names[next.key]}</h2>
          <p>{ready ? offer.text : text.tease.text}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {ready && (
              <MainButton
                onClick={() => {
                  onClose();
                  open('chapter');
                }}
              >
                {offer.begin}
              </MainButton>
            )}
            {ready ? (
              <SideButton onClick={onClose}>{offer.later}</SideButton>
            ) : (
              <MainButton onClick={onClose}>{text.tease.button}</MainButton>
            )}
          </div>
        </div>
        <Treats chapter={next} />
      </section>
    </dialog>
  );
}

/** The three satellites and their first photo of the whole Earth. */
function Summary({ onClose }: { onClose: () => void }) {
  const { day, reports, contracts, name } = useCompany();
  const text = flightText.chapter;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    play('confirm');
    if (canvas.current)
      paintEarth(canvas.current, { latitude: 24, longitude: -18 }).catch(console.error);
  }, []);
  const numbers = [
    text.days(day),
    text.flights(reports.length),
    text.lost(reports.filter(({ outcome }) => outcome === 'lost').length),
    text.jobs(contracts.filter(({ stage }) => stage === 'done').length),
  ];
  return (
    <dialog open aria-label={text.title} className="chapter">
      <div className="chapter-photo">
        <Orbits behind />
        <canvas ref={canvas} width={SIZE} height={SIZE} aria-label={text.caption} />
        <Orbits />
      </div>
      <div>
        <Patch mission="earth-photos" size={112} />
        <h1 className="mt-5">{text.title}</h1>
        <p className="mt-3 text-xl">{text.text(name)}</p>
        <ul className="chapter-numbers">
          {numbers.map(([value, what]) => (
            <li key={what}>
              <strong className="title">{value}</strong> {what}
            </li>
          ))}
        </ul>
        <div className="mt-7">
          <MainButton onClick={onClose}>{text.button}</MainButton>
        </div>
      </div>
    </dialog>
  );
}

/** Three rings around the Earth. The half behind it is drawn first. */
function Orbits({ behind = false }: { behind?: boolean }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      {[-28, 32, 88].map((turn, i) => {
        const at = [2.45, 0.5, 1.2][i] ?? 0;
        const [x, y] = [Math.cos(at) * 46, Math.sin(at) * 13];
        return (
          <g key={turn} transform={`rotate(${String(turn)})`}>
            <path
              d={behind ? 'M-46 0a46 13 0 0192 0' : 'M-46 0a46 13 0 0092 0'}
              fill="none"
              stroke="#ffb71b"
              strokeOpacity={behind ? 0.3 : 0.85}
              strokeWidth="0.450"
            />
            {!behind && (
              <g transform={`translate(${String(x)} ${String(y)}) rotate(${String(-turn - 14)})`}>
                <path
                  d="M-8.500-1.700h6.300v3.400h-6.300zM2.200-1.700h6.300v3.400H2.200z"
                  fill="#24508c"
                />
                <path
                  d="M-8.500-1.700h6.300v3.400h-6.300zM2.200-1.700h6.300v3.400H2.200zM-6.400-1.700v3.400M-4.300-1.700v3.400M4.300-1.700v3.400M6.400-1.700v3.400"
                  fill="none"
                  stroke="#dfe8f2"
                  strokeWidth="0.300"
                />
                <path d="M-2.600-2.900h5.200v5.800h-5.200z" fill="#ffb71b" />
                <path d="M0-2.900h2.600v5.800H0z" fill="#d18e00" />
                <path d="M-1.600 2.900h3.200v1.500h-3.200z" fill="#dfe8f2" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
