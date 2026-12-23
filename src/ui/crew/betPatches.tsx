import type { Look } from '../agency/Patch.tsx';

const sparkle = (x: number, y: number, r = 5) => (
  <path
    key={`${String(x)} ${String(y)}`}
    d={`M${String(x)} ${String(y - r)}q0 ${String(r)} ${String(r)} ${String(r)}-${String(r)} 0-${String(r)} ${String(r)} 0-${String(r)}-${String(r)}-${String(r)} ${String(r)} 0 ${String(r)}-${String(r)}z`}
    fill="#fff"
  />
);

/** Patches of the crazy contracts. All of them have a golden edge, so they are known at once. */
export const BET_LOOKS = {
  ring: {
    cloth: '#c22f5e',
    edge: '#ffcf5a',
    shape: 'round',
    picture: (
      <>
        <circle cx="50" cy="62" r="19" fill="none" stroke="#ffcf5a" strokeWidth="8" />
        <path d="M36 28h28l9 10-23 20-23-20z" fill="#bfeaff" />
        <path d="M36 28l5 10h18l5-10zM41 38l9 20 9-20z" fill="#fff" opacity=".65" />
        {[sparkle(22, 30, 6), sparkle(80, 56, 5), sparkle(24, 66, 4)]}
      </>
    ),
  },
  pizza: {
    cloth: '#1f7a4d',
    edge: '#ffcf5a',
    shape: 'triangle',
    picture: (
      <>
        <path d="M50 88L24 44c16-9 36-9 52 0z" fill="#ffd66b" />
        <path d="M21 45c17-12 41-12 58 0l-4 7c-15-9-35-9-50 0z" fill="#c9803a" />
        <circle cx="41" cy="55" r="5.500" fill="#d8432f" />
        <circle cx="59" cy="57" r="5.500" fill="#d8432f" />
        <circle cx="50" cy="71" r="4.500" fill="#d8432f" />
        <path
          d="M42 30q-4-5 0-9M54 28q-4-5 0-9"
          stroke="#fff"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </>
    ),
  },
  piano: {
    cloth: '#e58ab2',
    edge: '#ffcf5a',
    shape: 'square',
    picture: (
      <>
        <path d="M20 46C20 22 44 16 58 24s6 18 22 20v16H20z" fill="#1b1c26" />
        <path d="M24 46l34-30 22 26z" fill="#2c2f42" />
        <path d="M20 56h60v14H20z" fill="#fff" />
        <path
          d="M28 56v8M36 56v8M48 56v8M56 56v8M64 56v8M74 56v8"
          stroke="#1b1c26"
          strokeWidth="4"
        />
        <path d="M27 70v18M73 70v18M50 70v12" stroke="#1b1c26" strokeWidth="5" />
      </>
    ),
  },
  goldfish: {
    cloth: '#16406e',
    edge: '#ffcf5a',
    shape: 'shield',
    picture: (
      <>
        <ellipse
          cx="52"
          cy="24"
          rx="14"
          ry="4.500"
          fill="none"
          stroke="#ffe27a"
          strokeWidth="3.500"
        />
        <path d="M34 52L14 38c2 8 2 20 0 28z" fill="#ff8a3d" />
        <path d="M30 52c8-20 40-20 52 0-12 20-44 20-52 0z" fill="#ffa63d" />
        <path d="M48 40c6-9 16-8 18 1z" fill="#ff8a3d" />
        <circle cx="69" cy="48" r="4" fill="#fff" />
        <circle cx="70" cy="48" r="2" fill="#16253d" />
        {[sparkle(26, 24, 5), sparkle(78, 74, 4)]}
        <path d="M50 78q4-5 8 0" stroke="#5cc0ff" strokeWidth="3" fill="none" />
      </>
    ),
  },
  disco: {
    cloth: '#5b2a86',
    edge: '#ffcf5a',
    shape: 'round',
    picture: (
      <>
        <path d="M50 54L6 88l18 12zM50 54L78 100l18-14z" fill="#ff8ab0" opacity=".7" />
        <path d="M50 54L4 30l6-16zM50 54L92 12l6 18z" fill="#5cc0ff" opacity=".7" />
        <path d="M50 6v22" stroke="#f3f0e6" strokeWidth="3" />
        <circle cx="50" cy="52" r="25" fill="#c3d0de" />
        <path
          d="M26 46q24-9 48 0M25 57q25 9 50 0M33 34q17-6 34 0M33 70q17 6 34 0M50 27v50M39 29q-10 23 0 46M61 29q10 23 0 46"
          stroke="#6d7d92"
          strokeWidth="2.200"
          fill="none"
        />
        {[sparkle(40, 40, 8), sparkle(62, 62, 6)]}
      </>
    ),
  },
  cheese: {
    cloth: '#2f86c9',
    edge: '#ffcf5a',
    shape: 'shield',
    picture: (
      <>
        <path d="M18 56L64 30l18 20v24H18z" fill="#ffd23f" />
        <path d="M18 56h64v18H18z" fill="#f0a91f" />
        <ellipse cx="58" cy="44" rx="6" ry="4" fill="#f0a91f" />
        <circle cx="34" cy="65" r="5" fill="#c98412" />
        <circle cx="62" cy="67" r="4" fill="#c98412" />
        <path
          d="M28 20v16M21 24l14 8M35 24l-14 8"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </>
    ),
  },
  gnome: {
    cloth: '#4fae6a',
    edge: '#ffcf5a',
    shape: 'triangle',
    picture: (
      <>
        <path d="M50 14c8 12 15 24 17 36H33c2-12 9-24 17-36z" fill="#d8432f" />
        <path d="M37 50h26v12c0 8-26 8-26 0z" fill="#f0c19c" />
        <path d="M34 58c4 4 28 4 32 0 2 14-8 26-16 28-8-2-18-14-16-28z" fill="#fff" />
        <circle cx="50" cy="57" r="4" fill="#e39a7c" />
        <circle cx="43" cy="53" r="1.800" fill="#16253d" />
        <circle cx="57" cy="53" r="1.800" fill="#16253d" />
        <path d="M32 50h36" stroke="#a82c1c" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
  statue: {
    cloth: '#1b1c26',
    edge: '#ffcf5a',
    shape: 'square',
    picture: (
      <>
        <path d="M28 78h44v12H28z" fill="#8d9db2" />
        <path
          d="M38 78c0-8 2-10 2-14-9-6-10-18-8-26 3-14 30-16 35-2l5 12-6 3v8c-1 5-6 5-9 5 0 6 1 8 4 14z"
          fill="#f4f7fb"
        />
        <path d="M32 36c-2-16 28-22 36-4-6-1-10 0-14 3-2 5-6 5-10 14z" fill="#c3d0de" />
        <path d="M55 41h7M58 55h7" stroke="#8d9db2" strokeWidth="2.600" strokeLinecap="round" />
        <path d="M30 24l6 5 5-9 7 7 6-9 5 9 7-5-2 11H33z" fill="#ffcf5a" />
      </>
    ),
  },
} satisfies Readonly<Record<string, Look>>;
