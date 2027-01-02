import type { ShipDesign } from '../../game/company/europa/ship.ts';
import { type AskedWay, europaRoomText } from '../../text/europa-room.ts';
import { MarsBall } from '../mars/draw/Craft.tsx';
import { Ship } from './draw/Ship.tsx';

const words = europaRoomText.ask.drawing;
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const Stars = () => (
  <g fill="#dbe8ff">
    {Array.from({ length: 46 }, (_, i) => (
      <circle
        key={i}
        cx={(seeded(i) * 440).toFixed(1)}
        cy={(seeded(i + 90) * 320).toFixed(1)}
        r={(0.5 + seeded(i + 200) ** 3 * 1.5).toFixed(2)}
        opacity={(0.25 + seeded(i + 300) * 0.6).toFixed(2)}
      />
    ))}
  </g>
);

interface PictureProps {
  /** The answer under the mouse. */
  readonly chosen: string | null;
  readonly sign: string | null;
  readonly design: ShipDesign;
}

/** What is asked, as a picture that answers to the mouse. */
export function AskPicture({ ask, ...props }: PictureProps & { readonly ask: AskedWay }) {
  const Picture = PICTURES[ask];
  return (
    <svg viewBox="0 0 440 320" data-look="real" aria-hidden="true">
      <path d="M0 0h440v320H0z" fill="#0a1326" />
      <Stars />
      <Picture {...props} />
    </svg>
  );
}

/** The home planet from close by, its edge at the bottom of the picture. */
const Edge = ({ night = false }: { night?: boolean }) => (
  <>
    <circle cx="200" cy="960" r="704" fill="#5cc0ff" opacity=".16" />
    <circle cx="200" cy="960" r="696" fill={night ? '#0b1a33' : '#2a78b8'} />
    {night ? (
      <g fill="#ffcf7a">
        {Array.from({ length: 64 }, (_, i) => {
          const at = i % 3 === 0 ? 300 : i % 3 === 1 ? 190 : 80;
          return (
            <circle
              key={i}
              cx={(at + (seeded(i + 20) - 0.5) * 96).toFixed(1)}
              cy={(290 + seeded(i + 50) * 30).toFixed(1)}
              r={(0.7 + seeded(i + 80) * 1.3).toFixed(2)}
            />
          );
        })}
      </g>
    ) : (
      <path
        d="M20 300q50-18 92-10t64 30H10zM250 284q50-14 84 6t70 30H240q20-20 10-36z"
        fill="#58a86c"
      />
    )}
  </>
);

function Wing({ chosen, design }: PictureProps) {
  return (
    <>
      <Edge />
      <g transform="translate(222 148) rotate(-7) scale(.44)">
        <g className={chosen === 'shake' ? 'eu-shakes' : undefined}>
          <Ship tools={design.tools} armour={design.armour} tank stuck={2} />
          <circle
            cx="-226"
            cy="-20"
            r="62"
            {...line}
            stroke="#ffb71b"
            strokeWidth="6"
            strokeDasharray="10 14"
            className="eu-look-here"
          />
        </g>
      </g>
      <g className="eu-walker" data-on={chosen === 'walk' || undefined}>
        <path d="M186 96q-22-40-50 16" stroke="#f4f7fb" strokeWidth="1.600" {...line} />
        <g transform="translate(124 118) rotate(18)">
          <path d="M-9-4h7v20h-7z" fill="#c5c9d2" />
          <path d="M-4-2q8-4 13 2v16H-4z" fill="#f4f7fb" />
          <path d="M9 2l13-7M8 9l13 0" stroke="#f4f7fb" strokeWidth="5.500" {...line} />
          <path d="M-1 15l-5 15M6 15l6 13" stroke="#f4f7fb" strokeWidth="6.500" {...line} />
          <circle cx="3" cy="-10" r="10" fill="#f4f7fb" />
          <path d="M4-16q9 1 8 8-2 5-9 4-3-7 1-12z" fill="#ffb13d" />
        </g>
      </g>
    </>
  );
}

function Go({ chosen, design }: PictureProps) {
  return (
    <>
      <circle cx="356" cy="58" r="3.200" fill="#ffd9a0" />
      <Edge />
      <path
        d="M150 226Q236 166 348 64"
        stroke="#ffd57a"
        strokeWidth="2.500"
        strokeDasharray="1 8"
        {...line}
      />
      <text x="428" y="118" textAnchor="end" className="mars-note">
        {words.away}
      </text>
      <g className="eu-leaves-home" data-on={chosen === 'go' || undefined}>
        <g transform="translate(160 196) rotate(50) scale(.3)">
          <path className="eu-flame" d="M-22 236q-16 70 22 138 38-68 22-138z" fill="#ffd98a" />
          <Ship tools={design.tools} armour={design.armour} tank />
        </g>
      </g>
    </>
  );
}

function Mars({ chosen, design }: PictureProps) {
  const ways = [
    ['near', 'M-10 116Q150 176 222 198T450 306', 300, 226],
    ['line', 'M-10 84Q168 96 268 130T450 236', 308, 146],
  ] as const;
  return (
    <>
      <g transform="translate(150 340)">
        <MarsBall r={128} />
      </g>
      {/* Somebody we know. */}
      <g className="eu-rover-dot" transform="translate(196 240)">
        <circle r="11" {...line} stroke="#ffd57a" strokeWidth="2" strokeDasharray="3 4" />
        <path d="M-5 2h10v-4H-5zM1-2v-4h3" fill="#fff" stroke="#fff" strokeWidth="1.200" />
      </g>
      <path
        className="eu-sees"
        data-on={chosen === 'near' || undefined}
        d="M222 198L186 232 208 244z"
        fill="#ffd57a"
      />
      {ways.map(([key, d, x, y]) => (
        <g
          key={key}
          className="mars-pass"
          data-on={chosen === key || undefined}
          data-dim={(chosen !== null && chosen !== key) || undefined}
        >
          <path d={d} pathLength={1} />
          <text x={x} y={y - 16}>
            {europaRoomText.ask.choice('mars', key)[0]}
          </text>
        </g>
      ))}
      <g
        className="eu-moves"
        style={{
          transform: chosen === 'near' ? 'translate(222px, 198px)' : 'translate(222px, 112px)',
        }}
      >
        <g transform="rotate(14) scale(.13)">
          <Ship tools={design.tools} armour={design.armour} />
        </g>
      </g>
    </>
  );
}

function Earth({ chosen, sign, design }: PictureProps) {
  const wide = chosen === 'steer' ? 5 : sign === 'grows' ? 46 : 20;
  return (
    <>
      <Edge night />
      <path
        d="M-8 92Q190 236 448 60"
        stroke="#43d692"
        strokeWidth="2.500"
        strokeDasharray="2 8"
        {...line}
      />
      {/* Where it may really go: as wide as nobody knows better. */}
      <path
        className="eu-spread"
        d={`M150 168Q270 ${String(182 - wide * 0.4)} 448 ${String(60 - wide)}V${String(60 + wide)}Q280 ${String(186 + wide * 0.4)} 150 168z`}
        fill={chosen === 'steer' ? '#43d692' : '#ffb71b'}
        opacity=".34"
      />
      <text x="14" y="76" className="mars-note">
        {words.from}
      </text>
      <text x="428" y="34" textAnchor="end" className="mars-note">
        {words.to}
      </text>
      <g
        className="eu-moves"
        style={{ transform: `translate(150px, ${chosen === 'steer' ? '168' : '158'}px)` }}
      >
        <g transform="rotate(14) scale(.19)">
          {chosen === 'steer' && (
            <path className="eu-flame" d="M-16 58q-10 46 16 92 26-46 16-92z" fill="#ffd98a" />
          )}
          <Ship tools={design.tools} armour={design.armour} />
        </g>
      </g>
    </>
  );
}

function Cold({ chosen, sign }: PictureProps) {
  const frost = chosen === 'warm' ? 0 : sign === 'hard' ? 1 : 0.35;
  return (
    <>
      <circle cx="58" cy="44" r="4.500" fill="#fff3cf" />
      <circle cx="58" cy="44" r="14" fill="#fff3cf" opacity=".14" />
      <g transform="translate(220 176)">
        {/* The pipe, and the valve that has to open in two years. */}
        <path d="M-236-30H236v60H-236z" fill="#8b98ab" />
        <path d="M-236-30H236v16H-236z" fill="#c3cddb" />
        <path d="M-236 14H236v16H-236z" fill="#66738a" />
        <path d="M-74-46h22v92h-22zM52-46h22v92H52z" fill="#a9b5c6" />
        <path d="M-52-52q0-10 10-10h84q10 0 10 10V52q0 10-10 10h-84q-10 0-10-10z" fill="#d9a441" />
        <path d="M8-62h34q10 0 10 10V52q0 10-10 10H8z" fill="#000" opacity=".12" />
        <path d="M-7-62h14v-34H-7z" fill="#66738a" />
        <g
          className="eu-wheel"
          data-on={chosen === 'warm' || undefined}
          transform="translate(0 -104)"
        >
          <ellipse rx="58" ry="15" fill="none" stroke="#e0584a" strokeWidth="9" />
          <path d="M-54 0H54M0-14V14" stroke="#e0584a" strokeWidth="6" />
        </g>
        <circle r="26" fill="#f4f7fb" />
        <path
          d="M0 0L-13 13"
          stroke="#e0584a"
          strokeWidth="4"
          {...line}
          className="eu-needle"
          data-on={chosen === 'warm' || undefined}
        />
        <path d="M-16 12A20 20 0 1116 12" stroke="#33445f" strokeWidth="3" {...line} />
        <g className="eu-frost" style={{ opacity: frost }} fill="#eef8ff">
          <path
            d="M-236-30h130l10 14 12-20 14 26 16-30 14 12 16-24 18 22 22-26 20 24 20-18 18 30 14-18 16 24 20-16H236v18l-40-6-30 12-36-14-40 16-50-14-46 14-40-12-50 12-46-16-50 12-44-8z"
            opacity=".9"
          />
          <path d="M-210 30l6 34 8-34zM-186 30l4 20 6-20zM-128 30l7 44 8-44zM98 30l7 38 8-38zM124 30l4 20 6-20zM176 30l7 46 8-46zM-26 62l6 34 8-34zM14 62l4 22 6-22z" />
        </g>
        <circle
          className="eu-heater"
          data-on={chosen === 'warm' || undefined}
          cx="-96"
          r="86"
          fill="url(#eu-warm)"
        />
        <path
          d="M-118-8h44v16h-44z"
          fill={chosen === 'warm' ? '#ff9a3c' : '#4a566b'}
          className="eu-heat-box"
        />
        <radialGradient id="eu-warm">
          <stop offset="0" stopColor="#ffb45c" stopOpacity=".75" />
          <stop offset="1" stopColor="#ff8a3d" stopOpacity="0" />
        </radialGradient>
      </g>
      <text x="220" y="292" textAnchor="middle" className="mars-note">
        {words.valve}
      </text>
      {chosen === 'sleep' && (
        <g className="mars-zzz" fill="#a3b5cc" fontWeight="800">
          <text x="306" y="70" fontSize="20">
            z
          </text>
          <text x="326" y="50" fontSize="26">
            z
          </text>
          <text x="350" y="30" fontSize="32">
            z
          </text>
        </g>
      )}
    </>
  );
}

function Brake({ chosen, design }: PictureProps) {
  const ways = [
    ['near', 'M462 20Q250 60 210 120T196 236 330 330', 332, 92],
    ['far', 'M462 128Q356 150 326 206T326 300 388 340', 390, 252],
  ] as const;
  return (
    <>
      {/* The closer to it, the more the electronics are hit. */}
      <g fill="#a565e0">
        <ellipse cx="62" cy="176" rx="292" ry="196" opacity=".1" />
        <ellipse cx="62" cy="176" rx="226" ry="160" opacity=".16" />
        <ellipse cx="62" cy="176" rx="164" ry="130" opacity=".24" />
      </g>
      <clipPath id="eu-jup">
        <circle cx="52" cy="176" r="96" />
      </clipPath>
      <circle cx="52" cy="176" r="96" fill="#e9c69a" />
      <g clipPath="url(#eu-jup)" fill="#b87349">
        <path d="M-60 108q110 14 220 0v14q-110 14-220 0zM-60 146q110 18 220 0v24q-110 18-220 0zM-60 196q110 16 220 0v18q-110 16-220 0zM-60 240q110 10 220 0v10q-110 10-220 0z" />
        <ellipse cx="96" cy="206" rx="22" ry="11" fill="#cf5a3c" />
        <path d="M-44 80h62q-60 96 0 192h-62z" fill="#0a1326" opacity=".5" />
      </g>
      {ways.map(([key, d, x, y]) => (
        <g
          key={key}
          className="mars-pass"
          data-on={chosen === key || undefined}
          data-dim={(chosen !== null && chosen !== key) || undefined}
        >
          <path d={d} pathLength={1} />
          <text x={x} y={y} textAnchor="middle">
            {europaRoomText.ask.choice('brake', key)[0]}
          </text>
        </g>
      ))}
      <text x="170" y="36" textAnchor="middle" className="mars-note" style={{ fill: '#d9a8ff' }}>
        {words.radiation}
      </text>
      <g
        className="eu-moves"
        style={{
          transform: chosen === 'near' ? 'translate(208px, 124px)' : 'translate(326px, 206px)',
        }}
      >
        <g transform="rotate(200) scale(.13)">
          <path className="eu-flame" d="M-22 58q-14 70 22 128 36-58 22-128z" fill="#ffd98a" />
          <Ship tools={design.tools} armour={design.armour} />
        </g>
      </g>
    </>
  );
}

const PICTURES = {
  wing: Wing,
  go: Go,
  mars: Mars,
  earth: Earth,
  cold: Cold,
  brake: Brake,
} as const;
