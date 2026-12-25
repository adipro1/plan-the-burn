import { useEffect, useRef, useState } from 'react';
import { corpsOf } from '../../game/company/astronauts/crew.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import { firstName } from '../../text/astronauts.ts';
import { memoryWords, moonwalkText } from '../../text/moonwalk.ts';
import { MainButton } from '../MainButton.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { moonwalkPhoto } from './moonwalkPhoto.ts';
import { paintEarth } from './paintEarth.ts';
import './moonwalk.css';

const text = moonwalkText.end;

/** The end of chapter 3: the player's own picture, what it took, and a red light far away. */
export default function MoonEnd({ onClose }: { onClose: () => void }) {
  const [ahead, setAhead] = useState(false);
  return ahead ? <Mars onClose={onClose} /> : <There onClose={() => setAhead(true)} />;
}

function There({ onClose }: { onClose: () => void }) {
  const company = useCompany();
  const [picture] = useState(() => moonwalkPhoto(company));
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    play('confirm');
    // Without their picture it is the Earth, as they have seen it.
    if (canvas.current)
      paintEarth(canvas.current, { latitude: 24, longitude: -18 }).catch(console.error);
  }, []);
  const { moonwalk } = company;
  if (!moonwalk) return null;
  const { crew, lost } = corpsOf(company);
  const { first, second, stayed, day } = moonwalk;
  const numbers = [
    text.days(day.toLocaleString('en').replaceAll(',', ' ')),
    text.rockets(hangarOf(company).orbits),
    text.people(
      crew.filter(({ flights }) => flights > 0).length +
        lost.filter(({ flights }) => flights > 0).length,
    ),
    text.far,
  ];
  return (
    <dialog open aria-label={text.title} className="chapter moon-end">
      {picture ? (
        <img src={picture} alt="" className="moon-end-picture" />
      ) : (
        <canvas ref={canvas} width={900} height={900} className="moon-mars" />
      )}
      <div className="moon-end-shade" />
      <div className="moon-end-words">
        <div>
          <blockquote>
            {memoryWords(moonwalk)} <cite>{firstName(first)}</cite>
          </blockquote>
          <h1>{text.title}</h1>
          <p className="mt-3 text-lg">
            {text.text(company.name, firstName(first), firstName(second), firstName(stayed))}
          </p>
          <ul className="chapter-numbers">
            {numbers.map(([value, what]) => (
              <li key={what}>
                <strong className="title">{value}</strong> {what}
              </li>
            ))}
          </ul>
          {lost.length > 0 && (
            <p className="moon-end-lost">
              {text.lost(lost.map(({ person }) => firstName(person)).join(', '))}
            </p>
          )}
        </div>
        <MainButton onClick={onClose}>{text.button}</MainButton>
      </div>
    </dialog>
  );
}

/** Chapter 4 is not there yet, and this page says so. */
function Mars({ onClose }: { onClose: () => void }) {
  const { label, title, text: about, soon, stay } = text.next;
  return (
    <dialog open aria-label={title} className="chapter moon-end">
      <svg viewBox="-50 -50 100 100" aria-hidden="true" className="moon-mars">
        <defs>
          <radialGradient id="mars-light" cx=".3" cy=".34" r=".78">
            <stop offset="0" stopColor="#e39a68" />
            <stop offset=".45" stopColor="#b55f36" />
            <stop offset=".8" stopColor="#4d2114" />
            <stop offset="1" stopColor="#0c0504" />
          </radialGradient>
          <radialGradient id="mars-dark" cx=".3" cy=".34" r=".78">
            <stop offset=".4" stopColor="#060202" stopOpacity="0" />
            <stop offset="1" stopColor="#060202" stopOpacity=".94" />
          </radialGradient>
          {/* Dust and old lava, laid over the light. */}
          <filter id="mars-ground" x="0" y="0" width="1" height="1">
            <feTurbulence type="fractalNoise" baseFrequency=".035 .06" numOctaves="6" seed="11" />
            <feColorMatrix values="0 0 0 0 .22  0 0 0 0 .08  0 0 0 0 .05  3.4 0 0 0 -1.500" />
            <feComposite operator="in" in2="SourceGraphic" />
          </filter>
        </defs>
        <circle r="46" fill="url(#mars-light)" />
        <circle r="46" fill="#000" filter="url(#mars-ground)" opacity=".62" />
        <path
          d="M-16-43.100C-10-39.500-3-40.500 3-39.200 9-39.300 13-41 16-43.100A46 46 0 00-16-43.100z"
          fill="#f2e4d8"
          opacity=".85"
        />
        <circle r="46" fill="url(#mars-dark)" />
      </svg>
      <section className="moon-next">
        <p className="text-sky">{label}</p>
        <h1>{title}</h1>
        <p>{about}</p>
        <p className="moon-next-soon">{soon}</p>
        <MainButton onClick={onClose}>{stay}</MainButton>
      </section>
    </dialog>
  );
}
