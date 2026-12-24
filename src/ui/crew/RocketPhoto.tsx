import type { CSSProperties } from 'react';
import type { RocketReport } from '../../game/company/rocket/hangar.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { chapterTwoText } from '../../text/chapter-two.ts';
import { useCompany } from '../agency/parts.tsx';
import { climbed, date } from '../format.ts';
import { RocketDrawing } from '../rocket/pictures.tsx';
import './rocketPhoto.css';

const text = chapterTwoText.photo;
const STARS = [
  [22, 14],
  [48, 34],
  [70, 12],
  [104, 24],
  [132, 10],
  [146, 40],
  [16, 52],
] as const;

/** A rocket of the agency at its highest point, exactly as it was drawn in the workshop. */
export function RocketPhoto({ report, first }: { report: RocketReport; first: boolean }) {
  const { name, plan, highest, day } = report;
  const accent = `#${liveryOf(useCompany()).accent.toString(16).padStart(6, '0')}`;
  // The higher it was, the more of the Earth is a ball below it.
  const bend = 14 + Math.min(1, highest / 800) * 22;
  return (
    <li className="rocket-photo" title={date(day)} style={{ '--accent': accent } as CSSProperties}>
      <svg viewBox="0 0 160 100" aria-hidden="true">
        <path d="M0 0h160v100H0z" fill="#070d1c" />
        {STARS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="0.9" fill="#fff" opacity="0.8" />
        ))}
        <path d={`M0 ${String(66 + bend / 2)}q80-${String(bend)} 160 0v60H0z`} fill="#8fd4ff" />
        <path d={`M0 ${String(69 + bend / 2)}q80-${String(bend)} 160 0v60H0z`} fill="#2f7fc4" />
        <path d="M30 90c14-8 30-9 42-5s20 0 26 6-18 12-40 12-38-6-28-13z" fill="#4c9a63" />
        <g transform="translate(66 74) rotate(24) scale(0.098)">
          <RocketDrawing plan={plan} />
        </g>
      </svg>
      <p>
        {name || chapterTwoText.nameless}
        <b>{climbed(highest)}</b>
      </p>
      <p className="rocket-photo-why">{first ? text.first : text.highest}</p>
    </li>
  );
}
