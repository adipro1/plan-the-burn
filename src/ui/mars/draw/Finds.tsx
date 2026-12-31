import type { ReactNode } from 'react';
import type { DriveFind } from '../../../game/company/mars/drive.ts';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** What lies in the middle of the picture, 320 by 200. */
const DRAWN: Readonly<Record<DriveFind, ReactNode>> = {
  pebbles: (
    <>
      <g fill="#5f2a1c" opacity=".5">
        <ellipse cx="164" cy="172" rx="120" ry="14" />
      </g>
      <g fill="#a98d7e">
        <ellipse cx="92" cy="158" rx="30" ry="20" />
        <ellipse cx="236" cy="160" rx="34" ry="21" />
        <ellipse cx="168" cy="166" rx="26" ry="16" />
      </g>
      <g fill="#c9b1a2">
        <ellipse cx="130" cy="144" rx="28" ry="19" />
        <ellipse cx="198" cy="142" rx="24" ry="17" />
        <ellipse cx="60" cy="176" rx="17" ry="11" />
        <ellipse cx="276" cy="178" rx="16" ry="10" />
      </g>
      <path
        d="M112 136q14-10 30-4M184 134q12-8 24-3M74 150q12-9 28-4M214 150q14-10 32-3"
        stroke="#efe0d5"
        strokeWidth="4"
        {...line}
      />
    </>
  ),
  layers: (
    <>
      <path d="M40 200V96q60-34 126-26t114 30v100z" fill="#8f3f26" />
      <path
        d="M40 112q60-30 126-24t114 28v14q-50-22-114-26T40 126zM40 146q60-24 126-19t114 22v12q-50-18-114-21T40 160zM40 178q60-16 126-13t114 15v11q-50-11-114-13T40 190z"
        fill="#d08a63"
      />
      <path
        d="M40 132q60-26 126-22t114 26M40 166q60-20 126-16t114 18"
        stroke="#6b2a1a"
        strokeWidth="3"
        {...line}
      />
    </>
  ),
  clay: (
    <>
      <path d="M20 200l24-44 70-14 98 4 74 20 24 34z" fill="#9a9d93" />
      <path d="M44 156l70-14 98 4 74 20-90 8-86-4z" fill="#b9bcb0" />
      <path
        d="M84 146l14 26-8 28M140 144l-10 28 22 28M196 146l-4 28 26 26M130 172l62 2M248 158l-22 18 10 24"
        stroke="#5c6059"
        strokeWidth="4"
        {...line}
      />
    </>
  ),
  salt: (
    <>
      <path d="M10 190q60-46 146-42t154 40v12H10z" fill="#f3ebe2" />
      <path d="M40 182q50-24 112-22t122 24" stroke="#d6c6b8" strokeWidth="5" {...line} />
      <path d="M96 168l10-20 12 18zM150 160l12-26 14 24zM206 166l9-18 13 20z" fill="#fff" />
      <path
        d="M162 134l4 25M106 148l3 19M215 148l3 19"
        stroke="#cdbdb0"
        strokeWidth="2.500"
        {...line}
      />
    </>
  ),
  ripples: (
    <>
      <path d="M0 200l40-68h240l40 68z" fill="#a9522f" />
      <g stroke="#d98d61" strokeWidth="6" {...line}>
        <path d="M44 138q24-8 48 0t48 0 48 0 48 0 40-2" />
        <path d="M34 154q28-9 56 0t54 0 54 0 54 0 36-2" />
        <path d="M22 172q32-10 62 0t62 0 62 0 62 0 32-2" />
        <path d="M8 192q36-11 70 0t70 0 70 0 70 0 26-2" />
      </g>
      <path
        d="M46 144q24-8 48 0t48 0 48 0 48 0M34 161q28-9 56 0t54 0 54 0 54 0M22 180q32-10 62 0t62 0 62 0 62 0"
        stroke="#7a3520"
        strokeWidth="3"
        {...line}
      />
    </>
  ),
  'water-stone': (
    <>
      <ellipse cx="166" cy="182" rx="106" ry="14" fill="#5f2a1c" opacity=".55" />
      <path d="M74 176l10-52 42-38 72-6 44 34 14 48-20 20H92z" fill="#8a7c74" />
      <path d="M84 124l42-38 72-6 44 34-60 14-52-4z" fill="#b5a79d" />
      <path d="M130 124l-12 58M182 128l16 54" stroke="#6a5e57" strokeWidth="3" {...line} />
      {/* The veins that only water leaves, and the small hole of the drill. */}
      <path
        d="M92 156q30-14 54 0t50-4 50 4M100 172q34-10 62 0t74-4M106 104q36 8 60 0t58 6"
        stroke="#f6f1ea"
        strokeWidth="5"
        {...line}
      />
      <circle cx="164" cy="144" r="9" fill="#3a2a24" />
      <circle
        cx="164"
        cy="144"
        r="14"
        stroke="#e8dfd6"
        strokeWidth="3"
        fill="none"
        strokeDasharray="4 4"
      />
    </>
  ),
  devil: (
    <>
      <path
        d="M186 182q-24-20-8-40t-14-44 20-52"
        stroke="#e8b393"
        strokeWidth="26"
        opacity=".5"
        {...line}
      />
      <path
        d="M186 182q-20-20-6-40t-12-44 18-52"
        stroke="#f3cdb3"
        strokeWidth="11"
        opacity=".75"
        {...line}
      />
      <path
        d="M150 184q34-16 74 0M154 60q30 12 62-2M148 100q26 10 48 0M158 140q20 8 40 0"
        stroke="#f3cdb3"
        strokeWidth="4"
        {...line}
        opacity=".8"
      />
    </>
  ),
  shield: (
    <>
      <path d="M70 190q-24-18-6-50l66-34 90 6 40 46-22 38z" fill="#5f2a1c" />
      <path d="M84 178l-6-42 58-30 70 8 32 36-26 26-52-14-30 20z" fill="#c9ced6" />
      <path d="M84 178l-6-42 58-30-10 40 4 40z" fill="#8f97a4" />
      <path
        d="M136 106l-10 40 60 16 52-12M126 146l4 38M186 162l20-48"
        stroke="#565d69"
        strokeWidth="3.500"
        {...line}
      />
      <path
        d="M60 186l18-8M246 172l16 12M112 96l-6-16"
        stroke="#c9ced6"
        strokeWidth="6"
        {...line}
      />
    </>
  ),
};

/** A picture from the ground, as it comes in: the far hills, the find, and dust on the lens. */
export function FindPicture({ find }: { readonly find: DriveFind | null }) {
  const id = `mars-sky-${find ?? 'none'}`;
  return (
    <svg viewBox="0 0 320 200" className="mars-photo-picture" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b98a6c" />
          <stop offset="1" stopColor="#ecc9a8" />
        </linearGradient>
      </defs>
      <path d="M0 0h320v200H0z" fill={`url(#${id})`} />
      <path d="M0 96l44-22 50 12 54-30 60 26 46-16 66 28v40H0z" fill="#b9785a" />
      <path d="M0 116q80-18 160-8t160-4v96H0z" fill="#b5593a" />
      <path d="M0 140q90-14 170-4t150-6v70H0z" fill="#9c4526" />
      {find ? (
        DRAWN[find]
      ) : (
        <>
          {/* Nothing but the own tracks. */}
          <path
            d="M120 200q22-46 36-62M176 200q-2-40 0-62"
            stroke="#6b2a1a"
            strokeWidth="13"
            {...line}
          />
          <path
            d="M120 200q22-46 36-62M176 200q-2-40 0-62"
            stroke="#c07a57"
            strokeWidth="9"
            strokeDasharray="3 7"
            {...line}
            strokeLinecap="butt"
          />
          <path d="M226 176q8-18 26-12t8 14h-36zM58 160q6-12 18-8t4 9H56z" fill="#6f2f1c" />
        </>
      )}
    </svg>
  );
}
