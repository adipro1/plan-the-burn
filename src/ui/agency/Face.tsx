import type { Nature } from '../../data/company/moments.ts';
import { type Look, LOOKS, type Mood, natureOfPortrait } from '../crew/looks.tsx';
import { NEIGHBOUR_LOOKS } from '../crew/neighbours.tsx';
import { STRANGER_LOOKS } from '../crew/strangers.tsx';

export type { Mood } from '../crew/looks.tsx';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Eyebrows, how far the lids come down, where the eyes look, and the mouth. */
interface Expression {
  readonly brows: string;
  readonly lid: number;
  readonly look: readonly [number, number];
  readonly mouth: 'line' | 'smile' | 'grin' | 'smirk' | 'frown' | 'wavy' | 'teeth' | 'small';
}

const MOODS: Readonly<Record<Exclude<Mood, 'calm'>, Expression>> = {
  happy: { brows: 'M33 38q7-6 14-2M53 36q7-4 14 2', lid: 0, look: [0, 0], mouth: 'grin' },
  worried: { brows: 'M33 41q6-1 13-6M54 35q7 5 13 6', lid: 0, look: [0, 1], mouth: 'wavy' },
  angry: { brows: 'M33 36q7 1 14 6M53 42q7-5 14-6', lid: 2.6, look: [0, 0.5], mouth: 'teeth' },
};
/** When nothing happens, everybody looks the way they are. */
const CALM: Readonly<Record<Nature, Expression>> = {
  optimist: { brows: 'M33 39q7-5 14-1M53 38q7-4 14 1', lid: 0, look: [0, 0], mouth: 'smile' },
  daredevil: { brows: 'M33 40q7-2 14 1M53 36q7-5 14 0', lid: 1.6, look: [0.8, 0], mouth: 'smirk' },
  worrier: { brows: 'M33 40q6-1 13-4M54 36q7 3 13 4', lid: 0, look: [1.4, 0.4], mouth: 'small' },
  perfectionist: {
    brows: 'M33 39q7-3 14 0M53 39q7-3 14 0',
    lid: 2.2,
    look: [0, 0.4],
    mouth: 'line',
  },
  dreamer: { brows: 'M33 38q7-4 14-1M53 37q7-3 14 1', lid: 0.6, look: [1.6, -2], mouth: 'smile' },
  miser: { brows: 'M33 39q7-1 14 2M53 37q7-4 14 1', lid: 3, look: [-1.4, 0.6], mouth: 'line' },
  grumbler: { brows: 'M32 40q8-1 15 2M53 42q7-3 15-2', lid: 2.6, look: [0, 0.4], mouth: 'frown' },
};

const NOSES = {
  small: 'M48 57q2 2 4 0',
  long: 'M50 47q-4 9-4 12 4 3 8 0',
  round: 'M45.5 58q0-5 4.500-5t4.500 5-4.500 4-4.500-4Z',
  wide: 'M44 59q0-4 3-4 1-6 3-6t3 6q3 0 3 4-6 3.500-12 0Z',
  sharp: 'M50.500 48l-3.500 11h5',
} as const;

function Mouth({ kind }: { kind: Expression['mouth'] }) {
  const lips = { stroke: '#6b2a24', strokeWidth: 2.8, ...line };
  switch (kind) {
    case 'line':
      return <path d="M43.500 68.500h13" {...lips} />;
    case 'smile':
      return <path d="M42 66.500q8 6.500 16 0" {...lips} />;
    case 'smirk':
      return <path d="M43 68.500q9 2.500 15-4M57 62.500l2.500 2" {...lips} />;
    case 'small':
      return <path d="M46 69.500q4-3 8 0" {...lips} />;
    case 'frown':
      return <path d="M42 70.500q8-5.500 16 0" {...lips} />;
    case 'wavy':
      return <path d="M42 69.500q2.700-3.500 5.300 0t5.300 0 5.400 0" {...lips} />;
    case 'grin':
      return (
        <>
          <path d="M39.500 63.500h21q-1.500 12.500-10.500 12.500t-10.500-12.500Z" fill="#6b2a24" />
          <path d="M41 64h18l-.8 3.600H41.800Z" fill="#fff" />
          <path
            d="M44.500 73.200q5.500-3.700 11 0-2.300 2.500-5.500 2.500t-5.500-2.500Z"
            fill="#ef7d72"
          />
        </>
      );
    case 'teeth':
      return (
        <>
          <path
            d="M42 66q8-3 16 0v6.500q-8-2.500-16 0Z"
            fill="#fff"
            stroke="#6b2a24"
            strokeWidth="2.400"
            strokeLinejoin="round"
          />
          <path
            d="M42 69q8-2.600 16 0M47.300 65v6.300M52.700 65v6.300"
            stroke="#6b2a24"
            strokeWidth="1.300"
            fill="none"
          />
        </>
      );
  }
}

/**
 * Somebody of the crew. `facing` turns the look to the side, so that two people can talk to each
 * other: 1 looks to the right.
 */
export function Face({
  portrait,
  mood = 'calm',
  facing = 0,
  look: own,
}: {
  portrait: string;
  /** For people whose looks are loaded later than those of the crew. */
  look?: Look | undefined;
  mood?: Mood;
  facing?: -1 | 0 | 1;
}) {
  const look = own ?? LOOKS[portrait] ?? NEIGHBOUR_LOOKS[portrait] ?? STRANGER_LOOKS[portrait];
  if (!look) return null;
  const { skin, hair, brow, nose } = look;
  const nature = look.nature ?? natureOfPortrait(portrait);
  const { brows, lid, look: gaze, mouth } = mood === 'calm' ? CALM[nature] : MOODS[mood];
  const turn = `translate(${String(facing * 3.5)} 0)`;
  const [x, y] = facing === 0 ? gaze : [facing * 2, gaze[1] / 2];
  const moustache = portrait === 'portrait-06';
  // A big grin does not fit under some moustaches, so those smile with the eyes.
  return (
    <svg viewBox="0 0 100 112" aria-hidden="true">
      {look.behind}
      {look.clothes}
      <path d="M39 66h22v17c-3 9-19 9-22 0Z" fill={skin} />
      <path d="M39 74c7 8 15 8 22 0v7c-6 5-16 5-22 0Z" fill="#000" opacity=".2" />
      <ellipse cx="26" cy="52" rx="5" ry="7" fill={skin} />
      <ellipse cx="74" cy="52" rx="5" ry="7" fill={skin} />
      <path
        d="M25 50q2 1 1.500 5M75 50q-2 1-1.500 5"
        stroke="#000"
        strokeOpacity=".25"
        strokeWidth="1.600"
        {...line}
      />
      <path d={look.head} fill={skin} />
      {/* The light comes from the left. */}
      <clipPath id={`head-${portrait}`}>
        <path d={look.head} />
      </clipPath>
      <path
        d="M60 16C70 30 71 62 52 84H80V16Z"
        fill="#000"
        opacity=".1"
        clipPath={`url(#head-${portrait})`}
      />
      <g transform={turn}>{look.onSkin}</g>
      <g transform={turn}>
        {mood === 'happy' && (
          <g fill="#e8564a" opacity=".28">
            <ellipse cx="33" cy="59" rx="5" ry="3.400" />
            <ellipse cx="67" cy="59" rx="5" ry="3.400" />
          </g>
        )}
        <Eye at={40.5} lid={lid} gaze={[x, y]} skin={skin} glad={mood === 'happy'} />
        <Eye at={59.5} lid={lid} gaze={[x, y]} skin={skin} glad={mood === 'happy'} />
        <path
          d={NOSES[nose]}
          stroke="#000"
          strokeOpacity={nose === 'round' || nose === 'wide' ? 0 : 0.35}
          strokeWidth="2.200"
          {...line}
          fill={nose === 'round' || nose === 'wide' ? '#000' : 'none'}
          fillOpacity=".17"
        />
        <Mouth kind={mouth} />
        {moustache && (
          <path
            d="M50 60C43 56 32 61 27 73 36 75 45 74 50 68 55 74 64 75 73 73 68 61 57 56 50 60Z"
            fill={hair}
          />
        )}
      </g>
      {look.top}
      <g transform={turn}>
        {look.glasses}
        <path d={brows} stroke={look.brows ?? hair} strokeWidth={brow} {...line} />
      </g>
      {mood === 'worried' && <path d="M79 26q5 7 0 9.500t-5-3.500q1-3 5-6Z" fill="#8fd8ff" />}
      {mood === 'angry' && (
        <path
          d="M84 22l7-5M87 31l9-1M16 22l-7-5M13 31l-9-1"
          stroke="#ff6251"
          strokeWidth="3.4"
          {...line}
        />
      )}
    </svg>
  );
}

function Eye({
  at,
  lid,
  gaze: [x, y],
  skin,
  glad,
}: {
  at: number;
  /** How far the upper lid comes down, from 0. */
  lid: number;
  gaze: readonly [number, number];
  skin: string;
  glad: boolean;
}) {
  if (glad)
    return (
      <path
        d={`M${String(at - 5.5)} 51q5.500-8.500 11 0`}
        stroke="#1d1a1c"
        strokeWidth="3.200"
        {...line}
      />
    );
  return (
    <>
      <ellipse cx={at} cy="49" rx="5.800" ry="6.300" fill="#fff" />
      <circle cx={at + x} cy={49.5 + y} r="3.300" fill="#1d1a1c" />
      <circle cx={at + x + 1.1} cy={48.2 + y} r="1.100" fill="#fff" />
      {lid > 0 && (
        <>
          <path d={`M${String(at - 7)} 41h14v${String(1.8 + lid)}h-14Z`} fill={skin} />
          <path
            d={`M${String(at - 6)} ${String(43 + lid)}h12`}
            stroke="#1d1a1c"
            strokeWidth="1.800"
            {...line}
          />
        </>
      )}
    </>
  );
}
