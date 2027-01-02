import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LAST_JOB } from '../../data/company/rockets.ts';
import { chaptersOf } from '../../game/company/chapters.ts';
import { chapterNow } from '../../game/company/journey.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { open } from '../../state/agencyStore.ts';
import { canTurnPage } from '../../state/chapter.ts';
import { offerOf } from '../../text/offers.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { flightText } from '../../text/flight.ts';
import { journeyText } from '../../text/journey.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { useRest } from '../agency/carry.ts';
import { ChapterCard } from '../agency/JourneyCards.tsx';
import { JourneyMap } from '../agency/JourneyMap.tsx';
import { Treats } from '../agency/JourneyScreen.tsx';
import { Patch } from '../agency/Patch.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { TOUCH } from '../../game/company/rocket/meet.ts';
import { meetText } from '../../text/meet.ts';
import { ownFlightText } from '../../text/own-flight.ts';
import { million } from '../format.ts';
import { ChapterDone } from './ChapterDone.tsx';
import { dockingOf, stationPhoto } from './stationPhoto.ts';
import { paintEarth } from './paintEarth.ts';

/** The end of chapter 4 draws a whole moon, so it comes only when it is needed. */
const MarsEnd = lazy(() => import('./MarsEnd.tsx'));
/** And the end of the story has the land itself for its picture. */
const EuropaEnd = lazy(() => import('./EuropaEnd.tsx'));
/** The goals that end chapters 4 and 5. */
const AT_THE_RIVER = 'old-river';
const LAST_DIVE = 'ocean';

const SIZE = 900;

interface EndProps {
  stage: LandStage;
  /** The great job that has ended it. */
  mission: string;
  onClose: () => void;
}

/** The end of a chapter. Only the last one has nothing after it but the free game. */
export function ChapterEnd(props: EndProps) {
  return props.mission === LAST_DIVE ? (
    <Suspense>
      <EuropaEnd stage={props.stage} onClose={props.onClose} />
    </Suspense>
  ) : (
    <CoveredEnd {...props} />
  );
}

/** The end of the chapter, and then a look at what comes next. */
function CoveredEnd({ stage, mission, onClose }: EndProps) {
  useRest(stage, 900);
  // The page of the station has come right after its film, and the map follows the fireworks.
  const [ahead, setAhead] = useState(mission === LAST_JOB && pageRead);
  if (!ahead && mission === AT_THE_RIVER)
    return (
      <Suspense fallback={<dialog open className="chapter" />}>
        <MarsEnd onClose={() => setAhead(true)} />
      </Suspense>
    );
  const Page = mission === LAST_JOB ? StationPage : Summary;
  return ahead ? <Ahead onClose={onClose} /> : <Page onClose={() => setAhead(true)} />;
}

/** The journey, with the thread already on its way to the next chapter. */
export function Ahead({ onClose }: { onClose: () => void }) {
  const company = useCompany();
  const chapters = chaptersOf(company);
  const { number } = chapterNow(company);
  const next = chapters[number];
  const box = useRef<HTMLDialogElement>(null);
  // The button that was pressed is gone, so the keyboard goes on with the new one.
  useEffect(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus(), []);
  const text = journeyText;
  const ready = canTurnPage(company);
  if (!next) return null;
  const offer = offerOf(next.number);
  return (
    <dialog
      ref={box}
      open
      aria-label={text.next(text.names[next.key])}
      className="chapter chapter-next"
    >
      <JourneyMap chapters={chapters} now={number} chosen={next.number} />
      <h1 className="journey-title">{text.title}</h1>
      <section className="journey-ticket" data-ahead>
        <ChapterCard chapter={next.key} />
        <div className="journey-words">
          <p>
            <span className="text-sky">{text.chapterOf(next.number)}</span>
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
        <ChapterDone number={1} />
        <h1>{text.title}</h1>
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

/** Whether the page of the station has been read since this page was loaded. */
let pageRead = false;

/** The player's own station with its lights on, what it took to get there, and what it paid. */
export function StationPage({ onClose }: { onClose: () => void }) {
  const company = useCompany();
  const { orbits, jobs } = hangarOf(company);
  const text = chapterTwoText.end;
  const [picture] = useState(() => stationPhoto(company));
  const canvas = useRef<HTMLCanvasElement>(null);
  const report = dockingOf(company);
  const { pay = 0 } = report ?? {};
  useEffect(() => {
    play('confirm');
    if (canvas.current)
      paintEarth(canvas.current, { latitude: 41, longitude: 4 }).catch(console.error);
    const timer = pay > 0 ? setTimeout(() => play('coin'), 1100) : undefined;
    return () => clearTimeout(timer);
  }, [pay]);
  const numbers = [
    flightText.chapter.days(company.day),
    text.orbits(orbits),
    text.jobs(Object.values(jobs).reduce((sum, times) => sum + times, 0)),
  ];
  const whole = report?.phase?.end?.outcome !== 'partial';
  const title = whole ? text.title : text.oneLight;
  return (
    <dialog open aria-label={title} className="chapter chapter-station-page">
      {picture ? (
        <img src={picture} alt={text.caption} className="chapter-own" />
      ) : (
        <div className="chapter-photo" data-station>
          <canvas ref={canvas} width={SIZE} height={SIZE} aria-label={text.caption} />
          <Station />
        </div>
      )}
      <div className="chapter-words">
        <Patch mission={LAST_JOB} size={92} />
        <ChapterDone number={2} />
        <h1>{title}</h1>
        <p className="mt-3 text-lg">{text.text(company.name)}</p>
        <ul className="chapter-numbers">
          {numbers.map(([value, what]) => (
            <li key={what}>
              <strong className="title">{value}</strong> {what}
            </li>
          ))}
        </ul>
        <p className="chapter-touch">
          <b>{meetText.touch.value(TOUCH)}</b> {meetText.touch.name.toLowerCase()}.{' '}
          {meetText.touch.like}.
        </p>
        {pay > 0 && (
          <p className="chapter-pay">
            <strong className="title">{million(pay)}</strong> {ownFlightText.paid}
          </p>
        )}
        <div className="mt-6">
          <MainButton
            onClick={() => {
              pageRead = true;
              onClose();
            }}
          >
            {text.button}
          </MainButton>
        </div>
      </div>
    </dialog>
  );
}

const wing = (y: number) => (
  <g key={y}>
    <path d={`M4 ${String(y)}h30v8H4z`} fill="#24508c" stroke="#dfe8f2" strokeWidth=".5" />
    <path
      d={`M10 ${String(y)}v8M16 ${String(y)}v8M22 ${String(y)}v8M28 ${String(y)}v8M4 ${String(y + 4)}h30`}
      stroke="#dfe8f2"
      strokeWidth=".3"
    />
  </g>
);

/** One room, two pairs of wings, a door on the left, and the second craft that has just come. */
function Station() {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className="chapter-station">
      <path d="M-49 14a50 13 -18 0198-32" fill="none" stroke="#ffb71b" strokeWidth=".45" />
      <g transform="translate(-6 1) rotate(-18) scale(.8)">
        <path d="M18-19v38" stroke="#9aa9bb" strokeWidth="1.600" />
        <g transform="translate(14 0)">{[-21, -11.5, 3.5, 13].map(wing)}</g>
        <path d="M-8-6h26c3 0 5 3 5 6s-2 6-5 6H-8z" fill="#f3f0e6" />
        <path d="M-8 1h31c-.4 3-2.300 5-5 5H-8z" fill="#c8cdd2" />
        <path d="M-2-6V6M11-6V6" stroke="#9aa5b5" strokeWidth=".6" />
        <path d="M-2-6h2.400V6H-2z" fill="#d8432f" />
        <circle cx="6" cy="-.6" r="2.700" fill="#5a7499" />
        <circle cx="6" cy="-.6" r="2" fill="#ffe27a" />
        <path d="M-12-3.500h4v7h-4z" fill="#5a6475" />
        {/* The two lights are green now. */}
        <circle cx="-9" cy="-5" r="1" fill="#5fe08a" />
        <circle cx="-14" cy="-5" r="1" fill="#5fe08a" />
        <path d="M-24-4h12v8h-12z" fill="#ffb71b" />
        <path d="M-24 1h12v3h-12z" fill="#d18e00" />
        <path d="M-27-2.500l3 1v3l-3 1z" fill="#5a6475" />
        <path
          d="M-21-15h6v11h-6zM-21 4h6v11h-6z"
          fill="#24508c"
          stroke="#dfe8f2"
          strokeWidth=".4"
        />
      </g>
    </svg>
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
