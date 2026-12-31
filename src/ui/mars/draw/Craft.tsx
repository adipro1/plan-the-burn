import { createContext, use } from 'react';
import type { MarsKind } from '../../../data/company/mars.ts';
import type { RoverDesign } from '../../../game/company/mars/rover.ts';
import { Rover } from './Rover.tsx';

/** The rover that the player has drawn, so that every picture shows that one. */
export const OwnRover = createContext<RoverDesign | null>(null);

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The red planet, its middle at the origin: caps of ice, a few old scars, night on one side. */
export function MarsBall({ r }: { r: number }) {
  return (
    <g transform={`scale(${r / 100})`}>
      <circle r="100" fill="#c8623a" />
      <path
        d="M-92-34q40-22 82 0t92-10l8 26q-30 18-74 4T-98-4zM-70 44q42-16 74 6t66 0l-14 30q-32 16-60 4T-60 80z"
        fill="#a0452a"
      />
      <path d="M-40-4q30 16 74-2" stroke="#7d3322" strokeWidth="7" {...line} />
      <path d="M-46-89q46-16 92 0-18 16-46 14t-46-14z" fill="#f6ece4" />
      <path d="M-26 96q26-9 52 0-26 8-52 0z" fill="#f6ece4" />
      <circle cx="34" cy="38" r="9" fill="#a0452a" />
      <circle cx="-46" cy="22" r="6" fill="#a0452a" />
      <path
        d="M22-97.500A100 100 0 0122 97.500 128 128 0 0022-97.500z"
        fill="#1a0c08"
        opacity=".45"
      />
    </g>
  );
}

/** What flies to Mars or past an asteroid, 240 by 150. */
export function CraftPicture({
  kind,
  accent,
  asleep = false,
}: {
  readonly kind: MarsKind;
  readonly accent: string;
  readonly asleep?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 240 150"
      aria-hidden="true"
      className="craft-picture"
      data-asleep={asleep || undefined}
    >
      <Drawn kind={kind} accent={accent} asleep={asleep} />
    </svg>
  );
}

export function Drawn({
  kind,
  accent,
  asleep = false,
}: {
  kind: MarsKind;
  accent: string;
  asleep?: boolean;
}) {
  const own = use(OwnRover);
  const size = kind === 'rover' ? 'large' : 'small';
  switch (kind) {
    case 'orbiter':
      return (
        <>
          <g transform="translate(196 176)">
            <MarsBall r={92} />
          </g>
          <Orbiter accent={accent} />
        </>
      );
    case 'lander':
      return (
        <>
          <path d="M0 122q60-14 122-6t118-4v38H0z" fill="#a0452a" />
          <path d="M0 134q80-9 240 0v16H0z" fill="#7d3322" />
          <Lander accent={accent} />
        </>
      );
    case 'asteroid':
      return <Asteroid accent={accent} />;
    case 'small-rover':
    case 'rover':
      return (
        <>
          <path d="M0 122q70-10 130-4t110-6v38H0z" fill="#a0452a" />
          <g transform="translate(-14 9) scale(.315)">
            <Rover
              design={own?.size === size ? own : { size, wheels: 'soft', power: 'sun', tools: [] }}
              accent={accent}
              asleep={asleep}
            />
          </g>
        </>
      );
  }
}

/** Two long wings, a large dish and one good camera, looking down. */
export function Orbiter({ accent }: { accent: string }) {
  return (
    <g transform="translate(98 62) rotate(-13)">
      <path d="M-88-13h64v26h-64zM24-13h64v26H24z" fill="#22418c" />
      <path
        d="M-72-13v26M-56-13v26M-40-13v26M40-13v26M56-13v26M72-13v26M-88 0h64M24 0h64"
        stroke="#7ea3ea"
        strokeWidth="1.500"
      />
      <path d="M-24-3h48v6h-48z" fill="#8b93a0" />
      <path d="M-17-19h34v38h-34z" fill="#fbf8f0" />
      <path d="M-17-19h34v9h-34z" fill={accent} />
      <path d="M5-10h12v29H5z" fill="#c5c1b8" />
      <path d="M-24-24q24-28 48 0-24 12-48 0z" fill="#dfe3e8" />
      <path d="M-24-24q24 12 48 0-24-4-48 0z" fill="#8b93a0" />
      <path d="M0-28v-13" stroke="#dfe3e8" strokeWidth="2.500" />
      <circle cy="-42" r="3" fill={accent} />
      <path d="M-9 19H9v13H-9z" fill="#4a505c" />
      <circle cy="33" r="7" fill="#22262f" />
      <circle cy="33" r="4" fill="#3d7fc4" />
    </g>
  );
}

/** Three petals open like a flower, and a mast with a small windmill. */
export function Lander({ accent }: { accent: string }) {
  return (
    <g transform="translate(118 112)">
      <ellipse cy="8" rx="72" ry="7" fill="#1a0c08" opacity=".4" />
      <path d="M-22 0L-74-16-70 2-24 9zM22 0L74-16 70 2 24 9z" fill="#c5c1b8" />
      <path d="M-26-1L-72-15-70-7-26 5zM26-1L72-15 70-7 26 5z" fill="#22418c" />
      <path d="M-26-20h52l7 27h-66z" fill="#fbf8f0" />
      <path d="M-27-13h54l2 8h-58z" fill={accent} />
      <path d="M8-20h18l7 27H8z" fill="#000" opacity=".1" />
      <path d="M0-20v-60" stroke="#dfe3e8" strokeWidth="4" />
      <path d="M-15-60H15" stroke="#8b93a0" strokeWidth="2.500" />
      <circle cx="-16" cy="-60" r="4.500" fill="#dfe3e8" />
      <g transform="translate(0 -82)">
        <g className="craft-vane">
          <path d="M-20 0H20" stroke="#dfe3e8" strokeWidth="2.500" />
          <circle cx="-20" r="5" fill={accent} />
          <circle cx="20" r="5" fill={accent} />
        </g>
        <circle r="3.500" fill="#8b93a0" />
      </g>
      <path d="M-17-20v-15M-22-38q5-7 10 0" stroke="#8b93a0" strokeWidth="2.500" {...line} />
      <path
        d="M58-58q10-6 20 0t20 0M50-44q10-6 20 0t20 0"
        stroke="#e7a37f"
        strokeWidth="2.500"
        {...line}
        opacity=".7"
      />
    </g>
  );
}

function Asteroid({ accent }: { accent: string }) {
  return (
    <>
      <path d="M112 86q12-26 44-24t56 8 22 38-16 42H98q-18-32 14-64z" fill="#6d655f" />
      <path d="M118 90q10-22 38-22t48 6q-34 2-52 12t-34 4z" fill="#8d847c" />
      <circle cx="160" cy="106" r="11" fill="#544d48" />
      <circle cx="196" cy="98" r="6" fill="#544d48" />
      <circle cx="132" cy="122" r="7" fill="#544d48" />
      <g transform="translate(82 46) rotate(32)">
        <path d="M-58-9h38V9h-38zM20-9h38V9H20z" fill="#22418c" />
        <path d="M-45-9V9M-32-9V9M33-9V9M46-9V9" stroke="#7ea3ea" strokeWidth="1.500" />
        <path d="M-17-17h34v32h-34z" fill="#fbf8f0" />
        <path d="M-17-17h34v8h-34z" fill={accent} />
        <path d="M0 15v34" stroke="#c9ced6" strokeWidth="4" />
        <path d="M-12 49h24l3 9h-30z" fill="#8b93a0" />
      </g>
      <g fill="#a89d92">
        <circle cx="98" cy="100" r="2.500" />
        <circle cx="88" cy="112" r="1.800" />
        <circle cx="110" cy="76" r="2" />
      </g>
    </>
  );
}
