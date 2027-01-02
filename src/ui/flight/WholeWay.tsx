import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { CHAPTERS } from '../../data/company/chapters.ts';
import { roverOf } from '../../game/company/mars/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { firstName } from '../../text/astronauts.ts';
import { europaStoryText } from '../../text/europa-story.ts';
import { useRest } from '../agency/carry.ts';
import { play } from '../agency/effects.ts';
import { ChapterCard } from '../agency/JourneyCards.tsx';
import { useCompany } from '../agency/parts.tsx';
import { Patch } from '../agency/Patch.tsx';
import { climbed, number } from '../format.ts';
import { MainButton } from '../MainButton.tsx';
import './wholeWay.css';

const text = europaStoryText.end.wall;
/** One picture after the other, ms, and then the last words. */
const FIRST = 700;
const EACH = 950;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Where each of them hangs: % from the top left, its width in %, and how crooked. */
const PLACES = [
  [2.5, 8, 19.5, -3],
  [19.6, 39.5, 20, 2],
  [37.2, 6.5, 22, -1.4],
  [55.2, 39, 22.5, 1.8],
  [71.8, 6, 26, -1.6],
] as const;

/** What the player has really done, under a picture for each chapter. */
function linesOf(company: Company): readonly string[] {
  const { moonwalk, mars, europa, reports } = company;
  const satellites = reports.filter(({ outcome }) => outcome !== 'lost').length;
  const end = europa?.end;
  return [
    text.field(satellites),
    text.rocket(hangarOf(company).orbits),
    moonwalk
      ? text.moon([moonwalk.first, moonwalk.second].map(firstName).join(' and '))
      : text.noMoon,
    text.mars(
      roverOf(company)?.name ?? mars?.rover?.name ?? '',
      climbed((mars?.drive?.end?.metres ?? 0) / 1000),
    ),
    text.europa(
      europa?.design?.name ?? '',
      end?.dives ?? 0,
      `${(end?.last.ice ?? 0).toFixed(1)} km`,
    ),
  ];
}

/** The whole way once more: five pictures on one thread, from the field to the ice. */
export default function WholeWay({ stage, onClose }: { stage: LandStage; onClose: () => void }) {
  useRest(stage, 1600);
  const company = useCompany();
  const [lines] = useState(() => linesOf(company));
  const [day] = useState(company.day);
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (calm()) {
      play('win');
      return undefined;
    }
    const timers = PLACES.map((_, i) => setTimeout(() => play('paper'), FIRST + i * EACH));
    timers.push(setTimeout(() => play('win'), FIRST + PLACES.length * EACH + 250));
    return () => timers.forEach(clearTimeout);
  }, []);
  useEffect(() => box.current?.querySelector<HTMLElement>('.action-tag')?.focus(), []);
  return (
    <dialog ref={box} open aria-label={text.label} className="chapter whole-way">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        {[200, 520, 840, 1160, 1480].map((x) => (
          <path key={x} d={`M${String(x)} 0h4v900h-4z`} fill="#1a2840" />
        ))}
        <ellipse cx="800" cy="300" rx="900" ry="460" fill="#ffe9bd" opacity=".06" />
        <ellipse cx="800" cy="280" rx="600" ry="330" fill="#ffe9bd" opacity=".07" />
      </svg>
      {/* The thread goes from pin to pin behind the pictures, so that it covers nothing. */}
      <svg viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
        {PLACES.slice(1).map(([x, y, wide], i) => {
          const [x0, y0, wide0] = PLACES[i] ?? PLACES[0];
          const from = [(x0 + wide0 / 2) * 16, y0 * 9 + 8];
          const to = [(x + wide / 2) * 16, y * 9 + 8];
          const sag = Math.max(from[1] ?? 0, to[1] ?? 0) + 14;
          return (
            <path
              key={x}
              d={`M${from.join(' ')}Q${String(((from[0] ?? 0) + (to[0] ?? 0)) / 2)} ${String(sag)} ${to.join(' ')}`}
              pathLength="1"
              className="whole-thread"
              style={{ animationDelay: `${String(FIRST + (i + 1) * EACH - 250)}ms` }}
            />
          );
        })}
      </svg>
      <ol>
        {CHAPTERS.map(({ key }, i) => {
          const [x, y, wide, turn] = PLACES[i] ?? PLACES[0];
          return (
            <li
              key={key}
              style={
                {
                  left: `${String(x)}%`,
                  top: `${String(y)}%`,
                  width: `${String(wide)}%`,
                  '--turn': `${String(turn)}deg`,
                  animationDelay: `${String(FIRST + i * EACH)}ms`,
                } as CSSProperties
              }
            >
              <ChapterCard chapter={key} built />
              <p>{lines[i]}</p>
            </li>
          );
        })}
      </ol>
      {PLACES.map(([x, y, wide], i) => (
        <span
          key={x}
          className="whole-pin"
          style={{
            left: `${String(x + wide / 2)}%`,
            top: `${String(y)}%`,
            animationDelay: `${String(FIRST + i * EACH + 380)}ms`,
          }}
        />
      ))}
      <section className="whole-words" aria-live="polite">
        <Patch mission="ocean" size={132} />
        <div>
          <h1>{text.over}</h1>
          <p>{text.days(number(day), company.name)}</p>
        </div>
        <div>
          <MainButton onClick={onClose} large>
            {text.button}
          </MainButton>
          <small>{text.free}</small>
        </div>
      </section>
    </dialog>
  );
}
