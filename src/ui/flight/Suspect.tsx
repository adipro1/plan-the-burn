import type { ReactNode } from 'react';

const PALE = '#c9d6e6';
const DARK = '#5a7499';
const GOLD = '#ffb71b';
const COPPER = '#d98246';
const NIGHT = '#0f1c30';

/** The parts that can have broken, drawn simply: pale metal, dark metal, and one colour. */
const DRAWINGS: Readonly<Record<string, ReactNode>> = {
  camera: (
    <>
      <path d="M8 18h48v34H8z" fill={DARK} />
      <path d="M18 10h16v9H18z" fill={PALE} />
      <circle cx="32" cy="35" r="15" fill={PALE} />
      <circle cx="32" cy="35" r="11" fill={NIGHT} />
      <circle cx="32" cy="35" r="6" fill="#2f6ab0" />
      <circle cx="29" cy="32" r="2.500" fill={PALE} />
      <circle cx="50" cy="24" r="3" fill={GOLD} />
    </>
  ),
  receiver: (
    <>
      <path d="M30 24h4v34h-4zM20 56h24v5H20z" fill={DARK} />
      <path d="M12 12h40M16 20h32M20 28h24" stroke={PALE} strokeWidth="4" strokeLinecap="round" />
      <path d="M32 6v24" stroke={GOLD} strokeWidth="4" />
      <path d="M24 38h16v12H24z" fill={PALE} />
      <circle cx="32" cy="44" r="3.500" fill={NIGHT} />
    </>
  ),
  arm: (
    <>
      <path d="M8 50h18v9H8z" fill={DARK} />
      <path
        d="M17 50l10-24 16-6"
        fill="none"
        stroke={PALE}
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <circle cx="27" cy="26" r="6" fill={GOLD} />
      <circle cx="17" cy="50" r="5" fill={GOLD} />
      <path
        d="M43 20c0-10 8-12 14-9M43 20c4 9 12 9 16 3"
        fill="none"
        stroke={DARK}
        strokeWidth="5"
      />
    </>
  ),
  heater: (
    <>
      <path d="M8 14h48v36H8z" fill={DARK} />
      <path
        d="M16 40V24c0-5 8-5 8 0v12c0 5 8 5 8 0V24c0-5 8-5 8 0v12c0 5 8 5 8 0V22"
        fill="none"
        stroke={COPPER}
        strokeWidth="4.500"
      />
      <path d="M12 50h6v8h-6zM46 50h6v8h-6z" fill={PALE} />
      <circle cx="51" cy="19" r="2.500" fill={GOLD} />
    </>
  ),
  frame: (
    <>
      <path d="M10 10h44v44H10z" fill="none" stroke={PALE} strokeWidth="7" />
      <path d="M12 32h40M32 12v40" stroke={DARK} strokeWidth="5" />
      <path d="M44 6l4 7-6 5 7 4" fill="none" stroke={NIGHT} strokeWidth="3.500" />
      <circle cx="10" cy="10" r="5" fill={GOLD} />
      <circle cx="10" cy="54" r="5" fill={GOLD} />
      <circle cx="54" cy="54" r="5" fill={GOLD} />
    </>
  ),
  pump: (
    <>
      <circle cx="30" cy="34" r="22" fill={PALE} />
      <path d="M30 12h28v13H44z" fill={PALE} />
      <path d="M54 9h6v19h-6z" fill={DARK} />
      <circle cx="30" cy="34" r="16" fill={DARK} />
      <path
        d="M30 34c0-9 6-12 11-10M30 34c8 3 9 10 5 13M30 34c-6 6-13 4-14-1M30 34c-7-5-6-12-1-14"
        fill="none"
        stroke={GOLD}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="30" cy="34" r="4" fill={PALE} />
    </>
  ),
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
