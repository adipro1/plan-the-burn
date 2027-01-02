import { memo } from 'react';
import { date } from '../format.ts';

/** March is the first month of the calendar of the agency, so this is the month of the year, 0 to 11. */
const monthOf = (day: number): number => new Date(Date.UTC(2027, 2, 1 + day)).getUTCMonth();

const LEAVES = {
  winter: null,
  spring: ['#f3b6cf', '#e893b6'],
  summer: ['#4f9a55', '#3b7d45'],
  autumn: ['#e08a3a', '#c0602c'],
} as const;
type Season = keyof typeof LEAVES;
const seasonOf = (month: number): Season =>
  month < 2 || month === 11 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn';

/**
 * The place beside the radio while the years rush by. The tree outside knows which month it is, the
 * plant on the sill how long it has been, and the cat does not care.
 */
export function Window({ day, left }: { readonly day: number; readonly left: number }) {
  const gone = Math.max(0, Math.floor((day - left) / 120));
  return <Room season={seasonOf(monthOf(day))} gone={gone} label={date(left)} />;
}

const Room = memo(function Room({
  season,
  gone,
}: {
  season: Season;
  /** Thirds of a year since the start. */
  gone: number;
  label: string;
}) {
  const leaves = LEAVES[season];
  const grown = Math.min(1, 0.25 + gone * 0.06);
  const size = 0.72 + gone * 0.025;
  return (
    <svg viewBox="0 0 440 250" className="eu-window" aria-hidden="true">
      <path d="M0 0h440v250H0z" fill="#16233b" />
      <path d="M0 196h440v54H0z" fill="#3a2a26" />
      <path d="M0 196h440v7H0z" fill="#5b4136" />
      <g clipPath="url(#eu-pane)">
        <path
          d="M24 22h214v150H24z"
          fill={season === 'winter' ? '#2c4163' : season === 'summer' ? '#34588a' : '#2f4b74'}
        />
        <g fill="#f4f7fb">
          <circle cx="60" cy="46" r="1.400" />
          <circle cx="106" cy="36" r="1" />
          <circle cx="214" cy="50" r="1.400" />
          <circle cx="188" cy="82" r="1" />
          <circle cx="44" cy="92" r="1" />
        </g>
        {/* The one that the ship flies to. */}
        <circle cx="196" cy="40" r="2.600" fill="#ffd9a0" />
        <path
          d="M24 138q70-26 130-12t84-6v56H24z"
          fill={season === 'winter' ? '#dfe9f4' : season === 'autumn' ? '#6f6a3c' : '#3f6b47'}
        />
        <g transform={`translate(96 152) scale(${size.toFixed(3)})`}>
          <path
            d="M-5 0q3-30 0-52M-1-30q10-10 20-24M-1-38q-12-10-20-22"
            stroke="#4a3328"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
          />
          {leaves ? (
            <g key={season} className="eu-leaves">
              <circle cx="-22" cy="-66" r="22" fill={leaves[0]} />
              <circle cx="18" cy="-64" r="24" fill={leaves[1]} />
              <circle cx="-2" cy="-86" r="24" fill={leaves[0]} />
            </g>
          ) : (
            <path
              d="M-20-60q-4-3-8-1M19-54q6-4 12-2M-5-52q3-10 2-16"
              stroke="#e8f1fa"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
            />
          )}
        </g>
        {season === 'winter' && (
          <>
            <g fill="#f4f7fb" stroke="#b9cbe0" strokeWidth="1">
              <circle cx="176" cy="148" r="15" />
              <circle cx="176" cy="127" r="10" />
            </g>
            <path d="M168 117h16l-2-10h-12zM176 128l10 2-10 2z" fill="#e0713f" />
            <g className="eu-snow" fill="#fff">
              {Array.from({ length: 16 }, (_, i) => (
                <circle
                  key={i}
                  cx={30 + ((i * 53) % 204)}
                  cy={-130 + ((i * 37) % 300)}
                  r={1.3 + (i % 3) * 0.5}
                />
              ))}
            </g>
          </>
        )}
        {season === 'summer' && (
          <g className="eu-balloon">
            <path
              d="M160 84q-20-32 0-46 20 14 0 46z"
              fill="#ffb71b"
              transform="translate(-6 0) scale(1.040 1)"
            />
            <path d="M160 84l-4 12h10z" fill="#8c5a48" />
          </g>
        )}
        {season === 'autumn' && (
          <g className="eu-fall" fill="#e08a3a">
            <path d="M120 90l7 3-7 4zM70 104l7 3-7 4zM142 70l7 3-7 4zM52 76l7 3-7 4z" />
          </g>
        )}
        {season === 'spring' && (
          <path
            className="eu-birds"
            d="M150 62q6-7 11 0 5-7 11 0M172 76q5-6 9 0 4-6 9 0"
            stroke="#e8f1fa"
            strokeWidth="2.400"
            fill="none"
            strokeLinecap="round"
          />
        )}
      </g>
      <clipPath id="eu-pane">
        <path d="M24 22h214v150H24z" />
      </clipPath>
      <path
        d="M24 22h214v150H24zM131 22v150M24 97h214"
        fill="none"
        stroke="#dfe3ea"
        strokeWidth="7"
      />
      <path d="M12 170h238v11H12z" fill="#eef1f5" />
      {/* A plant that has all the time in the world. */}
      <path d="M44 170l4-20h-26l4 20z" fill="#c9653b" />
      <g transform={`translate(35 150) scale(1 ${grown.toFixed(2)})`} className="eu-plant">
        <path
          d="M0 0q-4-40 2-92M0-24q14-4 20-18M0-42q-16-4-20-16M1-64q12-2 18-14"
          stroke="#57b877"
          strokeWidth="4.500"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      {gone > 7 && <circle cx="38" cy={150 - 96 * grown} r="9" fill="#ff8fa8" />}
      {/* The radio. Its lamp blinks whenever the ship says that it is still there. */}
      <g>
        <path d="M282 128h120q6 0 6 6v62H276v-62q0-6 6-6z" fill="#6b4a34" />
        <path d="M288 140h62v44h-62z" fill="#2a1d18" />
        <path
          d="M294 148h50M294 156h50M294 164h50M294 172h50"
          stroke="#8c6a4c"
          strokeWidth="2.500"
        />
        <circle cx="380" cy="152" r="11" fill="#d9c7a8" />
        <path d="M380 152l5-7" stroke="#3a2a26" strokeWidth="2.500" />
        <circle cx="380" cy="178" r="4.500" fill="#ff8a5a" className="eu-lamp" />
        <path d="M398 128l16-66" stroke="#c9ced6" strokeWidth="2.500" />
        <circle cx="414" cy="61" r="3.500" fill="#c9ced6" />
      </g>
      <g className="eu-cat">
        <path d="M292 128q0-28 32-28 34 0 36 20 0 8-6 8z" fill="#e59a4c" />
        <path d="M288 128q-4-22 12-24l3-9 7 7h6l6-7 3 10q6 12-4 23z" fill="#f0ab5e" />
        <path
          d="M296 116q4 3 7 0M311 116q4 3 7 0"
          stroke="#5b3413"
          strokeWidth="1.800"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M330 102q3 5 1 10M341 104q3 5 1 9"
          stroke="#c97a30"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      {gone > 9 && (
        <g className="eu-cat" style={{ animationDelay: '-1.2s' }}>
          <path d="M246 196q0-18 20-18 22 0 24 12 0 6-4 6z" fill="#3b4251" />
          <path d="M242 196q-2-15 8-17l2-6 5 5h4l4-5 2 7q4 8-2 16z" fill="#4a5263" />
        </g>
      )}
      <path
        d="M178 224v-19h21v19zM199 209q9 0 9 5.500t-9 5"
        fill="#d9573f"
        stroke="#d9573f"
        strokeWidth="2.500"
        strokeLinejoin="round"
      />
    </svg>
  );
});
