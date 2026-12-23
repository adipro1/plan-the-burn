import type { ReactNode } from 'react';
import type { Design } from '../../game/company/state.ts';
import { spotName } from '../../text/agency.ts';

/** Where each spot is in the drawing, and the area that can be clicked. */
const PLACES: Readonly<Record<string, readonly [x: number, y: number, w: number, h: number]>> = {
  antenna: [212, 18, 76, 92],
  panels: [16, 146, 144, 108],
  cover: [172, 118, 40, 40],
  guidance: [288, 118, 40, 40],
  computer: [180, 168, 62, 40],
  battery: [258, 168, 62, 40],
  tank: [218, 216, 64, 50],
  'instrument-1': [156, 286, 74, 66],
  'instrument-2': [270, 286, 74, 66],
  engine: [232, 286, 36, 70],
};
const SHORT_PANELS = [84, 158, 82, 84] as const;
const [WIDTH, HEIGHT] = [500, 362];
const LINE = { stroke: '#eef4f7', strokeWidth: 1.75 } as const;
const percent = (value: number, of: number) => `${String((value / of) * 100)}%`;
const [METAL, DARK, CELL, FOIL] = ['#2c5f92', '#16395d', '#122f4d', '#3d73a8'];

/**
 * A plain drawing of the design. Everything in it is a part that the player has chosen, and a
 * dashed frame is a spot that is still empty.
 */
export function SatelliteDrawing({
  parts,
  spots,
  chosen,
  now = null,
  cargo = false,
  onChoose,
}: {
  parts: Design['parts'];
  spots: readonly string[];
  chosen: string | null;
  /** The spot that a lesson asks for. */
  now?: string | null;
  /** Something of the client rides along. */
  cargo?: boolean;
  onChoose: (spot: string) => void;
}) {
  const covered = parts['cover'] !== undefined;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`} className="w-full" aria-hidden="true">
        <rect
          x={170}
          y={114}
          width={160}
          height={166}
          rx={3}
          fill={covered ? FOIL : METAL}
          fillOpacity={covered ? 0.55 : 0.4}
          {...LINE}
        />
        {covered &&
          [140, 172, 210, 246].map((y, i) => (
            <path
              key={y}
              d={`M170 ${y} l36 ${i % 2 ? -14 : 12} l40 ${i % 2 ? 18 : -16} l44 ${i % 2 ? -12 : 14} l40 ${i % 2 ? 8 : -10}`}
              fill="none"
              stroke="#eef4f7"
              strokeOpacity={0.45}
            />
          ))}
        {cargo && (
          <g>
            <rect x={218} y={122} width={64} height={38} fill={FOIL} {...LINE} />
            <path
              d="M218 122 l64 38 M282 122 l-64 38"
              stroke="#eef4f7"
              strokeOpacity={0.6}
              fill="none"
            />
          </g>
        )}
        {spots.map((spot) => {
          const [place, part] = [PLACES[spot], parts[spot]];
          return place && part !== undefined && <g key={spot}>{draw(part, place)}</g>;
        })}
        {/* The other half of a mirrored pair. */}
        {parts['panels'] !== undefined && (
          <g transform={`translate(${String(WIDTH)} 0) scale(-1 1)`}>
            {draw(parts['panels'], PLACES['panels'] ?? [0, 0, 0, 0])}
          </g>
        )}
      </svg>
      {spots.map((spot) => {
        // The short panels leave most of their place empty, and the frame stays close to them.
        const place = parts[spot] === 'fixed-panels' ? SHORT_PANELS : PLACES[spot];
        if (!place) return null;
        const [x, y, w, h] = place;
        return (
          <button
            key={spot}
            type="button"
            aria-label={spotName(spot)}
            title={spotName(spot)}
            aria-pressed={chosen === spot}
            onClick={() => onChoose(spot)}
            className={`satellite-spot ${parts[spot] === undefined ? 'satellite-spot-empty' : ''} ${chosen === spot ? 'satellite-spot-on' : ''} ${now === spot ? 'satellite-spot-now' : ''}`}
            style={{
              left: percent(x, WIDTH),
              top: percent(y, HEIGHT),
              width: percent(w, WIDTH),
              height: percent(h, HEIGHT),
            }}
          >
            {parts[spot] === undefined && (w > 50 || h > 60 ? spotName(spot) : '+')}
          </button>
        );
      })}
    </div>
  );
}

function panel(x: number, y: number, w: number, h: number, columns: number): ReactNode {
  return (
    <g key={x}>
      <rect x={x} y={y} width={w} height={h} fill={CELL} {...LINE} />
      {Array.from({ length: columns - 1 }, (_, i) => (
        <path
          key={i}
          d={`M${x + ((i + 1) * w) / columns} ${y} v${h}`}
          stroke="#eef4f7"
          strokeOpacity={0.6}
        />
      ))}
      <path d={`M${x} ${y + h / 2} h${w}`} stroke="#eef4f7" strokeOpacity={0.6} />
    </g>
  );
}

function draw(part: string, [x, y, w, h]: readonly [number, number, number, number]): ReactNode {
  const [cx, cy] = [x + w / 2, y + h / 2];
  switch (part) {
    case 'rod-antenna':
      return (
        <path d={`M${cx} ${y + h + 4} V${y + 12} M${cx - 9} ${y + 34} h18`} fill="none" {...LINE} />
      );
    case 'strong-antenna':
      return (
        <>
          <path
            d={`M${cx} ${y + h + 4} V${y + 48} M${cx} ${y + 48} V${y + 18}`}
            fill="none"
            {...LINE}
          />
          <path
            d={`M${cx - 26} ${y + 28} Q${cx} ${y + 74} ${cx + 26} ${y + 28} Z`}
            fill={METAL}
            {...LINE}
          />
          <circle cx={cx} cy={y + 16} r={3} fill="#eef4f7" />
        </>
      );
    case 'fixed-panels':
      return (
        <>
          <path d={`M${x + w} ${cy} h12`} {...LINE} />
          {panel(x + 74, y + 18, 70, 72, 4)}
        </>
      );
    case 'folding-panel':
      return (
        <>
          <path d={`M${x + w} ${cy} h12`} {...LINE} />
          {[0, 49, 98].map((at) => panel(x + at, y + 10, 46, 88, 3))}
        </>
      );
    case 'small-battery':
    case 'large-battery': {
      const big = part === 'large-battery' ? 0 : 7;
      return (
        <>
          <rect
            x={x + 6 + big}
            y={y + 8 + big / 2}
            width={w - 12 - big * 2}
            height={h - 14 - big}
            fill={DARK}
            {...LINE}
          />
          <path
            d={`M${cx - 8} ${y + 8 + big / 2} v-4 h5 v4 M${cx + 3} ${y + 8 + big / 2} v-4 h5 v4`}
            fill="none"
            {...LINE}
          />
        </>
      );
    }
    case 'reliable-computer':
      return (
        <>
          <rect x={x + 6} y={y + 6} width={w - 12} height={h - 12} fill={DARK} {...LINE} />
          <path
            d={`M${x + 14} ${y + 15} h18 M${x + 14} ${y + 21} h28 M${x + 14} ${y + 27} h12`}
            {...LINE}
          />
        </>
      );
    case 'star-tracker':
      return <path d={`M${cx - 7} ${cy + 10} l-4 -22 h22 l-4 22 Z`} fill={DARK} {...LINE} />;
    case 'insulating-foil':
      return null;
    case 'small-tank':
    case 'large-tank':
      return (
        <ellipse
          cx={cx}
          cy={cy}
          rx={part === 'large-tank' ? 28 : 18}
          ry={part === 'large-tank' ? 21 : 15}
          fill={METAL}
          {...LINE}
        />
      );
    case 'wide-camera':
    case 'earth-camera': {
      const r = part === 'earth-camera' ? 17 : 11;
      return (
        <>
          <rect
            x={cx - r}
            y={y - 6}
            width={r * 2}
            height={part === 'earth-camera' ? 46 : 28}
            fill={DARK}
            {...LINE}
          />
          <ellipse
            cx={cx}
            cy={y + (part === 'earth-camera' ? 40 : 22)}
            rx={r}
            ry={r * 0.38}
            fill={CELL}
            {...LINE}
          />
        </>
      );
    }
    case 'ship-receiver':
    case 'double-receiver': {
      const rods = part === 'double-receiver' ? [-12, 12] : [0];
      return rods.map((at) => (
        <g key={at}>
          <rect x={cx + at - 7} y={y - 6} width={14} height={16} fill={DARK} {...LINE} />
          <path
            d={`M${cx + at} ${y + 10} v40 M${cx + at - 8} ${y + 26} h16 M${cx + at - 6} ${y + 38} h12`}
            fill="none"
            {...LINE}
          />
        </g>
      ));
    }
    case 'grapple-arm':
      return (
        <path
          d={`M${cx} ${y - 6} l-12 26 l14 18 M${cx + 2} ${y + 38} l-10 14 M${cx + 2} ${y + 38} l12 12`}
          fill="none"
          {...LINE}
          strokeWidth={4}
        />
      );
    case 'catch-net':
      return (
        <path
          d={`M${cx - 8} ${y - 6} h16 l14 50 h-44 Z M${cx - 14} ${y + 14} h28 M${cx - 18} ${y + 29} h36 M${cx} ${y - 6} v50`}
          fill="none"
          {...LINE}
        />
      );
    case 'cold-gas-jets':
      return <path d={`M${cx - 7} ${y - 6} h14 v8 l5 12 h-24 l5 -12 Z`} fill={METAL} {...LINE} />;
    case 'small-thruster':
      return (
        <path
          d={`M${cx - 6} ${y - 6} h12 v10 q11 14 12 34 h-36 q1 -20 12 -34 Z`}
          fill={METAL}
          {...LINE}
        />
      );
    default:
      return null;
  }
}
