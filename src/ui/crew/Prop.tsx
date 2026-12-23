import type { ReactNode } from 'react';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The thing that two people argue about, drawn like the patches, 100 units wide. */
const PROPS: Readonly<Record<string, ReactNode>> = {
  pink: (
    <>
      <path d="M22 36h48v42c0 6-48 6-48 0Z" fill="#c3d0de" />
      <ellipse cx="46" cy="36" rx="24" ry="8" fill="#e6447f" />
      <path
        d="M22 38c0 12 8 10 9 18s8 6 8-4 7-8 8 2 9 4 9-8 14-2 14-10l0-1c-4 10-44 10-48 0Z"
        fill="#ff6fa3"
      />
      <path d="M24 32C28 10 64 10 68 32" stroke="#8d9db2" strokeWidth="3" {...line} />
      <path d="M70 46L88 22" stroke="#8a5426" strokeWidth="7" {...line} />
      <path d="M62 50l12 8-12 14c-6 0-8-8 0-22Z" fill="#ff6fa3" />
    </>
  ),
  weekend: (
    <>
      <circle cx="50" cy="52" r="34" fill="#f4f7fb" />
      <circle cx="50" cy="52" r="34" fill="none" stroke="#d8432f" strokeWidth="8" />
      <path d="M50 52V30M50 52l14 10" stroke="#16253d" strokeWidth="6" {...line} />
      <path d="M20 24l12-12M80 24L68 12" stroke="#d8432f" strokeWidth="11" {...line} />
      <path d="M28 82l-6 9M72 82l6 9" stroke="#d8432f" strokeWidth="6" {...line} />
    </>
  ),
  goat: (
    <>
      <path
        d="M36 30C22 24 16 10 26 6c0 10 8 14 18 16ZM64 30C78 24 84 10 74 6c0 10-8 14-18 16Z"
        fill="#b08b5a"
      />
      <path d="M34 36L12 40l16 10ZM66 36l22 4-16 10Z" fill="#dcd6c8" />
      <path d="M32 34C32 20 68 20 68 34L62 66C60 78 40 78 38 66Z" fill="#f4f1e8" />
      <path d="M44 74h12l-6 18Z" fill="#dcd6c8" />
      <path d="M39 62q11-6 22 0l-3 9q-8 5-16 0Z" fill="#e9b7a6" />
      <path d="M36 42h8M56 42h8" stroke="#16253d" strokeWidth="5" {...line} />
      <path d="M50 70C62 72 66 78 74 76s8-10 16-8" stroke="#ff8a3d" strokeWidth="4" {...line} />
      <path d="M46 63l1 2M54 63l-1 2" stroke="#16253d" strokeWidth="2.500" {...line} />
    </>
  ),
  shed: (
    <>
      <path d="M20 46L46 26 72 46V84H20Z" fill="#8a5426" />
      <path d="M14 48L46 22 78 48" stroke="#5e3614" strokeWidth="6" {...line} />
      <path d="M38 58h16v26H38Z" fill="#3a2410" />
      <path d="M74 86c-9-8-6-18 0-24 0 6 4 6 4 0 0-8 6-12 6-16 10 14 14 30 4 40Z" fill="#ff8a3d" />
      <path d="M78 86c-4-6-2-10 3-15 5 5 7 10 3 15Z" fill="#ffe27a" />
      <path d="M78 8a13 13 0 108 20A15 15 0 0178 8Z" fill="#ffe9a8" />
    </>
  ),
  school: (
    <>
      <path d="M8 30h70c8 0 14 10 14 22v20H8Z" fill="#ffb71b" />
      <path d="M8 58h84v5H8Z" fill="#16253d" />
      <path
        d="M15 37h15v14H15ZM35 37h15v14H35ZM55 37h15v14H55ZM75 37c6 2 9 8 10 14H75Z"
        fill="#9fdcff"
      />
      <circle cx="22" cy="46" r="5" fill="#8a5638" />
      <circle cx="42" cy="46" r="5" fill="#f0c19c" />
      <circle cx="62" cy="46" r="5" fill="#cf9067" />
      <circle cx="28" cy="74" r="10" fill="#16253d" />
      <circle cx="72" cy="74" r="10" fill="#16253d" />
      <circle cx="28" cy="74" r="4" fill="#c3d0de" />
      <circle cx="72" cy="74" r="4" fill="#c3d0de" />
    </>
  ),
  cousin: (
    <>
      <path
        d="M50 8c10 0 15 10 15 20s-6 18-11 20v38c0 8-8 8-8 0V48c-5-2-11-10-11-20S40 8 50 8Z"
        fill="#c3d0de"
      />
      <path d="M50 14c6 0 9 7 9 14s-4 13-9 13Z" fill="#fff" opacity=".6" />
      <path
        d="M20 66l5 3 5-3 1 6 5 2-3 5 3 5-5 2-1 6-5-3-5 3-1-6-5-2 3-5-3-5 5-2Z"
        fill="#ffb71b"
      />
      <circle cx="25" cy="79" r="4" fill="#16253d" />
    </>
  ),
  camera: (
    <>
      <circle cx="32" cy="24" r="15" fill="#26364f" />
      <circle cx="60" cy="24" r="13" fill="#26364f" />
      <circle cx="32" cy="24" r="5" fill="#5cc0ff" />
      <circle cx="60" cy="24" r="4" fill="#5cc0ff" />
      <path d="M16 38h54v28H16Z" fill="#3b5273" />
      <path d="M70 46l18-9v30l-18-9Z" fill="#26364f" />
      <circle cx="26" cy="47" r="4" fill="#ff6251" />
      <path d="M42 66L28 92M44 66l14 26M43 66v24" stroke="#c3d0de" strokeWidth="5" {...line} />
    </>
  ),
  suit: (
    <>
      <path d="M36 26v-8h28v8" stroke="#5e3614" strokeWidth="6" {...line} />
      <path d="M10 28h80v52H10Z" fill="#8a5426" />
      <path d="M10 28h80v20H10Z" fill="#a86a34" />
      <path d="M42 42h16v12H42Z" fill="#ffcf5a" />
      <path d="M20 26l4-12h20l-2 12ZM52 26l2-12h22l4 12Z" fill="#43d692" />
      <path d="M78 12l3 6 6 2-6 3-3 6-2-6-6-3 6-2Z" fill="#fff" />
    </>
  ),
  overnight: (
    <>
      <path
        d="M41 12h18v6h-4v22l22 38c4 7 0 12-7 12H30c-7 0-11-5-7-12l22-38V18h-4Z"
        fill="#dbe7f2"
      />
      <path d="M35 58h30l12 21c2 5 0 7-4 7H27c-4 0-6-2-4-7Z" fill="#43d692" />
      <circle cx="42" cy="70" r="5" fill="#b8f5d3" />
      <circle cx="56" cy="77" r="3.500" fill="#b8f5d3" />
      <circle cx="54" cy="63" r="3" fill="#b8f5d3" />
      <circle cx="66" cy="18" r="4" fill="#43d692" />
      <circle cx="74" cy="8" r="3" fill="#43d692" />
    </>
  ),
  cake: (
    <>
      <path d="M12 60h76v26H12Z" fill="#f0b98d" />
      <path d="M12 58h76v10c-6 8-12-2-18 4s-12-2-20 3-13-4-20 1-12-1-18-6Z" fill="#fff" />
      <path d="M26 36h48v22H26Z" fill="#ff8ab0" />
      <path d="M26 34h48v8c-6 6-10-2-16 3s-14-3-18 1-10 0-14-5Z" fill="#fff" />
      <path d="M37 20v14M50 16v18M63 20v14" stroke="#5cc0ff" strokeWidth="5" {...line} />
      <path d="M37 9q5 5 0 9-5-4 0-9ZM50 5q5 5 0 9-5-4 0-9ZM63 9q5 5 0 9-5-4 0-9Z" fill="#ffb71b" />
    </>
  ),
  sea: (
    <>
      <circle cx="72" cy="26" r="13" fill="#ffd23f" />
      <path
        d="M50 26C32 22 16 34 14 48c10-6 16-4 20 0 6-6 14-6 20 2 4-8 12-8 18-4C74 36 64 28 50 26Z"
        fill="#d8432f"
      />
      <path d="M50 26c-10 4-15 14-16 22 6-6 14-6 20 2 2-8 0-18-4-24Z" fill="#fff" />
      <path d="M50 26L42 78" stroke="#8a5426" strokeWidth="4" {...line} />
      <path d="M6 78c20-8 60-8 88 0v14H6Z" fill="#f0d5a8" />
      <path d="M58 82c8-5 12 4 18 0s10 2 18-2v12H58Z" fill="#3f9be0" />
    </>
  ),
  sheep: (
    <>
      <path d="M32 66v20M44 68v20M62 68v20M72 64v20" stroke="#26221f" strokeWidth="6" {...line} />
      <path
        d="M26 64c-12-2-12-16-4-20 0-12 12-14 18-10 6-8 20-8 24 0 10-4 20 4 16 14 8 6 4 18-8 18-8 8-38 8-46-2Z"
        fill="#f7f4ec"
      />
      <path d="M12 40c4-8 16-8 20 0l-3 16c-3 6-11 6-14 0Z" fill="#26221f" />
      <circle cx="18" cy="45" r="2.500" fill="#fff" />
      <circle cx="27" cy="45" r="2.500" fill="#fff" />
      <path d="M12 38c4-8 14-10 20-2-6 6-14 7-20 2Z" fill="#f7f4ec" />
    </>
  ),
  bank: (
    <>
      <path d="M8 40L50 12 92 40Z" fill="#c3d0de" />
      <path d="M8 40h84v7H8ZM8 80h84v9H8Z" fill="#8d9db2" />
      <path d="M16 47h10v33H16ZM36 47h10v33H36ZM54 47h10v33H54ZM74 47h10v33H74Z" fill="#f4f7fb" />
      <circle cx="50" cy="30" r="7" fill="#ffb71b" />
    </>
  ),
  screws: (
    <>
      <g transform="rotate(-28 35 50)">
        <path d="M23 16h24v10H23Z" fill="#c3d0de" />
        <path d="M29 26h12v48l-6 10-6-10Z" fill="#8d9db2" />
        <path d="M29 34l12 5M29 44l12 5M29 54l12 5M29 64l12 5" stroke="#f4f7fb" strokeWidth="3" />
      </g>
      <g transform="rotate(20 68 58)">
        <path d="M58 30h20v9H58Z" fill="#ffcf5a" />
        <path d="M63 39h10v22l-5 9-5-9Z" fill="#c98a1a" />
        <path d="M63 46l10 4M63 55l10 4" stroke="#ffe9a8" strokeWidth="2.600" />
      </g>
    </>
  ),
  rival: (
    <>
      <path d="M12 26h76v50H12Z" fill="#f4f7fb" />
      <path d="M12 26l38 30 38-30Z" fill="#c3d0de" />
      <path d="M50 46c6-9 18-2 12 8l-12 12-12-12c-6-10 6-17 12-8Z" fill="#d8432f" />
    </>
  ),
  fortune: (
    <>
      <circle cx="50" cy="42" r="32" fill="#8a63d2" />
      <path
        d="M28 52c8-12 14-4 22-10s14-4 24-4c0 20-12 30-24 30-10 0-18-6-22-16Z"
        fill="#5cc0ff"
        opacity=".7"
      />
      <path d="M32 32c3-7 8-11 15-12" stroke="#fff" strokeWidth="5" {...line} />
      <path d="M58 28l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#ffe27a" />
      <path d="M26 72h48l8 16H18Z" fill="#c98a1a" />
    </>
  ),
  storm: (
    <>
      <path d="M26 54a17 17 0 012-34 24 24 0 0146 4 15 15 0 010 30Z" fill="#8d9db2" />
      <path d="M52 44L36 70h12l-6 24 24-32H53l9-18Z" fill="#ffd23f" />
      <path d="M24 64l-5 12M78 62l-5 12M84 78l-4 9" stroke="#5cc0ff" strokeWidth="5" {...line} />
    </>
  ),
  auction: (
    <>
      <path d="M14 34h72v52H14Z" fill="#c98a4a" />
      <path d="M14 34h72v10H14ZM14 76h72v10H14ZM14 34h10v52H14ZM76 34h10v52H76Z" fill="#8a5426" />
      <path d="M43 54c0-10 16-10 16 0 0 7-8 6-8 12" stroke="#fff" strokeWidth="6" {...line} />
      <circle cx="51" cy="74" r="0.100" stroke="#fff" strokeWidth="7" {...line} />
      <path d="M26 24l-5-9M50 22V10M74 24l5-9" stroke="#ffb71b" strokeWidth="5" {...line} />
    </>
  ),
  shirts: (
    <>
      <path
        d="M34 18L10 34l10 18 11-6v42h38V46l11 6 10-18-24-16c-6 12-26 12-32 0Z"
        fill="#5cc0ff"
      />
      <path d="M34 18c6 12 26 12 32 0" stroke="#2f7fc4" strokeWidth="4" {...line} />
      <path d="M50 42c8 6 8 16 5 24H45c-3-8-3-18 5-24Z" fill="#fff" />
      <path d="M45 58l-7 10h7M55 58l7 10h-7" fill="#d8432f" />
      <path d="M46 68h8l-4 9Z" fill="#ffb71b" />
    </>
  ),
  student: (
    <>
      <path
        d="M50 10a26 26 0 0116 46c-3 3-4 6-4 10H38c0-4-1-7-4-10A26 26 0 0150 10Z"
        fill="#ffe27a"
      />
      <path d="M42 64V46l8 6 8-6v18" stroke="#c98a1a" strokeWidth="4" {...line} />
      <path d="M38 70h24v6H38ZM41 79h18v6H41Z" fill="#8d9db2" />
      <path d="M12 34H4M96 34h-8M20 10l-5-6M80 10l5-6" stroke="#ffb71b" strokeWidth="5" {...line} />
    </>
  ),
  kittens: (
    <>
      <path d="M10 56h80v32H10Z" fill="#c98a4a" />
      <path d="M10 56h80v8H10Z" fill="#8a5426" />
      <path d="M18 56V30l9 7h12l9-7v26Z" fill="#ff8a3d" />
      <path d="M52 56V36l8 6h11l8-6v20Z" fill="#dbe2ea" />
      <path d="M27 45v3M39 45v3" stroke="#16253d" strokeWidth="4" {...line} />
      <path d="M58 50q3 3 5 0M69 50q3 3 5 0" stroke="#16253d" strokeWidth="2.800" {...line} />
      <path d="M31 51h4l-2 2.500ZM64 54h4l-2 2Z" fill="#ef7d72" />
      <path d="M66 26h8l-8 8h8M78 12h9l-9 9h9" stroke="#fff" strokeWidth="3" {...line} />
    </>
  ),
  coffee: (
    <>
      <path d="M20 14h60v14H20ZM20 28h14v58H20Z" fill="#d8432f" />
      <path d="M20 78h60v10H20Z" fill="#9f2c1d" />
      <path d="M46 28h22v10H46Z" fill="#c3d0de" />
      <path d="M44 52h26v14c0 14-26 14-26 0Z" fill="#fff" />
      <path d="M70 56c10-2 10 12 0 10" stroke="#fff" strokeWidth="4" {...line} />
      <path d="M50 42l6 4M64 42l-6 4" stroke="#ff6251" strokeWidth="4" {...line} />
      <circle cx="70" cy="21" r="4" fill="#ffcf5a" />
    </>
  ),
  form: (
    <>
      <path d="M26 24l54-6 6 64-54 6Z" fill="#8d9db2" />
      <path d="M20 20h54v66H20Z" fill="#c3d0de" />
      <path d="M16 14h54v68H16Z" fill="#fff" />
      <path d="M25 28h36M25 38h36M25 48h28M25 58h34" stroke="#8d9db2" strokeWidth="4" {...line} />
      <path d="M26 72c6-8 8 4 13-2s7 2 12-2" stroke="#2f7fc4" strokeWidth="3.500" {...line} />
      <path d="M58 70L84 42l7 7-27 27-9 3Z" fill="#ffb71b" />
    </>
  ),
  rock: (
    <>
      <path d="M20 70L14 48 30 26 54 18 80 32 88 56 74 78 42 84Z" fill="#9aa5b5" />
      <path d="M54 18L80 32 88 56 74 78 60 50Z" fill="#76828f" />
      <circle cx="36" cy="48" r="8" fill="#76828f" />
      <circle cx="50" cy="68" r="5" fill="#76828f" />
      <circle cx="50" cy="34" r="4" fill="#76828f" />
      <path d="M72 66l18 8-4 14-18-8Z" fill="#ffb71b" />
      <circle cx="75" cy="71" r="2" fill="#16253d" />
    </>
  ),
  film: (
    <>
      <path
        d="M50 6l9 17 18-9-5 20 22 3-17 13 14 16-20 1 4 20-19-9-10 16-9-18-20 7 6-20-19-5 17-12L10 28l20-1-3-19 17 11Z"
        fill="#ff8a3d"
      />
      <path
        d="M50 26l5 11 12-4-4 12 12 5-11 6 4 12-12-4-7 11-5-12-12 3 4-11-11-6 12-5-4-12 12 5Z"
        fill="#ffe27a"
      />
      <path d="M22 72h56v18H22Z" fill="#16253d" />
      <path d="M22 72l12-8 8 0-12 8ZM42 72l12-8h8l-12 8ZM62 72l12-8h8l-12 8Z" fill="#fff" />
    </>
  ),
};

export function Prop({ moment }: { moment: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {PROPS[moment]}
    </svg>
  );
}
