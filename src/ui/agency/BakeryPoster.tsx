import { advertText } from '../../text/skips.ts';

const text = advertText.poster;
const STRIPES = Array.from({ length: 16 }, (_, at) => at);

/** Something to look at while the stand-in counts: the bakery that paid for the field. */
export function BakeryPoster() {
  return (
    <svg viewBox="0 0 640 310" className="poster" role="img" aria-label={text.label}>
      <path d="M0 0h640v310H0z" fill="#f7e2b8" />
      <path d="M0 246h640v64H0z" fill="#b5653a" />
      <path d="M0 246h640v7H0z" fill="#d68a55" />
      {/* The awning. */}
      {STRIPES.map((at) => (
        <path
          key={at}
          d={`M${String(at * 40)} 0h40v44a20 17 0 01-40 0z`}
          fill={at % 2 ? '#fff6e4' : '#cf4433'}
        />
      ))}
      <path d="M0 0h640v9H0z" fill="#7a2018" opacity=".35" />
      <g fill="#4a2216">
        <text x="36" y="112" className="poster-name">
          {text.name[0]}
        </text>
        <text x="36" y="150" className="poster-name">
          {text.name[1]}
        </text>
        <text x="36" y="187" className="poster-line">
          {text.line[0]}
        </text>
        <text x="36" y="211" className="poster-line">
          {text.line[1]}
        </text>
      </g>
      <text x="36" y="287" fill="#ffe9c4" className="poster-small">
        {text.small}
      </text>
      {/* The cake, on a stand. */}
      <ellipse cx="488" cy="284" rx="86" ry="9" fill="#7a3b1d" opacity=".5" />
      <path d="M470 252h36l16 30h-68z" fill="#e8eef5" />
      <path d="M506 252l16 30h-24l-6-30z" fill="#c3d0de" />
      <ellipse cx="488" cy="250" rx="118" ry="13" fill="#c3d0de" />
      <ellipse cx="488" cy="246" rx="118" ry="13" fill="#f4f7fb" />
      <path d="M396 186v55c0 14 184 14 184 0v-55z" fill="#8a4b2c" />
      <path d="M396 208c40 12 144 12 184 0v13c-40 12-144 12-184 0z" fill="#f6d9a0" />
      <path d="M540 190v58c26-2 40-5 40-9v-53z" fill="#000" opacity=".12" />
      <path
        d="M396 186v14c0 13 17 13 17 1 0 18 19 18 19 3 0 10 15 11 15 1 0 24 21 24 21 2 0 11 17 11 17 0 0 17 19 17 19 0 0 9 15 9 15-1 0 21 20 20 20 0 0 10 16 9 16-3 0 14 16 12 16-2 0 8 9 7 9-1v-14z"
        fill="#ff9fb4"
      />
      <ellipse cx="488" cy="186" rx="92" ry="16" fill="#ffb9c9" />
      <g fill="#d8432f">
        <circle cx="420" cy="183" r="8" />
        <circle cx="452" cy="191" r="8" />
        <circle cx="526" cy="191" r="8" />
        <circle cx="557" cy="183" r="8" />
      </g>
      <g fill="#fff" opacity=".7">
        <circle cx="417" cy="180" r="2.200" />
        <circle cx="449" cy="188" r="2.200" />
        <circle cx="523" cy="188" r="2.200" />
        <circle cx="554" cy="180" r="2.200" />
      </g>
      {/* A rocket of sugar, with a candle where its engine should be. */}
      <path d="M467 160l-15 24 15-4zM509 160l15 24-15-4z" fill="#cf4433" />
      <path
        d="M488 74c17 17 23 38 23 58 0 20-3 36-7 50h-32c-4-14-7-30-7-50 0-20 6-41 23-58z"
        fill="#fffaf0"
      />
      <path d="M488 74c17 17 23 38 23 58 0 20-3 36-7 50h-13c5-34 6-74-3-108z" fill="#e6d8c0" />
      <path d="M488 74c9 9 15 19 18.500 30h-37C473 93 479 83 488 74z" fill="#cf4433" />
      <circle cx="488" cy="126" r="11" fill="#2f7fc4" />
      <circle cx="488" cy="126" r="11" fill="none" stroke="#ffb71b" strokeWidth="4" />
      <path
        d="M481 123a8 8 0 018-5"
        stroke="#fff"
        strokeWidth="2.600"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M467 158c14 5 28 5 42 0v9c-14 5-28 5-42 0z" fill="#ffb71b" />
      {/* Steam of something fresh. */}
      <g className="poster-steam" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round">
        <path d="M600 214c-9-11 9-19 0-31s9-19 0-31" />
        <path d="M377 214c9-11-9-19 0-31s-9-19 0-31" />
      </g>
    </svg>
  );
}
