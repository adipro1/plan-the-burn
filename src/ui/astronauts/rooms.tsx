import type { Station } from '../../data/company/astronauts.ts';

/** The four rooms of the training centre, cut open. What moves is moved by the style sheet. */

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const PICTURES = {
  /** A round hall with three cabins on long arms. */
  centrifuge: (
    <>
      <path d="M0 0h400v260H0Z" fill="#2d4a72" />
      <path d="M0 0h400v150H0Z" fill="#35578a" />
      {[20, 84, 148, 212, 276, 340].map((x) => (
        <path key={x} d={`M${String(x)} 28h44v62h-44Z`} fill="#26436b" />
      ))}
      <path d="M0 102h400v8H0Z" fill="#ffb71b" />
      <path d="M0 102h400" stroke="#0f1c30" strokeWidth="8" strokeDasharray="14 14" opacity=".55" />
      <ellipse cx="200" cy="206" rx="186" ry="40" fill="#1c3355" />
      <ellipse cx="200" cy="206" rx="186" ry="40" fill="none" stroke="#6f8db3" strokeWidth="3" />
      <ellipse cx="200" cy="206" rx="120" ry="25" fill="none" stroke="#4a6791" strokeWidth="2" />
      <g stroke="#dfe7ef" strokeWidth="9" strokeLinecap="round">
        {[0, 1, 2].map((phase) => (
          <path key={phase} className="spin-arm" data-phase={phase} d="M200 176h150" />
        ))}
      </g>
      <path d="M176 210l8-66h32l8 66c-12 8-36 8-48 0Z" fill="#cdd8e4" />
      <path d="M204 144h12l8 66c-5 4-12 5-18 5.500Z" fill="#9fb0c5" />
      <path d="M180 132h40v16h-40Z" fill="#e9eef4" />
      <circle cx="200" cy="126" r="7" fill="#ff6251" className="room-lamp" />
    </>
  ),
  /** Twelve metres of water with a piece of a station in it. */
  pool: (
    <>
      <path d="M0 0h400v260H0Z" fill="#e6edf4" />
      <path d="M0 0h400v40H0Z" fill="#c7d5e3" />
      <path d="M30 8h60v22H30ZM120 8h60v22h-60ZM210 8h60v22h-60ZM300 8h60v22h-60Z" fill="#9fd4f2" />
      <path d="M0 50h22v210H0ZM378 50h22v210h-22ZM22 242h356v18H22Z" fill="#b7c6d6" />
      <path d="M22 58h356v184H22Z" fill="#1f8fc4" />
      <path d="M22 150h356v92H22Z" fill="#1976aa" />
      <path d="M22 205h356v37H22Z" fill="#14618f" />
      <path
        className="pool-waves"
        d="M-40 58q14-9 28 0t28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0 28 0v8H-40Z"
        fill="#7fd0f5"
      />
      <g>
        <path d="M212 150h96c18 0 18 60 0 60h-96c-18 0-18-60 0-60Z" fill="#dfe7ef" />
        <path d="M212 182h110c-1 16-6 28-14 28h-96c-9 0-13-12-13-28Z" fill="#b3c2d2" />
        <path d="M236 150v60M284 150v60" stroke="#8fa2b8" strokeWidth="3" />
        <circle cx="260" cy="178" r="14" fill="#294263" />
        <circle cx="260" cy="178" r="14" fill="none" stroke="#ffb71b" strokeWidth="3.500" />
        <path d="M320 160l34-22M320 172l40-10" stroke="#ffb71b" strokeWidth="4" {...line} />
        <path d="M228 210v32M292 210v32" stroke="#8fa2b8" strokeWidth="6" />
      </g>
      <g stroke="#f4f7fb" strokeWidth="4" {...line}>
        <path d="M40 40v120M58 40v120M40 74h18M40 98h18M40 122h18M40 146h18" />
      </g>
      <g className="pool-bubbles" fill="#cdeeff">
        <circle cx="120" cy="190" r="4" />
        <circle cx="132" cy="176" r="2.600" />
        <circle cx="112" cy="168" r="3" />
        <circle cx="196" cy="150" r="3.200" />
        <circle cx="188" cy="132" r="2.200" />
      </g>
    </>
  ),
  /** A cabin on six legs, in a dark hall with stars on the wall. */
  simulator: (
    <>
      <path d="M0 0h400v260H0Z" fill="#17263f" />
      <path d="M0 214h400v46H0Z" fill="#2b3f5e" />
      <path d="M46 24h308v116H46Z" fill="#0a1322" />
      <path d="M46 140c80-34 220-34 308 0Z" fill="#2f7fc4" />
      <path
        d="M96 128c60-18 150-18 208-2"
        stroke="#fff"
        strokeOpacity=".7"
        strokeWidth="4"
        {...line}
      />
      <g fill="#f4f7fb">
        <circle cx="74" cy="46" r="1.800" />
        <circle cx="120" cy="66" r="1.300" />
        <circle cx="168" cy="40" r="1.700" />
        <circle cx="236" cy="58" r="1.300" />
        <circle cx="286" cy="38" r="1.900" />
        <circle cx="330" cy="70" r="1.500" />
      </g>
      <path d="M120 236h160l16 12H104Z" fill="#16253d" />
      <g className="sim-legs" stroke="#9fb0c5" strokeWidth="6" {...line}>
        <path d="M128 236l22-40M152 236l-18-40M190 236l18-42M212 236l-20-42M250 236l16-40M272 236l-22-40" />
      </g>
      <g className="sim-cabin">
        <path
          d="M104 92c0-18 12-28 30-28h140c20 0 32 12 32 32v84c0 12-6 18-18 18H122c-12 0-18-6-18-18Z"
          fill="#dfe7ef"
        />
        <path d="M104 160h202v20c0 12-6 18-18 18H122c-12 0-18-6-18-18Z" fill="#b3c2d2" />
        <path d="M120 84h170v72H120Z" fill="#0f1c30" />
        <path d="M120 84h170v72H120Z" fill="none" stroke="#8fa2b8" strokeWidth="4" />
        <path d="M112 176h186" stroke="#ffb71b" strokeWidth="5" />
      </g>
    </>
  ),
  /** The room with the good sofa. */
  rest: (
    <>
      <path d="M0 0h400v260H0Z" fill="#7a5a4a" />
      <path d="M0 0h400v200H0Z" fill="#c9845c" />
      <path d="M0 200h400v60H0Z" fill="#8f6146" />
      <path d="M0 192h400v9H0Z" fill="#efd9bd" />
      <path d="M36 34h104v78H36Z" fill="#f4e7cf" />
      <path d="M44 42h88v62H44Z" fill="#8fc9ee" />
      <path d="M44 88c20-10 60-10 88 0v16H44Z" fill="#79a651" />
      <path d="M86 42h4v62h-4Z" fill="#f4e7cf" />
      <path d="M176 36l46-4 3 34-46 4ZM240 40h30v40h-30Z" fill="#f4f7fb" />
      <path d="M182 42l34-3 2 20-34 3Z" fill="#294263" />
      <circle cx="255" cy="58" r="10" fill="#ff6251" />
      <path d="M344 196V90" stroke="#4b3527" strokeWidth="5" />
      <path d="M318 92l10-36h32l10 36Z" fill="#ffd88a" />
      <path d="M328 198h32" stroke="#4b3527" strokeWidth="6" {...line} />
      <ellipse cx="196" cy="236" rx="150" ry="16" fill="#d8432f" />
      <ellipse cx="196" cy="236" rx="118" ry="11" fill="none" stroke="#f4e7cf" strokeWidth="3" />
      <path d="M74 150c0-20 14-28 30-28h176c18 0 30 8 30 28v50H74Z" fill="#1f8f86" />
      <path d="M58 158c0-16 28-16 30 0v32h208v-32c2-16 30-16 30 0v58H58Z" fill="#2aa198" />
      <path d="M88 184h208v12H88Z" fill="#17716a" />
      <path d="M70 216v12M314 216v12" stroke="#4b3527" strokeWidth="7" />
    </>
  ),
} as const satisfies Record<Station, unknown>;

export const RoomPicture = ({ station }: { station: Station }) => (
  <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    {PICTURES[station]}
  </svg>
);
