import type { ReactNode } from 'react';

const PALE = '#c9d6e6';
const DARK = '#5a7499';
const GOLD = '#ffb71b';
const COPPER = '#d98246';
const NIGHT = '#0f1c30';

/** The parts that can have broken, drawn simply: pale metal, dark metal, and one colour. */
const DRAWINGS: Readonly<Record<string, ReactNode>> = {
  battery: (
    <>
      <path d="M8 18h48v32H8z" fill={DARK} />
      <path d="M8 18h48v9H8z" fill={PALE} />
      <path d="M15 11h9v7h-9zM40 11h9v7h-9z" fill={GOLD} />
      <path d="M16 38h9M39.500 38h9M44 33.500v9" stroke={PALE} strokeWidth="3" />
    </>
  ),
  cargo: (
    <>
      <path d="M8 20h48v36H8z" fill={COPPER} />
      <path d="M8 20h48v7H8zM8 49h48v7H8zM28 20h8v36h-8z" fill="#8a4f24" />
      <path d="M20 20c0-10 24-10 24 0" fill="none" stroke={GOLD} strokeWidth="4" />
    </>
  ),
  radio: (
    <>
      <path d="M12 30a21 21 0 0040 0z" fill={PALE} transform="rotate(-38 32 30)" />
      <path d="M31 27L44 12" stroke={DARK} strokeWidth="3.500" />
      <circle cx="45" cy="11" r="4" fill={GOLD} />
      <path d="M22 44l-6 13h24l-9-13z" fill={DARK} />
    </>
  ),
  computer: (
    <>
      <path d="M20 8v48M32 8v48M44 8v48M8 20h48M8 32h48M8 44h48" stroke={DARK} strokeWidth="4" />
      <path d="M14 14h36v36H14z" fill={PALE} />
      <path d="M22 22h20v20H22z" fill={NIGHT} />
      <path d="M27 27h10v10H27z" fill={GOLD} />
    </>
  ),
  panels: (
    <>
      <path d="M6 14h52v34H6z" fill={PALE} />
      <path
        d="M9 17h13v12H9zM25.500 17h13v12h-13zM42 17h13v12H42zM9 33h13v12H9zM25.500 33h13v12h-13zM42 33h13v12H42z"
        fill="#2f6ab0"
      />
      <path d="M30 48h4v9h-4z" fill={DARK} />
    </>
  ),
  steering: (
    <>
      <circle cx="32" cy="32" r="24" fill="none" stroke={DARK} strokeWidth="5" />
      <ellipse cx="32" cy="32" rx="24" ry="8" fill="none" stroke={PALE} strokeWidth="3.500" />
      <circle cx="32" cy="32" r="11" fill={PALE} />
      <path d="M32 3v58" stroke={GOLD} strokeWidth="3.500" />
    </>
  ),
  tank: (
    <>
      <circle cx="32" cy="33" r="23" fill={GOLD} />
      <path d="M32 10a23 23 0 010 46c9-8 9-38 0-46z" fill="#b56a00" />
      <path d="M8.500 30h47v6h-47z" fill={DARK} />
      <path d="M28 4h8v8h-8z" fill={PALE} />
    </>
  ),
  valve: (
    <>
      <path d="M4 32h56v14H4z" fill={PALE} />
      <path d="M8 28h7v22H8zM49 28h7v22h-7zM24 27h16v24H24z" fill={DARK} />
      <path d="M30 15h4v13h-4z" fill={PALE} />
      <path d="M16 9h32v7H16z" fill={GOLD} />
    </>
  ),
  nozzle: (
    <>
      <path d="M24 6h16v10l-3 5c10 8 15 20 17 35H10c2-15 7-27 17-35l-3-5z" fill={COPPER} />
      <path d="M32 21c8 8 12 20 13 35h9C52 41 47 29 37 21z" fill="#9c5526" />
      <path d="M19 36h26M14 47h36" stroke={NIGHT} strokeOpacity="0.35" strokeWidth="2.500" />
      <path d="M22 4h20v6H22z" fill={DARK} />
    </>
  ),
  pipe: (
    <>
      <path
        d="M12 58V30a14 14 0 0114-14h12a14 14 0 0114 14v28"
        fill="none"
        stroke={PALE}
        strokeWidth="11"
      />
      <path d="M4 48h16v7H4zM44 48h16v7H44zM28 9h8v14h-8z" fill={DARK} />
    </>
  ),
  fins: (
    <>
      <path d="M25 4h14v56H25z" fill={PALE} />
      <path d="M25 26L6 44v16l19-8zM39 26l19 18v16l-19-8z" fill={DARK} />
      <path d="M25 14h14v5H25z" fill={GOLD} />
    </>
  ),
  strut: (
    <>
      <path d="M6 6h52v7H6zM6 51h52v7H6z" fill={DARK} />
      <path d="M13 13l38 38M51 13L13 51" stroke={PALE} strokeWidth="6.500" />
      <circle cx="32" cy="32" r="7" fill={GOLD} />
    </>
  ),
  bolt: (
    <>
      <path d="M20 6h24l6 9-6 9H20l-6-9z" fill={GOLD} />
      <path d="M25 24h14v34H25z" fill={PALE} />
      <path d="M25 32h14M25 39h14M25 46h14M25 53h14" stroke={DARK} strokeWidth="3" />
    </>
  ),
  injector: (
    <>
      <circle cx="32" cy="32" r="26" fill={DARK} />
      <circle cx="32" cy="32" r="21" fill={PALE} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <circle
          key={i}
          cx={32 + 14 * Math.cos((i * Math.PI) / 4)}
          cy={32 + 14 * Math.sin((i * Math.PI) / 4)}
          r="2.800"
          fill={NIGHT}
        />
      ))}
      <circle cx="32" cy="32" r="5.500" fill={GOLD} />
    </>
  ),
};

export const SuspectDrawing = ({ part }: { part: string }) => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    {DRAWINGS[part]}
  </svg>
);
