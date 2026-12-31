import type { ReactNode } from 'react';
import type { RoverDesign, RoverTool } from '../../../game/company/mars/rover.ts';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const METAL = '#c9ced6';
const DARK = '#2b2f38';

export const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;

/** Where things sit on the two sizes. All in the units of the picture, with the ground at y 380. */
const PLAN = {
  large: { left: 236, right: 548, top: 196, under: 268, wheel: 44, at: [246, 394, 542], mast: 86 },
  small: { left: 298, right: 490, top: 262, under: 306, wheel: 30, at: [302, 394, 486], mast: 62 },
} as const;
const GROUND = 380;

/**
 * The rover on the drawing board, 760 by 440, looking to the right. Everything that can be chosen
 * can be seen on it.
 */
export function Rover({
  design,
  accent,
  asleep = false,
}: {
  readonly design: Omit<RoverDesign, 'name'> & { readonly name?: string };
  readonly accent: string;
  readonly asleep?: boolean;
}) {
  const { size, wheels, power, tools } = design;
  const plan = PLAN[size];
  const { left, right, top, under, wheel, at, mast } = plan;
  const wide = right - left;
  const hub = GROUND - wheel;
  const has = (tool: RoverTool) => tools.includes(tool);
  const k = size === 'large' ? 1 : 0.68;
  const head = { x: right - 44 * k, y: top - mast };
  return (
    <g className="rover" data-asleep={asleep || undefined}>
      <ellipse cx="394" cy={GROUND + 5} rx={wide * 0.72} ry="13" fill="#1a0c08" opacity=".5" />
      {/* The wheels of the far side, half hidden. */}
      <g opacity=".55" transform="translate(20 -9)">
        {at.map((x) => (
          <Wheel key={x} x={x} y={hub} r={wheel * 0.94} kind={wheels} />
        ))}
      </g>
      <g className="rover-body">
        {has('radar') && <Radar x={left + 4} y={under - 6} k={k} />}
        {power === 'nuclear' && <Nuclear x={left + 6} y={top + 14 * k} k={k} />}
        {/* Belly and deck. */}
        <path
          d={`M${left} ${top + 12}h${wide}v${under - top - 26}l-16 14H${left + 16}l-16-14z`}
          fill="#e9e6de"
        />
        <path
          d={`M${left} ${(top + under) / 2 + 6}h${wide}v${(under - top) / 2 - 20}l-16 14H${left + 16}l-16-14z`}
          fill="#c5c1b8"
        />
        <path d={`M${left} ${top + 20 * k}h${wide}v${15 * k}H${left}z`} fill={accent} />
        <path d={`M${left - 8} ${top}h${wide + 16}v13H${left - 8}z`} fill="#fbf8f0" />
        <path d={`M${left - 8} ${top + 10}h${wide + 16}v4H${left - 8}z`} fill="#a9a59c" />
        {design.name && (
          <text
            x={left + 18 * k}
            y={top + 56 * k}
            fontSize={19 * k}
            fontWeight="800"
            fill="#3a322d"
            textLength={design.name.length * 12 * k > wide * 0.62 ? wide * 0.62 : undefined}
            lengthAdjust="spacingAndGlyphs"
          >
            {design.name}
          </text>
        )}
        <Lights x={right - 22 * k} y={top + 50 * k} k={k} />
        {power === 'sun' && <Sun left={left} right={right} top={top} k={k} />}
        {has('air') && <Air x={left + wide * 0.4} y={top} k={k} />}
        <path
          d={`M${left + 26 * k} ${top}v${-74 * k}`}
          stroke={METAL}
          strokeWidth={3.5 * k}
          {...line}
        />
        <circle cx={left + 26 * k} cy={top - 76 * k} r={4.5 * k} fill={accent} />
        <Mast
          {...head}
          foot={top}
          k={k}
          lamp={has('lamp')}
          camera={has('camera')}
          accent={accent}
        />
        <Arm x={right - 4} y={top + 34 * k} k={k} drill={has('drill')} />
      </g>
      {/* The arms that carry the wheels. One pair turns behind the other, so all six stay down. */}
      <g stroke={DARK} strokeWidth={13 * k} {...line}>
        <path
          d={`M${at[2]} ${hub}L${394 + 40 * k} ${under - 12 * k}L${320 + (1 - k) * 60} ${hub - 34 * k}`}
        />
        <path d={`M${at[0]} ${hub}L${320 + (1 - k) * 60} ${hub - 34 * k}L${at[1]} ${hub}`} />
      </g>
      <g stroke={METAL} strokeWidth={6 * k} {...line}>
        <path
          d={`M${at[2]} ${hub}L${394 + 40 * k} ${under - 12 * k}L${320 + (1 - k) * 60} ${hub - 34 * k}`}
        />
        <path d={`M${at[0]} ${hub}L${320 + (1 - k) * 60} ${hub - 34 * k}L${at[1]} ${hub}`} />
      </g>
      <circle cx={394 + 40 * k} cy={under - 12 * k} r={10 * k} fill={accent} />
      <circle cx={320 + (1 - k) * 60} cy={hub - 34 * k} r={8 * k} fill={METAL} />
      {at.map((x) => (
        <Wheel key={x} x={x} y={hub} r={wheel} kind={wheels} />
      ))}
    </g>
  );
}

const around = (n: number, draw: (turn: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => draw((i * 360) / n));

function Wheel({ x, y, r, kind }: { x: number; y: number; r: number; kind: 'soft' | 'hard' }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="rover-wheel">
        {kind === 'soft' ? (
          <>
            {/* A tyre of woven wire that gives way under the stones. */}
            <circle r={r - 5} fill="none" stroke="#4a505c" strokeWidth="11" />
            <circle
              r={r - 5}
              fill="none"
              stroke="#c2c8d1"
              strokeWidth="9"
              strokeDasharray="2.500 3.500"
            />
            <circle r={r} fill="none" stroke="#8b93a0" strokeWidth="2.500" />
            {around(6, (turn) => (
              <path
                key={turn}
                d={`M0 0Q${r * 0.5} ${-r * 0.42} ${r - 10} 0`}
                transform={`rotate(${turn})`}
                stroke="#aab1bd"
                strokeWidth="3"
                {...line}
              />
            ))}
          </>
        ) : (
          <>
            <circle r={r - 1} fill="#4d535f" />
            {around(16, (turn) => (
              <path
                key={turn}
                d={`M-3 ${-r - 2}h6v8h-6z`}
                transform={`rotate(${turn})`}
                fill="#22252d"
              />
            ))}
            <circle r={r - 8} fill="#7d8592" />
            <circle r={r - 13} fill="#3a3f4a" />
            {around(5, (turn) => (
              <path
                key={turn}
                d={`M0 0V${-r + 10}`}
                transform={`rotate(${turn})`}
                stroke="#a5adb9"
                strokeWidth="6"
              />
            ))}
          </>
        )}
        <circle r={r * 0.24} fill="#dfe3e8" />
        <circle r={r * 0.1} fill="#4a505c" />
      </g>
    </g>
  );
}

/** A dark plate full of cells, held up to the light like a tray. */
function Sun({ left, right, top, k }: { left: number; right: number; top: number; k: number }) {
  const [a, b] = [left - 46 * k, right - 70 * k];
  const cells = 7;
  const each = (b - a) / cells;
  return (
    <>
      <path
        d={`M${a} ${top - 8}L${a + 30 * k} ${top - 34 * k}H${b + 14 * k}L${b} ${top - 8}z`}
        fill="#22418c"
      />
      <path
        d={Array.from(
          { length: cells - 1 },
          (_, i) =>
            `M${a + each * (i + 1)} ${top - 8}l${(30 - (16 * (i + 1)) / cells) * k} ${-(34 * k - 8)}`,
        ).join('')}
        stroke="#7ea3ea"
        strokeWidth="1.800"
        fill="none"
      />
      <path
        d={`M${a + 15 * k} ${top - 21 * k}H${b + 8 * k}`}
        stroke="#7ea3ea"
        strokeWidth="1.800"
      />
      <path d={`M${a - 3} ${top - 9}H${b + 2}v7H${a - 3}z`} fill="#d9dde3" />
    </>
  );
}

/** It gives a little warmth for many years. Its fins get rid of the rest. */
function Nuclear({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k}) rotate(-28)`}>
      <path d="M-18-15H8v30h-26z" fill="#6b717c" />
      <path d="M-86-25h68v50h-68z" fill="#3d434e" />
      <path
        d="M-84-33h9v66h-9zM-70-33h9v66h-9zM-56-33h9v66h-9zM-42-33h9v66h-9zM-28-33h9v66h-9z"
        fill="#8d95a2"
      />
      <path d="M-92-18h7v36h-7z" fill="#e0713f" />
    </g>
  );
}

function Mast({
  x,
  y,
  foot,
  k,
  lamp,
  camera,
  accent,
}: {
  x: number;
  y: number;
  foot: number;
  k: number;
  lamp: boolean;
  camera: boolean;
  accent: string;
}) {
  return (
    <>
      <path d={`M${x} ${foot}V${y}`} stroke="#8b93a0" strokeWidth={13 * k} />
      <path d={`M${x - 2 * k} ${foot}V${y}`} stroke="#dfe3e8" strokeWidth={6 * k} />
      <path d={`M${x - 12 * k} ${foot - 8 * k}h${24 * k}v${8 * k}h${-24 * k}z`} fill="#6b717c" />
      <g transform={`translate(${x} ${y}) scale(${k})`}>
        <g className="rover-head">
          <path d="M-36-46h66q8 0 8 8v30q0 8-8 8h-66q-8 0-8-8v-30q0-8 8-8z" fill="#fbf8f0" />
          <path d="M-44-20h82v12q0 8-8 8h-66q-8 0-8-8z" fill="#d6d2c8" />
          <path d="M-36-46h66q8 0 8 8v3h-82v-3q0-8 8-8z" fill={accent} />
          {/* Two eyes. With the good camera they are large and made of real glass. */}
          {[-6, 22].map((eye) => (
            <g key={eye} transform={`translate(${eye} -20)`}>
              <circle r={camera ? 13 : 9} fill="#22262f" />
              <circle r={camera ? 9 : 5.5} fill={camera ? '#3d7fc4' : '#4d5b70'} />
              <circle cx="-2.500" cy="-3" r={camera ? 3.2 : 2} fill="#fff" />
              <path className="rover-lid" d="M-14-14h28v28h-28z" fill="#fbf8f0" />
            </g>
          ))}
          {lamp && (
            <>
              <path d="M-26-64h34v18h-34z" fill="#6b717c" />
              <path d="M8-64l12-6v30l-12-6z" fill="#2b2f38" />
              <path
                className="rover-beam"
                d="M20-66L128-86v64L20-44z"
                fill="#b98cff"
                opacity=".3"
              />
              <path d="M18-66h5v22h-5z" fill="#cda9ff" />
            </>
          )}
        </g>
      </g>
    </>
  );
}

function Arm({ x, y, k, drill }: { x: number; y: number; k: number; drill: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g className="rover-arm">
        <path d="M0 0L52-34L98 22" stroke="#6b717c" strokeWidth="13" {...line} />
        <path d="M0 0L52-34L98 22" stroke="#dfe3e8" strokeWidth="6" {...line} />
        <circle cx="52" cy="-34" r="9" fill="#4a505c" />
        {drill ? (
          <g transform="translate(98 22)">
            <path d="M-17-16h34v42h-34z" fill="#e3b23c" />
            <path d="M-17 4h34v6h-34z" fill="#9a7419" />
            <path d="M-7 26H7l-3 40-4 12-4-12z" fill="#8b93a0" />
            <path
              className="rover-bit"
              d="M-7 32l13 6M-6 42l11 6M-5 52l9 5"
              stroke="#3a3f4a"
              strokeWidth="3"
              {...line}
            />
          </g>
        ) : (
          <g transform="translate(98 22)">
            <path d="M-13-9h26v20h-26z" fill="#8b93a0" />
            <path d="M-11 11l-5 17M11 11l5 17" stroke="#4a505c" strokeWidth="5" {...line} />
          </g>
        )}
      </g>
    </g>
  );
}

function Radar({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-4-8l-34 18" stroke="#6b717c" strokeWidth="7" {...line} />
      <path d="M-66 6h48v13h-48z" fill="#43d692" />
      <path d="M-66 15h48v4h-48z" fill="#23875a" />
      <g className="rover-echo" stroke="#43d692" strokeWidth="3.500" {...line}>
        <path d="M-60 30q18 12 36 0" />
        <path d="M-66 41q24 17 48 0" opacity=".65" />
        <path d="M-72 53q30 21 60 0" opacity=".35" />
      </g>
    </g>
  );
}

/** A thin mast with four cups that turn, and a small nose for dust. */
function Air({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M0 0V-112" stroke="#dfe3e8" strokeWidth="5" />
      <path d="M-14-10h28V0h-28z" fill="#6b717c" />
      <path d="M0-62h26" stroke="#8b93a0" strokeWidth="4" {...line} />
      <path d="M22-76h22v26h-22z" fill="#5cc0ff" />
      <path d="M26-68h14M26-60h14" stroke="#1d5a86" strokeWidth="3" />
      <g transform="translate(0 -114)">
        <g className="rover-vane">
          <path d="M-30 0H30" stroke="#dfe3e8" strokeWidth="4" />
          <path d="M-42-7a9 9 0 0114 14zM42 7a9 9 0 01-14-14z" fill="#e0713f" />
        </g>
        <circle r="5.500" fill="#8b93a0" />
      </g>
    </g>
  );
}

function Lights({ x, y, k }: { x: number; y: number; k: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <circle r="5" fill="#43d692" className="rover-lamp" />
      <circle cx="-15" r="5" fill="#ffb71b" />
    </g>
  );
}
