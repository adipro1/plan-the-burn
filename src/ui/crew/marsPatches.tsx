import type { Look } from '../agency/Patch.tsx';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const CREAM = '#f3f0e6';
const NIGHT = '#12203a';
const GOLD = '#ffcf5a';
const RED = '#d8432f';

const star = (x: number, y: number, r = 2) => (
  <circle key={`${String(x)} ${String(y)}`} cx={x} cy={y} r={r} fill="#fff" />
);
/** Red ground with hills behind it. */
const ground = (y: number) => (
  <>
    <path d={`M0 ${String(y)}l18-9 14 6 16-10 18 9 14-5 20 9v60H0z`} fill="#a0452a" />
    <path d={`M0 ${String(y + 8)}q50-9 100 0V100H0z`} fill="#d4643a" />
  </>
);
/** A rover from the side. Its wheels stand at the origin, and it is 60 wide. */
const rover = (at: string) => (
  <g transform={at}>
    <path d="M-20-9l7-8H13l9 8" stroke={NIGHT} strokeWidth="3" {...line} />
    <path d="M-23-32h44l4 14h-52z" fill={CREAM} />
    <path d="M-2-32h23l4 14H-2z" fill="#cfd5dc" />
    <path d="M-29-37l44-3v5l-44 3z" fill="#3f7fd0" />
    <path d="M16-32v-22" stroke={NIGHT} strokeWidth="3.200" {...line} />
    <path d="M5-63h20v11H5z" fill={CREAM} />
    <circle cx="13" cy="-57.500" r="2.800" fill={NIGHT} />
    <circle cx="20.500" cy="-57.500" r="2" fill={NIGHT} />
    {[-21, 0, 21].map((x) => (
      <g key={x}>
        <circle cx={x} cy="-7" r="8" fill={NIGHT} />
        <circle cx={x} cy="-7" r="3" fill="#9aa5b5" />
      </g>
    ))}
  </g>
);

/** Patches of everything that flies to Mars, or past a stone. */
export const MARS_LOOKS = {
  /** It goes round and round, and sees everything. */
  'mars-orbiter': {
    cloth: '#2a1a3e',
    edge: '#ff9a5c',
    shape: 'round',
    picture: (
      <>
        {[star(20, 30), star(80, 72, 1.6), star(30, 80, 1.5)]}
        <circle cx="50" cy="54" r="23" fill="#d4643a" />
        <path d="M28 48q14-8 24 0t20-4q3 8 1 14-12 6-22 0t-23 2z" fill="#a0452a" />
        <path d="M42 33q8-3 16 0-7 4-16 0z" fill="#f6ece4" />
        <path d="M50 31a23 23 0 010 46 32 32 0 000-46z" fill={NIGHT} opacity=".3" />
        <path
          d="M16 66C22 84 74 70 84 40"
          stroke={GOLD}
          strokeWidth="3"
          strokeDasharray="7 5"
          {...line}
        />
        <g transform="translate(70 28) rotate(24)">
          <path d="M-24-6H-7V6h-17zM7-6h17V6H7z" fill="#3f7fd0" />
          <path d="M-7-9H7V9H-7z" fill={CREAM} />
          <path d="M-8-18h16c-2 6-5 8-8 8s-6-2-8-8z" fill={GOLD} />
        </g>
      </>
    ),
  },
  /** Wrapped in air, so that it may bounce. */
  'mars-lander': {
    cloth: '#e58a4a',
    edge: '#5a2036',
    shape: 'shield',
    picture: (
      <>
        <circle cx="76" cy="24" r="7" fill="#fff3da" />
        {ground(68)}
        <path
          d="M10 34q10 10 14 38M24 72q4-22 14-24"
          stroke="#fff3da"
          strokeWidth="2.600"
          strokeDasharray="4 4"
          {...line}
        />
        <g fill={CREAM}>
          <circle cx="56" cy="42" r="13" />
          <circle cx="44" cy="54" r="13" />
          <circle cx="69" cy="54" r="13" />
          <circle cx="50" cy="68" r="13" />
          <circle cx="64" cy="68" r="13" />
        </g>
        <g fill="none" stroke="#b7a58e" strokeWidth="2.200">
          <path d="M44 41a13 13 0 008 13M69 41a13 13 0 00-9 13M57 55v14M45 67q6-6 12-2M69 67q-6-6-12-2" />
        </g>
        <circle cx="57" cy="56" r="5" fill={RED} />
      </>
    ),
  },
  /** Five seconds with an arm in the dust. */
  asteroid: {
    cloth: '#33305c',
    edge: GOLD,
    shape: 'triangle',
    picture: (
      <>
        {[star(38, 40, 1.8), star(64, 34, 1.6), star(24, 74, 1.5)]}
        <path d="M22 92l8-16 16-6 18 3 14 9 4 18H20z" fill="#a08a78" />
        <path d="M64 73l14 9 4 18H58c8-8 10-16 6-27z" fill="#6f5d52" />
        <ellipse cx="38" cy="84" rx="6" ry="3.600" fill="#6f5d52" />
        <ellipse cx="60" cy="92" rx="5" ry="2.800" fill="#5b4b42" />
        <path d="M50 58v13" stroke={CREAM} strokeWidth="3.600" {...line} />
        <path d="M44 71h12v3.500H44z" fill={GOLD} />
        <path
          d="M40 70q-7-1-9-7M60 70q7-1 9-7M42 66l-4-6M58 66l4-6"
          stroke="#e6d5bd"
          strokeWidth="2.400"
          {...line}
        />
        <path d="M28 46h15v10H28zM57 46h15v10H57z" fill="#3f7fd0" />
        <path d="M43 42h14v17H43z" fill={CREAM} />
        <path d="M50 42h7v17h-7z" fill="#cfd5dc" />
      </>
    ),
  },
  /** Small, quick, and not afraid of being dropped. */
  'mars-small-rover': {
    cloth: '#8a3520',
    edge: '#ffd9a8',
    shape: 'round',
    picture: (
      <>
        <circle cx="26" cy="30" r="8" fill="#ffe3b0" />
        {ground(62)}
        <path d="M10 84h24M8 90h20" stroke="#a0452a" strokeWidth="3" strokeDasharray="4 3" />
        {rover('translate(56 86) scale(.84)')}
      </>
    ),
  },
  /** The large one hangs on ropes until its wheels have found the ground. */
  'mars-rover': {
    cloth: '#5a2036',
    edge: GOLD,
    shape: 'shield',
    picture: (
      <>
        {[star(20, 30), star(82, 34, 1.7)]}
        {ground(76)}
        <path d="M34 28l-7 13 6 1zM66 28l7 13-6 1z" fill="#ffe27a" />
        <path d="M32 18h36l5 9H27z" fill={CREAM} />
        <path d="M50 18h18l5 9H50z" fill="#cfd5dc" />
        <path d="M40 27l-3 30M50 27v30M60 27l3 30" stroke={GOLD} strokeWidth="2" {...line} />
        {rover('translate(50 86) scale(.86)')}
      </>
    ),
  },
  /** For the end of the chapter: water has drawn these lines. */
  'old-river': {
    cloth: '#e0935c',
    edge: '#24508c',
    shape: 'square',
    picture: (
      <>
        <circle cx="76" cy="24" r="8" fill="#fff3da" />
        <path d="M0 46l18-10 14 6 18-10 16 9 14-5 20 9v24H0z" fill="#a0452a" />
        <path d="M0 52q50-8 100 0v48H0z" fill="#c8562f" />
        <path d="M22 84l4-22 16-12 26 3 14 13 2 18-14 8H34z" fill={CREAM} />
        <path d="M68 53l14 13 2 18-14 8H56l8-22z" fill="#c9a78e" />
        <path d="M27 65q24-7 52 1M24 80q26-7 58 1" stroke="#b0633d" strokeWidth="4" {...line} />
        <path d="M25 72.500q26-7 57 1" stroke="#3f7fd0" strokeWidth="4" {...line} />
        <path
          d="M18 24c0-6 5-9 5-14 5 5 6 9 6 14s-11 6-11 0z"
          transform="translate(4 6)"
          fill="#3f7fd0"
        />
      </>
    ),
  },
} satisfies Readonly<Record<string, Look>>;
