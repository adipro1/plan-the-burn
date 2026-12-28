import type { ReactNode } from 'react';

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The thing that two people argue about, drawn like the patches, 100 units wide. */
const PROPS: Readonly<Record<string, ReactNode>> = {
  'nose-cone': (
    <>
      <path d="M50 4v14" stroke="#8a5426" strokeWidth="4" {...line} />
      <path d="M50 16c16 14 24 34 24 60H26c0-26 8-46 24-60z" fill="#f4f7fb" />
      <path d="M50 16c16 14 24 34 24 60H58c2-26 0-46-8-60z" fill="#c3d0de" />
      <path d="M50 16c8 7 14 16 18 26H32c4-10 10-19 18-26z" fill="#d8432f" />
      <path d="M22 76h56v10H22z" fill="#5a7499" />
      <path d="M36 56l6 8M44 52l3 8" stroke="#6b5a4c" strokeWidth="4" {...line} />
    </>
  ),
  beacon: (
    <>
      <path d="M34 40h30v34H34z" fill="#ffb71b" />
      <path d="M50 40h14v34H50z" fill="#d18e00" />
      <path d="M8 48h22v18H8zM68 48h22v18H68z" fill="#2f6ab0" />
      <path d="M19 48v18M79 48v18" stroke="#dfe8f2" strokeWidth="2.500" {...line} />
      <path d="M49 40V24" stroke="#dfe8f2" strokeWidth="4" {...line} />
      <circle cx="49" cy="20" r="5" fill="#d8432f" />
      <path d="M66 30V12l14-4v18" stroke="#16253d" strokeWidth="4" {...line} />
      <circle cx="62" cy="31" r="5" fill="#16253d" />
      <circle cx="76" cy="27" r="5" fill="#16253d" />
      <circle cx="49" cy="57" r="6" fill="#16253d" />
    </>
  ),
  norman: (
    <>
      <path d="M24 96c0-26 10-36 26-36s26 10 26 36z" fill="#ff8a3d" />
      <path d="M44 60h12v36H44z" fill="#d8632f" />
      <circle cx="50" cy="36" r="24" fill="#ffcf5a" />
      <path d="M50 12a24 24 0 010 48z" fill="#e8b23c" />
      <path d="M50 16v9M50 47v9M30 36h9M61 36h9" stroke="#16253d" strokeWidth="4" {...line} />
      <circle cx="50" cy="36" r="7" fill="#fff" />
      <path d="M50 29a7 7 0 017 7h-7zM50 43a7 7 0 01-7-7h7z" fill="#16253d" />
      <path d="M24 26l8-8M22 44l6 4" stroke="#6b5a4c" strokeWidth="4" {...line} />
    </>
  ),
  touch: (
    <>
      <path d="M6 58h30v26H6z" fill="#ffb71b" />
      <path d="M22 58h14v26H22z" fill="#d18e00" />
      <path d="M34 66l18-14 8-12" stroke="#dfe8f2" strokeWidth="7" {...line} />
      <path d="M52 34l10 6 4-10M60 42l12-2" stroke="#9aa9bb" strokeWidth="5" {...line} />
      <g transform="rotate(24 74 28)">
        <path d="M62 16h24v26H62z" fill="#9aa5b5" />
        <path d="M76 16h10v26H76z" fill="#76828f" />
        <path d="M66 42h14l4 8H62z" fill="#3a4663" />
      </g>
      <path d="M14 58V46" stroke="#dfe8f2" strokeWidth="3.500" {...line} />
      <circle cx="14" cy="43" r="4" fill="#d8432f" />
    </>
  ),
  lamp: (
    <>
      <path d="M10 30h80v42H10z" fill="#dfe8f2" />
      <path d="M10 58h80v14H10z" fill="#b7c4d3" />
      <circle cx="50" cy="50" r="22" fill="#5a7499" />
      <circle cx="50" cy="50" r="17" fill="#ffe27a" />
      <path d="M50 33v10M44 43h12l5 9H39z" stroke="#8a5a00" strokeWidth="2.500" fill="#ffb71b" />
      <path d="M40 58l-4 6M50 58v7M60 58l4 6" stroke="#fff" strokeWidth="3" {...line} />
      <circle cx="18" cy="38" r="2.500" fill="#5a7499" />
      <circle cx="82" cy="38" r="2.500" fill="#5a7499" />
      <circle cx="18" cy="64" r="2.500" fill="#5a7499" />
      <circle cx="82" cy="64" r="2.500" fill="#5a7499" />
    </>
  ),
  chair: (
    <>
      <path d="M30 8h38c4 0 6 3 6 7v36H24V15c0-4 2-7 6-7z" fill="#d8432f" />
      <path d="M50 8h18c4 0 6 3 6 7v36H50z" fill="#b53322" />
      <path d="M18 50h62v14H18z" fill="#ff6251" />
      <path d="M26 64l-6 30M72 64l6 30M28 80h42" stroke="#8a5426" strokeWidth="6" {...line} />
      <path d="M24 34l50 14" stroke="#f4f7fb" strokeWidth="6" {...line} />
      <path d="M44 36h12v10H44z" fill="#ffcf5a" />
    </>
  ),
  parrot: (
    <>
      <path d="M36 28c0-22 32-22 32 4v24c0 18-10 26-20 26S36 66 36 50z" fill="#43c46f" />
      <path d="M50 44c14 2 18 18 8 34-10-4-14-20-8-34z" fill="#2f86c9" />
      <path d="M46 82l6 14 6-16z" fill="#d8432f" />
      <path d="M38 24c-12 0-16 10-9 18 2-6 5-7 10-7z" fill="#ffb71b" />
      <circle cx="48" cy="26" r="7" fill="#fff" />
      <circle cx="47" cy="26" r="3" fill="#16253d" />
      <path d="M18 80h66" stroke="#8a5426" strokeWidth="6" {...line} />
      <path d="M42 14c2-10 26-10 28 8M70 22v10" stroke="#16253d" strokeWidth="5" {...line} />
    </>
  ),
  vote: (
    <>
      <path d="M16 46h68v42H16z" fill="#2f6ab0" />
      <path d="M16 46h68v10H16z" fill="#5c9be0" />
      <path d="M34 49h32v5H34z" fill="#16253d" />
      <path d="M38 14h28v37H38z" fill="#f4f7fb" />
      <path d="M44 28l6 7 10-14" stroke="#d8432f" strokeWidth="5" {...line} />
      <path d="M50 64l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffcf5a" />
    </>
  ),
  gull: (
    <>
      <path d="M38 96V60c0-10 6-18 12-24 6 6 12 14 12 24v36z" fill="#f4f7fb" />
      <path d="M38 70h24v8H38z" fill="#d8432f" />
      <path d="M28 40q22 14 44 0l-4 8q-18 8-36 0z" fill="#8a5426" />
      <path d="M32 34c0-14 20-16 28-8l10-10c5 14-6 24-20 24-10 0-18 0-18-6z" fill="#fff" />
      <path d="M44 32c10-6 20-6 28-14 0 12-12 20-28 14z" fill="#9aa9bb" />
      <circle cx="35" cy="24" r="9" fill="#fff" />
      <path d="M27 24l-12 4 13 3z" fill="#ffb71b" />
      <circle cx="33" cy="22" r="2" fill="#16253d" />
    </>
  ),
  welding: (
    <>
      <path d="M8 60q10-8 21 0t21 0 21 0 21 0v34H8z" fill="#2f86c9" />
      <path d="M28 20c0-14 44-14 44 0v30c0 14-44 14-44 0z" fill="#5a7499" />
      <path d="M34 26h32v14H34z" fill="#16253d" />
      <path d="M40 30h8" stroke="#9fdcff" strokeWidth="4" {...line} />
      <path
        d="M70 74l8-10M80 78l12-2M76 86l8 8M66 84l-4 8"
        stroke="#ffcf5a"
        strokeWidth="5"
        {...line}
      />
      <circle cx="72" cy="78" r="6" fill="#fff" />
      <circle cx="24" cy="76" r="4" fill="#9fdcff" />
      <circle cx="34" cy="86" r="3" fill="#9fdcff" />
    </>
  ),
  microwave: (
    <>
      <path d="M8 26h84v54H8z" fill="#dfe8f2" />
      <path d="M14 32h54v42H14z" fill="#16253d" />
      <path d="M41 38l12 12-12 18-12-18z" fill="#c9a6ff" />
      <path d="M41 38v30l12-18z" fill="#9166e0" />
      <path d="M20 40l5 5M20 64l5-5M62 42l-5 4" stroke="#ffcf5a" strokeWidth="4" {...line} />
      <circle cx="80" cy="42" r="6" fill="#d8432f" />
      <path d="M74 56h12M74 64h12" stroke="#8d9db2" strokeWidth="4" {...line} />
      <path d="M16 80h12v5H16zM72 80h12v5H72z" fill="#8d9db2" />
    </>
  ),
  interview: (
    <>
      <circle cx="50" cy="30" r="20" fill="#5a7499" />
      <path d="M34 18l32 24M32 30l26 19M42 11l27 20" stroke="#dfe8f2" strokeWidth="3" {...line} />
      <path d="M32 46h36l-4 12H36z" fill="#d8432f" />
      <path d="M42 58h16l-3 36H45z" fill="#16253d" />
      <path d="M84 14v14M77 21h14" stroke="#ffcf5a" strokeWidth="4" {...line} />
      <path d="M18 76a10 10 0 01-6-18 12 12 0 006 18z" fill="#ffe9a8" />
    </>
  ),
  video: (
    <>
      <path d="M8 22h84v56H8z" fill="#16253d" />
      <path
        d="M50 28l5 11 11-5-5 11 12 5-12 5 5 11-11-5-5 11-5-11-11 5 5-11-12-5 12-5-5-11 11 5z"
        fill="#ff8a3d"
      />
      <circle cx="50" cy="50" r="10" fill="#ffe27a" />
      <path d="M46 44l11 6-11 6z" fill="#d8432f" />
      <path d="M14 84h72" stroke="#dfe8f2" strokeWidth="5" {...line} />
      <path d="M14 84h26" stroke="#d8432f" strokeWidth="5" {...line} />
    </>
  ),
  duck: (
    <>
      <path d="M12 70q38 20 76 0l-8 18H20z" fill="#8a5426" />
      <path
        d="M22 62c0-18 26-18 36-10 2-4 4-6 4-10 4-20 28-12 22 6-2 6-6 8-6 14 0 14-14 16-28 16S22 74 22 62z"
        fill="#d9a441"
      />
      <path d="M34 60c8-8 22-4 26 4-8 8-20 6-26-4z" fill="#8f6420" />
      <path d="M82 40l14 2-13 6z" fill="#ff8a3d" />
      <circle cx="74" cy="38" r="2.600" fill="#16253d" />
      <path d="M58 28c0-14 30-16 32 0z" fill="#ffcf23" />
      <path d="M54 28h42" stroke="#d99a00" strokeWidth="4" {...line} />
    </>
  ),
  gloves: (
    <>
      <path d="M10 50h80v40H10z" fill="#c98a4a" />
      <path d="M10 50h80v8H10z" fill="#8a5426" />
      <path
        d="M20 50V28c0-5 6-5 6 0V18c0-6 7-6 7 0v-2c0-6 7-6 7 0v6c0-5 6-5 6 1v16l5-5c5-3 8 2 5 5L46 50z"
        fill="#5cc0ff"
      />
      <path
        d="M58 50V34c0-5 5-5 5 0v-8c0-5 6-5 6 0v-2c0-5 6-5 6 0v5c0-5 6-5 6 1v20z"
        fill="#ff6fa3"
      />
      <path d="M34 72h32" stroke="#5e3614" strokeWidth="5" {...line} />
    </>
  ),
  fair: (
    <>
      <path d="M20 30h60v8H20z" fill="#5a7499" />
      <path d="M38 38h24l8 24H30z" fill="#c3d0de" />
      <path d="M30 62h40c-2 16-10 24-20 32-10-8-18-16-20-32z" fill="#ff8a3d" />
      <path d="M40 62h20c-1 10-5 16-10 21-5-5-9-11-10-21z" fill="#ffe27a" />
      <path d="M24 18q26 12 52 0" stroke="#a8452c" strokeWidth="11" {...line} />
      <path d="M36 21l4-5M48 24l4-5M60 22l4-5" stroke="#ffcf5a" strokeWidth="3" {...line} />
    </>
  ),
  naps: (
    <>
      <circle cx="42" cy="38" r="26" fill="#d8432f" />
      <path d="M58 56l8-6 22 26c4 6-4 14-10 9z" fill="#c98a4a" />
      <path d="M22 54q18 12 40-6" stroke="#8d2417" strokeWidth="5" {...line} />
      <circle cx="80" cy="26" r="9" fill="#fff" />
      <path d="M62 14l6 4M92 40l-4-3" stroke="#9fdcff" strokeWidth="4" {...line} />
    </>
  ),
  foil: (
    <>
      <circle cx="42" cy="46" r="30" fill="#ffb71b" />
      <circle cx="42" cy="46" r="23" fill="#d18e00" />
      <path d="M42 30l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#ffe27a" />
      <path d="M58 70c10-10 14-24 12-38 14 8 20 26 10 40-6 6-16 6-22-2z" fill="#ffe27a" />
      <path d="M60 72h28v20H60z" fill="#5e3614" />
      <path d="M74 72v20M60 82h28" stroke="#8a5426" strokeWidth="3" />
    </>
  ),
  ghost: (
    <>
      <path d="M26 88V42c0-34 48-34 48 0v46l-8-8-8 8-8-8-8 8-8-8z" fill="#f4f7fb" />
      <ellipse cx="42" cy="42" rx="4" ry="6" fill="#16253d" />
      <ellipse cx="58" cy="42" rx="4" ry="6" fill="#16253d" />
      <ellipse cx="50" cy="56" rx="5" ry="6" fill="#16253d" />
      <path d="M74 62l14 6-6 14-14-6z" fill="#ffb71b" />
      <path d="M78 68l6 3" stroke="#8a5a00" strokeWidth="3" {...line} />
    </>
  ),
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
