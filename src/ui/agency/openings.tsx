import { useEffect } from 'react';
import { chaptersOf } from '../../game/company/chapters.ts';
import { journeyText } from '../../text/journey.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from './effects.ts';
import { JourneyCloth, JourneyPatch } from './JourneyPictures.tsx';
import { useCompany } from './parts.tsx';

/** What the openings of all chapters share: Toni's table, his coffee, and the page with the name. */

const PLANKS = [0, 148, 306, 452, 610, 760, 912];

/** The bare wood under the lamp, 1600 by 900. */
export const Planks = () => (
  <>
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
  </>
);

/** Coffee, seen from above. From the second page on it makes room, and stands on its old ring. */
export const Mug = () => (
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

/** The name of the chapter, and the goals that nobody has reached yet. */
export function Start({
  number,
  line,
  button,
  onBegin,
}: {
  number: 2 | 3 | 4 | 5;
  line: string;
  button: string;
  onBegin: () => void;
}) {
  const chapter = chaptersOf({ ...useCompany(), chapter: number })[number - 1];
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
        <p className="font-semibold text-sky">{journeyText.chapterOf(chapter.number)}</p>
        <h1>{journeyText.names[chapter.key]}</h1>
        <p className="mt-2 text-lg text-muted">{line}</p>
        <ol>
          {chapter.goals.map((goal) => (
            <li key={goal}>
              <JourneyPatch name={goal} sewn={0} />
              <span>{journeyText.goals[goal]}</span>
            </li>
          ))}
        </ol>
        <MainButton onClick={onBegin}>{button}</MainButton>
      </div>
    </section>
  );
}
